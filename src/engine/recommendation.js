// ============================================================
// RECOMMENDATION TEXT — turns results into a short paragraph.
// Returns an array of segments: plain strings, or { strong }
// for text the UI should show in bold.
// ============================================================

function formatAmount(amount, curr) {
  return `${curr.symbol} ${Math.round(amount).toLocaleString("en-US")}`;
}

// Display name of a solution: the PV option's name depends on its coverage
function solutionName(s, lang) {
  if (s.id !== "pv") return t("solName_" + s.id, lang);
  return s.variant === "pv_battery" ? t("solName_pv_battery", lang) : t("solName_pv_lpg", lang, s.coverage);
}

function solutionDesc(s, lang) {
  return t("solDesc_" + (s.variant || s.id), lang, s.coverage);
}

function generateRecommendation(results, lang) {
  if (results.ghiKnockout) return [t("recGhiKnockout", lang)];
  if (results.solutions.length === 0) return [t("recNoSolutions", lang)];

  const inputs = results.inputs;
  const best = results.solutions[0];
  const curr = results.currency;
  const d = best.details;
  const hasUnmetElecNeeds = inputs.electricity.unmetNeeds;

  // Nothing pays back within the horizon: on cost alone, keep the current fuel.
  // CO2 and possible grants are mentioned separately, with the least costly option.
  if (results.noneEconomical) {
    const maxCO2 = Math.max(...results.solutions.map(s => s.co2SavedPerYear));
    return [
      { strong: t("recKeepFuel", lang) }, " ",
      t("recCurrentSpend", lang, formatAmount(inputs.monthlyFuelCost, curr)), " ",
      t("recNoneEconomical", lang, ASSUMPTIONS.HORIZON_YRS), " ",
      t("recCO2Grants", lang, maxCO2.toLocaleString("en-US")), " ",
      t("recIfFunded", lang), { strong: solutionName(best, lang) }, "."
    ];
  }

  const parts = [
    t("recLead", lang), { strong: solutionName(best, lang) }, t("recLeadEnd", lang), " ",
    t("recCurrentSpend", lang, formatAmount(inputs.monthlyFuelCost, curr)), " "
  ];

  if (best.paybackYears === NO_PAYBACK) {
    parts.push(t("recNoPayback", lang), " ");
  } else {
    const monthlySavings = best.annualSavings / results.monthlySchoolMonths;
    parts.push(t("recSavings", lang, formatAmount(monthlySavings, curr)), " ");
    // "about 1584.4 years" helps nobody: past the 30-year horizon, say so instead
    parts.push(best.paybackYears > ASSUMPTIONS.HORIZON_YRS
      ? t("recPaybackOver", lang, ASSUMPTIONS.HORIZON_YRS)
      : t("recPayback", lang, best.paybackYears), " ");
  }

  if (best.id === "scheffler_lpg") {
    parts.push(t("recSchefflerLife", lang), " ", t("recSchefflerSize", lang, d.dishes, d.spaceRequired));
    if (d.spaceShortfall > 0) parts.push(" ", t("recSpaceShortfall", lang, d.spaceShortfall));
    if (hasUnmetElecNeeds) parts.push(" ", t("recSchefflerElec", lang));
  } else {
    const full = best.variant === "pv_battery";
    parts.push(t(full ? "recPvBatteryLife" : "recPvLife", lang), " ");
    parts.push(t(full ? "recPvBatterySize" : "recPvLpgSize", lang, d.pvSizeKW, d.batteryKWh, best.coverage));
    if (hasUnmetElecNeeds) parts.push(" ", t("recPvElec", lang));
  }
  return parts;
}

// Payback for display: "7.5 yrs", or "No payback"
function formatPayback(years, lang) {
  if (years === NO_PAYBACK) return t("noPayback", lang);
  if (years > ASSUMPTIONS.HORIZON_YRS) return t("paybackOver", lang, ASSUMPTIONS.HORIZON_YRS);
  return t("yearsShort", lang, years);
}
