// ---------- EXPORT: plain-text summary for copy / WhatsApp ----------

function generateWhatsAppText(results, lang) {
  const sw = lang === "sw";
  const inputs = results.inputs;
  const curr = results.currency;
  const money = n => `${curr.symbol} ${Math.round(n).toLocaleString("en-US")}`;
  const best = results.solutions[0];
  const lines = [
    `☀️ *${t("appTitle", lang)}*`,
    `📋 ${inputs.schoolName || (sw ? "Shule" : "School")}`,
    `📍 ${inputs.region}, ${t(inputs.country, lang)}`,
    `👨‍🎓 ${results.totalDiners} ${sw ? "wanakula/siku" : "diners/day"} · ${results.annualMeals.toLocaleString("en-US")} ${sw ? "milo/mwaka" : "meals/yr"}`,
    "",
    `💰 ${sw ? "Sasa hivi" : "Currently"}: ${money(inputs.monthlyFuelCost)}/${sw ? "mwezi" : "month"} (${t("fuel_" + inputs.fuelType, lang)})`,
    ""
  ];
  if (best) {
    lines.push(
      `✅ *${sw ? "Pendekezo" : "Recommendation"}: ${t("solName_" + best.id, lang)}*`,
      `• ${sw ? "Gharama ya awali" : "Upfront cost"}: ${money(best.capex)}`,
      `• ${sw ? "Kurejesha" : "Payback"}: ${formatPayback(best.paybackYears, lang)}`,
      `• ${sw ? "Akiba ya kila mwaka" : "Annual savings"}: ${money(best.annualSavings)}`,
      `• ${sw ? "Nishati ya jua" : "Solar fraction"}: ${best.solarFraction}%`
    );
  } else {
    const plain = generateRecommendation(results, lang).map(s => typeof s === "string" ? s : s.strong).join("");
    lines.push(`ℹ️ ${plain}`);
  }
  lines.push("", `⚠️ ${sw ? "Hizi ni makadirio. Ziara ya mtaalamu inahitajika kwa bei kamili." : "These are estimates. A vendor site visit is needed for a firm quote."}`);
  return lines.join("\n");
}
