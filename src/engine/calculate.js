// ============================================================
// CALCULATION ENGINE — pure functions, no UI.
// Flow (docs/decision-tree.md): normalize inputs → demand →
// baseline cost & CO2 → knockouts → size & cost each solution
// → rank by cost per meal.
// ============================================================

const NO_PAYBACK = null; // savings ≤ 0: the system never pays for itself

function kesToLocal(kesAmount, curr) {
  return kesAmount * curr.fromKES;
}

// --- Input cleaning: the UI can hand us "", NaN, negatives or stale fields ---

function toNumber(value, fallback) {
  if (value === "" || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

// Whole number in 1..max; blank, zero or negative falls back to the default
function positiveOr(value, fallback, max) {
  const n = Math.round(toNumber(value, fallback));
  return n >= 1 ? Math.min(max, n) : fallback;
}

// Cooking start/end per meal in hours (0–24). Missing or impossible times use the defaults.
function normalizeMealTimes(rawTimes) {
  const out = {};
  for (const [m, def] of Object.entries(MEAL_TIMES)) {
    const r = rawTimes && rawTimes[m];
    const start = r ? toNumber(r.start, NaN) : NaN;
    const end = r ? toNumber(r.end, NaN) : NaN;
    out[m] = start >= 0 && end <= 24 && end > start ? { start, end } : { start: def.start, end: def.end };
  }
  return out;
}

// Solar if at least half the cooking time falls inside the sunshine window
function isSolarMeal(times) {
  const A = ASSUMPTIONS;
  const overlap = Math.max(0, Math.min(times.end, A.SOLAR_WINDOW_END) - Math.max(times.start, A.SOLAR_WINDOW_START));
  return overlap >= (times.end - times.start) * A.SOLAR_MEAL_MIN_SHARE;
}

function normalizeInputs(raw) {
  const inp = normalizeInputsBase(raw);
  inp.customDishes = resolveCustomDishes(inp);
  inp.otherUse = normalizeOtherUse(raw);
  inp.newPv = normalizeNewPv(raw);
  return inp;
}

// The new panels SAM sizes: where they go, which way they face, their tilt and how often they are
// cleaned. All optional (advanced mode); blank means facing the equator at 10 degrees on a roof.
const PANEL_CLEANING = ["weekly", "monthly", "rarely"];
function normalizeNewPv(raw) {
  const tilt = (n => n !== null && n >= 0 ? n : null)(toNumber(raw.newPvTilt, null));
  return {
    mounting: ["roof", "ground"].includes(raw.newPvMounting) ? raw.newPvMounting : null,
    facing: ["north", "east", "south", "west", "flat"].includes(raw.newPvFacing) ? raw.newPvFacing : null,
    tilt: tilt !== null && tilt <= 90 ? tilt : null,
    cleaning: PANEL_CLEANING.includes(raw.panelCleaning) ? raw.panelCleaning : null
  };
}

function normalizeInputsBase(raw) {
  const A = ASSUMPTIONS;
  const country = COUNTRY_CURRENCY[raw.country] ? raw.country : "kenya";
  const currency = CURRENCIES.includes(raw.currency) ? raw.currency : COUNTRY_CURRENCY[country];
  const schoolType = SCHOOL_TYPE_DEFAULTS[raw.schoolType] ? raw.schoolType : "boarding";
  const defaults = SCHOOL_TYPE_DEFAULTS[schoolType];
  const studentCount = Math.max(0, Math.round(toNumber(raw.studentCount, 0)));
  const staffRaw = toNumber(raw.staffCount, null);
  const staffCount = staffRaw === null
    ? Math.round(studentCount * A.STAFF_DEFAULT_FRACTION)
    : Math.max(0, Math.round(staffRaw));

  const availableSpace = Math.max(0, toNumber(raw.availableSpace, 0));
  const shade = normalizeShading(raw, availableSpace);
  let fuelTypes = Array.isArray(raw.fuelTypes) ? raw.fuelTypes.filter(f => FUELS.includes(f)) : [];
  if (fuelTypes.length === 0) {
    if (raw.fuelType === "mixed") fuelTypes = ["lpg", "firewood"];
    else if (FUELS.includes(raw.fuelType)) fuelTypes = [raw.fuelType];
    else fuelTypes = ["lpg"];
  }
  fuelTypes = [...new Set(fuelTypes)];

  // Solar irradiation: live NASA values for the school's coordinates when the UI
  // fetched them, otherwise the built-in county/region average, otherwise the country mean.
  const region = regionsFor(country).includes(raw.region) ? raw.region : "";
  const live = raw.irradiance && isValidMonthly(raw.irradiance.monthly) ? raw.irradiance : null;
  const monthly = live ? live.monthly.slice() : (regionMonthly(country, region) || countryMonthly(country));
  const worst = worstMonth(monthly);
  const irradiance = {
    monthly,
    annual: annualFromMonthly(monthly),
    worst: worst.value,
    worstMonth: worst.month,
    source: live ? "live" : region ? "region" : "country",
    startYear: live && live.startYear ? live.startYear : IRRADIANCE_PERIOD.start,
    endYear: live && live.endYear ? live.endYear : IRRADIANCE_PERIOD.end
  };
  const meals = Object.keys(MEAL_TIMES).filter(m => (raw.meals || []).includes(m));
  // PV coverage: one or more levels to compare side by side (pvCoverages), the first is the main one
  const coverageOf = v => clamp(Math.round(toNumber(v, A.PV_DEFAULT_COVERAGE)) || A.PV_DEFAULT_COVERAGE, A.PV_MIN_COVERAGE, 100);
  const pvCoverages = Array.isArray(raw.pvCoverages) && raw.pvCoverages.length > 0
    ? [...new Set(raw.pvCoverages.map(coverageOf))]
    : [coverageOf(raw.pvCoverage)];
  return {
    ...raw,
    country,
    region,
    irradiance,
    ghi: irradiance.annual,
    schoolType,
    studentCount,
    staffCount,
    attendanceRate: positiveOr(raw.attendanceRate, defaults.attendanceRate, 100),
    // Share of students who board: 100% boarding school, 0% day school, entered for mixed
    boardingShare: schoolType === "boarding" ? 100 : schoolType === "day" ? 0
      : clamp(Math.round(toNumber(raw.boardingShare, A.DEFAULT_BOARDING_SHARE)), 0, 100),
    pvCoverage: pvCoverages[0],
    pvCoverages,
    meals,
    mealTimes: normalizeMealTimes(raw.mealTimes),
    ...normalizeDishes(raw, meals, defaults.daysPerWeek),
    daysPerWeek: defaults.daysPerWeek, // set by the school type, not asked
    // School weeks: typed by the school, or (blank) the national school calendar
    ...(cal => {
      const typed = toNumber(raw.schoolWeeks, null);
      return typed > 0
        ? { schoolWeeks: Math.min(52, typed), weeksFromCalendar: false, calendar: cal }
        : { schoolWeeks: cal.weeks, weeksFromCalendar: true, calendar: cal };
    })(calendarSummary(country)),
    availableSpace,
    ...shade,
    currency,
    monthlyFuelCost: Math.max(0, toNumber(raw.monthlyFuelCost, 0)),
    // Spend per fuel (optional), in the chosen currency; blank = unknown
    fuelCosts: Object.fromEntries(fuelTypes.map(f => [f, Math.max(0, toNumber(raw.fuelCosts && raw.fuelCosts[f], 0))])),
    fuelTypes,
    fuelType: fuelTypes.length > 1 ? "mixed" : fuelTypes[0],
    lpgCylinders: fuelTypes.includes("lpg") ? Math.max(0, toNumber(raw.lpgCylinders, 0)) : 0,
    lpgCylinderKg: A.LPG_CYLINDER_SIZES_KG.includes(Number(raw.lpgCylinderKg)) ? Number(raw.lpgCylinderKg) : (A.LPG_CYLINDER_KG_BY_COUNTRY[country] || A.LPG_CYLINDER_KG),
    ...normalizeBiomassKg(raw, fuelTypes),
    potMaterial: raw.potMaterial || "aluminum",
    pots: normalizePots(raw.pots),
    electricity: normalizeElectricity(raw, country, currency)
  };
}

// --- Dishes: main meals (lunch, dinner) and light meals (breakfast, teas) are planned separately ---

// Meals per week in a group: the group's chosen meals × serving days
function mealsPerWeek(meals, group, daysPerWeek) {
  return meals.filter(m => MEAL_TIMES[m].main === (group === "main")).length * daysPerWeek;
}

// n split as evenly as possible over k dishes, the remainder on the first dishes
function evenSplit(n, k) {
  return Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
}

// A dish belongs on a list when it is served at that kind of meal (built-in) or the school made it for that list
function dishInGroup(f, group, customDishes) {
  if (FOOD_ENERGY[f]) return FOOD_ENERGY[f].groups.includes(group);
  return customDishes.some(d => d.id === f && d.group === group);
}

const CUSTOM_FUEL_UNITS = ["firewood", "charcoal", "lpg", "electric"];
// The school's own dishes: a name, a kind of meal, and either an energy factor or the fuel it takes
function normalizeCustomDishes(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.filter(d => d && typeof d.id === "string" && /^custom_\d+$/.test(d.id) && !seen.has(d.id) && seen.add(d.id)).map(d => ({
    id: d.id,
    name: String(d.name || "").slice(0, 60),
    group: d.group === "light" ? "light" : "main",
    mode: d.mode === "fuel" ? "fuel" : "factor",
    factor: toNumber(d.factor, null),
    fuel: CUSTOM_FUEL_UNITS.includes(d.fuel) ? d.fuel : "firewood",
    amount: toNumber(d.amount, null),
    per: d.per === "week" ? "week" : "time"
  }));
}

// Useful heat (MJ) from an amount of one fuel, with the stove efficiencies used for the school's own fuel
function usefulHeatMJ(fuel, amount) {
  const A = ASSUMPTIONS, eff = A.STOVE_EFFICIENCY;
  const mj = { firewood: A.FIREWOOD_MJ_PER_KG, charcoal: A.CHARCOAL_MJ_PER_KG, lpg: A.LPG_MJ_PER_KG, electric: 3.6 }[fuel];
  return amount * mj * eff[fuel];
}

// Energy factor of each own dish. From fuel: firewood (or the same useful heat in another fuel) per
// person, compared with rice in the cooking test the other factors come from. A weekly amount is
// shared over the times a week the dish is served.
function resolveCustomDishes(inp) {
  const A = ASSUMPTIONS;
  const refHeatPerPerson = usefulHeatMJ("firewood", A.DISH_REF_FIREWOOD_KG) / A.DISH_REF_PEOPLE;
  const people = inp.studentCount + inp.staffCount;
  const diners = people * inp.boardingShare / 100 + people * (1 - inp.boardingShare / 100) * inp.attendanceRate / 100;
  return inp.customDishes.map(d => {
    let factor = null, timesPerWeek = null, mjPerPerson = null;
    if (d.mode === "factor") factor = d.factor > 0 ? d.factor : null;
    else if (d.amount > 0 && diners > 0) {
      const needed = mealsPerWeek(inp.meals, d.group, inp.daysPerWeek);
      const listed = inp[d.group + "Foods"].includes(d.id);
      timesPerWeek = !listed ? null : inp.dishShareMode === "percent"
        ? inp[d.group + "FoodPercent"][d.id] / 100 * needed : inp[d.group + "FoodTimes"][d.id];
      const perTime = d.per === "week" ? (timesPerWeek > 0 ? d.amount / timesPerWeek : null) : d.amount;
      if (perTime !== null) {
        mjPerPerson = usefulHeatMJ(d.fuel, perTime) / diners;
        factor = mjPerPerson / refHeatPerPerson * A.DISH_REF_FACTOR;
      }
    }
    if (factor !== null) factor = clamp(Math.round(factor * 100) / 100, 0.05, 5);
    return { ...d, factor, timesPerWeek, ok: factor !== null && d.name.trim() !== "" };
  });
}

// Energy factor of any dish on the menu; an own dish without a usable value counts as 1.0
function dishFactor(inp, f) {
  if (!f) return 1.0;
  if (FOOD_ENERGY[f]) return FOOD_ENERGY[f].intensity;
  const d = (inp.customDishes || []).find(x => x.id === f);
  return d && d.factor > 0 ? d.factor : 1.0;
}

function normalizeDishGroup(foodsRaw, timesRaw, percentRaw, needed, group, customDishes) {
  const foods = [...new Set((foodsRaw || []).filter(f => dishInGroup(f, group, customDishes)))];
  const evenTimes = evenSplit(needed, foods.length);
  const evenPercent = evenSplit(100, foods.length);
  const read = (src, f, fallback, max) => {
    const v = src && src[f];
    return clamp(Math.round(toNumber(v, fallback)), 0, max);
  };
  // One dish covers every meal of the group by definition
  const times = Object.fromEntries(foods.map((f, i) => [f,
    foods.length === 1 ? needed : read(timesRaw, f, evenTimes[i], Math.max(needed, 0))]));
  const percent = Object.fromEntries(foods.map((f, i) => [f,
    foods.length === 1 ? 100 : read(percentRaw, f, evenPercent[i], 100)]));
  return { foods, times, percent };
}

function normalizeDishes(raw, meals, daysPerWeek) {
  // Older saved inputs had one food list for all meals: it becomes the main-meal list
  const mainFoods = raw.mainFoods || raw.foods;
  const mainTimes = raw.mainFoodTimes || raw.foodTimesPerWeek;
  const customDishes = normalizeCustomDishes(raw.customDishes);
  const main = normalizeDishGroup(mainFoods, mainTimes, raw.mainFoodPercent, mealsPerWeek(meals, "main", daysPerWeek), "main", customDishes);
  const light = normalizeDishGroup(raw.lightFoods, raw.lightFoodTimes, raw.lightFoodPercent, mealsPerWeek(meals, "light", daysPerWeek), "light", customDishes);
  return {
    customDishes,
    dishShareMode: raw.dishShareMode === "percent" ? "percent" : "times",
    mainFoods: main.foods, mainFoodTimes: main.times, mainFoodPercent: main.percent,
    lightFoods: light.foods, lightFoodTimes: light.times, lightFoodPercent: light.percent,
    foods: [...new Set([...main.foods, ...light.foods])]
  };
}

// Does each group's split add up exactly (times = meals per week, or 100%)?
// Returns { main, light }, each { needed, total, ok, unit } or null when the group has no meals.
function checkDishPlan(inp) {
  const out = {};
  for (const group of ["main", "light"]) {
    const needed = mealsPerWeek(inp.meals, group, inp.daysPerWeek);
    if (needed === 0) { out[group] = null; continue; }
    const foods = inp[group + "Foods"];
    const percent = inp.dishShareMode === "percent";
    const values = inp[group + (percent ? "FoodPercent" : "FoodTimes")];
    const target = percent ? 100 : needed;
    const total = foods.reduce((s, f) => s + values[f], 0);
    out[group] = { needed, target, total, unit: percent ? "percent" : "times", hasFoods: foods.length > 0,
      ok: foods.length > 0 && total === target };
  }
  return out;
}

function dishPlanOk(inp) {
  const c = checkDishPlan(inp);
  return (!c.main || c.main.ok) && (!c.light || c.light.ok);
}

// Weighted energy factor of one group's dishes; 1.0 when no dish is chosen
function groupEnergyMultiplier(inp, group) {
  const foods = inp[group + "Foods"];
  if (foods.length === 0) return 1.0;
  const values = inp[group + (inp.dishShareMode === "percent" ? "FoodPercent" : "FoodTimes")];
  const total = foods.reduce((s, f) => s + values[f], 0);
  if (total <= 0) return foods.reduce((s, f) => s + dishFactor(inp, f), 0) / foods.length;
  return foods.reduce((s, f) => s + dishFactor(inp, f) * values[f], 0) / total;
}

// --- Shade: is any of the space shaded, and if so how much is unshaded ---

function normalizeShading(raw, availableSpace) {
  let shadedAny = raw.shadedAny === "yes" || raw.shadedAny === "no" ? raw.shadedAny : null;
  let unshaded = toNumber(raw.unshadedSpace, null);
  // Older saved inputs: unshaded / partially / mostly shaded
  if (!shadedAny && raw.shading) {
    shadedAny = raw.shading === "yes" ? "no" : "yes";
    if (unshaded === null) unshaded = raw.shading === "no" ? 0 : availableSpace;
  }
  if (!shadedAny) shadedAny = "no";
  const unshadedSpace = shadedAny === "yes" ? clamp(unshaded === null ? 0 : unshaded, 0, availableSpace) : availableSpace;
  return { shadedAny, unshadedSpace, usableSpace: unshadedSpace };
}

// Firewood and charcoal have separate quantities (older inputs had one biomassKg)
function normalizeBiomassKg(raw, fuelTypes) {
  const has = f => fuelTypes.includes(f);
  let firewoodKg = toNumber(raw.firewoodKg, null), charcoalKg = toNumber(raw.charcoalKg, null);
  const old = toNumber(raw.biomassKg, null);
  if (firewoodKg === null && charcoalKg === null && old !== null) {
    if (has("firewood")) firewoodKg = old; else charcoalKg = old;
  }
  return {
    firewoodKg: has("firewood") ? Math.max(0, firewoodKg || 0) : 0,
    charcoalKg: has("charcoal") ? Math.max(0, charcoalKg || 0) : 0
  };
}

// --- Electricity: grid connection, reliability, price, installed solar and batteries ---

const BATTERY_TYPES = ["lead_flooded", "lead_agm", "lifepo4", "li_other", "other", "unknown"];
// Details SAM needs to model an existing battery (Battery Storage page)
const BATTERY_VOLTAGES = ["12", "24", "48", "high"];
const BATTERY_COUPLINGS = ["dc", "ac"];
// Details SAM needs to model the existing solar system and the grid connection
const SOLAR_MOUNTINGS = ["roof", "ground"];
const SOLAR_FACINGS = ["north", "east", "south", "west", "flat"];
const SOLAR_MODULE_TYPES = ["mono", "poly", "thin"];
const GRID_EXPORTS = ["net", "no"];

function normalizeElectricity(raw, country, currency) {
  const A = ASSUMPTIONS;
  let grid = raw.gridConnected === "yes" || raw.gridConnected === "no" ? raw.gridConnected : null;
  let outageDays = toNumber(raw.outageDays, null);
  // Older saved inputs: map the single "how well served" answer
  if (!grid && raw.electricalNeeds) {
    grid = raw.electricalNeeds === "none" ? "no" : "yes";
    if (outageDays === null && raw.electricalNeeds === "poor") outageDays = 10;
  }
  const solar = raw.solarInstalled === "yes" ? "yes" : raw.solarInstalled === "no" ? "no" : null;
  const def = electricityDefault(country);
  const defaultPrice = def.price === null ? null : convertAmount(def.price, COUNTRY_CURRENCY[country], currency || COUNTRY_CURRENCY[country]);
  const price = toNumber(raw.gridPrice, null);
  const gridConnected = grid === "yes";
  const days = gridConnected && outageDays !== null ? clamp(Math.round(outageDays), 0, 31) : null;
  const hasSolar = solar === "yes";
  const battery = raw.batteryInstalled === "yes" ? "yes" : raw.batteryInstalled === "no" ? "no" : null;
  const optionalNumber = v => { const n = toNumber(v, null); return n !== null && n >= 0 ? n : null; };
  const generator = raw.generatorInstalled === "yes" ? "yes" : raw.generatorInstalled === "no" ? "no" : null;
  const generatorLitres = generator === "yes" ? optionalNumber(raw.generatorLitres) : null;
  return {
    gridConnected: grid,
    outageDays: days,
    outageHours: gridConnected ? (h => h !== null && h > 0 ? Math.min(24, h) : null)(toNumber(raw.outageHours, null)) : null,
    pricePerKWh: price !== null && price > 0 ? price : defaultPrice, // null = unknown
    priceIsDefault: !(price !== null && price > 0),
    gridFixedCharge: gridConnected ? optionalNumber(raw.gridFixedCharge) : null, // a month, in the chosen currency
    gridExport: gridConnected && GRID_EXPORTS.includes(raw.gridExport) ? raw.gridExport : null,
    solarInstalled: solar,
    defaultPricePerKWh: defaultPrice,
    priceSource: def,
    solarKW: hasSolar ? Math.max(0, Math.min(A.MAX_INSTALLED_SOLAR_KW, toNumber(raw.solarKW, 0))) : 0,
    solarInverterKW: hasSolar ? (v => v > 0 ? Math.min(A.MAX_INSTALLED_SOLAR_KW, v) : null)(optionalNumber(raw.solarInverterKW)) : null,
    solarMounting: hasSolar && SOLAR_MOUNTINGS.includes(raw.solarMounting) ? raw.solarMounting : null,
    solarTilt: hasSolar ? (v => v !== null && v <= 90 ? v : null)(optionalNumber(raw.solarTilt)) : null,
    solarFacing: hasSolar && SOLAR_FACINGS.includes(raw.solarFacing) ? raw.solarFacing : null,
    solarModuleType: hasSolar && SOLAR_MODULE_TYPES.includes(raw.solarModuleType) ? raw.solarModuleType : null,
    solarYear: hasSolar ? (v => v >= 1990 && v <= 2100 ? Math.round(v) : null)(toNumber(raw.solarYear, null)) : null,
    solarRoofFree: hasSolar ? optionalNumber(raw.solarRoofFree) : null,
    batteryInstalled: battery,
    batteryKWh: battery === "yes" ? Math.max(0, Math.min(A.MAX_INSTALLED_SOLAR_KW, toNumber(raw.batteryKWh, 0))) : 0,
    batteryType: battery === "yes" && BATTERY_TYPES.includes(raw.batteryType) ? raw.batteryType : null,
    batteryVoltage: battery === "yes" && BATTERY_VOLTAGES.includes(String(raw.batteryVoltage)) ? String(raw.batteryVoltage) : null,
    batteryPowerKW: battery === "yes" ? (v => v > 0 ? Math.min(A.MAX_INSTALLED_SOLAR_KW, v) : null)(optionalNumber(raw.batteryPowerKW)) : null,
    batteryMinSoc: battery === "yes" ? (v => v !== null && v <= 100 ? v : null)(optionalNumber(raw.batteryMinSoc)) : null,
    batteryCoupling: battery === "yes" && BATTERY_COUPLINGS.includes(raw.batteryCoupling) ? raw.batteryCoupling : null,
    batteryYear: battery === "yes" ? (v => v >= 1990 && v <= 2100 ? Math.round(v) : null)(toNumber(raw.batteryYear, null)) : null,
    // Diesel generator: monthly fuel spend (required when yes), litres optional. Not part of
    // the cooking baseline; its CO2 is shown on its own when litres are entered.
    generatorInstalled: generator,
    generatorFuelCost: generator === "yes" ? Math.max(0, toNumber(raw.generatorFuelCost, 0)) : 0,
    generatorLitres,
    generatorCO2PerMonth: generatorLitres ? Math.round(generatorLitres * A.DIESEL_CO2_KG_PER_L) : null,
    // Lights, computers and pumps lack a reliable supply: no grid and no solar,
    // or a grid that is often down and no solar to fall back on
    unmetNeeds: !hasSolar && (grid === "no" || (gridConnected && days !== null && days >= A.UNRELIABLE_GRID_OUTAGE_DAYS))
  };
}

// --- Demand ---

function calculateDemand(inp) {
  const A = ASSUMPTIONS;
  // Boarders (and the same share of staff) eat every serving day; day students and
  // their share of staff eat at the attendance rate. In a mixed school day students
  // eat on weekdays only.
  const people = inp.studentCount + inp.staffCount;
  const boarders = people * inp.boardingShare / 100;
  const dayEaters = people * (1 - inp.boardingShare / 100) * inp.attendanceRate / 100;
  const dayEaterDays = inp.schoolType === "mixed" ? A.DAY_STUDENT_DAYS : inp.daysPerWeek;
  const totalDiners = Math.round(boarders + dayEaters); // on a weekday; used for sizing
  // From the calendar: boarders every day in session, day students on weekdays in session
  const cal = inp.calendar;
  const daysIn = perWeek => perWeek >= 7 ? cal.sessionDays : cal.sessionWeekdays;
  const dinerDaysPerYear = inp.weeksFromCalendar
    ? boarders * daysIn(inp.daysPerWeek) + dayEaters * daysIn(dayEaterDays)
    : (boarders * inp.daysPerWeek + dayEaters * dayEaterDays) * inp.schoolWeeks;

  // Each meal = 50% of the lunch+supper baseline (MAIN/LIGHT_MEAL_SCALE),
  // scaled by the weighted energy factor of the dishes served at that kind of meal
  const mainMult = groupEnergyMultiplier(inp, "main");
  const lightMult = groupEnergyMultiplier(inp, "light");
  const mainCount = inp.meals.filter(m => MEAL_TIMES[m].main).length;
  const lightCount = inp.meals.length - mainCount;
  let mealScaleFactor = mainCount * A.MAIN_MEAL_SCALE * mainMult + lightCount * A.LIGHT_MEAL_SCALE * lightMult;
  if (inp.meals.length === 0) mealScaleFactor = mainMult;

  const schoolMonths = (inp.weeksFromCalendar ? cal.sessionDays : inp.schoolWeeks * 7) / 30;
  // Heat per person and day: from the school's own fuel when every fuel has an amount,
  // otherwise the standard value (1.0 MJ for lunch + supper, docs/sources.md). The dish and meal
  // factors only share it out between meals.
  const fuelHeat = usefulHeatFromFuel(inp);
  const dinerDaysPerMonth = schoolMonths > 0 ? dinerDaysPerYear / schoolMonths : 0;
  // Amounts estimated from typical prices are not the school's own: then the standard value is used
  const fromFuel = !inp.fuelAmountsEstimated && fuelHeat !== null && dinerDaysPerMonth > 0 && mealScaleFactor > 0;
  const baseEnergyMJ = fromFuel ? fuelHeat / dinerDaysPerMonth / mealScaleFactor : A.USEFUL_ENERGY_PER_STUDENT_PER_DAY_MJ;
  const energyPerDinerMJ = baseEnergyMJ * mealScaleFactor;
  const dailyEnergyTotal = totalDiners * energyPerDinerMJ;
  const schoolDaysPerYear = inp.weeksFromCalendar ? daysIn(inp.daysPerWeek) : inp.daysPerWeek * inp.schoolWeeks;
  return {
    baseEnergyMJ, // MJ of heat per person-day before meal and dish factors
    energyPerDinerMJ, // MJ of heat per person and day
    energySource: fromFuel ? "fuel" : "default",
    monthlyHeatMJ: fuelHeat,
    totalDiners,
    dailyEnergyTotal, // MJ useful heat per day
    dailyEnergyKWh: dailyEnergyTotal / 3.6,
    schoolDaysPerYear,
    schoolMonths, // ~8.87 for 38 weeks
    annualMeals: Math.round(dinerDaysPerYear) * inp.meals.length,
    annualEnergy: dinerDaysPerYear * energyPerDinerMJ
  };
}

// --- Baseline CO2 ---
// From the quantities the school enters: LPG cylinders, kg of firewood and charcoal, and for
// electric cooking the spend on electricity ÷ the grid price. Nothing is estimated from prices
// the program would have to guess; a fuel without an amount is listed in co2Missing.

// Heat that reaches the pots in a month (MJ), from the amounts entered; null when a fuel has none
function usefulHeatFromFuel(inp) {
  const A = ASSUMPTIONS, eff = A.STOVE_EFFICIENCY;
  const spend = fuelSpendShares(inp);
  let mj = 0;
  for (const f of inp.fuelTypes) {
    let fuelMJ = 0;
    if (f === "lpg") fuelMJ = inp.lpgCylinders * inp.lpgCylinderKg * A.LPG_MJ_PER_KG;
    if (f === "firewood") fuelMJ = inp.firewoodKg * A.FIREWOOD_MJ_PER_KG;
    if (f === "charcoal") fuelMJ = inp.charcoalKg * A.CHARCOAL_MJ_PER_KG;
    if (f === "electric") {
      const price = inp.electricity.pricePerKWh;
      fuelMJ = price > 0 ? spend.electric / price * 3.6 : 0;
    }
    if (!(fuelMJ > 0)) return null;
    mj += fuelMJ * eff[f];
  }
  return mj;
}

function fuelSpendShares(inp) {
  const entered = inp.fuelTypes.filter(f => inp.fuelCosts[f] > 0);
  const rest = inp.fuelTypes.filter(f => !(inp.fuelCosts[f] > 0));
  const left = Math.max(0, inp.monthlyFuelCost - entered.reduce((s, f) => s + inp.fuelCosts[f], 0));
  return Object.fromEntries(inp.fuelTypes.map(f => [f, inp.fuelCosts[f] > 0 ? inp.fuelCosts[f] : left / rest.length]));
}

function calculateBaselineCO2(inp, schoolMonths) {
  const A = ASSUMPTIONS;
  const spend = fuelSpendShares(inp);
  const missing = [];
  let monthlyCO2 = 0;
  const add = (fuel, amount, factor) => {
    if (amount > 0) monthlyCO2 += amount * factor; else missing.push(fuel);
  };
  if (inp.fuelTypes.includes("lpg")) add("lpg", inp.lpgCylinders * inp.lpgCylinderKg, A.LPG_CO2_KG_PER_KG);
  if (inp.fuelTypes.includes("firewood")) add("firewood", inp.firewoodKg, A.FIREWOOD_CO2_KG_PER_KG);
  if (inp.fuelTypes.includes("charcoal")) add("charcoal", inp.charcoalKg, A.CHARCOAL_CO2_KG_PER_KG);
  if (inp.fuelTypes.includes("electric")) {
    const price = inp.electricity.pricePerKWh;
    add("electric", price > 0 ? spend.electric / price : 0, A.GRID_CO2_KG_PER_KWH[inp.country] || A.GRID_CO2_KG_PER_KWH.kenya);
  }
  return { annual: monthlyCO2 * schoolMonths, missing };
}

// --- Shared economics ---

function sumFuelOverHorizon(annualFuel) {
  let total = 0;
  for (let y = 1; y <= ASSUMPTIONS.HORIZON_YRS; y++) {
    total += annualFuel * Math.pow(1 + ASSUMPTIONS.FUEL_INFLATION, y);
  }
  return total;
}

function economics({ capex, annualOpex, solarFraction, annualFuelCost, annualMeals, annualizedCapex, replacementsTCO }) {
  const annualBackupFuel = annualFuelCost * (1 - solarFraction);
  const annualSavings = annualFuelCost * solarFraction - annualOpex;
  const annualTotalCost = annualizedCapex + annualOpex + annualBackupFuel;
  const tco30 = capex + replacementsTCO + sumFuelOverHorizon(annualBackupFuel) + annualOpex * ASSUMPTIONS.HORIZON_YRS;
  return {
    annualBackupFuel,
    annualSavings,
    costPerMeal: annualMeals > 0 ? annualTotalCost / annualMeals : 0,
    paybackYears: annualSavings > 0 ? Math.round(capex / annualSavings * 10) / 10 : NO_PAYBACK,
    tco30
  };
}

// --- Solution 1: Scheffler dishes + LPG backup ---

function schefflerSolarFraction(meals) {
  const F = ASSUMPTIONS.SCHEFFLER_SOLAR_FRACTION;
  const b = meals.includes("breakfast"), l = meals.includes("lunch"), d = meals.includes("dinner");
  if (l && d) return b ? F.breakfastLunchDinner : F.lunchAndDinner;
  if (l) return F.lunchOnly;
  return F.other;
}

function calculateScheffler(inp, demand, baseline, curr) {
  const A = ASSUMPTIONS;
  // Sized for lunch + supper only; breakfast comes from LPG backup, not extra dishes.
  const dishes = Math.max(A.MIN_SCHEFFLER_DISHES, Math.ceil(demand.totalDiners / A.STUDENTS_PER_DISH_LUNCH_SUPPER));
  const spaceRequired = Math.round(dishes * A.SCHEFFLER_DISH_AREA_M2 * A.SCHEFFLER_SPACING_FACTOR);
  const spaceShortfall = Math.max(0, spaceRequired - inp.usableSpace);
  const solarFraction = schefflerSolarFraction(inp.meals);

  const capex = kesToLocal(dishes * (A.SCHEFFLER_DISH_COST_KES + A.SCHEFFLER_INSTALL_PER_DISH_KES) + A.SCHEFFLER_KITCHEN_MODS_KES, curr);
  const annualOpex = kesToLocal(dishes * A.SCHEFFLER_OPEX_PER_DISH_KES + A.SCHEFFLER_OPEX_FIXED_KES, curr);
  const econ = economics({
    capex, annualOpex, solarFraction,
    annualFuelCost: baseline.annualFuelCost,
    annualMeals: demand.annualMeals,
    annualizedCapex: capex / A.SCHEFFLER_LIFESPAN_YRS,
    replacementsTCO: 0
  });

  return {
    id: "scheffler_lpg",
    // Less unshaded room than the dishes need: a site visit must confirm
    conditional: spaceShortfall > 0,
    requiresInduction: false,
    capex: Math.round(capex),
    costPerMeal: econ.costPerMeal,
    paybackYears: econ.paybackYears,
    tco30: Math.round(econ.tco30),
    annualSavings: Math.round(econ.annualSavings),
    co2SavedPerYear: Math.round(baseline.annualCO2 * solarFraction),
    solarFraction: Math.round(solarFraction * 100),
    details: {
      dishes,
      spaceRequired,
      spaceShortfall,
      annualBackupFuel: Math.round(econ.annualBackupFuel),
      annualOpex: Math.round(annualOpex)
    }
  };
}

// --- Solutions 2 and 3: solar PV + induction hobs, or solar PV + built-in e-cookers ---
// Each covers the chosen share of the cooking energy:
// coverage 100%: PV + battery, no gas; array sized for the least sunny month.
// coverage < 100%: PV + battery with LPG for the rest; array sized on the annual average.
// The panels and battery are sized on the electricity, i.e. the heat ÷ the appliance's efficiency.

function calculatePV(inp, demand, baseline, curr, coveragePercent = inp.pvCoverage, appliance = "induction") {
  const A = ASSUMPTIONS;
  const ec = appliance === "ecooker";
  const coverage = coveragePercent / 100;
  const full = coverage >= 1;
  const kwh = demand.dailyEnergyKWh / (ec ? A.ECOOKER_EFFICIENCY : A.INDUCTION_POT_EFFICIENCY);
  const sizingIrradiance = full ? inp.irradiance.worst : inp.irradiance.annual;

  const pvKW = Math.ceil(kwh * coverage / (sizingIrradiance * A.PV_DERATE));
  const batteryKWh = Math.ceil(kwh * coverage * A.PV_BATTERY_STORAGE_SHARE);
  const inverterKW = Math.ceil(pvKW * A.INVERTER_OVERSIZE);
  // Panels can also go on roofs, so too little unshaded ground only flags the option
  const pvSpaceRequired = Math.round(pvKW * A.PV_GROUND_M2_PER_KW);
  const pvSpaceAvailable = inp.usableSpace + (inp.electricity.solarRoofFree || 0);
  const pvSpaceShortfall = Math.max(0, pvSpaceRequired - pvSpaceAvailable);

  // Hobs: as many as the most demanding meal needs (inductionKitchen), the same rule as the
  // e-cookers, so the two can be compared; never fewer than the old rule of 2 per 200 diners.
  const induction = ec ? null : inductionKitchen(inp);
  const inductionBurners = ec ? 0 : Math.max(A.MIN_INDUCTION_BURNERS, induction.hobs,
    Math.ceil(demand.totalDiners / 200) * A.INDUCTION_BURNERS_PER_200_STUDENTS);
  // Pots: from the pot list (or the older single answer), see inductionKitchen.
  // Built-in e-cookers are their own pots.
  const needNewCookware = ec ? false : induction.needNewPots;
  const cookwareSets = Math.ceil(demand.totalDiners / A.DINERS_PER_COOKWARE_SET);
  const ecooker = ec ? ecookerKitchen(inp) : null;
  const ecookerKES = ec ? convertAmount(ecooker.priceUSD * (1 + A.ECOOKER_VAT), "USD", "KES") : 0;

  // All component prices in KES, converted once below
  const pvCapexKES = pvKW * A.PV_COST_PER_KW_KES;
  const batteryCapexKES = batteryKWh * A.BATTERY_COST_PER_KWH_KES;
  const inverterCapexKES = inverterKW * A.INVERTER_COST_PER_KW_KES;
  const bosKES = (pvCapexKES + batteryCapexKES + inverterCapexKES) * A.BOS_FRACTION;
  const burnersKES = inductionBurners * A.INDUCTION_BURNER_COST_KES;
  const cookwareKES = needNewCookware ? A.INDUCTION_COOKWARE_SET_COST_KES * cookwareSets : 0;
  const inductionKES = burnersKES + cookwareKES;
  const capex = kesToLocal(pvCapexKES + batteryCapexKES + inverterCapexKES + bosKES + inductionKES + ecookerKES, curr);

  // Replacements within the 30-year horizon: battery + inverter at yr 10, 20;
  // burners at yr 6, 12, 18, 24; cookware at yr 15.
  const H = A.HORIZON_YRS;
  const countReplacements = life => Math.ceil(H / life) - 1;
  const replacementsTCO = kesToLocal(
    countReplacements(A.BATTERY_LIFESPAN_YRS) * batteryCapexKES * A.BATTERY_REPLACEMENT_FACTOR +
    countReplacements(A.INVERTER_LIFESPAN_YRS) * inverterCapexKES * A.INVERTER_REPLACEMENT_FACTOR +
    countReplacements(A.INDUCTION_BURNER_LIFESPAN_YRS) * burnersKES * A.INDUCTION_BURNER_REPLACEMENT_FACTOR +
    countReplacements(A.INDUCTION_COOKWARE_LIFESPAN_YRS) * cookwareKES * A.COOKWARE_REPLACEMENT_FACTOR +
    countReplacements(A.ECOOKER_LIFESPAN_YRS) * ecookerKES * A.ECOOKER_REPLACEMENT_FACTOR,
    curr);

  const solarFraction = coverage;
  const annualOpex = kesToLocal((pvCapexKES + batteryCapexKES + inverterCapexKES + bosKES) * A.PV_OPEX_SHARE, curr);
  const econ = economics({
    capex, annualOpex, solarFraction,
    annualFuelCost: baseline.annualFuelCost,
    annualMeals: demand.annualMeals,
    annualizedCapex: (capex + replacementsTCO) / A.PV_LIFESPAN_YRS,
    replacementsTCO
  });

  return {
    id: ec ? "pv_ecooker" : "pv",
    key: (ec ? "pvec_" : "pv_") + coveragePercent, // one PV row per compared coverage
    // picks the name, description and tips
    variant: ec ? (full ? "ecooker_battery" : "ecooker_lpg") : (full ? "pv_battery" : "pv_lpg"),
    appliance,
    coverage: coveragePercent,
    conditional: false, // panels can go on roofs: a shortfall is shown as a note only
    requiresInduction: !ec,
    electric: true,
    needNewCookware,
    capex: Math.round(capex),
    costPerMeal: econ.costPerMeal,
    paybackYears: econ.paybackYears,
    tco30: Math.round(econ.tco30),
    annualSavings: Math.round(econ.annualSavings),
    co2SavedPerYear: Math.round(baseline.annualCO2 * solarFraction),
    solarFraction: Math.round(solarFraction * 100),
    details: {
      pvSizeKW: pvKW,
      spaceRequired: pvSpaceRequired,
      spaceShortfall: pvSpaceShortfall,
      batteryKWh,
      inverterKW,
      inductionBurners,
      inductionCapex: Math.round(kesToLocal(inductionKES, curr)),
      dailyKWh: Math.round(kwh * 10) / 10, // electricity on an average school day
      ecookers: ecooker && ecooker.sizes.map(s => ({ litres: s.litres, kw: s.kw, count: s.count })),
      ecookerCapex: Math.round(kesToLocal(ecookerKES, curr)),
      annualBackupFuel: Math.round(econ.annualBackupFuel),
      annualOpex: Math.round(annualOpex)
    }
  };
}

// --- Opportunity cost: what the PV budget could buy instead (only when Scheffler is possible) ---
// (for both electric solutions: induction hobs and built-in e-cookers)

function addOpportunityCost(solutions, curr) {
  const scheffler = solutions.find(s => s.id === "scheffler_lpg");
  if (!scheffler) return;
  const generalPVCostPerKW = kesToLocal(ASSUMPTIONS.PV_COST_PER_KW_KES * (1 + ASSUMPTIONS.BOS_FRACTION), curr);
  for (const s of solutions) {
    if (!s.electric) continue;
    const remaining = s.capex - scheffler.capex;
    const altPVSizeKW = remaining > 0 ? Math.floor(remaining / generalPVCostPerKW) : 0;
    const altPVCost = altPVSizeKW * generalPVCostPerKW;
    s.opportunityCost = {
      schefflerCapex: scheffler.capex,
      altPVSizeKW,
      altPVCost: Math.round(altPVCost),
      leftover: Math.round(Math.max(0, remaining - altPVCost))
    };
  }
}

// --- Backup values: whatever the school left blank is filled from ASSUMPTIONS ---
// Returns the list of what was assumed, for the results page: [{ key, args }]

function fillBackupValues(inp, raw) {
  const A = ASSUMPTIONS;
  const assumed = [];
  const blank = v => v === "" || v === null || v === undefined;
  const local = COUNTRY_CURRENCY[inp.country];
  const priceIn = perUnitLocal => convertAmount(perUnitLocal, local, inp.currency);
  const round = (v, d = 0) => Math.round(v * Math.pow(10, d)) / Math.pow(10, d);

  if (blank(raw.staffCount)) assumed.push({ key: "staff", args: [inp.staffCount, Math.round(A.STAFF_DEFAULT_FRACTION * 100)] });
  const typeDefaults = SCHOOL_TYPE_DEFAULTS[inp.schoolType];
  if (inp.schoolType !== "boarding" && inp.attendanceRate === typeDefaults.attendanceRate) assumed.push({ key: "attendance", args: [inp.attendanceRate] });
  if (inp.schoolType === "mixed" && inp.boardingShare === A.DEFAULT_BOARDING_SHARE) assumed.push({ key: "boardingShare", args: [inp.boardingShare] });
  const timesMissing = inp.meals.filter(m => !(raw.mealTimes && raw.mealTimes[m]));
  if (timesMissing.length > 0) assumed.push({ key: "mealTimes", args: [timesMissing] });
  if (inp.weeksFromCalendar) assumed.push({ key: "calendar", args: [inp.calendar.sessionDays, inp.country] });

  // Menu: the usual school menu for a kind of meal with no dishes chosen
  const plan = checkDishPlan(inp);
  for (const g of ["main", "light"]) {
    if (!plan[g] || inp[g + "Foods"].length > 0) continue;
    const foods = A.DEFAULT_MENU[g];
    const times = evenSplit(plan[g].needed, foods.length);
    const percent = evenSplit(100, foods.length);
    inp[g + "Foods"] = foods.slice();
    inp[g + "FoodTimes"] = Object.fromEntries(foods.map((f, i) => [f, times[i]]));
    inp[g + "FoodPercent"] = Object.fromEntries(foods.map((f, i) => [f, percent[i]]));
    assumed.push({ key: "menu_" + g, args: [foods] });
  }
  inp.foods = [...new Set([...inp.mainFoods, ...inp.lightFoods])];

  if (raw.shadedAny !== "yes" && raw.shadedAny !== "no" && !raw.shading) assumed.push({ key: "shade", args: [] });

  const e = inp.electricity;
  if ((e.gridConnected === "yes" || inp.fuelTypes.includes("electric")) && e.priceIsDefault && e.pricePerKWh > 0) {
    assumed.push({ key: "gridPrice", args: [round(e.pricePerKWh, 2), inp.currency] });
  }
  const unanswered = ["solarInstalled", "batteryInstalled", "generatorInstalled"].filter(k => e[k] === null);
  if (unanswered.length > 0) assumed.push({ key: "noEquipment", args: [unanswered] });
  if (e.generatorInstalled === "yes" && e.generatorLitres === null && e.generatorFuelCost > 0) {
    const perLitre = priceIn(A.DIESEL_PRICE_PER_L[inp.country]);
    e.generatorLitres = round(e.generatorFuelCost / perLitre);
    e.generatorCO2PerMonth = Math.round(e.generatorLitres * A.DIESEL_CO2_KG_PER_L);
    assumed.push({ key: "generatorLitres", args: [e.generatorLitres, round(perLitre, 2), inp.currency] });
  }

  // Fuel amounts: the spend on a fuel ÷ a typical price, when the amount is blank
  const spend = fuelSpendShares(inp);
  const prices = A.FUEL_PRICE_PER_KG[inp.country] || A.FUEL_PRICE_PER_KG.kenya;
  let estimated = false;
  for (const f of ["lpg", "firewood", "charcoal"]) {
    if (!inp.fuelTypes.includes(f) || !(spend[f] > 0)) continue;
    const perKg = priceIn(prices[f]);
    if (f === "lpg" && !(inp.lpgCylinders > 0)) {
      inp.lpgCylinders = spend.lpg / perKg / inp.lpgCylinderKg;
      assumed.push({ key: "fuelAmount_lpg", args: [round(inp.lpgCylinders, 1), inp.lpgCylinderKg, round(perKg * inp.lpgCylinderKg), inp.currency] });
      estimated = true;
    }
    if (f !== "lpg" && !(inp[f + "Kg"] > 0)) {
      inp[f + "Kg"] = spend[f] / perKg;
      assumed.push({ key: "fuelAmount_" + f, args: [round(inp[f + "Kg"]), round(perKg, 2), inp.currency] });
      estimated = true;
    }
  }
  inp.fuelAmountsEstimated = estimated;

  if (inp.pots.length === 0 && !POT_MATERIALS_INDUCTION_OK.includes(inp.potMaterial)) assumed.push({ key: "pots", args: [] });
  return assumed;
}

// The inputs exactly as calculateResults sees them (normalized, backup values filled in)
function normalizeInputsForTest(raw) {
  const inp = normalizeInputs(raw);
  fillBackupValues(inp, raw);
  return inp;
}

// --- Main entry point ---

function calculateResults(rawInputs) {
  const A = ASSUMPTIONS;
  const inp = normalizeInputs(rawInputs);
  const assumed = fillBackupValues(inp, rawInputs);
  const curr = currencyFor(inp.currency);
  const demand = calculateDemand(inp);
  inp.baseEnergyMJ = demand.baseEnergyMJ; // the kitchen sizing and the hourly load use the same heat
  const kitchen = inductionKitchen(inp);
  const load = hourlyLoad(inp, kitchen);
  const ecooker = ecookerKitchen(inp);
  const ecookerLoad = hourlyLoad(inp, ecooker);
  const other = otherLoad(inp); // the school's other electricity use, when given

  const annualFuelCost = inp.monthlyFuelCost * demand.schoolMonths;
  const baseline = {
    annualFuelCost,
    ...(co2 => ({ annualCO2: co2.annual, co2Missing: co2.missing }))(calculateBaselineCO2(inp, demand.schoolMonths))
  };

  // Too little sun removes only the Scheffler dish, which uses the direct sun alone. Solar panels
  // work wherever there is daylight (Germany has about 3 kWh/m2 a day) and are sized on the sun
  // there is, so they are always shown (World Bank 2020, Global Photovoltaic Power Potential).
  const lowSun = inp.ghi < A.GHI_KNOCKOUT;
  const schefflerKnockout = lowSun || inp.usableSpace < A.SCHEFFLER_MIN_SPACE_M2;

  const solutions = [];
  if (!schefflerKnockout) solutions.push(calculateScheffler(inp, demand, baseline, curr));
  for (const appliance of ["induction", "ecooker"]) {
    for (const c of inp.pvCoverages) solutions.push(calculatePV(inp, demand, baseline, curr, c, appliance));
  }
  const ghiKnockout = solutions.length === 0;
  solutions.sort((a, b) => a.costPerMeal - b.costPerMeal);
  addOpportunityCost(solutions, curr);
  // Economical = pays back within the assessment horizon
  const anyPayback = solutions.some(s => s.paybackYears !== NO_PAYBACK && s.paybackYears <= A.HORIZON_YRS);

  return {
    inputs: inp,
    totalDiners: demand.totalDiners,
    dailyEnergyTotal: Math.round(demand.dailyEnergyTotal),
    annualMeals: demand.annualMeals,
    annualEnergy: Math.round(demand.annualEnergy),
    energyPerDinerMJ: Math.round(demand.energyPerDinerMJ * 100) / 100,
    energySource: demand.energySource,
    assumed, // backup values used where the school left an answer blank
    currentCostPerMeal: demand.annualMeals > 0 ? annualFuelCost / demand.annualMeals : 0,
    annualFuelCost: Math.round(annualFuelCost),
    monthlySchoolMonths: demand.schoolMonths,
    baselineTCO30: Math.round(sumFuelOverHorizon(annualFuelCost)),
    annualCO2Baseline: Math.round(baseline.annualCO2),
    co2Missing: baseline.co2Missing, // fuels whose CO2 could not be counted (no amount entered)
    ghiKnockout,
    schefflerLowSun: lowSun,
    schefflerKnockout,
    solutions,
    noneEconomical: solutions.length > 0 && !anyPayback,
    ghi: inp.ghi,
    irradiance: inp.irradiance,
    currency: curr,
    electricity: inp.electricity,
    kitchen, // pots and 8 kW hobs for induction
    ecooker, // built-in e-cookers (pots with their own element)
    hourly: { annualKWh: Math.round(load.annualKWh), peakKW: Math.round(load.peakKW * 10) / 10, schoolDays: load.schoolDays },
    otherUse: other && { annualKWh: Math.round(other.annualKWh), peakKW: Math.round(other.peakKW * 10) / 10, source: other.source, detail: other.detail },
    hourlyEcooker: { annualKWh: Math.round(ecookerLoad.annualKWh), peakKW: Math.round(ecookerLoad.peakKW * 10) / 10, schoolDays: ecookerLoad.schoolDays }
  };
}
