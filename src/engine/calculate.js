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

function normalizeInputs(raw) {
  const A = ASSUMPTIONS;
  const country = CURRENCY[raw.country] ? raw.country : "kenya";
  const schoolType = SCHOOL_TYPE_DEFAULTS[raw.schoolType] ? raw.schoolType : "boarding";
  const defaults = SCHOOL_TYPE_DEFAULTS[schoolType];
  const studentCount = Math.max(0, Math.round(toNumber(raw.studentCount, 0)));
  const staffRaw = toNumber(raw.staffCount, null);
  const staffCount = staffRaw === null
    ? Math.round(studentCount * A.STAFF_DEFAULT_FRACTION)
    : Math.max(0, Math.round(staffRaw));

  let fuelTypes = Array.isArray(raw.fuelTypes) ? raw.fuelTypes.filter(f => FUELS.includes(f)) : [];
  if (fuelTypes.length === 0) {
    if (raw.fuelType === "mixed") fuelTypes = ["lpg", "firewood"];
    else if (FUELS.includes(raw.fuelType)) fuelTypes = [raw.fuelType];
    else fuelTypes = ["lpg"];
  }
  fuelTypes = [...new Set(fuelTypes)];

  const regionGhi = REGION_GHI[country][raw.region];
  return {
    ...raw,
    country,
    region: raw.region || "",
    ghi: toNumber(raw.ghi, regionGhi !== undefined ? regionGhi : REGION_GHI[country].Other),
    schoolType,
    studentCount,
    staffCount,
    attendanceRate: positiveOr(raw.attendanceRate, defaults.attendanceRate, 100),
    meals: Object.keys(MEAL_TIMES).filter(m => (raw.meals || []).includes(m)),
    foods: (raw.foods || []).filter(f => FOOD_ENERGY[f]),
    daysPerWeek: positiveOr(raw.daysPerWeek, defaults.daysPerWeek, 7),
    schoolWeeks: positiveOr(raw.schoolWeeks, A.DEFAULT_SCHOOL_WEEKS, 52),
    availableSpace: Math.max(0, toNumber(raw.availableSpace, 0)),
    shading: ["yes", "partial", "no"].includes(raw.shading) ? raw.shading : "partial",
    monthlyFuelCost: Math.max(0, toNumber(raw.monthlyFuelCost, 0)),
    fuelTypes,
    fuelType: fuelTypes.length > 1 ? "mixed" : fuelTypes[0],
    lpgCylinders: fuelTypes.includes("lpg") ? Math.max(0, toNumber(raw.lpgCylinders, 0)) : 0,
    biomassKg: fuelTypes.some(f => f === "firewood" || f === "charcoal") ? Math.max(0, toNumber(raw.biomassKg, 0)) : 0,
    potMaterial: raw.potMaterial || "aluminum",
    electricalNeeds: raw.electricalNeeds || "some"
  };
}

// --- Demand ---

function calculateDemand(inp) {
  const A = ASSUMPTIONS;
  const totalDiners = Math.round((inp.studentCount + inp.staffCount) * (inp.attendanceRate / 100));

  // Average energy multiplier of the foods cooked
  const energyMultiplier = inp.foods.length > 0
    ? inp.foods.reduce((sum, f) => sum + FOOD_ENERGY[f].intensity, 0) / inp.foods.length
    : 1.0;

  // Each main meal = 50% of the lunch+supper baseline, each light meal = 10%
  let mealScaleFactor = inp.meals.reduce(
    (sum, m) => sum + (MEAL_TIMES[m].main ? A.MAIN_MEAL_SCALE : A.LIGHT_MEAL_SCALE), 0);
  if (mealScaleFactor === 0) mealScaleFactor = 1;

  const dailyEnergyTotal = totalDiners * A.USEFUL_ENERGY_PER_STUDENT_PER_DAY_MJ * mealScaleFactor * energyMultiplier;
  const schoolDaysPerYear = inp.daysPerWeek * inp.schoolWeeks;
  return {
    totalDiners,
    dailyEnergyTotal, // MJ useful heat per day
    dailyEnergyKWh: dailyEnergyTotal / 3.6,
    schoolDaysPerYear,
    schoolMonths: inp.schoolWeeks * 7 / 30, // ~8.87 for 38 weeks
    annualMeals: totalDiners * inp.meals.length * schoolDaysPerYear,
    annualEnergy: dailyEnergyTotal * schoolDaysPerYear
  };
}

// --- Baseline CO2: each fuel gets an equal share of the spend unless a quantity was entered ---

function calculateBaselineCO2(inp, schoolMonths) {
  const A = ASSUMPTIONS;
  const c = inp.country;
  const spendShare = inp.monthlyFuelCost / inp.fuelTypes.length;
  const biomassFuels = inp.fuelTypes.filter(f => f === "firewood" || f === "charcoal");
  let monthlyCO2 = 0;

  if (inp.fuelTypes.includes("lpg")) {
    const lpgPricePerKg = A.LPG_CYLINDER_PRICE[c] / A.LPG_CYLINDER_KG;
    const lpgKg = inp.lpgCylinders > 0 ? inp.lpgCylinders * A.LPG_CYLINDER_KG : spendShare / lpgPricePerKg;
    monthlyCO2 += lpgKg * A.LPG_CO2_KG_PER_KG;
  }
  if (biomassFuels.length > 0) {
    const biomassKg = inp.biomassKg > 0
      ? inp.biomassKg
      : spendShare * biomassFuels.length / A.BIOMASS_PRICE_PER_KG[c];
    monthlyCO2 += biomassKg * A.BIOMASS_CO2_KG_PER_KG;
  }
  if (inp.fuelTypes.includes("electric")) {
    monthlyCO2 += spendShare / A.ELECTRICITY_PRICE_PER_KWH[c] * A.GRID_CO2_KG_PER_KWH;
  }
  return monthlyCO2 * schoolMonths;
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
  const spaceShortfall = Math.max(0, spaceRequired - inp.availableSpace);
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
    // Partial shade, or less room than the dishes need, needs a site visit to confirm.
    conditional: inp.shading === "partial" || spaceShortfall > 0,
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

// --- Solutions 2 & 3: solar PV + induction (with big battery, or with LPG backup) ---

function calculatePV(variant, inp, demand, baseline, curr) {
  const A = ASSUMPTIONS;
  const isBattery = variant === "pv_battery";
  const kwh = demand.dailyEnergyKWh;

  const pvShare = isBattery ? 1 : A.PV_LPG_PV_SHARE;
  const pvKW = Math.ceil(kwh * pvShare / (inp.ghi * A.PV_DERATE));
  const batteryKWh = Math.ceil(kwh * (isBattery ? A.PV_BATTERY_STORAGE_SHARE : A.PV_LPG_STORAGE_SHARE));
  const inverterKW = Math.ceil(pvKW * A.INVERTER_OVERSIZE);

  const inductionBurners = Math.max(A.MIN_INDUCTION_BURNERS,
    Math.ceil(demand.totalDiners / 200) * A.INDUCTION_BURNERS_PER_200_STUDENTS);
  const needNewCookware = !POT_MATERIALS_INDUCTION_OK.includes(inp.potMaterial);
  const cookwareSets = Math.ceil(demand.totalDiners / A.DINERS_PER_COOKWARE_SET);

  // All component prices in KES, converted once below
  const pvCapexKES = pvKW * A.PV_COST_PER_KW_KES;
  const batteryCapexKES = batteryKWh * A.BATTERY_COST_PER_KWH_KES;
  const inverterCapexKES = inverterKW * A.INVERTER_COST_PER_KW_KES;
  const bosKES = (pvCapexKES + batteryCapexKES + inverterCapexKES) * A.BOS_FRACTION;
  const burnersKES = inductionBurners * A.INDUCTION_BURNER_COST_KES;
  const cookwareKES = needNewCookware ? A.INDUCTION_COOKWARE_SET_COST_KES * cookwareSets : 0;
  const inductionKES = burnersKES + cookwareKES;
  const capex = kesToLocal(pvCapexKES + batteryCapexKES + inverterCapexKES + bosKES + inductionKES, curr);

  // Replacements within the 30-year horizon: battery + inverter at yr 10, 20;
  // burners at yr 6, 12, 18, 24; cookware at yr 15.
  const H = A.HORIZON_YRS;
  const countReplacements = life => Math.ceil(H / life) - 1;
  const replacementsTCO = kesToLocal(
    countReplacements(A.BATTERY_LIFESPAN_YRS) * batteryCapexKES * A.BATTERY_REPLACEMENT_FACTOR +
    countReplacements(A.INVERTER_LIFESPAN_YRS) * inverterCapexKES * A.INVERTER_REPLACEMENT_FACTOR +
    countReplacements(A.INDUCTION_BURNER_LIFESPAN_YRS) * burnersKES * A.INDUCTION_BURNER_REPLACEMENT_FACTOR +
    countReplacements(A.INDUCTION_COOKWARE_LIFESPAN_YRS) * cookwareKES * A.COOKWARE_REPLACEMENT_FACTOR,
    curr);

  let solarFraction;
  if (isBattery) {
    solarFraction = A.PV_BATTERY_SOLAR_FRACTION;
  } else {
    // No big battery: only meals served while the sun is up are mostly solar
    const daytimeMeals = inp.meals.filter(m => MEAL_TIMES[m].solarCompatible).length;
    solarFraction = Math.min(A.PV_LPG_MAX_SOLAR_FRACTION,
      daytimeMeals / Math.max(1, inp.meals.length) * A.PV_LPG_DAYTIME_FACTOR);
  }

  const annualOpex = kesToLocal(pvKW * A.PV_OPEX_PER_KW_KES + (isBattery ? A.PV_BATTERY_OPEX_FIXED_KES : A.PV_LPG_OPEX_FIXED_KES), curr);
  const econ = economics({
    capex, annualOpex, solarFraction,
    annualFuelCost: baseline.annualFuelCost,
    annualMeals: demand.annualMeals,
    annualizedCapex: (capex + replacementsTCO) / A.PV_LIFESPAN_YRS,
    replacementsTCO
  });

  return {
    id: variant,
    conditional: false,
    requiresInduction: true,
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
      batteryKWh,
      inverterKW,
      inductionBurners,
      inductionCapex: Math.round(kesToLocal(inductionKES, curr)),
      annualBackupFuel: Math.round(econ.annualBackupFuel),
      annualOpex: Math.round(annualOpex)
    }
  };
}

// --- Opportunity cost: what the PV budget could buy instead (only when Scheffler is possible) ---

function addOpportunityCost(solutions, curr) {
  const scheffler = solutions.find(s => s.id === "scheffler_lpg");
  if (!scheffler) return;
  const generalPVCostPerKW = kesToLocal(ASSUMPTIONS.PV_COST_PER_KW_KES * (1 + ASSUMPTIONS.BOS_FRACTION), curr);
  for (const s of solutions) {
    if (!s.requiresInduction) continue;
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

// --- Main entry point ---

function calculateResults(rawInputs) {
  const A = ASSUMPTIONS;
  const inp = normalizeInputs(rawInputs);
  const curr = CURRENCY[inp.country];
  const demand = calculateDemand(inp);

  const annualFuelCost = inp.monthlyFuelCost * demand.schoolMonths;
  const baseline = {
    annualFuelCost,
    annualCO2: calculateBaselineCO2(inp, demand.schoolMonths)
  };

  const ghiKnockout = inp.ghi < A.GHI_KNOCKOUT;
  const schefflerKnockout = inp.availableSpace < A.SCHEFFLER_MIN_SPACE_M2 || inp.shading === "no";

  const solutions = [];
  if (!ghiKnockout) {
    if (!schefflerKnockout) solutions.push(calculateScheffler(inp, demand, baseline, curr));
    solutions.push(calculatePV("pv_battery", inp, demand, baseline, curr));
    solutions.push(calculatePV("pv_lpg", inp, demand, baseline, curr));
  }
  solutions.sort((a, b) => a.costPerMeal - b.costPerMeal);
  addOpportunityCost(solutions, curr);

  return {
    inputs: inp,
    totalDiners: demand.totalDiners,
    dailyEnergyTotal: Math.round(demand.dailyEnergyTotal),
    annualMeals: demand.annualMeals,
    annualEnergy: Math.round(demand.annualEnergy),
    currentCostPerMeal: demand.annualMeals > 0 ? annualFuelCost / demand.annualMeals : 0,
    annualFuelCost: Math.round(annualFuelCost),
    monthlySchoolMonths: demand.schoolMonths,
    baselineTCO30: Math.round(sumFuelOverHorizon(annualFuelCost)),
    annualCO2Baseline: Math.round(baseline.annualCO2),
    ghiKnockout,
    schefflerKnockout,
    solutions,
    ghi: inp.ghi,
    currency: curr,
    electricalNeeds: inp.electricalNeeds
  };
}
