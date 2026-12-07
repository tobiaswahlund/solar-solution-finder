// Engine tests: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadEngine } = require("./load-engine.js");

const E = loadEngine();

const SCHOOL = {
  country: "kenya", region: "Nairobi", studentCount: 400, staffCount: "", schoolType: "boarding",
  meals: ["breakfast", "lunch", "dinner"], daysPerWeek: 7, schoolWeeks: 38,
  mainFoods: ["ugali", "beans", "rice"], availableSpace: 200, shading: "yes", gridConnected: "yes", solarInstalled: "no",
  fuelTypes: ["lpg"], fuelType: "lpg", lpgCylinders: "", firewoodKg: 600, charcoalKg: 300, // no cylinders: 1.0 MJ baseline, CO2 from the typical gas price
  monthlyFuelCost: 48000, potMaterial: "aluminum"
};
const run = over => E.calculateResults({ ...SCHOOL, ...over });
const byId = (r, id) => r.solutions.find(s => s.id === id);
// Engine objects come from a vm sandbox; copy them into this realm before deepEqual
const local = v => JSON.parse(JSON.stringify(v));
const plain = segs => segs.map(s => (typeof s === "string" ? s : s.strong)).join("");

const flat = v => ({ monthly: new Array(12).fill(v) }); // same irradiation every month

// ---------- Golden values (demand and Scheffler match the v0.6.1 engine; see CHANGELOG) ----------

test("reference school: demand and baseline", () => {
  const r = run();
  assert.equal(r.totalDiners, 420); // 400 students + 5% staff
  assert.equal(r.annualMeals, 420 * 3 * 7 * 38);
  assert.equal(r.annualFuelCost, 425600); // 48,000 × 38 weeks × 7 / 30
  assert.equal(r.dailyEnergyTotal, 625); // 1,875 MJ with the old 3.0 MJ: a third of it // main dishes split 5/5/4 of 14, light meals: the usual porridge and tea, same scale as main meals
  // no cylinders entered: KES 48,000 ÷ KES 263 a kg
  assert.equal(r.annualCO2Baseline, Math.round(48000 / 263 * 2.98 * 38 * 7 / 30));
  assert.deepEqual(local(r.co2Missing), []);
  const gas = run({ lpgCylinders: 19 });
  assert.equal(gas.annualCO2Baseline, Math.round(19 * 13 * 2.98 * 38 * 7 / 30)); // 19 cylinders of 13 kg a month
  assert.deepEqual(local(gas.co2Missing), []);
});

test("reference school: solution sizing and cost", () => {
  const r = run();
  assert.deepEqual(local(r.solutions.map(s => s.id)).sort(), ["pv", "pv_ecooker", "scheffler_lpg"]);
  const sch = byId(r, "scheffler_lpg");
  assert.equal(sch.capex, 7130000);
  assert.equal(sch.details.dishes, 9);
  assert.equal(sch.details.spaceRequired, 360);
  assert.equal(sch.tco30, 29309606);
});

// ---------- Solar irradiation ----------

test("Nairobi uses the built-in NASA county average", () => {
  const r = run();
  assert.equal(r.irradiance.source, "region");
  assert.equal(r.irradiance.startYear, 2011);
  assert.equal(r.irradiance.endYear, 2025);
  assert.equal(r.ghi, E.annualFromMonthly(local(r.irradiance.monthly)));
  assert.ok(r.irradiance.worst < r.irradiance.annual);
  assert.equal(r.irradiance.monthly[r.irradiance.worstMonth], r.irradiance.worst);
});

test("live NASA values win over the table; bad ones are ignored", () => {
  const live = run({ irradiance: { monthly: [6, 6, 6, 6, 6, 5, 4.5, 5, 6, 6, 6, 6], startYear: 2012, endYear: 2026 } });
  assert.equal(live.irradiance.source, "live");
  assert.equal(live.irradiance.worst, 4.5);
  assert.equal(live.irradiance.worstMonth, 6);
  assert.equal(live.irradiance.endYear, 2026);
  for (const bad of [{ monthly: [1, 2] }, { monthly: new Array(12).fill(-999) }, { monthly: "x" }, null]) {
    assert.equal(run({ irradiance: bad }).irradiance.source, "region");
  }
});

test("all 47 Kenya counties and 31 Tanzania regions have data and outlines", () => {
  assert.equal(E.regionsFor("kenya").length, 47);
  assert.equal(E.regionsFor("tanzania").length, 31);
  for (const row of local(E.REGION_IRRADIANCE_MONTHLY)) {
    assert.equal(row[2].length, 12);
    assert.ok(E.annualFromMonthly(row[2]) > 4 && E.annualFromMonthly(row[2]) < 7.5, row[1]);
  }
});

test("coordinates find the county / region", () => {
  const at = (lat, lon) => local(E.findRegion(lat, lon));
  assert.deepEqual(at(-0.05, 37.65), { country: "kenya", region: "Meru", snapped: false });
  assert.equal(at(-1.29, 36.82).region, "Nairobi");
  assert.equal(at(3.12, 35.6).region, "Turkana"); // Lodwar
  assert.equal(at(-2.52, 32.9).region, "Mwanza");
  assert.equal(at(-6.17, 35.75).region, "Dodoma");
  assert.equal(at(-6.16, 39.2).region, "Mjini Magharibi"); // Zanzibar town
  assert.equal(at(-4.05, 39.67).region, "Mombasa"); // island, snapped to the nearest outline
  assert.equal(at(0.31, 32.58), null); // Kampala
  assert.equal(at(-5, 45), null); // Indian Ocean
});

test("coordinates are read from common formats", () => {
  const p = text => local(E.parseCoordinates(text));
  assert.deepEqual(p("-1.2921, 36.8219"), { lat: -1.2921, lon: 36.8219 });
  assert.deepEqual(p("1.2921 S, 36.8219 E"), { lat: -1.2921, lon: 36.8219 });
  assert.deepEqual(p("1.2921° S 36.8219° E"), { lat: -1.2921, lon: 36.8219 });
  assert.deepEqual(p("https://www.google.com/maps/@-1.29,36.82,12z"), { lat: -1.29, lon: 36.82 });
  for (const bad of ["", "abc", "-1.29", "200, 36", null]) assert.equal(E.parseCoordinates(bad), null);
});

// ---------- Solar PV coverage ----------

test("PV defaults to 90% coverage with LPG for the rest", () => {
  const pv = byId(run(), "pv");
  assert.equal(pv.coverage, 90);
  assert.equal(pv.variant, "pv_lpg");
  assert.equal(pv.solarFraction, 90);
  assert.equal(E.solutionName(pv, "en"), "Solar PV 90% + induction + LPG");
});

test("full coverage: no gas, array sized for the least sunny month", () => {
  const r = run({ pvCoverage: 100, irradiance: { monthly: [6, 6, 6, 6, 6, 6, 4, 6, 6, 6, 6, 6] } });
  const pv = byId(r, "pv");
  assert.equal(pv.variant, "pv_battery");
  assert.equal(pv.solarFraction, 100);
  assert.equal(pv.details.annualBackupFuel, 0);
  // electricity = the reference school's daily heat ÷ 85% induction efficiency
  const kwh = E.calculateDemand(E.normalizeInputsForTest(SCHOOL)).dailyEnergyKWh / 0.85;
  assert.equal(pv.details.pvSizeKW, Math.ceil(kwh / (4 * 0.8)));
  assert.equal(pv.details.batteryKWh, Math.ceil(kwh * 0.6));
});

test("partial coverage: array sized on the annual average, backup fuel = the rest", () => {
  const r = run({ pvCoverage: 85, irradiance: flat(5) });
  const pv = byId(r, "pv");
  const kwh = E.calculateDemand(E.normalizeInputsForTest(SCHOOL)).dailyEnergyKWh / 0.85;
  assert.equal(pv.details.pvSizeKW, Math.ceil(kwh * 0.85 / (5 * 0.8)));
  assert.equal(pv.details.batteryKWh, Math.ceil(kwh * 0.85 * 0.6));
  assert.equal(pv.details.annualBackupFuel, Math.round(r.annualFuelCost * 0.15));
});

test("more coverage never costs less upfront", () => {
  const capex = c => byId(run({ pvCoverage: c }), "pv").capex;
  for (const [lo, hi] of [[85, 90], [90, 95], [95, 100]]) assert.ok(capex(lo) <= capex(hi), `${lo} vs ${hi}`);
});

test("several coverages give one PV row each, to compare", () => {
  const r = run({ pvCoverages: [90, 100, 90, 70] });
  assert.deepEqual(local(r.inputs.pvCoverages), [90, 100, 70]);
  assert.equal(r.inputs.pvCoverage, 90);
  const pv = r.solutions.filter(s => s.id === "pv");
  assert.deepEqual(local(pv.map(s => s.coverage).sort()), [100, 70, 90]);
  assert.equal(new Set(pv.map(s => s.key)).size, 3);
  assert.equal(run({ pvCoverages: [] }).inputs.pvCoverages.length, 1); // empty list: the single value
});

test("custom coverage is kept within 10–100%", () => {
  assert.equal(run({ pvCoverage: 72 }).inputs.pvCoverage, 72);
  assert.equal(run({ pvCoverage: 150 }).inputs.pvCoverage, 100);
  assert.equal(run({ pvCoverage: 2 }).inputs.pvCoverage, 10);
  for (const bad of ["", null, "abc", NaN]) assert.equal(run({ pvCoverage: bad }).inputs.pvCoverage, 90);
});

// ---------- Attendance and boarding share ----------

test("day school: 85% attendance by default, editable", () => {
  assert.equal(run({ schoolType: "day" }).totalDiners, 357); // 420 × 85%
  assert.equal(run({ schoolType: "day", attendanceRate: 70 }).totalDiners, 294);
  assert.equal(run({ schoolType: "boarding", attendanceRate: 85 }).totalDiners, 420); // boarders always eat
});

test("mixed school: boarders at 100%, day students at attendance on weekdays", () => {
  const r = run({ schoolType: "mixed", boardingShare: 50, attendanceRate: 85, daysPerWeek: 7 });
  assert.equal(r.totalDiners, Math.round(210 + 210 * 0.85));
  assert.equal(r.annualMeals, Math.round((210 * 7 + 210 * 0.85 * 5) * 38) * 3);
  assert.equal(run({ schoolType: "mixed", boardingShare: 100 }).totalDiners, 420);
  assert.equal(run({ schoolType: "mixed", boardingShare: 0, attendanceRate: 85 }).totalDiners, 357);
  assert.equal(run({ schoolType: "mixed", boardingShare: "" }).inputs.boardingShare, 50);
});

test("payback is computed when savings are positive", () => {
  const r = run({ monthlyFuelCost: 300000 });
  const sch = byId(r, "scheffler_lpg");
  const expected = Math.round(sch.capex / sch.annualSavings * 10) / 10;
  assert.ok(sch.annualSavings > 0);
  assert.equal(sch.paybackYears, expected);
});

test("no payback is null, never 999", () => {
  const r = run({ monthlyFuelCost: 1000 });
  for (const s of r.solutions) assert.equal(s.paybackYears, E.NO_PAYBACK);
  assert.equal(E.formatPayback(null, "en"), "No payback");
  assert.equal(E.formatPayback(null, "sw"), "Hairejeshi");
  assert.equal(E.formatPayback(45.2, "en"), "Over 30 yrs");
  assert.equal(E.formatPayback(7.5, "en"), "7.5 yrs");
});

// ---------- Meal times, days per week, dish frequency ----------

test("a meal is solar when at least half its cooking time is 9 am–4 pm", () => {
  assert.equal(E.isSolarMeal({ start: 10, end: 12.5 }), true);
  assert.equal(E.isSolarMeal({ start: 5, end: 6.5 }), false);
  assert.equal(E.isSolarMeal({ start: 15.5, end: 18 }), false); // 30 of 150 min in the window
  assert.equal(E.isSolarMeal({ start: 14, end: 17 }), true); // 2 of 3 hours
  assert.equal(E.isSolarMeal({ start: 8, end: 10 }), true); // exactly half
});

test("impossible meal times fall back to the defaults", () => {
  const times = local(E.normalizeMealTimes({ lunch: { start: 13, end: 11 }, dinner: { start: 16, end: 17.5 }, breakfast: { start: "x" } }));
  assert.deepEqual(times.lunch, { start: 10, end: 12.5 });
  assert.deepEqual(times.dinner, { start: 16, end: 17.5 });
  assert.deepEqual(times.breakfast, { start: 5, end: 6.5 });
  assert.deepEqual(local(run({ mealTimes: { lunch: { start: 9, end: 11 } } }).inputs.mealTimes.lunch), { start: 9, end: 11 });
});

test("days per week follow the school type, not a typed value", () => {
  assert.equal(run({ schoolType: "boarding", daysPerWeek: 5 }).inputs.daysPerWeek, 7);
  assert.equal(run({ schoolType: "day", daysPerWeek: 7 }).inputs.daysPerWeek, 5);
});

test("dishes are weighted by how often they are cooked", () => {
  const even = run({ mainFoods: ["ugali", "greens"] }); // 7 + 7 of 14
  const ugaliOften = run({ mainFoods: ["ugali", "greens"], mainFoodTimes: { ugali: 12, greens: 2 } });
  const greensOften = run({ mainFoods: ["ugali", "greens"], mainFoodTimes: { ugali: 2, greens: 12 } });
  assert.ok(ugaliOften.dailyEnergyTotal > even.dailyEnergyTotal);
  assert.ok(greensOften.dailyEnergyTotal < even.dailyEnergyTotal);
  // same weights as percentages give the same energy
  const pct = run({ mainFoods: ["ugali", "greens"], dishShareMode: "percent", mainFoodPercent: { ugali: 86, greens: 14 } });
  assert.ok(Math.abs(pct.dailyEnergyTotal - ugaliOften.dailyEnergyTotal) < 5);
  assert.equal(run({ mainFoods: ["ugali", "greens"], mainFoodTimes: { ugali: 99 } }).inputs.mainFoodTimes.ugali, 14);
});

test("older saved inputs with one food list still work", () => {
  const r = run({ mainFoods: undefined, foods: ["ugali", "rice"], foodTimesPerWeek: { ugali: 10, rice: 4 } });
  assert.deepEqual(local(r.inputs.mainFoods), ["ugali", "rice"]);
  assert.equal(r.inputs.mainFoodTimes.ugali, 10);
  const old = E.calculateResults({ ...SCHOOL, gridConnected: undefined, solarInstalled: undefined, electricalNeeds: "none" });
  assert.equal(old.electricity.gridConnected, "no");
  assert.equal(old.electricity.unmetNeeds, true);
});

test("dish counts must add up to the meals of each kind", () => {
  // Boarding school, lunch + dinner = 14 main meals a week, breakfast = 7 light meals
  const inp = E.normalizeInputs({ ...SCHOOL, mainFoods: ["rice", "beans"], mainFoodTimes: { rice: 3, beans: 2 },
    lightFoods: ["porridge", "tea"] });
  const c = E.checkDishPlan(inp);
  assert.equal(c.main.needed, 14);
  assert.equal(c.main.total, 5);
  assert.equal(c.main.ok, false);
  assert.equal(c.light.total, 7); // default even split 4 + 3
  assert.equal(c.light.ok, true);
  assert.equal(E.dishPlanOk(inp), false);
  assert.equal(E.dishPlanOk(E.normalizeInputs({ ...SCHOOL, mainFoods: ["rice", "beans"], mainFoodTimes: { rice: 8, beans: 6 }, lightFoods: ["tea"] })), true);
  // Light meals chosen but no light dish: not complete
  assert.equal(E.checkDishPlan(E.normalizeInputs({ ...SCHOOL })).light.ok, false);
  // Percent mode must reach exactly 100
  const p = E.normalizeInputs({ ...SCHOOL, dishShareMode: "percent", mainFoods: ["rice", "beans"], mainFoodPercent: { rice: 60, beans: 30 },
    lightFoods: ["tea"] });
  assert.equal(E.checkDishPlan(p).main.ok, false);
  assert.equal(E.checkDishPlan(p).light.ok, true); // one dish = 100%
  // Day school: 5 days × lunch only = 5
  assert.equal(E.checkDishPlan(E.normalizeInputs({ ...SCHOOL, schoolType: "day", meals: ["lunch"] })).main.needed, 5);
  assert.equal(E.checkDishPlan(E.normalizeInputs({ ...SCHOOL, meals: ["lunch"] })).light, null);
});

test("light-meal dishes only affect the light meals", () => {
  const tea = run({ lightFoods: ["tea"] });
  const porridge = run({ lightFoods: ["porridge"] });
  // breakfast is 50% of the baseline like a main meal: tea 0.83 vs porridge 0.96 changes 420 × 1.0 × 0.5 × 0.13 = 27.3 MJ
  assert.ok(Math.abs(porridge.dailyEnergyTotal - tea.dailyEnergyTotal - 27.3) < 1);
  // and the main meals keep their own factor
  assert.ok(tea.dailyEnergyTotal > 420 * 1.0 * 1.0 * 1.15);
});

test("electricity answers: unreliable grid, price default and override", () => {
  assert.equal(run().electricity.unmetNeeds, false);
  assert.equal(run({ gridConnected: "no", solarInstalled: "no" }).electricity.unmetNeeds, true);
  assert.equal(run({ gridConnected: "no", solarInstalled: "yes" }).electricity.unmetNeeds, false);
  assert.equal(run({ outageDays: 3 }).electricity.unmetNeeds, false);
  assert.equal(run({ outageDays: 4 }).electricity.unmetNeeds, true);
  assert.equal(run().electricity.pricePerKWh, 28);
  assert.equal(run().electricity.priceIsDefault, true);
  assert.equal(run({ country: "tanzania", region: "" }).electricity.pricePerKWh, 236); // backup value, the school can change it
  assert.equal(run({ country: "tanzania", region: "", gridPrice: 357 }).electricity.pricePerKWh, 357);
  const own = run({ gridPrice: 35 });
  assert.equal(own.electricity.pricePerKWh, 35);
  assert.equal(own.electricity.priceIsDefault, false);
  // a higher price means fewer kWh for the same spend, so less grid CO2
  const elec = { fuelTypes: ["electric"], fuelType: "electric" };
  assert.ok(run({ ...elec, gridPrice: 56 }).annualCO2Baseline < run(elec).annualCO2Baseline);
});

// ---------- Knockouts and flags ----------

test("low sunshine removes the Scheffler dish but keeps the solar panels", () => {
  const r = run({ irradiance: flat(4.0) });
  assert.equal(r.schefflerLowSun, true);
  assert.equal(r.ghiKnockout, false);
  assert.equal(byId(r, "scheffler_lpg"), undefined);
  assert.ok(r.solutions.some(s => s.id === "pv"));
});

test("Scheffler is removed below 50 m² or with full shade", () => {
  assert.equal(byId(run({ availableSpace: 30 }), "scheffler_lpg"), undefined);
  assert.equal(byId(run({ shading: "no" }), "scheffler_lpg"), undefined);
  assert.ok(byId(run({ availableSpace: 50 }), "scheffler_lpg"));
});

test("Scheffler is conditional when the unshaded space is too small", () => {
  assert.equal(byId(run({ availableSpace: 500 }), "scheffler_lpg").conditional, false);
  const short = byId(run({ availableSpace: 200 }), "scheffler_lpg");
  assert.equal(short.conditional, true);
  assert.equal(short.details.spaceShortfall, 160);
  // Only the unshaded part counts
  const shaded = byId(run({ availableSpace: 500, shadedAny: "yes", unshadedSpace: 300 }), "scheffler_lpg");
  assert.equal(shaded.details.spaceShortfall, 60);
  assert.equal(byId(run({ availableSpace: 500, shadedAny: "yes", unshadedSpace: 40 }), "scheffler_lpg"), undefined);
  assert.equal(run({ availableSpace: 500, shadedAny: "yes", unshadedSpace: 900 }).inputs.usableSpace, 500);
  // Older saved answers still work
  assert.equal(run({ availableSpace: 500, shading: "no" }).schefflerKnockout, true);
  assert.equal(run({ availableSpace: 500, shading: "yes" }).inputs.usableSpace, 500);
});

test("PV area need is compared with unshaded ground plus free roof", () => {
  const pv = byId(run({ availableSpace: 20 }), "pv");
  assert.equal(pv.details.spaceRequired, pv.details.pvSizeKW * 6);
  assert.ok(pv.details.spaceRequired > 20);
  assert.equal(pv.details.spaceShortfall, pv.details.spaceRequired - 20);
  const roof = byId(run({ availableSpace: 20, solarInstalled: "yes", solarKW: 5, solarRoofFree: 5000 }), "pv");
  assert.equal(roof.details.spaceShortfall, 0);
  assert.equal(pv.conditional, false);
});

test("solutions are ranked by cost per meal", () => {
  for (const over of [{}, { monthlyFuelCost: 500000 }, { studentCount: 2000 }, { meals: ["lunch"] }]) {
    const costs = run(over).solutions.map(s => s.costPerMeal);
    assert.deepEqual(local(costs), local(costs).sort((a, b) => a - b));
  }
});

// ---------- Input cleaning (things a user can actually type) ----------

test("staff 0 means zero staff; blank means 5% of students", () => {
  assert.equal(run({ staffCount: 0 }).totalDiners, 400);
  assert.equal(run({ staffCount: "" }).totalDiners, 420);
  assert.equal(run({ staffCount: 30 }).totalDiners, 430);
});

test("cleared or silly week counts fall back to the national calendar instead of giving NaN", () => {
  for (const weeks of ["", null, undefined, "abc", 0, -5, NaN]) {
    const r = run({ schoolWeeks: weeks });
    assert.equal(r.inputs.schoolWeeks, 33.6, `weeks=${weeks}`); // Kenya 2026: 235 days in session
    assert.equal(r.inputs.weeksFromCalendar, true);
    assert.doesNotMatch(plain(E.generateRecommendation(r, "en")), /NaN|undefined|Infinity/);
  }
  assert.equal(run({ schoolWeeks: 99 }).inputs.schoolWeeks, 52);
});

test("negative numbers are treated as zero", () => {
  const r = run({ monthlyFuelCost: -5000, lpgCylinders: -3, availableSpace: -100 });
  assert.equal(r.inputs.monthlyFuelCost, 0);
  assert.equal(r.inputs.lpgCylinders, 0);
  assert.equal(r.inputs.availableSpace, 0);
  assert.equal(byId(r, "scheffler_lpg"), undefined);
});

test("legacy 'mixed' fuel means LPG + firewood", () => {
  const r = run({ fuelTypes: undefined, fuelType: "mixed" });
  assert.deepEqual(local(r.inputs.fuelTypes), ["lpg", "firewood"]);
  assert.equal(r.inputs.fuelType, "mixed");
});

test("quantities for fuels that are no longer selected are ignored", () => {
  const a = run({ fuelTypes: ["firewood"], biomassKg: 2000, lpgCylinders: 50 });
  const b = run({ fuelTypes: ["firewood"], biomassKg: 2000, lpgCylinders: "" });
  assert.equal(a.annualCO2Baseline, b.annualCO2Baseline);
});

test("CO2 is never zero for a school that burns fuel", () => {
  for (const fuels of [["lpg"], ["firewood"], ["charcoal"], ["electric"], ["lpg", "firewood"], ["lpg", "charcoal", "electric"]]) {
    assert.ok(run({ fuelTypes: fuels, lpgCylinders: 19 }).annualCO2Baseline > 0, fuels.join("+"));
  }
});

test("CO2 comes from entered amounts only; a fuel without one is listed as missing", () => {
  const months = 38 * 7 / 30;
  assert.equal(run({ lpgCylinders: 10 }).annualCO2Baseline, Math.round(10 * 13 * 2.98 * months));
  assert.equal(run({ lpgCylinders: 10, lpgCylinderKg: 50 }).annualCO2Baseline, Math.round(10 * 50 * 2.98 * months));
  assert.equal(run({ lpgCylinders: 10, lpgCylinderKg: 7 }).annualCO2Baseline, Math.round(10 * 13 * 2.98 * months)); // unknown size: 13 kg
  const none = run({ lpgCylinders: "" }); // estimated from the spend and the typical price
  assert.equal(none.annualCO2Baseline, Math.round(48000 / 263 * 2.98 * months));
  assert.deepEqual(local(none.co2Missing), []);
  assert.ok(local(none.assumed).some(a => a.key === "fuelAmount_lpg"));
  const wood = run({ fuelTypes: ["firewood", "charcoal"], fuelType: "mixed" });
  assert.equal(wood.annualCO2Baseline, Math.round((600 * 1.75 + 300 * 3.3) * months));
  // electric: spend ÷ price × the country's grid factor (Ember); Tanzania uses the backup price
  const ke = run({ fuelTypes: ["electric"], fuelType: "electric", gridPrice: 30 });
  assert.equal(ke.annualCO2Baseline, Math.round(48000 / 30 * 0.095 * months));
  const tz = run({ country: "tanzania", region: "", fuelTypes: ["electric"], fuelType: "electric" });
  assert.deepEqual(local(tz.co2Missing), []);
  assert.equal(tz.annualCO2Baseline, Math.round(48000 / 236 * 0.345 * months));
});

test("diesel generator: spend required, litres optional, CO2 shown on its own", () => {
  const g = run({ generatorInstalled: "yes", generatorFuelCost: 20000, generatorLitres: 100 }).electricity;
  assert.equal(g.generatorFuelCost, 20000);
  assert.equal(g.generatorCO2PerMonth, 268);
  // litres left blank: spend ÷ the diesel pump price (KES 227.76)
  assert.equal(run({ generatorInstalled: "yes", generatorFuelCost: 20000 }).electricity.generatorCO2PerMonth, Math.round(Math.round(20000 / 227.76) * 2.68));
  assert.equal(run({ generatorInstalled: "no", generatorFuelCost: 20000 }).electricity.generatorFuelCost, 0);
  // the generator is not part of the cooking baseline
  assert.equal(run({ generatorInstalled: "yes", generatorFuelCost: 20000, generatorLitres: 100 }).annualCO2Baseline, run().annualCO2Baseline);
});

test("Tanzania uses TZS for every amount", () => {
  const ke = run();
  const rate = E.currencyFor("TZS").rate / E.currencyFor("KES").rate;
  const tz = run({ country: "tanzania", region: "Dodoma", monthlyFuelCost: 48000 * rate });
  assert.equal(tz.currency.code, "TZS");
  const ratio = byId(tz, "scheffler_lpg").capex / byId(ke, "scheffler_lpg").capex;
  assert.ok(Math.abs(ratio - rate) < 0.001);
});

test("any currency can be chosen; amounts scale with the exchange rate", () => {
  const ke = run();
  const usd = run({ currency: "USD", monthlyFuelCost: E.convertAmount(48000, "KES", "USD") });
  assert.equal(usd.currency.code, "USD");
  const k = E.currencyFor("KES").rate;
  assert.ok(Math.abs(byId(usd, "pv").capex * k - byId(ke, "pv").capex) / byId(ke, "pv").capex < 0.001);
  assert.ok(Math.abs(usd.annualCO2Baseline - ke.annualCO2Baseline) <= 1); // same fuel, same CO2
  assert.equal(run({ currency: "XYZ" }).currency.code, "KES");
  assert.equal(run({ country: "tanzania", region: "" }).currency.code, "TZS");
  assert.equal(run({ country: "tanzania", region: "", currency: "SEK" }).currency.code, "SEK");
  // the grid price default follows the chosen currency
  assert.ok(Math.abs(run({ currency: "EUR" }).electricity.pricePerKWh - E.convertAmount(28, "KES", "EUR")) < 1e-9);
});

test("exchange rates and grid price come from the live data block", () => {
  const fx = E.fxInfo();
  assert.equal(fx.live, true);
  for (const c of ["KES", "TZS", "USD", "EUR", "SEK"]) assert.ok(fx.perUSD[c] > 0);
  const d = E.electricityDefault("kenya");
  assert.equal(d.price, E.LIVE_DATA.electricity.kenya.pricePerKWh);
  assert.ok(d.source.length > 5);
  assert.equal(E.electricityDefault("tanzania").price, 236); // backup value, the school can change it
});

test("CO2 factors follow IPCC 2006 and charcoal has its own", () => {
  const A = E.ASSUMPTIONS;
  assert.equal(A.LPG_CO2_KG_PER_KG, 2.98);
  assert.equal(A.FIREWOOD_CO2_KG_PER_KG, 1.75);
  assert.equal(A.CHARCOAL_CO2_KG_PER_KG, 3.30);
  const wood = run({ fuelTypes: ["firewood"], fuelType: "firewood", firewoodKg: 1000 });
  const coal = run({ fuelTypes: ["charcoal"], fuelType: "charcoal", charcoalKg: 1000 });
  assert.ok(Math.abs(coal.annualCO2Baseline / wood.annualCO2Baseline - 3.30 / 1.75) < 0.01);
  // older single biomassKg goes to firewood
  assert.equal(run({ fuelTypes: ["firewood"], fuelType: "firewood", firewoodKg: "", charcoalKg: "", biomassKg: 1000 }).annualCO2Baseline, wood.annualCO2Baseline);
});

test("spend per fuel decides how electric spend is split; the rest of the total is shared", () => {
  const both = { fuelTypes: ["lpg", "electric"], fuelType: "mixed", monthlyFuelCost: 48000, lpgCylinders: 10 };
  const even = run(both); // electric gets half of the total
  const elecHeavy = run({ ...both, fuelCosts: { lpg: 8000 } }); // electric gets the remaining 40,000
  assert.ok(even.annualCO2Baseline < elecHeavy.annualCO2Baseline);
  assert.equal(elecHeavy.annualCO2Baseline, Math.round((40000 / 28 * 0.095 + 10 * 13 * 2.98) * 38 * 7 / 30));
});

test("battery and solar details are kept, capacities required only when answered yes", () => {
  const r = run({ solarInstalled: "yes", solarKW: 12, solarInverterKW: 10, solarMounting: "roof", solarTilt: 10, solarFacing: "north",
    solarModuleType: "mono", solarYear: 2021, gridFixedCharge: 1500, gridExport: "net", batteryInstalled: "yes", batteryKWh: 20,
    batteryType: "lifepo4", batteryVoltage: "48", batteryPowerKW: 5, batteryMinSoc: 20, batteryCoupling: "dc", batteryYear: 2022 });
  const e = r.electricity;
  assert.equal(e.solarKW, 12);
  assert.deepEqual([e.solarInverterKW, e.solarMounting, e.solarTilt, e.solarFacing, e.solarModuleType, e.solarYear], [10, "roof", 10, "north", "mono", 2021]);
  assert.deepEqual([e.gridFixedCharge, e.gridExport], [1500, "net"]);
  const off = run({ gridConnected: "no", gridFixedCharge: 1500, gridExport: "net", solarInstalled: "no", solarTilt: 10 }).electricity;
  assert.deepEqual([off.gridFixedCharge, off.gridExport, off.solarTilt], [null, null, null]);
  assert.equal(e.batteryKWh, 20);
  assert.equal(e.batteryType, "lifepo4");
  assert.equal(e.batteryVoltage, "48");
  assert.equal(e.batteryPowerKW, 5);
  assert.equal(e.batteryMinSoc, 20);
  assert.equal(e.batteryCoupling, "dc");
  assert.equal(e.batteryYear, 2022);
  const odd = run({ batteryInstalled: "yes", batteryVoltage: "7", batteryMinSoc: 150, batteryCoupling: "x", batteryYear: 1800 }).electricity;
  assert.deepEqual([odd.batteryVoltage, odd.batteryMinSoc, odd.batteryCoupling, odd.batteryYear], [null, null, null, null]);
  assert.equal(run({ batteryInstalled: "no", batteryKWh: 20 }).electricity.batteryKWh, 0);
  assert.equal(run({ batteryInstalled: "yes", batteryType: "?" }).electricity.batteryType, null);
});

test("unknown country or region falls back safely", () => {
  const r = run({ country: "uganda", region: "Kampala" });
  assert.equal(r.currency.code, "KES");
  assert.equal(r.inputs.region, "");
  assert.equal(r.irradiance.source, "country");
  assert.ok(r.ghi > 4.5 && r.ghi < 7);
});

// ---------- Recommendation text ----------

test("recommendation has no markdown, placeholders or bad values (EN and SW)", () => {
  const cases = [{}, { monthlyFuelCost: 400000 }, { availableSpace: 30 }, { irradiance: flat(3) }, { pvCoverage: 100, monthlyFuelCost: 900000 },
    { gridConnected: "no" }, { outageDays: 10, availableSpace: 30, monthlyFuelCost: 900000 }];
  for (const over of cases) {
    for (const lang of ["en", "sw"]) {
      const text = plain(E.generateRecommendation(run(over), lang));
      assert.ok(text.length > 20);
      assert.doesNotMatch(text, /\*\*|\{\d\}|NaN|undefined|Infinity|null|999/, `${lang} ${JSON.stringify(over)}`);
    }
  }
});

test("when nothing pays back, the advice is to keep the current fuel", () => {
  const r = run({ monthlyFuelCost: 30000 }); // the solar options pay back after more than 30 years
  assert.ok(r.solutions[0].paybackYears > 30);
  assert.equal(r.noneEconomical, true);
  const en = plain(E.generateRecommendation(r, "en"));
  assert.match(en, /keep your current fuel/);
  assert.match(en, /CO₂/);
  assert.match(en, /grants/);
  assert.equal(run({ monthlyFuelCost: 400000 }).noneEconomical, false);
});

test("recommendation never quotes a payback longer than 30 years", () => {
  const r = run({ monthlyFuelCost: 30000 });
  for (const lang of ["en", "sw"]) {
    const text = plain(E.generateRecommendation(r, lang));
    assert.match(text, /30/);
    assert.doesNotMatch(text, /\b(3[1-9]|[4-9]\d|\d{3,})(\.\d)? (years|miaka)|miaka (3[1-9]|[4-9]\d|\d{3,})/);
  }
});

test("vendors are only listed for solutions they sell", () => {
  const v = local(E.VENDORS).find(x => x.name === "Thermofield Industrial");
  assert.deepEqual(v.solutions, ["scheffler_lpg"]);
});

test("best option name is a bold segment", () => {
  const r = run({ monthlyFuelCost: 400000 });
  const segs = E.generateRecommendation(r, "en");
  assert.ok(segs.some(s => s.strong === E.solutionName(r.solutions[0], "en")));
});

test("every English text key has a Swahili translation", () => {
  const missing = local(Object.keys(E.T.en)).filter(k => !(k in E.T.sw));
  assert.deepEqual(missing, []);
});

test("t() fills placeholders and is safe with $ in values", () => {
  assert.equal(E.t("yearsShort", "en", 5), "5 yrs");
  assert.equal(E.t("recCurrentSpend", "en", "$&$1"), E.T.en.recCurrentSpend.split("{0}").join("$&$1"));
  assert.equal(E.t("noSuchKey", "en"), "noSuchKey");
});

// ---------- Fuzz: random and hostile inputs never produce NaN / Infinity ----------

function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

test("1,000 random schools give finite numbers", () => {
  const R = rand(42);
  const pick = arr => arr[Math.floor(R() * arr.length)];
  const weird = ["", null, undefined, "abc", -1, 0, NaN, Infinity, 1e9, "12"];
  const anyNum = (lo, hi) => (R() < 0.15 ? pick(weird) : Math.round(lo + R() * (hi - lo)));
  const allMeals = Object.keys(E.MEAL_TIMES);
  const allFoods = Object.keys(E.FOOD_ENERGY);
  const countries = ["kenya", "tanzania", "", "x"];

  for (let i = 0; i < 1000; i++) {
    const country = pick(countries);
    const regions = E.regionsFor(country === "tanzania" ? "tanzania" : "kenya");
    const input = {
      country, region: pick(regions), irradiance: R() < 0.1 ? { monthly: [pick(weird)] } : undefined,
      pvCoverage: R() < 0.3 ? pick(weird) : anyNum(0, 100), boardingShare: anyNum(0, 100),
      studentCount: anyNum(0, 5000), staffCount: anyNum(0, 300),
      schoolType: pick(["boarding", "day", "mixed", "?"]),
      attendanceRate: anyNum(0, 120), daysPerWeek: anyNum(0, 9), schoolWeeks: anyNum(0, 60),
      mealTimes: { lunch: { start: anyNum(0, 30), end: anyNum(0, 30) }, dinner: R() < 0.2 ? pick(weird) : undefined },
      mainFoodTimes: Object.fromEntries(allFoods.map(f => [f, anyNum(-3, 30)])),
      meals: allMeals.filter(() => R() < 0.6), mainFoods: allFoods.filter(() => R() < 0.4),
      lightFoods: allFoods.filter(() => R() < 0.3), lightFoodTimes: Object.fromEntries(allFoods.map(f => [f, anyNum(-3, 30)])),
      dishShareMode: pick(["times", "percent", "?"]), mainFoodPercent: Object.fromEntries(allFoods.map(f => [f, anyNum(-10, 130)])),
      availableSpace: anyNum(0, 1000), shading: pick(["yes", "partial", "no", undefined]),
      gridConnected: pick(["yes", "no", undefined]), solarInstalled: pick(["yes", "no", undefined]),
      outageDays: anyNum(-5, 40), currency: pick(["KES", "TZS", "USD", "EUR", "SEK", "X", undefined]),
      shadedAny: pick(["yes", "no", undefined]), unshadedSpace: anyNum(-10, 2000),
      fuelCosts: { lpg: anyNum(-10, 100000), firewood: anyNum(0, 100000), charcoal: R() < 0.2 ? pick(weird) : anyNum(0, 9e5) },
      firewoodKg: anyNum(-5, 5000), charcoalKg: anyNum(0, 5000), batteryInstalled: pick(["yes", "no", undefined]),
      batteryKWh: anyNum(-5, 500), batteryType: pick(["lifepo4", "?", undefined]), solarRoofFree: anyNum(-5, 5000), gridPrice: R() < 0.3 ? pick(weird) : anyNum(0, 500), solarKW: anyNum(-5, 50000),
      fuelTypes: ["lpg", "firewood", "charcoal", "electric", "gas"].filter(() => R() < 0.5),
      lpgCylinders: anyNum(0, 100), biomassKg: anyNum(0, 10000),
      monthlyFuelCost: anyNum(0, 2000000), potMaterial: pick(["aluminum", "stainless_steel", "cast_iron", "mixed"])
    };
    const r = E.calculateResults(input);
    const check = (v, path) => {
      if (typeof v === "number") assert.ok(Number.isFinite(v), `${path}=${v} for ${JSON.stringify(input)}`);
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) check(x, `${path}.${k}`);
    };
    check({ ...r, inputs: undefined, currency: undefined }, "results");
    for (const lang of ["en", "sw"]) {
      assert.doesNotMatch(plain(E.generateRecommendation(r, lang)), /NaN|undefined|Infinity|\{\d\}/);
    }
  }
});

// ---------- School calendar, induction kitchen and the hourly load for SAM ----------

test("national school calendars: days in session without mid-term breaks", () => {
  assert.deepEqual(local(E.calendarSummary("kenya")), { sessionDays: 235, sessionWeekdays: 173, weeks: 33.6 });
  assert.deepEqual(local(E.calendarSummary("tanzania")), { sessionDays: 272, sessionWeekdays: 198, weeks: 38.9 });
  const ke = E.schoolDays("kenya");
  assert.equal(ke.length, 365);
  assert.equal(ke[4], true); // 5 Jan, first day of term 1
  assert.equal(ke[3], false);
  assert.equal(ke[56], false); // 26 Feb, mid-term break
  assert.equal(ke[300], false); // 28 Oct, after term 3
});

test("blank weeks follow the calendar: boarders every day, day students on weekdays", () => {
  const boarding = run({ schoolWeeks: "" });
  assert.equal(boarding.annualMeals, 420 * 235 * 3);
  const day = run({ schoolWeeks: "", schoolType: "day" });
  assert.equal(day.annualMeals, Math.round(420 * 0.85 * 173) * 3);
  const tz = run({ schoolWeeks: "", country: "tanzania", region: "" });
  assert.equal(tz.annualMeals, 420 * 272 * 3);
});

test("pots: 0.5 litres a person, the shortfall in 100-litre pots, a pot on every hob", () => {
  const k = run({ pots: [{ litres: 100, material: "stainless_magnetic", count: 1 }, { litres: 200, material: "aluminum", count: 3 }] }).kitchen;
  assert.equal(k.diners, 420);
  assert.equal(k.litresNeeded, 210);
  assert.equal(k.compatibleLitres, 100);
  assert.equal(k.extraPotsForVolume, 2);
  assert.ok(k.extraPots >= k.hobs - 1); // every hob gets a pot
  const enough = run({ pots: [{ litres: 100, material: "cast_iron", count: 40 }] }).kitchen;
  assert.equal(enough.extraPots, 0);
  assert.equal(enough.needNewPots, false);
  assert.equal(run({ potMaterial: "stainless_steel" }).kitchen.extraPots, 0); // older single answer
  assert.ok(run({ potMaterial: "aluminum" }).kitchen.extraPots > 0);
});

test("hobs: the most demanding meal cooked within its window on 8 kW hobs at 85%", () => {
  const r = run();
  const k = r.kitchen;
  const lunch = k.meals.lunch; // beans is the most energy-hungry main dish on the menu (1.13)
  assert.ok(Math.abs(lunch.kwh - 420 * 1.0 * 0.5 * 1.13 / 3.6 / 0.85) < 1e-6);
  // porridge breakfast (0.96) in a 1.5-hour window needs more hobs than lunch in 2.5 hours
  assert.ok(k.meals.breakfast.hobs > lunch.hobs);
  assert.equal(lunch.hobs, Math.ceil(lunch.kwh / (8 * 2.5)));
  assert.equal(k.hobs, Math.max(...Object.values(k.meals).map(m => m.hobs)));
  // a longer cooking window needs fewer hobs
  const slow = run({ mealTimes: { lunch: { start: 7, end: 12.5 }, dinner: { start: 12.5, end: 18 }, breakfast: { start: 3.5, end: 6.5 } } });
  assert.ok(slow.kitchen.hobs < k.hobs);
});

test("hourly load: 8,760 hours, meals finish at the end of their window, the menu follows the week plan", () => {
  const r = run({ schoolWeeks: "" });
  const load = E.hourlyLoad(r.inputs, r.kitchen);
  assert.equal(load.kw.length, 8760);
  assert.ok(Math.abs(load.annualKWh - r.hourly.annualKWh) < 1);
  assert.ok(load.peakKW <= r.kitchen.hobs * 8 + 1e-6);
  // nothing during holidays or at night
  assert.equal(load.kw.slice(0, 4 * 24).reduce((s, v) => s + v, 0), 0); // 1–4 January
  for (let d = 4; d < 365; d++) for (const hr of [0, 1, 2, 3, 20, 21, 22, 23]) assert.equal(load.kw[d * 24 + hr], 0);
  // dish counts match the times per week (ugali 5, beans 5, rice 4 of 14 main meals)
  const main = load.rows.filter(x => x.meal === "lunch" || x.meal === "dinner");
  const count = f => main.filter(x => x.dish === f).length;
  assert.ok(Math.abs(count("ugali") / main.length - 5 / 14) < 0.03);
  assert.ok(Math.abs(count("rice") / main.length - 4 / 14) < 0.03);
  // same answers, same file
  assert.equal(E.samLoadCSV(load), E.samLoadCSV(E.hourlyLoad(r.inputs, r.kitchen)));
  assert.equal(E.samLoadCSV(load).trim().split("\n").length, 8760);
  assert.match(E.mealPlanCSV(load).split("\n")[1], /^2026-01-05,Mon,breakfast,/);
});

test("day school: no cooking at weekends; mixed school: boarders only at weekends", () => {
  const day = run({ schoolType: "day", schoolWeeks: "" });
  const dl = E.hourlyLoad(day.inputs, day.kitchen);
  assert.ok(dl.rows.every(x => ![0, 6].includes(new Date(Date.UTC(2026, 0, 1 + x.day)).getUTCDay())));
  const mixed = run({ schoolType: "mixed", boardingShare: 40, schoolWeeks: "" });
  const ml = E.hourlyLoad(mixed.inputs, mixed.kitchen);
  const sat = ml.rows.find(x => new Date(Date.UTC(2026, 0, 1 + x.day)).getUTCDay() === 6);
  const mon = ml.rows.find(x => new Date(Date.UTC(2026, 0, 1 + x.day)).getUTCDay() === 1);
  assert.equal(sat.diners, Math.round(420 * 0.4));
  assert.equal(mon.diners, Math.round(420 * 0.4 + 420 * 0.6 * 0.85));
});

test("heat per person comes from the school's own fuel when every fuel has an amount", () => {
  const months = 38 * 7 / 30;
  const r = run({ lpgCylinders: 19 });
  assert.equal(r.energySource, "fuel");
  // 19 × 13 kg × 47.3 MJ × 50% over 420 people × 30 days
  const perDay = 19 * 13 * 47.3 * 0.5 / (420 * 7 * 38 / months);
  assert.ok(Math.abs(r.energyPerDinerMJ - perDay) < 0.01);
  assert.ok(Math.abs(r.dailyEnergyTotal - 420 * perDay) < 1);
  // the hourly load and the hobs use the same heat
  const load = E.hourlyLoad(r.inputs, r.kitchen);
  // (the hourly year always follows the national calendar: 235 days in Kenya)
  assert.ok(Math.abs(load.annualKWh - 420 * perDay * 235 / 3.6 / 0.85) / load.annualKWh < 0.03);
  // wood: kg × 15.6 MJ × 15%; any fuel without an amount falls back to 1.0 MJ
  const wood = run({ fuelTypes: ["firewood"], firewoodKg: 3000 });
  assert.ok(Math.abs(wood.energyPerDinerMJ - 3000 * 15.6 * 0.15 / (420 * 7 * 38 / months)) < 0.01);
  assert.equal(run({ fuelTypes: ["lpg", "firewood"], lpgCylinders: 19, firewoodKg: "" }).energySource, "default");
  assert.equal(run().energySource, "default");
});

// ---------- Backup values for blank answers ----------

test("blank answers use backup values and are listed", () => {
  const r = run();
  const keys = local(r.assumed).map(a => a.key);
  for (const k of ["staff", "mealTimes", "menu_light", "gridPrice", "fuelAmount_lpg", "pots"]) assert.ok(keys.includes(k), k);
  assert.ok(!keys.includes("menu_main")); // the school chose its main dishes
  assert.deepEqual(local(r.inputs.lightFoods), ["porridge", "tea"]);
  // a quick answer set: no dishes, no shade answer, no equipment answers
  const q = E.calculateResults({ country: "tanzania", region: "Arusha", studentCount: 300, schoolType: "day",
    meals: ["lunch"], availableSpace: 100, gridConnected: "yes", fuelTypes: ["firewood"], monthlyFuelCost: 900000 });
  const qk = local(q.assumed).map(a => a.key);
  for (const k of ["attendance", "calendar", "menu_main", "shade", "gridPrice", "noEquipment", "fuelAmount_firewood", "pots"]) assert.ok(qk.includes(k), k);
  assert.equal(q.inputs.lpgCylinderKg, 15); // Tanzania's usual cylinder
  assert.equal(Math.round(q.inputs.firewoodKg), 9000); // TZS 900,000 ÷ TZS 100 a kg
  assert.equal(q.energySource, "default"); // estimated amounts are not the school's own
  assert.ok(q.solutions.length > 0);
});

test("the school's own answers are never replaced", () => {
  const r = run({ staffCount: 10, lpgCylinders: 19, lightFoods: ["tea"], mealTimes: { breakfast: { start: 5, end: 6 }, lunch: { start: 10, end: 12 }, dinner: { start: 15, end: 17 } },
    gridPrice: 30, batteryInstalled: "no", generatorInstalled: "no", pots: [{ litres: 100, material: "cast_iron", count: 5 }] });
  assert.deepEqual(local(r.assumed), []);
  assert.equal(r.energySource, "fuel");
});

test("dishes belong to main or light meals, and a school can add its own", () => {
  // tea is not a main dish and ugali is not a light dish: they are dropped from the wrong list
  const wrong = E.normalizeInputs({ ...SCHOOL, mainFoods: ["ugali", "tea"], lightFoods: ["ugali", "porridge"] });
  assert.deepEqual(local(wrong.mainFoods), ["ugali"]);
  assert.deepEqual(local(wrong.lightFoods), ["porridge"]);
  // own dish with a factor
  const own = run({ mainFoods: ["custom_1"], customDishes: [{ id: "custom_1", name: "Githeri", group: "main", mode: "factor", factor: 1.2 }] });
  assert.equal(own.inputs.customDishes[0].factor, 1.2);
  assert.equal(own.inputs.customDishes[0].ok, true);
  // own dish from fuel, compared with rice in the cooking test (9.626 kg firewood for 427 people = 0.85):
  // 12 kg firewood each time for 420 people
  const ref = (kg, people) => Math.round(kg / people / (9.626 / 427) * 0.85 * 100) / 100;
  const wood = run({ mainFoods: ["custom_1"], customDishes: [{ id: "custom_1", name: "Githeri", group: "main", mode: "fuel", fuel: "firewood", amount: 12, per: "time" }] });
  assert.equal(wood.inputs.customDishes[0].factor, ref(12, 420));
  // gas counts as firewood with the same useful heat: 1 kg gas = 47.3 × 0.5 / (15.6 × 0.15) kg wood
  const gas = run({ mainFoods: ["custom_1"], customDishes: [{ id: "custom_1", name: "G", group: "main", mode: "fuel", fuel: "lpg", amount: 1.2, per: "time" }] });
  assert.equal(gas.inputs.customDishes[0].factor, ref(1.2 * 47.3 * 0.5 / (15.6 * 0.15), 420));
  // a weekly amount is shared over the times a week the dish is served (14 here: the only main dish)
  const week = run({ mainFoods: ["custom_1"], customDishes: [{ id: "custom_1", name: "G", group: "main", mode: "fuel", fuel: "firewood", amount: 14 * 10, per: "week" }] });
  assert.equal(week.inputs.customDishes[0].factor, ref(10, 420));
  // the own dish's factor sets the main meals' energy
  const lo = run({ mainFoods: ["custom_1"], customDishes: [{ id: "custom_1", name: "G", group: "main", mode: "factor", factor: 0.5 }] });
  const hi = run({ mainFoods: ["custom_1"], customDishes: [{ id: "custom_1", name: "G", group: "main", mode: "factor", factor: 1.5 }] });
  assert.ok(hi.dailyEnergyTotal > lo.dailyEnergyTotal);
  // an own dish made for light meals cannot sit on the main list
  assert.deepEqual(local(E.normalizeInputs({ ...SCHOOL, mainFoods: ["custom_1"], customDishes: [{ id: "custom_1", name: "G", group: "light" }] }).mainFoods), []);
});

// ---------- Built-in e-cookers ----------

test("e-cookers: a third option at each coverage, sized on their own efficiency", () => {
  const r = run({ pvCoverages: [90, 100], irradiance: flat(5) });
  const ec = r.solutions.filter(s => s.id === "pv_ecooker");
  assert.deepEqual(local(ec.map(s => s.coverage).sort()), [100, 90]);
  const e90 = ec.find(s => s.coverage === 90), i90 = r.solutions.find(s => s.key === "pv_90");
  assert.equal(e90.key, "pvec_90");
  assert.equal(e90.variant, "ecooker_lpg");
  assert.equal(ec.find(s => s.coverage === 100).variant, "ecooker_battery");
  assert.equal(e90.requiresInduction, false);
  assert.equal(e90.needNewCookware, false);
  assert.equal(E.solutionName(e90, "en"), "Solar PV 90% + built-in e-cookers + LPG");
  // 92% instead of 85%: less electricity, so the array is never bigger than induction's
  const heat = E.calculateDemand(E.normalizeInputsForTest(SCHOOL)).dailyEnergyKWh;
  assert.equal(e90.details.pvSizeKW, Math.ceil(heat / 0.92 * 0.9 / (5 * 0.8)));
  assert.ok(e90.details.pvSizeKW <= i90.details.pvSizeKW);
  // both electric options get the opportunity cost against Scheffler
  assert.ok(e90.opportunityCost && i90.opportunityCost);
});

test("e-cookers: pots for 0.8 L a person, invoice prices with 16% VAT", () => {
  const r = run();
  const k = r.ecooker;
  assert.equal(k.diners, 420);
  assert.equal(k.litresNeeded, 336); // 420 × 0.8 L
  // 336 L: one 200 L pot, and the 136 L left needs another 200 L pot (more than 100 L)
  assert.equal(k.litres >= 336, true);
  assert.equal(k.forVolume, 2);
  assert.ok(k.powerKW >= k.meals[k.demandingMeal].kw - 1e-9); // the biggest meal fits its window
  const pv = r.solutions.find(s => s.id === "pv_ecooker");
  const kes = E.convertAmount(k.priceUSD * 1.16, "USD", "KES");
  assert.equal(pv.details.ecookerCapex, Math.round(kes));
  // a small school: one 100 L pot is enough
  const small = run({ studentCount: 100 }).ecooker;
  assert.equal(small.litresNeeded, 84);
  assert.equal(small.forVolume, 1);
  assert.ok(small.sizes.some(s => s.litres === 100 && s.count === 1));
});

test("e-cookers: hourly load uses their efficiency and average draw", () => {
  const r = run();
  const ind = E.hourlyLoad(r.inputs, r.kitchen), ec = E.hourlyLoad(r.inputs, r.ecooker);
  assert.ok(Math.abs(ec.annualKWh - ind.annualKWh * 0.85 / 0.92) < 1);
  assert.ok(ec.peakKW <= r.ecooker.powerKW + 1e-9);
  assert.ok(Math.abs(r.hourlyEcooker.annualKWh - ec.annualKWh) < 1);
});

// ---------- The school's other electricity use ----------

test("other use: a file of 8,760 or 24 values, headings and columns", () => {
  const year = "kW\n" + new Array(8760).fill("1.5").join("\n");
  assert.equal(E.parseLoadFile(year).values.length, 8760);
  const day = Array.from({ length: 24 }, (_, h) => `${h}:00;${h >= 7 && h < 17 ? "3,5" : "0,5"}`).join("\n");
  const d = E.parseLoadFile(day).values;
  assert.equal(d.length, 24);
  assert.equal(d[8], 3.5);
  assert.equal(E.parseLoadFile("1\n2\n3").error, "count");
  assert.equal(E.parseLoadFile("1\nx\n3").error, "notNumber");
  const r = run({ otherUseMode: "file", otherUseFile: { name: "day.csv", values: d } });
  // school days get the day, other days the lowest value
  assert.equal(r.otherUse.source, "file");
  assert.equal(r.otherUse.peakKW, 3.5);
  assert.ok(r.otherUse.annualKWh > 365 * 24 * 0.5);
  assert.equal(run().otherUse, null);
});

test("other use: estimate from the grid bill and generator diesel", () => {
  const r = run({ otherUseMode: "estimate", otherGridKWh: 1000, generatorInstalled: "yes", generatorFuelCost: 22776, generatorLitres: 100 });
  assert.equal(r.otherUse.source, "bills");
  // 1,000 kWh + 100 L × 3 kWh, every month
  assert.ok(Math.abs(r.otherUse.annualKWh - 12 * 1300) < 1);
  const inp = E.normalizeInputsForTest({ ...SCHOOL, otherUseMode: "estimate", otherGridKWh: 1000 });
  const kw = E.otherLoad(inp).kw;
  assert.ok(kw[2] > 0); // 20% runs at night too
  assert.ok(kw[24 * 40 + 10] > kw[24 * 40 + 2]); // a school day in February: busier at 10 than at 2
});

test("other use: a list of appliances replaces the bills", () => {
  const appliances = [
    { id: "a1", name: "lights", count: 50, watts: 20, hours: 4, when: "evening" },
    { id: "a2", name: "fridge", count: 1, watts: 150, hours: 24, when: "allday" }
  ];
  const r = run({ otherUseMode: "estimate", otherGridKWh: 5000, otherAppliances: appliances });
  assert.equal(r.otherUse.source, "appliances");
  const sessionDays = E.schoolDays("kenya").filter(Boolean).length;
  assert.ok(Math.abs(r.otherUse.annualKWh - (sessionDays * 50 * 20 * 4 / 1000 + 365 * 24 * 0.15)) < 1);
  assert.equal(r.otherUse.peakKW, 1.2); // 1 kW of lights in the evening + 0.15 kW fridge, to 0.1 kW
});
