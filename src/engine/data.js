// ============================================================
// REFERENCE DATA — foods, regions, currencies, meals, fuels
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

// Global horizontal irradiation estimate per region, kWh/m²/day.
const REGION_GHI = {
  kenya: {
    Nairobi: 5.5, Mombasa: 5.8, Kisumu: 5.3, Nakuru: 5.4, Eldoret: 5.1, Kajiado: 5.6,
    Machakos: 5.5, Garissa: 6.2, Turkana: 6.5, Nyeri: 5.0, Meru: 5.2, Kericho: 4.8, Other: 5.3
  },
  tanzania: {
    "Dar es Salaam": 5.4, Dodoma: 5.8, Arusha: 5.5, Mwanza: 5.6, Karagwe: 5.2, Moshi: 5.3,
    Tanga: 5.5, Iringa: 5.7, Tabora: 5.9, Mbeya: 5.4, Bukoba: 5.1, Songea: 5.3, Other: 5.4
  }
};

// All equipment prices in ASSUMPTIONS are in KES; fromKES converts them to local currency.
const CURRENCY = {
  kenya: { code: "KES", symbol: "KES", rate: ASSUMPTIONS.KES_PER_USD, fromKES: 1 },
  tanzania: {
    code: "TZS",
    symbol: "TZS",
    rate: ASSUMPTIONS.TZS_PER_USD,
    fromKES: ASSUMPTIONS.TZS_PER_USD / ASSUMPTIONS.KES_PER_USD
  }
};

// Meals in serving order. "solarCompatible" = served while the sun is up.
const MEAL_TIMES = {
  breakfast: { hour: 7, solarCompatible: false, main: false },
  morningTea: { hour: 10, solarCompatible: true, main: false },
  lunch: { hour: 12.5, solarCompatible: true, main: true },
  afternoonTea: { hour: 15, solarCompatible: true, main: false },
  dinner: { hour: 18.5, solarCompatible: false, main: true }
};

const FUELS = ["lpg", "firewood", "charcoal", "electric"];
const POT_MATERIALS_INDUCTION_OK = ["stainless_steel", "cast_iron"];
const SCHOOL_TYPE_DEFAULTS = {
  boarding: { attendanceRate: 100, daysPerWeek: 7 },
  day: { attendanceRate: 85, daysPerWeek: 5 },
  mixed: { attendanceRate: 90, daysPerWeek: 6 }
};
