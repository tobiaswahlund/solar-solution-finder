// ---------- RESULTS DISPLAY ----------

function formatMoney(amount, currency) {
  if (!Number.isFinite(amount)) return "—";
  // Small amounts (cost per meal) keep decimals: "KES 4.3", "USD 0.03"
  const strong = currency.rate < 50; // USD, EUR, SEK: one unit is worth a lot more
  const a = Math.abs(amount);
  const digits = amount === 0 || a >= 100 ? 0 : strong && a < 10 ? 2 : 1;
  return `${currency.symbol} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })}`;
}

// Clipboard API is missing on file:// and plain-http pages; fall back to execCommand.
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
  }
  return Promise.resolve().then(() => legacyCopy(text));
}
function legacyCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  if (!ok) throw new Error("copy failed");
}
function RecommendationText({
  segments
}) {
  return segments.map((seg, i) => typeof seg === "string" ? seg : h("strong", {
    key: i
  }, seg.strong));
}
function formatUSD(amount, currency) {
  return currency.code === "USD" ? "" : `$${(amount / currency.rate).toFixed(2)}`;
}
// Buttons for the PV coverage: Full, 95, 90, 85 %, or a custom number
function CoverageSelector({
  coverages,
  onCoverage,
  lang
}) {
  // Several levels can be on at once; each one gets its own row in the comparison
  const presets = ASSUMPTIONS.PV_COVERAGE_OPTIONS;
  const customValue = coverages.find(c => !presets.includes(c));
  const [custom, setCustom] = useState(customValue ?? "");
  const [customOpen, setCustomOpen] = useState(customValue !== undefined);
  const chip = (active, label, onClick, testId) => h("button", {
    type: "button",
    "aria-pressed": active,
    "data-testid": testId,
    onClick: onClick,
    style: {
      padding: "8px 14px",
      borderRadius: 20,
      border: `1px solid ${active ? colors.primary : colors.border}`,
      background: active ? colors.primary : "#fff",
      color: active ? "#fff" : colors.text,
      fontSize: 14,
      fontWeight: active ? 700 : 400,
      cursor: "pointer"
    }
  }, active ? "\u2713 " : "", label);
  const toggle = c => {
    if (coverages.includes(c)) {
      if (coverages.length > 1) onCoverage(coverages.filter(x => x !== c));
    } else onCoverage([...coverages, c]);
  };
  const presetsOnly = coverages.filter(c => presets.includes(c));
  const toggleCustom = () => {
    if (!customOpen) return setCustomOpen(true);
    if (presetsOnly.length === 0) return; // keep at least one level
    setCustomOpen(false);
    if (customValue !== undefined) onCoverage(presetsOnly);
  };
  const applyCustom = v => {
    setCustom(v);
    const n = Number(v);
    if (v !== "" && Number.isFinite(n) && n >= ASSUMPTIONS.PV_MIN_COVERAGE && n <= 100) {
      const r = Math.round(n);
      onCoverage(presets.includes(r) ? [...new Set([...presetsOnly, r])] : [...presetsOnly, r]);
    }
  };
  return h(Card, null, h("div", {
    style: {
      fontSize: 13,
      textTransform: "uppercase",
      letterSpacing: 1,
      color: colors.textSecondary,
      marginBottom: 6
    }
  }, t("pvCoverageTitle", lang)), h("p", {
    style: {
      fontSize: 13,
      color: colors.textSecondary,
      margin: "0 0 10px 0",
      lineHeight: 1.5
    }
  }, t("pvCoverageDesc", lang)), h("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      gap: 8,
      alignItems: "center"
    }
  }, presets.map(c => h(Fragment, {
    key: c
  }, chip(coverages.includes(c), c === 100 ? t("pvCoverageFull", lang) : `${c}%`, () => toggle(c), "coverage-" + c))), chip(customOpen, t("pvCoverageCustom", lang), toggleCustom, "coverage-custom"), customOpen && h("div", {
    style: {
      width: 90
    }
  }, h(Input, {
    value: custom,
    min: ASSUMPTIONS.PV_MIN_COVERAGE,
    max: 100,
    "aria-label": t("pvCoverageCustom", lang),
    onChange: applyCustom,
    placeholder: "70"
  }))));
}
// Save a text file from the page: through the claude.ai viewer when the page runs there,
// otherwise as an ordinary browser download (a local copy of index.html)
async function downloadText(name, text) {
  const downloads = window.claude && typeof window.claude.use === "function" ? await window.claude.use("downloads").catch(() => null) : null;
  if (downloads) {
    try {
      await downloads.save({
        filename: name,
        data: text
      });
    } catch (e) {
      console.warn("download not saved", e && e.code);
    }
    return;
  }
  try {
    const url = URL.createObjectURL(new Blob([text], {
      type: "text/csv"
    }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    console.warn("download failed", e);
  }
}
// What the local SAM program needs: the hourly cooking load, the place, today's equipment,
// the grid (or backup gas) price and the standard components, all in the chosen currency
// (appliance: "induction" hobs or built-in "ecooker" pots)
function samPayload(results, appliance = "induction") {
  const A = ASSUMPTIONS, inp = results.inputs, e = results.electricity;
  const curr = currencyFor(inp.currency);
  const kitchen = appliance === "ecooker" && results.ecooker ? results.ecooker : results.kitchen;
  const load = hourlyLoad(inp, kitchen);
  const loc = schoolLocation(inp);
  const facing = { north: 0, east: 90, south: 180, west: 270 }[e.solarFacing];
  const comps = { ...A.SAM_COMPONENTS_KES };
  for (const k of ["panel_price", "battery_price", "inverter_price"]) comps[k] = Math.round(comps[k] * curr.fromKES * 100) / 100;
  let grid;
  if (e.gridConnected === "yes" && e.pricePerKWh > 0) {
    grid = { kind: "grid", price_per_kwh: e.pricePerKWh, fixed_per_month: e.gridFixedCharge || 0, net_metering: e.gridExport === "net" };
  } else {
    // Off the grid the shortfall is cooked with gas: gas for the heat 1 kWh in the cooker gives
    const localCode = COUNTRY_CURRENCY[inp.country];
    const kgPerKWh = 3.6 * kitchen.efficiency / (A.LPG_MJ_PER_KG * A.STOVE_EFFICIENCY.lpg);
    grid = { kind: "gas", price_per_kwh: Math.round(convertAmount(A.FUEL_PRICE_PER_KG[inp.country].lpg, localCode, inp.currency) * kgPerKWh * 100) / 100, fixed_per_month: 0 };
  }
  return {
    version: 1,
    school: inp.schoolName || "",
    currency: inp.currency,
    location: { lat: loc.lat, lon: loc.lon, tz: 3, source: loc.source },
    monthly_ghi: inp.irradiance.monthly,
    appliance: kitchen.appliance,
    load_kw: load.kw.map(x => Math.round(x * 1000) / 1000),
    // the school's other electricity use (lights, computers, pumps), when given
    other_load_kw: (o => o ? o.kw.map(x => Math.round(x * 1000) / 1000) : null)(otherLoad(inp)),
    // e-cooker elements switch on and off: all on at once is the inverter's peak, not the hourly average
    peak_kw: kitchen.peakKW,
    existing: {
      pv_kw: e.solarInstalled === "yes" ? e.solarKW : 0,
      inverter_kw: e.solarInverterKW || 0,
      tilt: e.solarFacing === "flat" ? 0 : e.solarTilt,
      mounting: e.solarMounting,
      azimuth: facing === undefined ? null : facing,
      battery_kwh: e.batteryInstalled === "yes" ? e.batteryKWh : 0,
      battery_power_kw: e.batteryPowerKW || 0,
      min_soc: e.batteryMinSoc
    },
    grid,
    components: { ...comps, losses: comps.losses - A.SOILING_IN_SAM_LOSSES + A.SOILING_PCT[inp.newPv.cleaning || "monthly"] },
    // the new panels: tilt and direction when the school gave them, else SAM faces them at the equator
    new_pv: {
      tilt: inp.newPv.facing === "flat" ? 0 : inp.newPv.tilt,
      azimuth: (f => f === undefined ? null : f)({ north: 0, east: 90, south: 180, west: 270 }[inp.newPv.facing]),
      mounting: inp.newPv.mounting
    },
    targets: A.SAM_TARGETS
  };
}

// Results of the local SAM program: today's system, and the cheapest set of standard
// panels, batteries and inverters for each coverage target
function SamCard({
  results,
  curr,
  lang
}) {
  const [status, setStatus] = useState("checking"); // checking, offline, ready, running, done, error
  const [out, setOut] = useState(null);
  const [error, setError] = useState("");
  const [appliance, setAppliance] = useState("induction");
  const url = ASSUMPTIONS.SAM_SERVER_URL;
  const check = () => {
    setStatus("checking");
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = setTimeout(() => ctl && ctl.abort(), 2000);
    fetch(url + "/health", { signal: ctl ? ctl.signal : undefined }).then(r => r.json()).then(j => {
      clearTimeout(timer);
      setStatus(j && j.ok ? "ready" : "offline");
    }).catch(() => {
      clearTimeout(timer);
      setStatus("offline");
    });
  };
  useEffect(check, []);
  const run = () => {
    setStatus("running");
    setError("");
    fetch(url + "/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(samPayload(results, appliance))
    }).then(r => r.json()).then(j => {
      if (j.error) throw new Error(j.error);
      setOut(j);
      setStatus("done");
    }).catch(e => {
      setError(String(e && e.message || e));
      setStatus("error");
    });
  };
  const download = () => downloadText("sam-input-" + results.inputs.country + "-" + appliance + ".json", JSON.stringify(samPayload(results, appliance)));
  const pick = a => () => {
    if (a === appliance) return;
    setAppliance(a);
    setOut(null);
    if (status === "done" || status === "error") setStatus("ready");
  };
  const money = v => formatMoney(v, curr);
  const n = v => Math.round(v).toLocaleString("en-US");
  const avg = arr => arr.reduce((s, x) => s + x, 0) / arr.length;
  const p = (text, testId, style) => h("p", {
    "data-testid": testId,
    style: { fontSize: 14, lineHeight: 1.6, margin: "0 0 10px 0", ...style }
  }, text);
  const cell = { padding: "6px 8px", borderBottom: `1px solid ${colors.border}`, textAlign: "right", whiteSpace: "nowrap" };
  const backup = out && results.electricity.gridConnected !== "yes" ? "Gas" : "Grid";
  return h(Card, {
    testId: "sam"
  }, h("div", {
    style: { fontSize: 13, textTransform: "uppercase", letterSpacing: 1, color: colors.textSecondary, marginBottom: 12 }
  }, t("samTitle", lang)), p(t("samIntro", lang)), p(status === "checking" ? t("samChecking", lang) : status === "offline" ? t("samOffline", lang) : status === "running" ? t("samRunning", lang) : status === "error" ? t("samError", lang, error) : t("samReady", lang), "sam-status", {
    color: status === "error" ? colors.danger : status === "offline" ? colors.textSecondary : colors.text
  }), results.ecooker && h("div", {
    style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 12, fontSize: 14 }
  }, t("samAppliance", lang), ":", ["induction", "ecooker"].map(a => h(Button, {
    key: a,
    onClick: pick(a),
    variant: appliance === a ? "primary" : "secondary",
    disabled: status === "running",
    testId: "sam-appliance-" + a
  }, t(a === "ecooker" ? "samApplianceEcooker" : "samApplianceInduction", lang)))), h("div", {
    style: { display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }
  }, h(Button, {
    onClick: run,
    disabled: status !== "ready" && status !== "done" && status !== "error",
    testId: "sam-run"
  }, t("samRun", lang)), status === "offline" && h(Button, {
    onClick: check,
    variant: "secondary",
    testId: "sam-retry"
  }, t("samRetry", lang)), h(Button, {
    onClick: download,
    variant: "secondary",
    testId: "sam-download"
  }, t("samDownload", lang))), out && h("div", {
    "data-testid": "sam-result"
  }, p(t(results.electricity.gridConnected === "yes" ? "samToday" : "samTodayGas", lang, n(out.current.grid_kwh), money(avg(out.current.cost_monthly)), out.current.coverage), "sam-today"), h("div", {
    style: { overflowX: "auto" }
  }, h("table", {
    style: { borderCollapse: "collapse", fontSize: 13, width: "100%" }
  }, h("thead", null, h("tr", null, ["samColTarget", "samColPanels", "samColBatteries", "samColInverters", "samColUpfront", backup === "Gas" ? "samColGas" : "samColGrid", "samColTotal"].map(k => h("th", {
    key: k,
    style: { ...cell, fontWeight: 600, textAlign: k === "samColTarget" ? "left" : "right" }
  }, t(k, lang, out.components.years))))), h("tbody", null, out.options.map(o => h("tr", {
    key: o.target,
    "data-testid": "sam-option-" + o.target,
    style: o.target === out.cheapest_target ? { background: colors.primaryLight } : null
  }, h("td", { style: { ...cell, textAlign: "left" } }, o.target + "%", o.target === out.cheapest_target && " ★"), o.unreachable ? h("td", {
    colSpan: 6,
    style: { ...cell, textAlign: "left" }
  }, t("samUnreachable", lang)) : [h("td", { key: "p", style: cell }, n(o.panels), " (", o.new_pv_kw, " kW)"), h("td", { key: "b", style: cell }, n(o.batteries), " (", n(o.new_battery_kwh), " kWh)"), h("td", { key: "i", style: cell }, n(o.inverters)), h("td", { key: "c", style: cell }, money(o.capex)), h("td", { key: "g", style: cell }, money(avg(o.cost_monthly))), h("td", { key: "t", style: cell }, money(o.total_cost))]))))), out.other_kwh > 0 && p(t("samOther", lang, n(out.cooking_kwh), n(out.other_kwh)), "sam-other", { marginTop: 10 }), (o => o && out.components.degradation > 0 && p(t("samAgeing", lang, out.components.degradation, out.components.years, o.target, o.coverage_last_year), "sam-ageing", { marginTop: 10 }))(out.options.find(o => !o.unreachable && o.coverage_last_year !== undefined && o.target === Math.max(...out.options.filter(x => !x.unreachable).map(x => x.target)))), (j => j && p(t(j.flag ? "samOversize" : "samNoOversize", lang, j.jump_pct, j.limit_pct), "sam-oversize", {
    marginTop: 10, color: j.flag ? colors.warning || colors.accent : colors.text
  }))(out.oversize_100), (r => r && p(r.error ? t("samYearsNone", lang) : r.worst_coverage >= 100 ? t("samYearsOk", lang, r.years[0], r.years[1]) : r.sized_for_worst && !r.sized_for_worst.unreachable ? t("samYearsWorst", lang, r.years[0], r.years[1], r.worst_year, r.worst_coverage, n(r.sized_for_worst.panels), n(r.sized_for_worst.batteries), money(r.sized_for_worst.capex), r.extra_capex_pct) : t("samYearsWorstNone", lang, r.years[0], r.years[1], r.worst_year, r.worst_coverage), "sam-years"))(out.real_years), p(t("samNotes", lang, out.components.panel_w, out.components.battery_kwh, out.components.inverter_kw, out.weather, out.simulations, out.seconds, out.components.years), "sam-notes", {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 10
  })));
}

// "2 × 200 L, 1 × 100 L"
function ecookerSizesText(sizes) {
  return sizes.map(e => e.count + " \xD7 " + e.litres + " L").join(", ");
}

// Induction kitchen (pots, 8 kW hobs), the built-in e-cookers, and the hourly year for SAM
function KitchenCard({
  results,
  lang
}) {
  const k = results.kitchen,
    y = results.hourly,
    inputs = results.inputs;
  const meal = k.demandingMeal ? k.meals[k.demandingMeal] : null;
  const n = v => Math.round(v).toLocaleString("en-US");
  const country = inputs.country === "tanzania" ? "Tanzania" : "Kenya";
  const save = kind => () => {
    const load = hourlyLoad(inputs, k);
    const base = "school-cooking-load-" + inputs.country;
    if (kind === "sam") downloadText(base + "-8760-kW.csv", samLoadCSV(load));else downloadText(base + "-meal-plan.csv", mealPlanCSV(load));
  };
  const p = (text, testId) => h("p", {
    "data-testid": testId,
    style: {
      fontSize: 14,
      lineHeight: 1.6,
      margin: "0 0 10px 0"
    }
  }, text);
  return h(Card, {
    testId: "kitchen"
  }, h("div", {
    style: {
      fontSize: 13,
      textTransform: "uppercase",
      letterSpacing: 1,
      color: colors.textSecondary,
      marginBottom: 12
    }
  }, t("kitchenTitle", lang)), p(k.legacyOk ? t("kitchenPotsOk", lang, n(k.diners), n(k.litresNeeded)) : t("kitchenPots", lang, n(k.diners), n(k.litresNeeded), n(k.compatibleLitres), k.extraPotsForVolume), "kitchen-pots"), p(results.energySource === "fuel" ? t("kitchenEnergyFuel", lang, results.energyPerDinerMJ.toLocaleString("en-US")) : t("kitchenEnergyDefault", lang, results.energyPerDinerMJ.toLocaleString("en-US")), "kitchen-energy"), meal && p(t("kitchenHobs", lang, k.hobs, t(MEAL_KEYS[k.demandingMeal], lang).toLowerCase(), n(meal.kwh), formatClock(meal.start), formatClock(meal.end)), "kitchen-hobs"), k.extraPots > k.extraPotsForVolume && p(t("kitchenPotsHobs", lang, k.hobs, k.extraPots), "kitchen-pots-hobs"), p(t("kitchenYear", lang, n(y.annualKWh), y.schoolDays, country, y.peakKW.toLocaleString("en-US")), "kitchen-year"), (ec => ec && ec.demandingMeal && p(t("kitchenEcooker", lang, n(ec.litres), n(ec.diners), ecookerSizesText(ec.sizes), t(MEAL_KEYS[ec.demandingMeal], lang).toLowerCase(), n(ec.meals[ec.demandingMeal].kwh), formatClock(ec.meals[ec.demandingMeal].start), formatClock(ec.meals[ec.demandingMeal].end), (Math.round(ec.powerKW * 10) / 10).toLocaleString("en-US"), n(results.hourlyEcooker.annualKWh), results.hourlyEcooker.peakKW.toLocaleString("en-US")), "kitchen-ecooker"))(results.ecooker), (o => o && p(t("kitchenOther_" + o.source, lang, n(o.annualKWh), o.peakKW.toLocaleString("en-US")), "kitchen-other"))(results.otherUse), (b => b.batteryInstalled === "yes" && b.batteryKWh > 0 && p(t("kitchenBattery", lang, [
    b.batteryKWh.toLocaleString("en-US") + " kWh",
    b.batteryType && t("battery_" + b.batteryType, lang),
    b.batteryVoltage && (b.batteryVoltage === "high" ? t("batteryVoltageHigh", lang) : b.batteryVoltage + " V"),
    b.batteryPowerKW && b.batteryPowerKW.toLocaleString("en-US") + " kW",
    b.batteryMinSoc !== null && t("batteryMinSoc", lang).replace(/ \(%\)$/, "").toLowerCase() + " " + b.batteryMinSoc + "%",
    b.batteryCoupling && b.batteryCoupling.toUpperCase(),
    b.batteryYear && String(b.batteryYear)
  ].filter(Boolean).join(", ")), "kitchen-battery"))(results.electricity), (e => e.solarInstalled === "yes" && e.solarKW > 0 && p(t("kitchenSolar", lang, [
    e.solarKW.toLocaleString("en-US") + " kWp",
    e.solarInverterKW && e.solarInverterKW.toLocaleString("en-US") + " kW AC",
    e.solarModuleType && t("solarModule_" + e.solarModuleType, lang),
    e.solarMounting && t("solarMounting_" + e.solarMounting, lang).toLowerCase(),
    e.solarFacing && t("solarFacing_" + e.solarFacing, lang).toLowerCase(),
    e.solarTilt !== null && e.solarTilt + "°",
    e.solarYear && String(e.solarYear)
  ].filter(Boolean).join(", ")), "kitchen-solar"))(results.electricity), (e => e.gridConnected === "yes" && p(t("kitchenGrid", lang, [
    e.pricePerKWh !== null && results.inputs.currency + " " + e.pricePerKWh.toLocaleString("en-US") + "/kWh",
    e.gridFixedCharge !== null && results.inputs.currency + " " + e.gridFixedCharge.toLocaleString("en-US") + "/" + (lang === "sw" ? "mwezi" : "month"),
    e.gridExport && t("gridExport_" + e.gridExport, lang).toLowerCase(),
    e.outageDays !== null && t("outageDays", lang).toLowerCase() + " " + e.outageDays,
    e.outageHours !== null && e.outageHours + " h"
  ].filter(Boolean).join(", ")), "kitchen-grid"))(results.electricity), h("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      gap: 10,
      marginTop: 6
    }
  }, h(Button, {
    onClick: save("sam"),
    variant: "primary",
    testId: "download-sam"
  }, t("downloadSam", lang)), h(Button, {
    onClick: save("plan"),
    variant: "secondary",
    testId: "download-plan"
  }, t("downloadPlan", lang))), h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 8
    }
  }, t("downloadSamSub", lang)));
}
// The answers left blank and the backup values used for them
function assumedText(a, lang) {
  const list = items => items.join(", ");
  const n = v => Number(v).toLocaleString("en-US");
  switch (a.key) {
    case "mealTimes": return t("assumed_mealTimes", lang, list(a.args[0].map(m => t(MEAL_KEYS[m], lang).toLowerCase())));
    case "calendar": return t("assumed_calendar", lang, a.args[0], a.args[1] === "tanzania" ? "Tanzania" : "Kenya");
    case "menu_main":
    case "menu_light": return t("assumed_" + a.key, lang, list(a.args[0].map(f => t(FOOD_KEYS[f], lang).toLowerCase())));
    case "gridPrice": return t("assumed_gridPrice", lang, a.args[1], n(a.args[0]));
    case "generatorLitres": return t("assumed_generatorLitres", lang, n(a.args[0]), a.args[2], n(a.args[1]));
    case "fuelAmount_lpg": return t("assumed_fuelAmount_lpg", lang, n(a.args[0]), a.args[1], a.args[3], n(a.args[2]));
    case "fuelAmount_firewood":
    case "fuelAmount_charcoal": return t("assumed_" + a.key, lang, n(a.args[0]), a.args[2], n(a.args[1]));
    default: return t("assumed_" + a.key, lang, ...a.args);
  }
}
function AssumedCard({
  results,
  onAdvanced,
  lang
}) {
  const items = results.assumed || [];
  if (items.length === 0) return null;
  return h(Card, {
    testId: "assumed"
  }, h("div", {
    style: {
      fontSize: 13,
      textTransform: "uppercase",
      letterSpacing: 1,
      color: colors.textSecondary,
      marginBottom: 8
    }
  }, t("assumedTitle", lang)), h("p", {
    style: {
      fontSize: 14,
      lineHeight: 1.6,
      margin: "0 0 8px 0"
    }
  }, t(onAdvanced ? "assumedIntroQuick" : "assumedIntro", lang)), h("ul", {
    style: {
      fontSize: 14,
      lineHeight: 1.6,
      margin: "0 0 4px 0",
      paddingLeft: 20
    }
  }, items.map(a => h("li", {
    key: a.key,
    "data-testid": "assumed-" + a.key
  }, assumedText(a, lang)))), onAdvanced && h(Button, {
    onClick: onAdvanced,
    testId: "more-exact",
    style: {
      marginTop: 10
    }
  }, t("moreExact", lang)));
}
function ResultsView({
  results,
  onRestart,
  onEdit,
  onAdvanced,
  onCoverage,
  onCurrency,
  lang,
  copied,
  setCopied
}) {
  const inputs = results.inputs; // cleaned inputs, same ones the numbers were computed from
  const curr = results.currency;
  const mobile = useIsMobile();
  if (results.ghiKnockout) {
    return h("div", null, h("h2", {
      style: {
        fontSize: 24,
        fontWeight: 700,
        marginBottom: 12,
        color: colors.danger
      }
    }, t("assessmentComplete", lang)), h(Alert, {
      type: "danger"
    }, lang === "sw" ? h(Fragment, null, h("strong", null, "Rasilimali ya jua haitoshi."), " Kulingana na eneo lako (", inputs.region, "), viwango vya nishati ya jua (", results.ghi, " kWh/m\xB2/siku) viko chini ya kiwango cha chini cha ", ASSUMPTIONS.GHI_KNOCKOUT, " kWh/m\xB2/siku. Suluhisho za kupikia kwa jua hazitakuwa na thamani katika eneo hili.") : h(Fragment, null, h("strong", null, "Solar resource insufficient."), " Based on your location (", inputs.region, "), solar energy levels (", results.ghi, " kWh/m\xB2/day) are below the minimum threshold of ", ASSUMPTIONS.GHI_KNOCKOUT, " kWh/m\xB2/day. Solar cooking solutions are unlikely to be cost-effective at this site.")), h(Card, null, h("p", {
      style: {
        fontSize: 15,
        lineHeight: 1.6,
        color: colors.textSecondary
      }
    }, lang === "sw" ? "Tunapendekeza kuongea na mshauri wa nishati wa eneo kuhusu kuboresha ufanisi wa LPG au chaguzi za biogas." : "We recommend speaking with a local energy advisor about LPG efficiency improvements or biogas options. A vendor site visit may still identify site-specific factors that this screening tool cannot capture.")), h("div", {
      style: {
        display: "flex",
        flexWrap: "wrap",
        gap: 10
      }
    }, h(Button, {
      onClick: onEdit,
      variant: "secondary"
    }, t("editAnswers", lang)), h(Button, {
      onClick: onRestart,
      variant: "secondary"
    }, lang === "sw" ? "Anza Tathmini Mpya" : "Start New Assessment")));
  }
  const recommendation = generateRecommendation(results, lang);
  // Vendors only for solutions still in the results
  const vendors = VENDORS.filter(v => v.solutions.some(id => results.solutions.some(s => s.id === id)));
  const pvSolution = results.solutions.find(s => s.electric);
  return h("div", null, h("div", {
    style: {
      background: `linear-gradient(135deg, ${colors.primaryDark}, ${colors.primary})`,
      borderRadius: 12,
      padding: mobile ? 18 : 28,
      marginBottom: 20,
      color: "#fff"
    }
  }, h("div", {
    style: {
      fontSize: 13,
      textTransform: "uppercase",
      letterSpacing: 1.5,
      opacity: 0.8,
      marginBottom: 8
    }
  }, t("assessmentComplete", lang)), h("h2", {
    style: {
      fontSize: 24,
      fontWeight: 700,
      margin: 0,
      marginBottom: 4,
      color: "#fff"
    }
  }, inputs.schoolName || (lang === "sw" ? "Shule Yako" : "Your School")), onCurrency && h("div", {
    style: {
      display: "inline-block",
      background: "#fff",
      borderRadius: 8,
      padding: "4px 8px",
      margin: "6px 0"
    }
  }, h(CurrencySelect, {
    data: inputs,
    onChange: onCurrency,
    lang: lang
  })), h("p", {
    style: {
      fontSize: 14,
      opacity: 0.85,
      margin: 0
    }
  }, dinersText(inputs, results.totalDiners, lang), " \xB7 ", results.annualMeals.toLocaleString("en-US"), " ", lang === "sw" ? "milo/mwaka" : "meals/year", " \xB7 ", t("irrAnnual", lang, results.irradiance.annual.toFixed(2)), ", ", t("irrWorst", lang, results.irradiance.worst.toFixed(2), t("month_" + MONTH_KEYS[results.irradiance.worstMonth], lang)))), h(Card, null, h("div", {
    style: {
      fontSize: 13,
      textTransform: "uppercase",
      letterSpacing: 1,
      color: colors.textSecondary,
      marginBottom: 8
    }
  }, t("yourBaseline", lang)), h("div", {
    style: {
      display: "grid",
      gridTemplateColumns: mobile ? "1fr" : "1fr 1fr 1fr",
      gap: mobile ? 12 : 16
    }
  }, h("div", null, h("div", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      color: colors.text
    }
  }, formatMoney(inputs.monthlyFuelCost, curr)), h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary
    }
  }, t("monthlyFuelCostLabel", lang))), h("div", null, h("div", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      color: colors.text
    }
  }, formatMoney(results.currentCostPerMeal, curr)), h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary
    }
  }, lang === "sw" ? "Gharama ya nishati kwa mlo" : "Energy cost per meal", " ", h(InfoTip, {
    term: "energyCostPerMeal",
    lang: lang
  }))), h("div", null, h("div", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      color: colors.text
    }
  }, results.annualCO2Baseline.toLocaleString("en-US"), " kg"), h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary
    }
  }, t("co2PerYear", lang)), results.co2Missing && results.co2Missing.length > 0 && h("div", {
    "data-testid": "co2-missing",
    style: {
      fontSize: 12,
      color: colors.warning,
      marginTop: 4
    }
  }, t("co2Missing", lang, results.co2Missing.map(f => t({
    lpg: "fuelLPG",
    firewood: "fuelFirewood",
    charcoal: "fuelCharcoal",
    electric: "fuelElectric"
  }[f], lang)).join(", ")))))), results.electricity.generatorInstalled === "yes" && h(Card, {
    testId: "generator-result"
  }, h("div", {
    style: {
      fontSize: 14,
      lineHeight: 1.6,
      color: colors.text
    }
  }, h("strong", null, t("generatorResultTitle", lang)), " ", t("generatorResult", lang, formatMoney(results.electricity.generatorFuelCost, curr)), results.electricity.generatorCO2PerMonth !== null && " " + t("generatorResultCO2", lang, results.electricity.generatorLitres.toLocaleString("en-US"), results.electricity.generatorCO2PerMonth.toLocaleString("en-US")))), h(Card, {
    style: {
      borderLeft: `4px solid ${colors.primary}`
    }
  }, h("div", {
    style: {
      fontSize: 13,
      textTransform: "uppercase",
      letterSpacing: 1,
      color: colors.primary,
      marginBottom: 8,
      fontWeight: 600
    }
  }, t("recommendation", lang)), h("p", {
    style: {
      fontSize: 15,
      lineHeight: 1.65,
      color: colors.text,
      margin: 0
    }
  }, h(RecommendationText, {
    segments: recommendation
  }))), h(Card, {
    style: {
      background: colors.primaryLight,
      border: `1px solid ${colors.primary}40`
    }
  }, h("div", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      color: colors.primaryDark,
      marginBottom: 8
    }
  }, lang === "sw" ? "Hatua inayofuata" : "What to do next"), h("div", {
    style: {
      fontSize: 14,
      lineHeight: 1.6,
      color: colors.text,
      marginBottom: 12
    }
  }, lang === "sw" ? "Wasiliana na muuzaji kwa tathmini ya eneo na bei kamili. Unaweza pia kushiriki matokeo haya na msimamizi wako wa fedha au bodi ya shule." : "Contact a vendor for a site assessment and firm quote. You can also share these results with your bursar or school board to start the conversation."), vendors.length === 0 ? h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary
    }
  }, t("vendorNone", lang)) : vendors.map(v => h("div", {
    key: v.name,
    style: {
      padding: 12,
      background: "#fff",
      borderRadius: 8,
      border: `1px solid ${colors.border}`,
      marginBottom: 6
    }
  }, h("div", {
    style: {
      fontWeight: 600,
      marginBottom: 2
    }
  }, v.name), h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary
    }
  }, v.what), h("a", {
    href: "tel:" + v.tel,
    style: {
      fontSize: 14,
      color: colors.primary,
      fontWeight: 600,
      textDecoration: "none",
      display: "inline-block",
      marginTop: 6
    }
  }, "\uD83D\uDCDE ", v.phone)))), pvSolution && h(CoverageSelector, {
    coverages: inputs.pvCoverages,
    onCoverage: onCoverage,
    lang: lang
  }), h(Card, null, h("div", {
    style: {
      fontSize: 13,
      textTransform: "uppercase",
      letterSpacing: 1,
      color: colors.textSecondary,
      marginBottom: 16
    }
  }, t("solutionComparison", lang)), mobile ?
  
  /* Mobile: stacked solution cards */
  h("div", null, results.solutions.map((s, i) => h("div", {
    key: s.key || s.id,
    style: {
      padding: 14,
      borderRadius: 8,
      marginBottom: 10,
      background: i === 0 ? colors.primaryLight : colors.light,
      border: `1px solid ${i === 0 ? colors.primary + "40" : colors.border}`
    }
  }, h("div", {
    style: {
      fontWeight: 700,
      fontSize: 15,
      marginBottom: 8
    }
  }, i === 0 && h("span", {
    style: {
      fontSize: 10,
      background: colors.primary,
      color: "#fff",
      padding: "2px 6px",
      borderRadius: 4,
      marginRight: 6
    }
  }, t("best", lang)), solutionName(s, lang), s.conditional && h("span", {
    style: {
      fontSize: 11,
      color: colors.warning
    }
  }, " \u26A0\uFE0F ", t("conditional", lang))), h("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 6,
      fontSize: 13
    }
  }, h("div", null, h("span", {
    style: {
      color: colors.textMuted
    }
  }, t("capex", lang), ":"), " ", h("strong", null, formatMoney(s.capex, curr))), h("div", null, h("span", {
    style: {
      color: colors.textMuted
    }
  }, t("payback", lang), ":"), " ", h("strong", null, formatPayback(s.paybackYears, lang))), h("div", null, h("span", {
    style: {
      color: colors.textMuted
    }
  }, t("costPerMeal", lang), ":"), " ", h("strong", null, formatMoney(s.costPerMeal, curr))), h("div", null, h("span", {
    style: {
      color: colors.textMuted
    }
  }, t("solarPct", lang), ":"), " ", h("strong", null, s.solarFraction, "%")), h("div", null, h("span", {
    style: {
      color: colors.textMuted
    }
  }, t("tco30yr", lang), ":"), " ", h("strong", null, formatMoney(s.tco30, curr))), h("div", null, h("span", {
    style: {
      color: colors.textMuted
    }
  }, t("co2Saved", lang), ":"), " ", h("strong", null, s.co2SavedPerYear.toLocaleString("en-US"), " kg"))))), h("div", {
    style: {
      padding: 14,
      borderRadius: 8,
      background: colors.dangerLight,
      border: `1px solid ${colors.danger}30`
    }
  }, h("div", {
    style: {
      fontWeight: 700,
      fontSize: 15,
      marginBottom: 8,
      color: colors.danger
    }
  }, t("current", lang), " (", t("fuel_" + inputs.fuelType, lang), ")"), h("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 6,
      fontSize: 13
    }
  }, h("div", null, h("span", {
    style: {
      color: colors.textMuted
    }
  }, t("costPerMeal", lang), ":"), " ", h("strong", {
    style: {
      color: colors.danger
    }
  }, formatMoney(results.currentCostPerMeal, curr))), h("div", null, h("span", {
    style: {
      color: colors.textMuted
    }
  }, t("tco30yr", lang), ":"), " ", h("strong", {
    style: {
      color: colors.danger
    }
  }, formatMoney(results.baselineTCO30, curr)))))) :
  
  /* Desktop: full table */
  h("div", {
    style: {
      overflowX: "auto"
    }
  }, h("table", {
    style: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: 14
    }
  }, h("thead", null, h("tr", {
    style: {
      borderBottom: `2px solid ${colors.border}`
    }
  }, h("th", {
    style: {
      textAlign: "left",
      padding: "8px 12px",
      fontWeight: 600,
      color: colors.textSecondary
    }
  }, t("solution", lang)), h("th", {
    style: {
      textAlign: "right",
      padding: "8px 12px",
      fontWeight: 600,
      color: colors.textSecondary
    }
  }, t("capex", lang)), h("th", {
    style: {
      textAlign: "right",
      padding: "8px 12px",
      fontWeight: 600,
      color: colors.textSecondary
    }
  }, t("costPerMeal", lang)), h("th", {
    style: {
      textAlign: "right",
      padding: "8px 12px",
      fontWeight: 600,
      color: colors.textSecondary
    }
  }, t("payback", lang), " ", h(InfoTip, {
    term: "payback",
    lang: lang
  })), h("th", {
    style: {
      textAlign: "right",
      padding: "8px 12px",
      fontWeight: 600,
      color: colors.textSecondary
    }
  }, t("tco30yr", lang), " ", h(InfoTip, {
    term: "tco",
    lang: lang
  })), h("th", {
    style: {
      textAlign: "right",
      padding: "8px 12px",
      fontWeight: 600,
      color: colors.textSecondary
    }
  }, t("solarPct", lang)), h("th", {
    style: {
      textAlign: "right",
      padding: "8px 12px",
      fontWeight: 600,
      color: colors.textSecondary
    }
  }, t("co2Saved", lang)))), h("tbody", null, results.solutions.map((s, i) => h("tr", {
    key: s.key || s.id,
    style: {
      borderBottom: `1px solid ${colors.border}`,
      background: i === 0 ? colors.primaryLight : "transparent"
    }
  }, h("td", {
    style: {
      padding: "10px 12px",
      fontWeight: i === 0 ? 700 : 400
    }
  }, i === 0 && h("span", {
    style: {
      fontSize: 10,
      background: colors.primary,
      color: "#fff",
      padding: "2px 6px",
      borderRadius: 4,
      marginRight: 6,
      verticalAlign: "middle"
    }
  }, t("best", lang)), solutionName(s, lang), s.conditional && h("span", {
    style: {
      fontSize: 11,
      color: colors.warning
    }
  }, " \u26A0\uFE0F ", t("conditional", lang))), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, formatMoney(s.capex, curr)), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px",
      fontWeight: 600
    }
  }, formatMoney(s.costPerMeal, curr), h("div", {
    style: {
      fontSize: 11,
      color: colors.textSecondary
    }
  }, curr.code !== "USD" && `(${formatUSD(s.costPerMeal, curr)})`)), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, formatPayback(s.paybackYears, lang)), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, formatMoney(s.tco30, curr)), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, s.solarFraction, "%"), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, s.co2SavedPerYear.toLocaleString("en-US"), " kg"))), h("tr", {
    style: {
      background: colors.dangerLight
    }
  }, h("td", {
    style: {
      padding: "10px 12px",
      fontWeight: 600,
      color: colors.danger
    }
  }, t("current", lang), " (", t("fuel_" + inputs.fuelType, lang), ")"), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, "\u2014"), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px",
      fontWeight: 600,
      color: colors.danger
    }
  }, formatMoney(results.currentCostPerMeal, curr)), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, "\u2014"), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px",
      color: colors.danger
    }
  }, formatMoney(results.baselineTCO30, curr)), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, "0%"), h("td", {
    style: {
      textAlign: "right",
      padding: "10px 12px"
    }
  }, "0 kg")))))), h(AssumedCard, {
    results: results,
    onAdvanced: onAdvanced,
    lang: lang
  }), pvSolution && h(KitchenCard, {
    results: results,
    lang: lang
  }), results.kitchen && h(SamCard, {
    results: results,
    curr: curr,
    lang: lang
  }), results.electricity.unmetNeeds && h(Card, {
    style: {
      borderLeft: `4px solid ${colors.accent}`,
      background: "#FFFBF5"
    }
  }, h("div", {
    style: {
      fontSize: 14,
      lineHeight: 1.6,
      color: colors.text
    }
  }, h("strong", {
    style: {
      color: colors.accent
    }
  }, lang === "sw" ? "Kumbuka:" : "Note:"), " ", t("elecPoorWarning", lang)), h(CollapsibleSection, {
    title: lang === "sw" ? "Maelezo kwa wapangaji" : "Details for planners",
    lang: lang
  }, h("p", {
    style: {
      fontSize: 13,
      lineHeight: 1.6,
      color: colors.textSecondary,
      margin: "0 0 8px 0"
    }
  }, t("opportunityCostIntro", lang)), results.solutions.filter(s => s.opportunityCost && s.opportunityCost.schefflerCapex > 0).map(s => h("div", {
    key: (s.key || s.id) + "_opp",
    style: {
      padding: "10px 14px",
      borderRadius: 8,
      background: "#fff",
      border: `1px solid ${colors.border}`,
      marginBottom: 6,
      fontSize: 13
    }
  }, h("div", {
    style: {
      fontWeight: 600,
      marginBottom: 4
    }
  }, solutionName(s, lang), ":"), h("div", {
    style: {
      color: colors.textSecondary
    }
  }, t("opportunityCostPV", lang, s.details.pvSizeKW, formatMoney(s.capex, curr))), h("div", {
    style: {
      marginTop: 4
    }
  }, "\u2192 ", t("opportunityCostAlt", lang, formatMoney(s.opportunityCost.schefflerCapex, curr), s.opportunityCost.altPVSizeKW, formatMoney(s.opportunityCost.altPVCost, curr), formatMoney(s.opportunityCost.leftover, curr))))))), results.solutions.map(s => h(Card, {
    key: s.key || s.id
  }, h("h3", {
    style: {
      fontSize: 17,
      fontWeight: 700,
      marginBottom: 4,
      color: colors.text
    }
  }, solutionName(s, lang), s.id === "scheffler_lpg" && h(InfoTip, {
    term: "scheffler",
    lang: lang
  }), s.id === "pv" && h(InfoTip, {
    term: "induction",
    lang: lang
  })), h("p", {
    style: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 1.5,
      marginBottom: 8
    }
  }, solutionDesc(s, lang)), s.id === "scheffler_lpg" && s.details.spaceShortfall > 0 && h(Alert, {
    type: "warning"
  }, t("spaceShortfallNote", lang, s.details.spaceRequired)), s.electric && s.details.spaceShortfall > 0 && h(Alert, {
    type: "info"
  }, t("pvSpaceNote", lang, s.details.spaceRequired.toLocaleString("en-US"), (s.details.spaceRequired - s.details.spaceShortfall).toLocaleString("en-US"))), h(CollapsibleSection, {
    title: lang === "sw" ? "Maelezo ya kiufundi" : "Technical details",
    lang: lang
  }, h("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 8,
      marginBottom: 16
    }
  }, s.id === "scheffler_lpg" && h(Fragment, null, h("div", {
    style: {
      fontSize: 13
    }
  }, lang === "sw" ? "Sahani za Scheffler" : "Scheffler dishes", ": ", h("strong", null, s.details.dishes)), h("div", {
    style: {
      fontSize: 13
    }
  }, lang === "sw" ? "Nafasi inayohitajika" : "Space required", ": ", h("strong", null, s.details.spaceRequired, "m\xB2"))), s.electric && h(Fragment, null, h("div", {
    style: {
      fontSize: 13
    }
  }, lang === "sw" ? "Safu ya PV" : "PV array", ": ", h("strong", null, s.details.pvSizeKW, " kW")), h("div", {
    style: {
      fontSize: 13
    }
  }, lang === "sw" ? "Betri" : "Battery", ": ", h("strong", null, s.details.batteryKWh, " kWh"), " (LFP)"), h("div", {
    style: {
      fontSize: 13
    }
  }, lang === "sw" ? "Inverter" : "Inverter", ": ", h("strong", null, s.details.inverterKW, " kW")), h("div", {
    style: {
      fontSize: 13
    }
  }, s.details.ecookers ? h(Fragment, null, t("ecookerPots", lang), ": ", h("strong", null, ecookerSizesText(s.details.ecookers))) : h(Fragment, null, lang === "sw" ? "Majiko ya induction" : "Induction hobs", ": ", h("strong", null, results.kitchen.hobs, " \xD7 ", results.kitchen.hobKW, " kW")))), h("div", {
    style: {
      fontSize: 13
    }
  }, lang === "sw" ? "Mafuta ya akiba/mwaka" : "Annual backup fuel", ": ", h("strong", null, formatMoney(s.details.annualBackupFuel, curr))), h("div", {
    style: {
      fontSize: 13
    }
  }, lang === "sw" ? "Matengenezo/mwaka" : "Annual maintenance", ": ", h("strong", null, formatMoney(s.details.annualOpex, curr))), h("div", {
    style: {
      fontSize: 13
    }
  }, lang === "sw" ? "Akiba/mwaka" : "Annual savings", ": ", h("strong", {
    style: {
      color: colors.success
    }
  }, formatMoney(s.annualSavings, curr)))), s.requiresInduction && h("div", {
    style: {
      padding: "12px 16px",
      borderRadius: 8,
      marginBottom: 16,
      background: "#FFF3E0",
      borderLeft: `4px solid ${colors.accent}`
    }
  }, h("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: colors.accent,
      marginBottom: 4
    }
  }, t("inductionRequired", lang)), h("div", {
    style: {
      fontSize: 13,
      lineHeight: 1.5,
      color: colors.text
    }
  }, t("inductionDesc", lang), " ", lang === "sw" ? "Gharama ya vifaa vya induction ya" : "Induction equipment cost of", " ", h("strong", null, formatMoney(s.details.inductionCapex, curr)), " ", lang === "sw" ? "imejumuishwa katika gharama ya awali hapo juu." : "is included in the upfront cost above.", s.needNewCookware && h("span", null, " ", lang === "sw" ? "Sufuria zako za alumini hazifanyi kazi, kwa hivyo gharama ya sufuria mpya imejumuishwa." : "Your current aluminum pots are not compatible, so new cookware cost is included."), !s.needNewCookware && h("span", null, " ", lang === "sw" ? "Sufuria zako zinapaswa kufanya kazi. Thibitisha kwa jaribio la sumaku." : "Your existing cookware should be compatible. Verify with a magnet test (magnet sticks = works).")), h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 6
    }
  }, lang === "sw" ? "Majiko ya induction yanadhaniwa kudumu takriban miaka 10 katika matumizi makubwa ya taasisi. Gharama za kubadilisha zimejumuishwa katika TCO ya miaka 30. Scheffler HAIHITAJI sufuria mpya." : "Induction burners are assumed to last about 10 years in heavy institutional use. Replacement costs are included in the 30-year TCO. Scheffler solar thermal does NOT require new cookware."))), s.details.ecookers && h("div", {
    "data-testid": "ecooker-info-" + s.coverage,
    style: {
      padding: "12px 16px",
      borderRadius: 8,
      marginBottom: 16,
      background: "#FFF3E0",
      borderLeft: `4px solid ${colors.accent}`
    }
  }, h("div", {
    style: { fontSize: 13, fontWeight: 700, color: colors.accent, marginBottom: 4 }
  }, t("ecookerTitle", lang)), h("div", {
    style: { fontSize: 13, lineHeight: 1.5, color: colors.text }
  }, t("ecookerDesc", lang, s.details.ecookers.reduce((n, e) => n + e.count, 0), ecookerSizesText(s.details.ecookers), formatMoney(s.details.ecookerCapex, curr), ASSUMPTIONS.ECOOKER_LIFESPAN_YRS))), h(CollapsibleSection, {
    title: lang === "sw" ? "Vidokezo vya kupikia" : "Cooking tips",
    lang: lang
  }, h("div", {
    style: {
      background: colors.accentLight,
      borderRadius: 8,
      padding: 16
    }
  }, h("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: colors.accent,
      marginBottom: 8
    }
  }, t("cookingTipsTitle", lang)), (COOKING_TIPS[s.variant || s.id] || []).map((tip, i) => h("div", {
    key: i,
    style: {
      fontSize: 13,
      lineHeight: 1.5,
      marginBottom: 6,
      paddingLeft: 16,
      position: "relative"
    }
  }, h("span", {
    style: {
      position: "absolute",
      left: 0
    }
  }, "\u2022"), " ", tip)))))), inputs.meals && h(Card, null, h(CollapsibleSection, {
    title: t("scheduleNotes", lang),
    lang: lang
  }, inputs.meals.map(m => {
    const mt = inputs.mealTimes[m];
    if (!mt) return null;
    const compatible = isSolarMeal(mt);
    return h("div", {
      key: m,
      style: {
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 0",
        fontSize: 14,
        borderBottom: `1px solid ${colors.border}`
      }
    }, h("span", {
      style: {
        fontSize: 18
      }
    }, compatible ? "☀️" : "🔥"), h("span", null, h("strong", null, t(MEAL_KEYS[m], lang)), " (", formatClock(mt.start), "\u2013", formatClock(mt.end), ")"), h("span", {
      style: {
        fontSize: 12,
        padding: "2px 8px",
        borderRadius: 4,
        marginLeft: "auto",
        background: compatible ? colors.successLight : colors.warningLight,
        color: compatible ? colors.success : colors.warning
      }
    }, compatible ? t("solarCompatible", lang) : t("backupNeeded", lang)));
  }))), h(Card, {
    style: {
      background: "#F5F5F0"
    }
  }, h("h3", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      marginBottom: 8,
      color: colors.textSecondary
    }
  }, t("caveatsTitle", lang)), h("div", {
    style: {
      fontSize: 13,
      lineHeight: 1.7,
      color: colors.textSecondary
    }
  }, lang === "sw" ? h(Fragment, null, h("p", null, "Takwimu hizi ni makadirio kulingana na taarifa ulizotoa. Ziara ya mtaalamu inahitajika kwa bei kamili."), h("p", null, "Gharama za nishati hubadilika. Takwimu za akiba zinakadiriwa ongezeko la bei ya mafuta la 5% kwa mwaka."), h("p", null, "Mifumo ya Scheffler inahitaji opereta aliyefunzwa. Bajeti ya mafunzo ya opereta katika gharama yako ya jumla."), h("p", null, "Muda wa vipuri vya PV: paneli miaka 30, betri za LFP miaka 10, inverter miaka 10, majiko ya induction miaka 6. Gharama zote za kubadilisha zimejumuishwa katika TCO ya miaka 30."), h("p", null, "Suluhisho za PV zinahitaji vifaa vya kupikia kwa induction. Shule zinazotumia sufuria za alumini zitahitaji sufuria mpya \u2014 gharama hii imejumuishwa."), h("p", {
    style: {
      marginTop: 8,
      fontStyle: "italic"
    }
  }, "Makadirio kadhaa muhimu (MJ/mlo kwa aina ya chakula, bei za CAPEX) ni za muda yanahitaji uthibitisho na wataalamu wa kiufundi.")) : h(Fragment, null, h("p", null, "These figures are estimates based on the information you provided. A vendor site visit is needed for a firm quote."), h("p", null, "Energy costs and fuel prices change over time. Savings figures assume 5% annual fuel price increase."), h("p", null, "Scheffler systems require a trained operator. Budget for operator training in your total cost."), h("p", null, "PV system component lifetimes: panels 30 years, LFP batteries 10 years, inverter 10 years, induction burners 6 years. All replacement costs are included in the 30-year TCO."), h("p", null, "PV solutions require induction cooking equipment. Schools currently using aluminum pots will need new stainless steel or cast iron cookware \u2014 this cost is included in PV estimates."), h("p", {
    style: {
      marginTop: 8,
      fontStyle: "italic"
    }
  }, "Several key assumptions (MJ/meal by food type, CAPEX benchmarks, system efficiencies) are placeholders awaiting validation with ISC/EWB technical partners. Treat all numbers as directional, not definitive.")))), h(Card, null, h("h3", {
    style: {
      fontSize: 17,
      fontWeight: 700,
      marginBottom: 8
    }
  }, t("vendorTitle", lang)), h("p", {
    style: {
      fontSize: 14,
      color: colors.textSecondary,
      marginBottom: 12
    }
  }, t("vendorDesc", lang)), vendors.length === 0 && h("div", {
    style: {
      fontSize: 14,
      color: colors.textSecondary
    }
  }, t("vendorNone", lang)), vendors.map(v => h("div", {
    key: v.name,
    style: {
      padding: 16,
      background: colors.primaryLight,
      borderRadius: 8,
      marginBottom: 6
    }
  }, h("div", {
    style: {
      fontWeight: 600,
      marginBottom: 4
    }
  }, v.name), h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary
    }
  }, v.what, h("br", null), v.phone, " \xB7 ", v.email, " \xB7 ", v.web))), h("p", {
    style: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 8,
      fontStyle: "italic"
    }
  }, t("vendorDisclaimer", lang))), h("div", {
    style: {
      display: "flex",
      flexDirection: mobile ? "column" : "row",
      gap: 10,
      marginTop: 20
    }
  }, h(Button, {
    onClick: () => {
      const text = generateWhatsAppText(results, lang);
      copyText(text).then(() => setCopied(true), () => setCopied("failed"));
      setTimeout(() => setCopied(false), 2500);
    },
    variant: "accent",
    style: {
      fontSize: 13,
      padding: "10px 16px"
    }
  }, copied === "failed" ? lang === "sw" ? "Imeshindwa kunakili" : "Copy failed" : copied ? lang === "sw" ? "Imenakiliwa! ✓" : "Copied! ✓" : lang === "sw" ? "Nakili Muhtasari" : "Copy Summary"), h(Button, {
    onClick: () => {
      const text = generateWhatsAppText(results, lang);
      const encoded = encodeURIComponent(text);
      window.open(`https://wa.me/?text=${encoded}`, "_blank", "noopener");
    },
    variant: "primary",
    style: {
      fontSize: 13,
      padding: "10px 16px",
      background: "#25D366"
    }
  }, lang === "sw" ? "Tuma WhatsApp" : "Share via WhatsApp"), h(Button, {
    onClick: onEdit,
    variant: "secondary",
    style: {
      fontSize: 13,
      padding: "10px 16px"
    }
  }, t("editAnswers", lang)), h(Button, {
    onClick: onRestart,
    variant: "secondary",
    style: {
      fontSize: 13,
      padding: "10px 16px"
    }
  }, lang === "sw" ? "Anza Tathmini Mpya" : "New Assessment")));
}
