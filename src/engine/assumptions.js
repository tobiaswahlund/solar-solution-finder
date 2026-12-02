// ============================================================
// ASSUMPTIONS — every number the calculation engine uses.
// Numbers marked (#n) refer to docs/assumptions.md.
// Change values here only; nothing else in the code should
// contain a hard-coded price, factor or threshold.
// ============================================================

const ASSUMPTIONS = {
  // ---- Site & solar resource ----
  GHI_KNOCKOUT: 4.5, //                     (#2) kWh/m²/day; below this all solar is removed — TBC with ISC
  SCHEFFLER_MIN_SPACE_M2: 50, //            (#3) below this Scheffler is removed — confirmed by ISC
  SOLAR_WINDOW_START: 9, //                 (#19) hour; informational
  SOLAR_WINDOW_END: 16, //                  (#19)
  SOLAR_DAYS_PER_YEAR: 235, //              (#24) informational, midpoint of 200–270

  // ---- School & demand ----
  DEFAULT_SCHOOL_WEEKS: 38, //              (#15)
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

  // PV + battery
  PV_BATTERY_STORAGE_SHARE: 0.6, //         battery sized for 60% of daily energy
  PV_BATTERY_SOLAR_FRACTION: 0.85,
  PV_BATTERY_OPEX_FIXED_KES: 30000,

  // PV + LPG
  PV_LPG_PV_SHARE: 0.5, //                  array sized for 50% of daily energy
  PV_LPG_STORAGE_SHARE: 0.15, //            small buffer battery
  PV_LPG_DAYTIME_FACTOR: 0.60, //           solar share = daytime meals / all meals × 0.60 …
  PV_LPG_MAX_SOLAR_FRACTION: 0.55, //       … capped at 55%
  PV_LPG_OPEX_FIXED_KES: 20000,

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
  RESISTIVE_EFFICIENCY: 0.60, //            informational

  // ---- Financial ----
  HORIZON_YRS: 30, //                       (#10)
  FUEL_INFLATION: 0.05, //                  (#12) per year
  DISCOUNT_RATE: 0.08, //                   (#11) not yet used — totals are undiscounted

  // ---- Fuel prices (local currency) — used to estimate quantities from spend ----
  LPG_CYLINDER_KG: 13,
  LPG_CYLINDER_PRICE: { kenya: 2500, tanzania: 50000 }, // v0.6.1, Asulmas April 2026
  BIOMASS_PRICE_PER_KG: { kenya: 15, tanzania: 250 }, //  rough estimate
  ELECTRICITY_PRICE_PER_KWH: { kenya: 25, tanzania: 400 }, // rough estimate

  // ---- CO2 ----
  LPG_CO2_KG_PER_KG: 2.98, //               (#13) IPCC
  BIOMASS_CO2_KG_PER_KG: 1.83, //           (#14) IPCC
  GRID_CO2_KG_PER_KWH: 0.4, //              East Africa grid mix estimate

  // ---- Energy content (informational) ----
  LPG_CALORIFIC_MJ_PER_KG: 45,
  LPG_BURNER_EFFICIENCY: 0.65,
  FIREWOOD_CALORIFIC_MJ_PER_KG: 19,
  FIREWOOD_STOVE_EFFICIENCY: 0.35,

  // ---- Currency ----
  KES_PER_USD: 155,
  TZS_PER_USD: 2650
};
