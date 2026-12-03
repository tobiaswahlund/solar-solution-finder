// ============================================================
// REFERENCE DATA — foods, currencies, meals, fuels, vendors
// Solar irradiation per county/region: src/data/irradiance.js
// ============================================================

// Energy intensity multiplier per food, relative to the 3.0 MJ baseline.
// ⚠️ Placeholders awaiting ISC validation (docs/assumptions.md §2).
const FOOD_ENERGY = {
  ugali: { intensity: 1.3, category: "high" },
  beans: { intensity: 1.3, category: "high" },
  makande: { intensity: 1.25, category: "high" },
  rice: { intensity: 0.85, category: "medium" },
  greens: { intensity: 0.5, category: "low" },
  stew: { intensity: 0.9, category: "medium" },
  porridge: { intensity: 0.4, category: "low" },
  tea: { intensity: 0.25, category: "low" },
  bread: { intensity: 0.7, category: "medium" },
  eggs: { intensity: 0.3, category: "low" },
  cassava: { intensity: 0.5, category: "medium" },
  potatoes: { intensity: 0.5, category: "medium" }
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
