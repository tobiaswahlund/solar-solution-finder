// ============================================================
// REFERENCE DATA — foods, currencies, meals, fuels, vendors
// Solar irradiation per county/region: src/data/irradiance.js
// ============================================================

// Energy per serving of each dish, relative to the others (rice = 0.85 keeps the old scale).
// From a whole-school cooking test in one Kenyan school kitchen: firewood per dish cooked for
// about 427 people (MECS/ECOCA 2025, p.10): beans 12.8 kg, ugali 12.3, ndengu 13.0,
// porridge 10.9, rice 9.6, vegetables + beef 9.3, cabbage/sukuma 4.6, mid-morning (tea) 9.4.
// Factor = kg ÷ 9.626 × 0.85. Eggs, cassava and potatoes: electricity per person against rice in
// Kenyan homes (MECS 2023, In-depth Exploration of Cooking Entirely with Electricity in Kenya,
// table 16 p.36: rice 1.5 MJ, potatoes 1.3, sweet potatoes/tubers 1.0, boiled eggs 0.8), × 0.85 / 1.5.
// Cassava is in the tubers row. Bread (chapati): no measurement found, estimate.
// groups: the kinds of meal a dish is served at (main = lunch and supper, light = breakfast and teas).
const FOOD_ENERGY = {
  ugali: { intensity: 1.09, category: "high", groups: ["main"] },
  beans: { intensity: 1.13, category: "high", groups: ["main"] },
  makande: { intensity: 1.15, category: "high", groups: ["main"] }, //  maize + beans: like ndengu (13.0 kg)
  rice: { intensity: 0.85, category: "medium", groups: ["main"] },
  greens: { intensity: 0.41, category: "low", groups: ["main"] },
  stew: { intensity: 0.82, category: "medium", groups: ["main"] },
  porridge: { intensity: 0.96, category: "medium", groups: ["light"] },
  tea: { intensity: 0.83, category: "medium", groups: ["light"] }, //  the "mid breakfast" meal in the test
  bread: { intensity: 0.7, category: "medium", groups: ["light"] },
  eggs: { intensity: 0.45, category: "low", groups: ["light"] },
  cassava: { intensity: 0.57, category: "medium", groups: ["main", "light"] },
  potatoes: { intensity: 0.74, category: "medium", groups: ["main"] }
};

// ---- Currencies ----
// All equipment prices in ASSUMPTIONS are in KES; country prices (gas, wood, grid) are in
// the country's own currency. Everything is converted to the currency the school picks.
const COUNTRY_CURRENCY = { kenya: "KES", tanzania: "TZS" };
const CURRENCIES = ["KES", "TZS", "USD", "EUR", "SEK"];

function daysOld(isoDate, today = new Date()) {
  const d = new Date(isoDate);
  return Number.isFinite(d.getTime()) ? Math.floor((today - d) / 86400000) : Infinity;
}

// Rates per USD: the monthly live values when they are complete, otherwise the built-in ones
function fxInfo() {
  const fx = typeof LIVE_DATA !== "undefined" && LIVE_DATA.fx;
  const ok = fx && fx.ok && CURRENCIES.every(c => Number(fx.perUSD && fx.perUSD[c]) > 0);
  return ok
    ? { perUSD: fx.perUSD, source: fx.source, url: fx.url, date: fx.date, live: true,
        stale: daysOld(fx.date) > ASSUMPTIONS.LIVE_DATA_MAX_AGE_DAYS }
    : { perUSD: ASSUMPTIONS.FX_PER_USD, source: "", url: "", date: "", live: false, stale: false };
}

// { code, symbol, rate (units per USD), fromKES }
function currencyFor(code) {
  const c = CURRENCIES.includes(code) ? code : "KES";
  const perUSD = fxInfo().perUSD;
  return { code: c, symbol: c, rate: perUSD[c], fromKES: perUSD[c] / perUSD.KES };
}

// Amount in one currency → another
function convertAmount(amount, fromCode, toCode) {
  if (fromCode === toCode) return amount;
  return amount * currencyFor(toCode).rate / currencyFor(fromCode).rate;
}

// Default grid price for a country, in the country's currency, with its source
function electricityDefault(country) {
  const e = typeof LIVE_DATA !== "undefined" && LIVE_DATA.electricity && LIVE_DATA.electricity[country];
  const local = COUNTRY_CURRENCY[country] || "KES";
  if (e && e.ok && Number(e.pricePerKWh) > 0) {
    const price = e.currency && e.currency !== local ? convertAmount(e.pricePerKWh, e.currency, local) : Number(e.pricePerKWh);
    // Only prices that change monthly (Kenya's pass-through charges) can go stale
    return { price, source: e.source, url: e.url, date: e.date, period: e.period, auto: !!e.auto,
      stale: !!e.monthly && daysOld(e.date) > ASSUMPTIONS.LIVE_DATA_MAX_AGE_DAYS };
  }
  // No default (Tanzania): the school enters its own price
  const fallback = ASSUMPTIONS.ELECTRICITY_PRICE_PER_KWH[country];
  return { price: fallback > 0 ? fallback : null, source: "", url: "", date: "", period: "", auto: false, stale: false };
}

// Meals in serving order, with default cooking times (hours, 24 h clock):
// start = cooking begins, end = food ready. The school can change them.
const MEAL_TIMES = {
  breakfast: { start: 5, end: 6.5, main: false },
  morningTea: { start: 9, end: 10, main: false },
  lunch: { start: 10, end: 12.5, main: true },
  afternoonTea: { start: 14.5, end: 15.5, main: false },
  dinner: { start: 15.5, end: 18, main: true }
};

const FUELS = ["lpg", "firewood", "charcoal", "electric"];
const POT_MATERIALS_INDUCTION_OK = ["stainless_steel", "cast_iron"]; // the older single answer
// Pot list: which materials work on induction (a magnet sticks to the bottom)
const POT_MATERIALS = {
  aluminum: { induction: false },
  stainless_magnetic: { induction: true },
  stainless_nonmagnetic: { induction: false },
  cast_iron: { induction: true },
  enamel_steel: { induction: true },
  other: { induction: false }
};

// National school calendars (2026), used for the school weeks and the hourly load.
// Days from the first to the last day of each term count, minus the mid-term breaks.
// Boarders go home during mid-term breaks. Sources: docs/data-sources.md (School calendars).
const SCHOOL_CALENDAR_YEAR = 2026; // not a leap year, as SAM expects 8,760 hours
const SCHOOL_CALENDAR = {
  // Ministry of Education circular for 2026 (The Star, 13 Oct 2025)
  kenya: {
    terms: [["01-05", "04-02"], ["04-27", "07-31"], ["08-24", "10-23"]],
    breaks: [["02-25", "03-01"], ["06-24", "06-28"]]
  },
  // Ministry of Education circular for 2026 as planned (pre-primary, primary, Forms I-IV)
  tanzania: {
    terms: [["01-13", "06-05"], ["07-06", "12-04"]],
    breaks: [["03-27", "04-08"], ["09-04", "09-14"]]
  }
};
const SCHOOL_TYPE_DEFAULTS = {
  // Days per week follow the school type: boarders eat 7 days, day students 5
  boarding: { attendanceRate: 100, daysPerWeek: 7 },
  day: { attendanceRate: 85, daysPerWeek: 5 },
  // Mixed: boarders always eat (100%), attendanceRate applies to day students
  mixed: { attendanceRate: 85, daysPerWeek: 7, boardingShare: ASSUMPTIONS.DEFAULT_BOARDING_SHARE }
};

// Vendors shown on the results page, only for solutions that are still in the results.
const VENDORS = [
  {
    name: "Thermofield Industrial",
    solutions: ["scheffler_lpg"],
    what: "Scheffler parabolic dishes · Nairobi, Kenya",
    phone: "+254 (0)721 727 830",
    tel: "+254721727830",
    email: "info@thermofield.co.ke",
    web: "thermofield.co.ke"
  }
];
