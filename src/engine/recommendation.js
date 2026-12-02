// ============================================================
// RECOMMENDATION TEXT — turns results into a short paragraph.
// Returns an array of segments: plain strings, or { strong }
// for text the UI should show in bold.
// ============================================================

function formatAmount(amount, curr) {
  return `${curr.symbol} ${Math.round(amount).toLocaleString("en-US")}`;
}

function generateRecommendation(results, lang) {
  if (results.ghiKnockout) return [t("recGhiKnockout", lang)];
  if (results.solutions.length === 0) return [t("recNoSolutions", lang)];

  const inputs = results.inputs;
  const best = results.solutions[0];
  const curr = results.currency;
  const d = best.details;
  const hasUnmetElecNeeds = inputs.electricalNeeds === "poor" || inputs.electricalNeeds === "none";

  const parts = [
    t("recLead", lang), { strong: t("solName_" + best.id, lang) }, t("recLeadEnd", lang), " ",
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
    parts.push(t(best.id === "pv_battery" ? "recPvBatteryLife" : "recPvLife", lang), " ");
    parts.push(t(best.id === "pv_battery" ? "recPvBatterySize" : "recPvLpgSize", lang, d.pvSizeKW, d.batteryKWh));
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
