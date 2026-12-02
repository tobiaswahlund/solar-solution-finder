// ---------- RESULTS DISPLAY ----------

function formatMoney(amount, currency) {
  if (!Number.isFinite(amount)) return "—";
  // Small amounts (cost per meal) keep one decimal: "KES 4.3", not "KES 4"
  const digits = Math.abs(amount) < 100 && amount !== 0 ? 1 : 0;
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
  return `$${(amount / currency.rate).toFixed(2)}`;
}
function ResultsView({
  results,
  onRestart,
  onEdit,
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
  }, inputs.schoolName || (lang === "sw" ? "Shule Yako" : "Your School")), h("p", {
    style: {
      fontSize: 14,
      opacity: 0.85,
      margin: 0
    }
  }, results.totalDiners, " ", lang === "sw" ? "wanakula" : "diners", " \xB7 ", results.annualMeals.toLocaleString("en-US"), " ", lang === "sw" ? "milo/mwaka" : "meals/year", " \xB7 ", results.ghi, " kWh/m\xB2/day")), h(Card, null, h("div", {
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
  }, t("co2PerYear", lang))))), h(Card, {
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
  }, lang === "sw" ? "Wasiliana na muuzaji kwa tathmini ya eneo na bei kamili. Unaweza pia kushiriki matokeo haya na msimamizi wako wa fedha au bodi ya shule." : "Contact a vendor for a site assessment and firm quote. You can also share these results with your bursar or school board to start the conversation."), h("div", {
    style: {
      padding: 12,
      background: "#fff",
      borderRadius: 8,
      border: `1px solid ${colors.border}`
    }
  }, h("div", {
    style: {
      fontWeight: 600,
      marginBottom: 2
    }
  }, "Thermofield Industrial"), h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary
    }
  }, "Scheffler parabolic dishes \xB7 Nairobi, Kenya"), h("a", {
    href: "tel:+254721727830",
    style: {
      fontSize: 14,
      color: colors.primary,
      fontWeight: 600,
      textDecoration: "none",
      display: "inline-block",
      marginTop: 6
    }
  }, "\uD83D\uDCDE +254 (0)721 727 830"))), h(Card, null, h("div", {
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
    key: s.id,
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
  }, t("best", lang)), t("solName_" + s.id, lang), s.conditional && h("span", {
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
    key: s.id,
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
  }, t("best", lang)), t("solName_" + s.id, lang), s.conditional && h("span", {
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
  }, "(", formatUSD(s.costPerMeal, curr), ")")), h("td", {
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
  }, "0 kg")))))), (results.electricalNeeds === "poor" || results.electricalNeeds === "none") && h(Card, {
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
  }, lang === "sw" ? "Kumbuka:" : "Note:"), " ", lang === "sw" ? "Shule yako ina mahitaji ya umeme ambayo hayajatimizwa. Kupikia kwa Scheffler kunatumia jua moja kwa moja kwa joto na kuacha bajeti yako ya umeme huru kwa taa, kompyuta, na maji." : "Your school has unmet electrical needs. Scheffler solar thermal cooks with direct sunlight and leaves your electrical budget free for lighting, computers, and water pumps."), h(CollapsibleSection, {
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
    key: s.id + "_opp",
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
  }, t("solName_" + s.id, lang), ":"), h("div", {
    style: {
      color: colors.textSecondary
    }
  }, t("opportunityCostPV", lang, s.details.pvSizeKW, formatMoney(s.capex, curr))), h("div", {
    style: {
      marginTop: 4
    }
  }, "\u2192 ", t("opportunityCostAlt", lang, formatMoney(s.opportunityCost.schefflerCapex, curr), s.opportunityCost.altPVSizeKW, formatMoney(s.opportunityCost.altPVCost, curr), formatMoney(s.opportunityCost.leftover, curr))))))), results.solutions.map(s => h(Card, {
    key: s.id
  }, h("h3", {
    style: {
      fontSize: 17,
      fontWeight: 700,
      marginBottom: 4,
      color: colors.text
    }
  }, t("solName_" + s.id, lang), s.id === "scheffler_lpg" && h(InfoTip, {
    term: "scheffler",
    lang: lang
  }), (s.id === "pv_battery" || s.id === "pv_lpg") && h(InfoTip, {
    term: "induction",
    lang: lang
  })), h("p", {
    style: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 1.5,
      marginBottom: 8
    }
  }, t("solDesc_" + s.id, lang)), s.id === "scheffler_lpg" && s.details.spaceShortfall > 0 && h(Alert, {
    type: "warning"
  }, t("spaceShortfallNote", lang, s.details.spaceRequired)), h(CollapsibleSection, {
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
  }, lang === "sw" ? "Nafasi inayohitajika" : "Space required", ": ", h("strong", null, s.details.spaceRequired, "m\xB2"))), (s.id === "pv_battery" || s.id === "pv_lpg") && h(Fragment, null, h("div", {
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
  }, lang === "sw" ? "Majiko ya induction" : "Induction burners", ": ", h("strong", null, s.details.inductionBurners))), h("div", {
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
  }, t("inductionDesc", lang), " ", lang === "sw" ? "Gharama ya vifaa vya induction ya" : "Induction equipment cost of", " ", h("strong", null, formatMoney(s.details.inductionCapex, curr)), " ", lang === "sw" ? "imejumuishwa katika gharama ya awali hapo juu." : "is included in the upfront cost above.", s.needNewCookware && h("span", null, " ", lang === "sw" ? "Sufuria zako za alumini hazifanyi kazi — gharama ya sufuria mpya imejumuishwa." : "Your current aluminum pots are not compatible — new cookware cost is included."), !s.needNewCookware && h("span", null, " ", lang === "sw" ? "Sufuria zako zinapaswa kufanya kazi — thibitisha kwa jaribio la sumaku." : "Your existing cookware should be compatible — verify with a magnet test (magnet sticks = works).")), h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 6
    }
  }, lang === "sw" ? "Majiko ya induction hudumu ~miaka 6 katika matumizi makubwa ya taasisi. Gharama za kubadilisha zimejumuishwa katika TCO ya miaka 30. Scheffler HAIHITAJI sufuria mpya." : "Induction burners last ~6 years in heavy institutional use. Replacement costs are included in the 30-year TCO. Scheffler solar thermal does NOT require new cookware."))), h(CollapsibleSection, {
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
  }, t("cookingTipsTitle", lang)), (COOKING_TIPS[s.id] || []).map((tip, i) => h("div", {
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
    const mt = MEAL_TIMES[m];
    if (!mt) return null;
    const compatible = mt.solarCompatible;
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
    }, compatible ? "☀️" : "🔥"), h("span", null, h("strong", null, t(MEAL_KEYS[m], lang)), " (~", formatMealTime(mt.hour), ")"), h("span", {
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
  }, t("vendorDesc", lang)), h("div", {
    style: {
      padding: 16,
      background: colors.primaryLight,
      borderRadius: 8
    }
  }, h("div", {
    style: {
      fontWeight: 600,
      marginBottom: 4
    }
  }, "Thermofield Industrial"), h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary
    }
  }, "Scheffler parabolic dishes \xB7 Nairobi, Kenya", h("br", null), "+254 (0)721 727 830 \xB7 info@thermofield.co.ke \xB7 thermofield.co.ke")), h("p", {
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
