// Engine tests: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadEngine } = require("./load-engine.js");

const E = loadEngine();

const SCHOOL = {
  country: "kenya", region: "Nairobi", studentCount: 400, staffCount: "", schoolType: "boarding",
  meals: ["breakfast", "lunch", "dinner"], daysPerWeek: 7, schoolWeeks: 38,
  foods: ["ugali", "beans", "rice"], availableSpace: 200, shading: "yes", electricalNeeds: "some",
  fuelTypes: ["lpg"], fuelType: "lpg", lpgCylinders: "", biomassKg: "",
  monthlyFuelCost: 48000, potMaterial: "aluminum"
};
const run = over => E.calculateResults({ ...SCHOOL, ...over });
const byId = (r, id) => r.solutions.find(s => s.id === id);
// Engine objects come from a vm sandbox; copy them into this realm before deepEqual
const local = v => JSON.parse(JSON.stringify(v));
const plain = segs => segs.map(s => (typeof s === "string" ? s : s.strong)).join("");

// ---------- Golden values (match the original v0.6.1 engine; see CHANGELOG) ----------

test("reference school: demand and baseline", () => {
  const r = run();
  assert.equal(r.totalDiners, 420); // 400 students + 5% staff
  assert.equal(r.annualMeals, 420 * 3 * 7 * 38);
  assert.equal(r.annualFuelCost, 425600); // 48,000 × 38 weeks × 7 / 30
  assert.equal(r.dailyEnergyTotal, 1594);
  assert.equal(r.annualCO2Baseline, 6595); // LPG at KES 2,500 per 13 kg cylinder
});

test("reference school: solution sizing and cost", () => {
  const r = run();
  assert.deepEqual(local(r.solutions.map(s => s.id)), ["scheffler_lpg", "pv_lpg", "pv_battery"]);
  const sch = byId(r, "scheffler_lpg");
  assert.equal(sch.capex, 7130000);
  assert.equal(sch.details.dishes, 9);
  assert.equal(sch.details.spaceRequired, 360);
  assert.equal(sch.tco30, 29309606);
  const pvb = byId(r, "pv_battery");
  assert.equal(pvb.capex, 45300000);
  assert.equal(pvb.details.pvSizeKW, 101);
  assert.equal(pvb.details.batteryKWh, 266);
  assert.equal(pvb.tco30, 88609529);
  const pvl = byId(r, "pv_lpg");
  assert.equal(pvl.capex, 20100000);
  assert.equal(pvl.details.pvSizeKW, 51);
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

// ---------- Knockouts and flags ----------

test("low sunshine removes every solar option", () => {
  const r = run({ ghi: 4.0 });
  assert.equal(r.ghiKnockout, true);
  assert.equal(r.solutions.length, 0);
  assert.match(plain(E.generateRecommendation(r, "en")), /solar/i);
});

test("Scheffler is removed below 50 m² or with full shade", () => {
  assert.equal(byId(run({ availableSpace: 30 }), "scheffler_lpg"), undefined);
  assert.equal(byId(run({ shading: "no" }), "scheffler_lpg"), undefined);
  assert.ok(byId(run({ availableSpace: 50 }), "scheffler_lpg"));
});

test("Scheffler is conditional with partial shade or too little space", () => {
  assert.equal(byId(run({ availableSpace: 500 }), "scheffler_lpg").conditional, false);
  assert.equal(byId(run({ availableSpace: 500, shading: "partial" }), "scheffler_lpg").conditional, true);
  const short = byId(run({ availableSpace: 200 }), "scheffler_lpg");
  assert.equal(short.conditional, true);
  assert.equal(short.details.spaceShortfall, 160);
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

test("cleared or silly week counts fall back instead of giving NaN", () => {
  for (const weeks of ["", null, undefined, "abc", 0, -5, NaN]) {
    const r = run({ schoolWeeks: weeks });
    assert.equal(r.inputs.schoolWeeks, 38, `weeks=${weeks}`);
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
    assert.ok(run({ fuelTypes: fuels }).annualCO2Baseline > 0, fuels.join("+"));
  }
});

test("entered cylinders override the spend-based LPG estimate", () => {
  const r = run({ lpgCylinders: 10 });
  const months = 38 * 7 / 30;
  assert.equal(r.annualCO2Baseline, Math.round(10 * 13 * 2.98 * months));
});

test("Tanzania uses TZS for every amount", () => {
  const ke = run();
  const tz = run({ country: "tanzania", region: "Dodoma", monthlyFuelCost: 48000 * 2650 / 155 });
  assert.equal(tz.currency.code, "TZS");
  const ratio = byId(tz, "scheffler_lpg").capex / byId(ke, "scheffler_lpg").capex;
  assert.ok(Math.abs(ratio - 2650 / 155) < 0.001);
});

test("unknown country or region falls back safely", () => {
  const r = run({ country: "uganda", region: "Kampala", ghi: null });
  assert.equal(r.currency.code, "KES");
  assert.equal(r.ghi, 5.3);
});

// ---------- Recommendation text ----------

test("recommendation has no markdown, placeholders or bad values (EN and SW)", () => {
  const cases = [{}, { monthlyFuelCost: 400000 }, { availableSpace: 30 }, { ghi: 3 },
    { electricalNeeds: "none" }, { electricalNeeds: "poor", availableSpace: 30, monthlyFuelCost: 900000 }];
  for (const over of cases) {
    for (const lang of ["en", "sw"]) {
      const text = plain(E.generateRecommendation(run(over), lang));
      assert.ok(text.length > 20);
      assert.doesNotMatch(text, /\*\*|\{\d\}|NaN|undefined|Infinity|null|999/, `${lang} ${JSON.stringify(over)}`);
    }
  }
});

test("recommendation never quotes a payback longer than 30 years", () => {
  const r = run({ monthlyFuelCost: 50000 }); // Scheffler saves a few hundred KES a year
  assert.ok(r.solutions[0].paybackYears > 30);
  for (const lang of ["en", "sw"]) {
    const text = plain(E.generateRecommendation(r, lang));
    assert.match(text, /30/);
    assert.doesNotMatch(text, /\b(3[1-9]|[4-9]\d|\d{3,})(\.\d)? (years|miaka)|miaka (3[1-9]|[4-9]\d|\d{3,})/);
  }
});

test("best option name is a bold segment", () => {
  const segs = E.generateRecommendation(run(), "en");
  assert.ok(segs.some(s => s.strong === "Scheffler + LPG Hybrid"));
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
    const regions = Object.keys(E.REGION_GHI[country] || E.REGION_GHI.kenya);
    const input = {
      country, region: pick(regions), ghi: R() < 0.1 ? pick(weird) : undefined,
      studentCount: anyNum(0, 5000), staffCount: anyNum(0, 300),
      schoolType: pick(["boarding", "day", "mixed", "?"]),
      attendanceRate: anyNum(0, 120), daysPerWeek: anyNum(0, 9), schoolWeeks: anyNum(0, 60),
      meals: allMeals.filter(() => R() < 0.6), foods: allFoods.filter(() => R() < 0.4),
      availableSpace: anyNum(0, 1000), shading: pick(["yes", "partial", "no", undefined]),
      electricalNeeds: pick(["well_served", "some", "poor", "none"]),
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
