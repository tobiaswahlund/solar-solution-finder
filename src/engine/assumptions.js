// ============================================================
// ASSUMPTIONS — every number the calculation engine uses.
// Numbers marked (#n) refer to docs/assumptions.md.
// Change values here only; nothing else in the code should
// contain a hard-coded price, factor or threshold.
// ============================================================

const ASSUMPTIONS = {
  // ---- Site & solar resource ----
  GHI_KNOCKOUT: 4.5, //                     (#2) kWh/m²/day annual average; below this all solar is removed — TBC with ISC
  SCHEFFLER_MIN_SPACE_M2: 50, //            (#3) below this Scheffler is removed — confirmed by ISC
  SOLAR_WINDOW_START: 9, //                 (#19) hour; meals cooked in 9–16 count as solar
  SOLAR_WINDOW_END: 16, //                  (#19)
  SOLAR_MEAL_MIN_SHARE: 0.5, //             a meal counts as solar when ≥ half its cooking time is inside the window
  SOLAR_DAYS_PER_YEAR: 235, //              (#24) informational, midpoint of 200–270

  // ---- School & demand ----
  DEFAULT_SCHOOL_WEEKS: 38, //              (#15) only used when no calendar applies
  DEFAULT_BOARDING_SHARE: 50, //            percent boarders in a mixed school
  DAY_STUDENT_DAYS: 5, //                   mixed school: day students eat on weekdays only
  MAX_DISH_TIMES_PER_WEEK: 21, //           "how often is each dish cooked" upper limit
  MAX_INSTALLED_SOLAR_KW: 10000,
  STAFF_DEFAULT_FRACTION: 0.05, //          (#17) staff eating = 5% of students when left blank
  USEFUL_ENERGY_PER_STUDENT_PER_DAY_MJ: 3.0, // (#31) lunch+supper baseline, literature 2.4–3.8 MJ
  MAIN_MEAL_SCALE: 0.5, //                  each main meal = 50% of the baseline day
  LIGHT_MEAL_SCALE: 0.1, //                 breakfast and teas = 10% each
  BREAKFAST_FRACTION: 0.20, //              informational (Thermofield)

  // ---- Scheffler + LPG (Thermofield, March 2024) ----
  SCHEFFLER_DISH_AREA_M2: 16,
  SCHEFFLER_SPACING_FACTOR: 2.5, //         ground area per dish = 16 m² × 2.5 = 40 m²
  SCHEFFLER_DISH_COST_KES: 700000, //       (#16a) ~600k dish + 100k accessories
  SCHEFFLER_INSTALL_PER_DISH_KES: 70000, // (#16a)
  SCHEFFLER_KITCHEN_MODS_KES: 200000,
  SCHEFFLER_OPEX_PER_DISH_KES: 15000, //    per year
  SCHEFFLER_OPEX_FIXED_KES: 60000, //       per year (operator time, training)
  STUDENTS_PER_DISH_LUNCH_SUPPER: 50, //    Thermofield: 4 dishes per 200 students
  MIN_SCHEFFLER_DISHES: 2,
  SCHEFFLER_LIFESPAN_YRS: 30, //            (#9)
  SCHEFFLER_SOLAR_FRACTION: { //            (#32) Thermofield empirical
    lunchAndDinner: 0.55,
    breakfastLunchDinner: 0.45,
    lunchOnly: 0.65,
    other: 0.35
  },
  SCHEFFLER_EFFICIENCY: 0.55, //            (#6) informational
  SCHEFFLER_DISH_OUTPUT_MJ_DAY: 130, //     informational, 120–140
  LPG_DISPLACED_KG_PER_DISH_YR: 900, //     informational, 18 × 50 kg cylinders

  // ---- Solar PV (market estimates, need vendor quotes) ----
  PV_COST_PER_KW_KES: 200000, //            (#16b) panels + mounting, installed
  BATTERY_COST_PER_KWH_KES: 40000, //       (#16c) LFP installed
  INVERTER_COST_PER_KW_KES: 40000, //       (#16d)
  BOS_FRACTION: 0.25, //                    (#16e) mounting, wiring, transport, commissioning
  PV_DERATE: 0.80, //                       temperature, wiring, inverter, soiling losses
  INVERTER_OVERSIZE: 1.1,
  PV_OPEX_PER_KW_KES: 5000, //              per year
  PV_LIFESPAN_YRS: 30, //                   (#8)
  BATTERY_LIFESPAN_YRS: 10, //              (#7)
  INVERTER_LIFESPAN_YRS: 10, //             (#21)
  BATTERY_REPLACEMENT_FACTOR: 0.60, //      (#22) share of original cost
  INVERTER_REPLACEMENT_FACTOR: 0.80, //     (#23)
  PV_SYSTEM_EFFICIENCY: 0.13, //            (#5) informational

  // One PV solution; the user picks how much of the cooking energy it covers.
  // 100% ("Full coverage") = PV + battery, no gas, array sized for the least sunny month.
  // Below 100% = PV + battery + LPG backup, array sized on the annual average.
  PV_COVERAGE_OPTIONS: [100, 95, 90, 85], //  percent, shown as buttons on the results page
  PV_DEFAULT_COVERAGE: 90, //               percent
  PV_MIN_COVERAGE: 10, //                   lowest custom value accepted
  PV_BATTERY_STORAGE_SHARE: 0.6, //         battery = coverage × 60% of daily energy (placeholder until SAM simulation)
  PV_BATTERY_OPEX_FIXED_KES: 30000, //      per year, full coverage
  PV_HYBRID_OPEX_FIXED_KES: 20000, //       per year, with LPG backup kept

  // ---- Induction (mandatory for PV cooking) ----
  INDUCTION_BURNER_COST_KES: 125000, //     (#26) per 5–10 kW commercial unit
  INDUCTION_BURNERS_PER_200_STUDENTS: 2,
  MIN_INDUCTION_BURNERS: 2,
  INDUCTION_BURNER_LIFESPAN_YRS: 6,
  INDUCTION_BURNER_REPLACEMENT_FACTOR: 0.85,
  INDUCTION_COOKWARE_SET_COST_KES: 200000, // (#27) per set
  DINERS_PER_COOKWARE_SET: 400,
  INDUCTION_COOKWARE_LIFESPAN_YRS: 15,
  COOKWARE_REPLACEMENT_FACTOR: 0.80,
  INDUCTION_EFFICIENCY: 0.90, //            (#29) informational
  // Induction kitchen sizing and the hourly load for SAM (src/engine/hourly.js)
  INDUCTION_POT_EFFICIENCY: 0.85, //        electricity to heat in the pot
  INDUCTION_HOB_KW: 8, //                   one stock-pot hob, for pots up to ~100 L (≈56 cm)
  NEW_POT_LITRES: 100, //                   size of the pots added when there are too few
  POT_LITRES_PER_DINER: 0.5, //             pot volume per person for one meal (Magnificat School TZ, Kibasila TZ)
  RESISTIVE_EFFICIENCY: 0.60, //            informational

  // ---- Financial ----
  HORIZON_YRS: 30, //                       (#10)
  FUEL_INFLATION: 0.05, //                  (#12) per year
  DISCOUNT_RATE: 0.08, //                   (#11) not yet used — totals are undiscounted

  // ---- Fuel amounts and grid price ----
  // No fuel prices are assumed: the school enters cylinders, kg and the grid price itself.
  LPG_CYLINDER_SIZES_KG: [6, 13, 15, 38, 50], // Kenya mostly 6/13/50 kg, Tanzania 6/15/38 kg
  LPG_CYLINDER_KG: 13, //                   default size (Kenya)
  LPG_CYLINDER_KG_BY_COUNTRY: { kenya: 13, tanzania: 15 },
  // Grid price per kWh incl. levies and VAT, used as the default the school can change.
  // Fallback only: the current value, source and date come from LIVE_DATA.electricity
  // (src/data/live-data.js, updated monthly). See docs/data-sources.md.
  ELECTRICITY_PRICE_PER_KWH: { kenya: 28, tanzania: 236 }, // TZ: GlobalPetrolPrices business price, June 2025 (EWURA/TANESCO), all taxes

  // ---- Backup values: used only when the school leaves an answer blank (docs/assumptions.md) ----
  // Local currency per kg, bulk prices a school would pay. Sources in notes/antaganden-kallor.md.
  FUEL_PRICE_PER_KG: {
    kenya: { lpg: 263, firewood: 5, charcoal: 30 }, //  13 kg refill KES 3,419 (KNBS via Nation, Sep 2026); canter of wood KES 15,000 ≈ 3 t; 90 kg sack ≈ KES 2,700
    tanzania: { lpg: 3900, firewood: 100, charcoal: 900 } // 15 kg refill TZS 55,000–60,000 (The Citizen); wood: Kenya price converted; sack TZS 32,000–70,000 of ~55 kg
  },
  DIESEL_PRICE_PER_L: { kenya: 227.76, tanzania: 4086 }, // EPRA Nairobi Nov 2026; EWURA Dar es Salaam Oct 2026
  // Menu when no dishes are chosen: the usual school menu in both countries
  DEFAULT_MENU: { main: ["ugali", "beans", "rice"], light: ["porridge", "tea"] },
  LIVE_DATA_MAX_AGE_DAYS: 45, //            older live values are shown as "may be outdated"
  UNRELIABLE_GRID_OUTAGE_DAYS: 4, //        days a month without power that count as an unreliable grid

  // ---- CO2 ----
  // CO2 from combustion = IPCC 2006 Guidelines Vol. 2 ch. 1: NCV (Table 1.2) × CO2 factor (Table 1.4).
  // CO2 only: no CH4/N2O, no charcoal kiln emissions, all wood counted as non-renewable.
  // Heat from the school's own fuel (energy per person and day): fuel energy × stove efficiency.
  // Net calorific values from IPCC 2006 Vol. 2 ch. 1 Table 1.2 (same as the CO2 factors).
  LPG_MJ_PER_KG: 47.3,
  FIREWOOD_MJ_PER_KG: 15.6,
  CHARCOAL_MJ_PER_KG: 29.5,
  // Share of the fuel energy that reaches the pot (rough, school kitchens)
  STOVE_EFFICIENCY: { lpg: 0.50, firewood: 0.15, charcoal: 0.25, electric: 0.60 },
  LPG_CO2_KG_PER_KG: 2.98, //               47.3 TJ/Gg × 63,100 kg/TJ
  FIREWOOD_CO2_KG_PER_KG: 1.75, //          15.6 TJ/Gg × 112,000 kg/TJ
  CHARCOAL_CO2_KG_PER_KG: 3.30, //          29.5 TJ/Gg × 112,000 kg/TJ
  // Ember via Our World in Data (electricity-mix, carbon intensity), read 2026-12-02:
  // Kenya 95.44 g/kWh (2025), Tanzania 345.02 g/kWh (2024)
  GRID_CO2_KG_PER_KWH: { kenya: 0.095, tanzania: 0.345 },
  // IPCC 2006 Vol. 2 ch. 1: 43.0 TJ/Gg × 74,100 kg/TJ = 3.19 kg/kg, × 0.84 kg/litre
  DIESEL_CO2_KG_PER_L: 2.68,

  // ---- Energy content (informational) ----
  LPG_CALORIFIC_MJ_PER_KG: 45,
  LPG_BURNER_EFFICIENCY: 0.65,
  FIREWOOD_CALORIFIC_MJ_PER_KG: 19,
  FIREWOOD_STOVE_EFFICIENCY: 0.35,

  // ---- Currency ----
  // Fallback units per USD; current rates come from LIVE_DATA.fx. Equipment prices are in KES.
  FX_PER_USD: { USD: 1, KES: 130, TZS: 2680, EUR: 0.92, SEK: 10.3 },

  // ---- Space ----
  PV_GROUND_M2_PER_KW: 6, //                ground area per kWp of panels incl. spacing (rough)
};
