// ============================================================
// ASSUMPTIONS — every number the calculation engine uses.
// Numbers marked (#n) refer to docs/assumptions.md.
// Where every number comes from (source, or the reasoning behind it): docs/sources.md.
// Change values here only; nothing else in the code should
// contain a hard-coded price, factor or threshold.
// ============================================================

const ASSUMPTIONS = {
  // ---- Site & solar resource ----
  // (#2) kWh/m²/day annual average; below this the Scheffler dish is removed (panels stay). A
  // concentrator uses the direct sun only: about 5.5 kWh/m²/day of direct sun (DNI) is the usual
  // floor for concentrating solar (Lovegrove & Stein 2012). Better tested on DNI; to confirm with ISC.
  GHI_KNOCKOUT: 4.5,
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
  // (#31) Heat for lunch + supper when the school's fuel amounts are missing (dish factor 1.0).
  // Firewood measured in Kenyan school kitchens gives 0.8–2.0 MJ of heat a person-day: Nyambane 2016
  // (65 schools) 2.0, Adkins et al. 2010 about 1.0, WRI 2018 0.8. Insulated electric cookers need
  // less (ECOCA 2025, Ecobora: about 0.2). 1.0 MJ is the middle of the firewood measurements.
  // Was 3.0 MJ (no named source), then 0.5. Lotta's decision 2026-12-03; docs/sources.md.
  USEFUL_ENERGY_PER_STUDENT_PER_DAY_MJ: 1.0,
  MAIN_MEAL_SCALE: 0.5, //                  each main meal = 50% of the baseline day
  // Breakfast and teas: the dish factor decides, as for main meals. In a school kitchen a
  // porridge breakfast took as much firewood as a lunch (11.2 kg against 10.1, MECS/ECOCA 2025).
  LIGHT_MEAL_SCALE: 0.5,
  // A school's own dish entered as fuel is compared with rice in the same cooking test:
  // 9.626 kg firewood for 427 people = factor 0.85 (MECS/ECOCA 2025). Other fuels count as
  // firewood with the same useful heat (STOVE_EFFICIENCY below).
  DISH_REF_FIREWOOD_KG: 9.626,
  DISH_REF_PEOPLE: 427,
  DISH_REF_FACTOR: 0.85,
  // Standard components for the SAM simulation (sam/ssf_sam.py has the same values) and the source
  // of the quick estimate's prices below, so both use the same numbers. Equipment prices, before
  // the 25% for mounting, wiring, transport and commissioning (install_fraction).
  //   Panel: 250 W, SEK 1,200 (Yennenga study, Wahlund & Holm 2026, table 2). 1 SEK = 12.6 KES.
  //   LFP battery 15.36 kWh (51.2 V 300 Ah): KES 250,000 in Kenyan shops 2026 (Betech Solarmax
  //     KES 250,000; SolarShop Felicity 15 kWh KES 253,000). The study paid SEK 35,000 (KES 441,800)
  //     in Burkina Faso.
  //   Hybrid inverter 5 kW: KES 140,000 in Kenyan shops 2026 with VAT (Kenya Tech Store Deye 5 kW
  //     KES 133,500; TDK Growatt SPF 5000 ES KES 149,640). The study used 4 kW units, no price.
  SAM_COMPONENTS_KES: {
    panel_w: 250, panel_price: 15150,
    battery_kwh: 15.36, battery_price: 250000, battery_c_rate: 0.5, battery_min_soc: 10,
    inverter_kw: 5, inverter_price: 140000,
    install_fraction: 0.25, years: 30, battery_life: 15, inverter_life: 15,
    // upkeep a year as a share of the installed price: cleaning, two service visits, spares
    // (GET.invest 2019, 50 kWp PV and battery at a Ugandan hospital: 1.5%)
    om_share: 0.015,
    battery_replace: 0.60, inverter_replace: 0.80, // same as BATTERY/INVERTER_REPLACEMENT_FACTOR
    tilt: 10, dc_ac_ratio: 1.2, losses: 14,
    degradation: 0.5 //                     % less from the panels each year: SAM's PVWatts default (NREL, Jordan & Kurtz 2013)
  },
  // Dust on the panels, % of the year's output lost, by how often they are cleaned. SAM's 14% losses
  // hold 2% for dust. Panels cleaned now and then lose at least 3-4% (Ilse et al. 2019, Joule);
  // panels left 90 days in Mombasa lost about 13% (Technical University of Mombasa 2025, estimated
  // from photos). Blank = monthly.
  SOILING_PCT: { weekly: 2, monthly: 4, rarely: 8 },
  SOILING_IN_SAM_LOSSES: 2,
  SAM_SERVER_URL: "http://127.0.0.1:8765",
  SAM_TARGETS: [100, 99, 95, 90, 80, 70],
  // ---- The school's other electricity use (lights, computers, pumps...), for SAM ----
  // Diesel generator: about 0.33 L per kWh at half to three-quarter load for 10-50 kW sets
  // (manufacturers' fuel charts, e.g. 20 kW: 1.3 US gal/h at 15 kW), so 3 kWh a litre.
  GENERATOR_KWH_PER_L: 3.0,
  // From monthly bills: 20% runs all the time (fridges, security lights, routers), 80% in the
  // active hours of school days: 07-17, and 18-22 too where students board. A rough school shape.
  OTHER_USE_BASE_SHARE: 0.2,
  OTHER_USE_DAY_HOURS: [7, 17],
  OTHER_USE_EVENING_HOURS: [18, 22],
  OTHER_USE_NIGHT_HOURS: [22, 30], //       22:00 to 06:00 the next morning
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

  // ---- Solar PV: equipment prices from the standard components above (same as SAM) ----
  PV_COST_PER_KW_KES: 60600, //             (#16b) 250 W panel KES 15,150 = KES 60,600 per kW (was 200,000, no source)
  BATTERY_COST_PER_KWH_KES: 16276, //       (#16c) KES 250,000 / 15.36 kWh (was 40,000)
  INVERTER_COST_PER_KW_KES: 28000, //       (#16d) KES 140,000 / 5 kW (was 40,000)
  BOS_FRACTION: 0.25, //                    (#16e) mounting, wiring, transport, commissioning
  PV_DERATE: 0.80, //                       temperature, wiring, inverter, soiling losses
  INVERTER_OVERSIZE: 1.1,
  // Upkeep a year: 1.5% of the installed price of panels, battery and inverter (GET.invest 2019,
  // Ugandan hospital; NREL ATB 2024 gives about USD 19 per kW a year for commercial PV). Was
  // KES 5,000 per kW plus KES 30,000 or 20,000 a year, no source. Schools often skip upkeep, and
  // unfunded upkeep is the main reason solar at schools and clinics fails (World Bank/ESMAP 2010).
  PV_OPEX_SHARE: 0.015,
  PV_LIFESPAN_YRS: 30, //                   (#8)
  // LFP: 4,000-6,000 cycles, one a day = 11-16 years; NREL ATB 15 years. Schools in practice run
  // equipment until it fails (Devex 2019, Uganda Auditor General 2016), so the useful life is used.
  BATTERY_LIFESPAN_YRS: 15, //              (#7) Lotta's decision 2026-12-03 (was 10)
  INVERTER_LIFESPAN_YRS: 15, //             (#21) warranty 5-10 years, often 10-15 in use (was 10)
  // A replacement costs a share of today's price because prices fall, not because of inflation
  // (all costs are in today's money). LFP pack prices fell about 80% 2013-2023 (BNEF); 60% assumes
  // a slower fall from here. Inverters fall more slowly. See docs/sources.md.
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

  // ---- Induction (mandatory for PV cooking) ----
  INDUCTION_BURNER_COST_KES: 125000, //     (#26) per 5–10 kW commercial unit
  INDUCTION_BURNERS_PER_200_STUDENTS: 2,
  MIN_INDUCTION_BURNERS: 2,
  // Commercial cooking equipment lasts 10-15 years (Kitchenall 2024); no Kenya-specific source
  INDUCTION_BURNER_LIFESPAN_YRS: 10, //     was 6 (no source)
  INDUCTION_BURNER_REPLACEMENT_FACTOR: 1.0, // no sign of falling prices for hobs (was 0.85)
  INDUCTION_COOKWARE_SET_COST_KES: 200000, // (#27) per set
  DINERS_PER_COOKWARE_SET: 400,
  INDUCTION_COOKWARE_LIFESPAN_YRS: 15,
  COOKWARE_REPLACEMENT_FACTOR: 1.0, //     steel pots: no price fall (was 0.80)
  INDUCTION_EFFICIENCY: 0.90, //            (#29) informational
  // Induction kitchen sizing and the hourly load for SAM (src/engine/hourly.js)
  INDUCTION_POT_EFFICIENCY: 0.85, //        electricity to heat in the pot
  INDUCTION_HOB_KW: 8, //                   one stock-pot hob, for pots up to ~100 L (≈56 cm)
  NEW_POT_LITRES: 100, //                   size of the pots added when there are too few
  POT_LITRES_PER_DINER: 0.5, //             pot volume per person for one meal (Magnificat School TZ, Kibasila TZ)
  RESISTIVE_EFFICIENCY: 0.60, //            informational

  // ---- Built-in e-cookers: electric pots with the heating element in the pot (Ecobora, Nairobi) ----
  // Sources and reasoning: docs/sources.md, "Built-in e-cookers".
  // Prices: Ecobora invoice EB-123-2026 (9 April 2026), USD, unit prices without VAT; 16% VAT added as on
  // the invoice. Freight, AWB, handling, documents and agency fees on that invoice were for export and
  // are left out; installation is free (invoice terms). Converted with the day's USD rate.
  ECOOKER_SIZES: [
    { litres: 200, kw: 9, priceUSD: 3713.10 },
    { litres: 100, kw: 9, priceUSD: 3276.40 }
  ],
  ECOOKER_VAT: 0.16,
  // Electricity to heat in the food. The element sits in the insulated pot wall, so less heat escapes than
  // from a pot on a hob. MECS (2023) lab tests: same dishes need 83% (induction) and 77% (rice cooker,
  // built-in element) of the hotplate's electricity, so 0.85 × 83 / 77 = 0.92.
  ECOOKER_EFFICIENCY: 0.92,
  // Pot volume per person for one meal: Ecobora's advice for a 375-portion school (140 kg of food) was
  // 300 L of pots (WhatsApp, 2026), 0.8 L each
  ECOOKER_LITRES_PER_DINER: 0.8,
  // Average draw while cooking, as a share of the rated 9 kW: the thermostat cycles the element.
  // Ecobora: 8.8 kWh for a 2-hour batch on a 9 kW pot = 4.4 kW = 49%. Thesis (Wahlund & Holm 2026)
  // table 15 measured the same 4.4 kW average.
  ECOOKER_AVG_POWER_SHARE: 0.49,
  // Warranty is 3 years (Ecobora). 10 years is the same as a battery or inverter: a steel pot with an
  // exchangeable element; the elements and thermostats are the parts that wear.
  ECOOKER_LIFESPAN_YRS: 10,
  ECOOKER_REPLACEMENT_FACTOR: 1.0, //       a new pot at today's price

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
