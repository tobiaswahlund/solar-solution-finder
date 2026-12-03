// HOURLY COOKING LOAD — induction kitchen sizing and a year of hourly energy use for SAM.
//
// 1. Pots: induction-compatible litres the school has vs 0.5 L per person at the biggest meal;
//    the shortfall is bought as 100 L pots.
// 2. Heat per meal: the school's own fuel (or 3.0 MJ a person-day when amounts are missing),
//    shared between meals by the meal and dish factors.
// 3. Hobs: the most demanding meal (most people, most energy-hungry dish of that meal) must be
//    cooked within the school's cooking window on 8 kW hobs at 85% efficiency.
// 4. Year: the national school calendar (country) and the school type decide who eats on which
//    day; dishes are drawn at random so each week matches how often the school serves them.
//    Each meal is cooked at full hob power and finishes at the end of its cooking window.
// SAM reads 8,760 hourly values from 1 January 00:00 to 31 December 23:00 (no leap day).

const HOURS_PER_YEAR = 8760;

function calendarDate(i) {
  return new Date(Date.UTC(SCHOOL_CALENDAR_YEAR, 0, 1 + i));
}
function dayIndex(mmdd) {
  const [m, d] = mmdd.split("-").map(Number);
  return Math.round((Date.UTC(SCHOOL_CALENDAR_YEAR, m - 1, d) - Date.UTC(SCHOOL_CALENDAR_YEAR, 0, 1)) / 86400000);
}
function isWeekday(i) {
  const wd = calendarDate(i).getUTCDay();
  return wd >= 1 && wd <= 5;
}

// 365 booleans: is school in session that day (terms minus mid-term breaks)?
function schoolDays(country) {
  const cal = SCHOOL_CALENDAR[country] || SCHOOL_CALENDAR.kenya;
  const days = new Array(365).fill(false);
  for (const [a, b] of cal.terms) for (let i = dayIndex(a); i <= dayIndex(b); i++) days[i] = true;
  for (const [a, b] of cal.breaks) for (let i = dayIndex(a); i <= dayIndex(b); i++) days[i] = false;
  return days;
}

function calendarSummary(country) {
  const days = schoolDays(country);
  const sessionDays = days.filter(Boolean).length;
  const sessionWeekdays = days.filter((on, i) => on && isWeekday(i)).length;
  return { sessionDays, sessionWeekdays, weeks: Math.round(sessionDays / 7 * 10) / 10 };
}

// Deterministic random numbers, so the same answers give the same file
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// n slots shared by weight, largest remainder first
function shareSlots(weights, n) {
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0 || n <= 0) return weights.map(() => 0);
  const exact = weights.map(w => w / total * n);
  const out = exact.map(Math.floor);
  let left = n - out.reduce((s, v) => s + v, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i]).sort((x, y) => y[0] - x[0]);
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++;
  return out;
}

function mealScale(m) {
  return MEAL_TIMES[m].main ? ASSUMPTIONS.MAIN_MEAL_SCALE : ASSUMPTIONS.LIGHT_MEAL_SCALE;
}
function groupOf(m) {
  return MEAL_TIMES[m].main ? "main" : "light";
}
// Electricity (kWh) to cook one meal for `diners` people with a dish of this energy intensity
function mealKWh(inp, m, diners, intensity) {
  const A = ASSUMPTIONS;
  const base = inp.baseEnergyMJ > 0 ? inp.baseEnergyMJ : A.USEFUL_ENERGY_PER_STUDENT_PER_DAY_MJ;
  return diners * base * mealScale(m) * intensity / 3.6 / A.INDUCTION_POT_EFFICIENCY;
}
function dishIntensity(dish) {
  return dish && FOOD_ENERGY[dish] ? FOOD_ENERGY[dish].intensity : 1.0;
}

// Who eats: boarders every day in session, day students on weekdays in session
function eaters(inp) {
  const people = inp.studentCount + inp.staffCount;
  const boarders = people * inp.boardingShare / 100;
  const dayEaters = people * (1 - inp.boardingShare / 100) * inp.attendanceRate / 100;
  return { boarders, dayEaters, weekday: boarders + dayEaters, weekend: inp.schoolType === "day" ? 0 : boarders };
}

// --- Pots and hobs ---

function normalizePots(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map(p => ({
    litres: Math.max(0, toNumber(p && p.litres, 0)),
    material: POT_MATERIALS[p && p.material] ? p.material : "aluminum",
    count: Math.max(0, Math.round(toNumber(p && p.count, 0)))
  })).filter(p => p.litres > 0 && p.count > 0);
}

function inductionKitchen(inp) {
  const A = ASSUMPTIONS;
  const e = eaters(inp);
  const diners = Math.round(e.weekday);
  const litresNeeded = Math.ceil(diners * A.POT_LITRES_PER_DINER);
  const inventory = inp.pots.length > 0;
  const compatible = inp.pots.filter(p => POT_MATERIALS[p.material].induction);
  // Without a pot list, the older single answer decides: magnetic pots are assumed to be enough
  const legacyOk = !inventory && POT_MATERIALS_INDUCTION_OK.includes(inp.potMaterial);
  const compatibleLitres = legacyOk ? litresNeeded : compatible.reduce((s, p) => s + p.litres * p.count, 0);
  const compatibleCount = compatible.reduce((s, p) => s + p.count, 0);

  // The most demanding meal: every weekday diner, the most energy-hungry dish of that kind of meal
  const meals = {};
  let hobs = inp.meals.length > 0 ? 1 : 0, demandingMeal = null;
  for (const m of inp.meals) {
    const foods = inp[groupOf(m) + "Foods"];
    const worst = foods.length ? Math.max(...foods.map(dishIntensity)) : 1.0;
    const kwh = mealKWh(inp, m, diners, worst);
    const t = inp.mealTimes[m];
    const hours = t.end - t.start;
    const need = Math.max(1, Math.ceil(kwh / (A.INDUCTION_HOB_KW * hours) - 1e-9));
    meals[m] = { kwh, start: t.start, end: t.end, hours, hobs: need };
    if (!demandingMeal || need > hobs || (need === hobs && kwh > meals[demandingMeal].kwh)) demandingMeal = m;
    hobs = Math.max(hobs, need);
  }
  // New 100 L pots: enough volume for one meal, and at least one pot on every hob
  let extraPots = Math.ceil(Math.max(0, litresNeeded - compatibleLitres) / A.NEW_POT_LITRES);
  if (!legacyOk && compatibleCount + extraPots < hobs) extraPots = hobs - compatibleCount;
  return {
    diners, litresNeeded, compatibleLitres, compatibleCount, inventory, legacyOk, extraPots,
    extraPotsForVolume: Math.ceil(Math.max(0, litresNeeded - compatibleLitres) / A.NEW_POT_LITRES),
    newPotLitres: A.NEW_POT_LITRES,
    hobs, hobKW: A.INDUCTION_HOB_KW, peakKW: hobs * A.INDUCTION_HOB_KW,
    demandingMeal, meals,
    needNewPots: extraPots > 0
  };
}

// --- A year of hours ---

// Dishes for each serving slot of the year, one week at a time
function yearMenu(inp, days, seed) {
  const rand = seededRandom(seed);
  const menu = {}; // "day|meal" -> dish
  const offset = (calendarDate(0).getUTCDay() + 6) % 7; // days since Monday on 1 January
  const weeks = Math.ceil((365 + offset) / 7);
  for (const group of ["main", "light"]) {
    const groupMeals = inp.meals.filter(m => groupOf(m) === group);
    const foods = inp[group + "Foods"];
    if (groupMeals.length === 0 || foods.length === 0) continue;
    const weights = foods.map(f => (inp.dishShareMode === "percent" ? inp[group + "FoodPercent"] : inp[group + "FoodTimes"])[f] || 0);
    for (let w = 0; w < weeks; w++) {
      const slots = [];
      for (let k = 0; k < 7; k++) {
        const i = w * 7 + k - offset;
        if (i < 0 || i >= 365 || !days[i]) continue;
        if (inp.schoolType === "day" && !isWeekday(i)) continue;
        for (const m of groupMeals) slots.push(i + "|" + m);
      }
      if (slots.length === 0) continue;
      const counts = shareSlots(weights.some(x => x > 0) ? weights : foods.map(() => 1), slots.length);
      const dishes = foods.flatMap((f, j) => new Array(counts[j]).fill(f));
      for (let j = dishes.length - 1; j > 0; j--) { // shuffle
        const r = Math.floor(rand() * (j + 1));
        [dishes[j], dishes[r]] = [dishes[r], dishes[j]];
      }
      slots.forEach((s, j) => { menu[s] = dishes[j]; });
    }
  }
  return menu;
}

function hourlyLoad(inp, kitchen, seed = 1) {
  const A = ASSUMPTIONS;
  const kw = new Array(HOURS_PER_YEAR).fill(0);
  const rows = [];
  const days = schoolDays(inp.country);
  const e = eaters(inp);
  const menu = yearMenu(inp, days, seed);
  const power = kitchen.hobs * A.INDUCTION_HOB_KW;
  for (let i = 0; i < 365; i++) {
    if (!days[i]) continue;
    const diners = isWeekday(i) ? e.weekday : e.weekend;
    if (diners <= 0) continue;
    for (const m of inp.meals) {
      const dish = menu[i + "|" + m] || null;
      const kwh = mealKWh(inp, m, diners, dishIntensity(dish));
      // Full hob power, finishing at the end of the cooking window
      const end = inp.mealTimes[m].end;
      const start = end - kwh / power;
      for (let h = Math.floor(start); h < Math.ceil(end); h++) {
        const overlap = Math.min(end, h + 1) - Math.max(start, h);
        if (overlap > 0 && h >= 0 && h < 24) kw[i * 24 + h] += overlap * power;
      }
      rows.push({ day: i, meal: m, dish, diners: Math.round(diners), kwh, start, end });
    }
  }
  const annualKWh = kw.reduce((s, v) => s + v, 0);
  return { kw, rows, annualKWh, peakKW: Math.max(...kw), schoolDays: days.filter(Boolean).length };
}

function hourText(h) {
  const hh = Math.floor(h + 1e-9), mm = Math.round((h - hh) * 60);
  return String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
}

// One value per line, kW for each hour from 1 January 00:00: the format SAM imports
function samLoadCSV(load) {
  return load.kw.map(v => v.toFixed(3)).join("\n") + "\n";
}

// The meals behind the file, to check it
function mealPlanCSV(load) {
  const lines = ["date,weekday,meal,dish,diners,start,end,kWh"];
  for (const r of load.rows) {
    const d = calendarDate(r.day);
    lines.push([d.toISOString().slice(0, 10), d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
      r.meal, r.dish || "", r.diners, hourText(r.start), hourText(r.end), r.kwh.toFixed(2)].join(","));
  }
  return lines.join("\n") + "\n";
}
