// ---------- MAIN APP ----------

// Two ways through: quick asks only the most important questions, advanced asks all of them
// (the quick ones required, the rest optional). Blank answers use backup values.
const STEP_IDS = ["location", "headcount", "meals", "menu", "site", "electricity", "fuel"];
const QUICK_STEP_IDS = ["location", "headcount", "meals", "site", "electricity", "fuel"];
const TOTAL_STEPS = STEP_IDS.length;
const RESULTS_STEP = 99;
const STEP_COMPONENTS = {
  location: StepLocation,
  headcount: StepHeadcount,
  meals: StepMeals,
  menu: StepMenu,
  site: StepSite,
  electricity: StepElectricity,
  fuel: StepFuel
};
const INITIAL_DATA = {
  mode: "advanced", // "quick" or "advanced", chosen on the welcome page
  country: "",
  region: "",
  coordsText: "",
  lat: null,
  lon: null,
  irradiance: null, // live NASA monthly values for lat/lon, when fetched
  irradianceStatus: null,
  schoolName: "",
  studentCount: "",
  staffCount: "",
  schoolType: "boarding",
  attendanceRate: 100,
  boardingShare: ASSUMPTIONS.DEFAULT_BOARDING_SHARE,
  meals: ["breakfast", "lunch", "dinner"],
  mealTimes: {},
  dishShareMode: "times",
  mainFoods: [],
  mainFoodTimes: {},
  mainFoodPercent: {},
  lightFoods: [],
  lightFoodTimes: {},
  lightFoodPercent: {},
  customDishes: [],
  schoolWeeks: "", // blank = the national school calendar
  currency: "", // "" = the country's currency
  availableSpace: "",
  shadedAny: "",
  unshadedSpace: "",
  gridConnected: "",
  outageDays: "",
  gridPrice: undefined, // undefined = national average price for the country
  solarInstalled: "",
  solarKW: "",
  solarInverterKW: "",
  solarMounting: "",
  solarTilt: "",
  solarFacing: "",
  solarModuleType: "",
  solarYear: "",
  gridFixedCharge: "",
  gridExport: "",
  solarRoofFree: "",
  batteryInstalled: "",
  batteryKWh: "",
  batteryType: "",
  batteryVoltage: "",
  batteryPowerKW: "",
  batteryMinSoc: "",
  batteryCoupling: "",
  batteryYear: "",
  generatorInstalled: "",
  generatorFuelCost: "",
  generatorLitres: "",
  fuelType: "lpg",
  fuelTypes: ["lpg"],
  lpgCylinders: "",
  lpgCylinderKg: "", // blank = the country's usual cylinder
  firewoodKg: "",
  charcoalKg: "",
  fuelCosts: {},
  monthlyFuelCost: "",
  monthlyFuelCostAuto: true, // the total follows the sum of the fuels until typed
  potMaterial: "aluminum",
  pots: [],
  outageHours: "",
  pvCoverage: ASSUMPTIONS.PV_DEFAULT_COVERAGE
};
// Welcome page: quick or advanced
function ModeChoice({
  onStart,
  lang
}) {
  const mobile = useIsMobile();
  const option = (mode, primary) => h("div", {
    style: {
      flex: "1 1 240px",
      background: colors.card,
      border: `1px solid ${primary ? colors.primary : colors.border}`,
      borderRadius: 12,
      padding: mobile ? 16 : 20,
      display: "flex",
      flexDirection: "column",
      gap: 10
    }
  }, h("div", {
    style: {
      fontSize: 14,
      lineHeight: 1.6,
      color: colors.textSecondary,
      flex: 1
    }
  }, t(mode + "Desc", lang)), h(Button, {
    onClick: () => onStart(mode),
    variant: primary ? undefined : "secondary",
    testId: "start-" + mode,
    style: {
      padding: "12px 20px",
      fontSize: 16
    }
  }, t(mode + "Btn", lang)));
  return h("div", {
    style: {
      display: "flex",
      gap: 12,
      flexWrap: "wrap",
      textAlign: "left"
    }
  }, option("quick", true), option("advanced", false));
}
function SolutionFinder() {
  const [step, setStep] = useState(0); // 0 = welcome, 1..n = questions, RESULTS_STEP = results
  const [lang, setLang] = useState("en");
  const [copied, setCopied] = useState(false);
  const [data, setData] = useState(INITIAL_DATA);
  const [results, setResults] = useState(null);
  const update = useCallback(partial => {
    setData(prev => ({
      ...prev,
      ...partial
    }));
  }, []);

  // Each step starts at the top of the page (long steps used to open mid-page)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const handleCalculate = () => {
    setResults(calculateResults(data));
    setStep(RESULTS_STEP);
  };
  // The PV coverage is chosen on the results page: recompute in place
  const setCoverage = pvCoverages => {
    const next = {
      ...data,
      pvCoverages,
      pvCoverage: pvCoverages[0]
    };
    setData(next);
    setResults(calculateResults(next));
  };
  // Changing currency on the results page converts the typed amounts and recomputes
  const setCurrency = patch => {
    const next = {
      ...data,
      ...patch
    };
    setData(next);
    setResults(calculateResults(next));
  };
  const quick = data.mode === "quick";
  const ids = quick ? QUICK_STEP_IDS : STEP_IDS;
  const total = ids.length;
  const stepId = step >= 1 && step <= total ? ids[step - 1] : null;
  const start = mode => {
    setData(prev => ({ ...prev, mode }));
    setStep(1);
  };
  // Switch between quick and advanced, staying on the same question page when it exists
  const switchMode = mode => {
    const nextIds = mode === "quick" ? QUICK_STEP_IDS : STEP_IDS;
    const at = stepId ? nextIds.indexOf(stepId) : -1;
    setData(prev => ({ ...prev, mode }));
    setStep(at >= 0 ? at + 1 : 1);
  };
  const toAdvanced = () => {
    setData(prev => ({ ...prev, mode: "advanced" }));
    setStep(1);
  };
  const editAnswers = () => setStep(total);
  const restart = () => {
    setStep(0);
    setResults(null);
    setData(INITIAL_DATA);
  };
  const mobile = useIsMobile();
  return h("div", {
    style: {
      minHeight: "100vh",
      background: colors.bg,
      fontFamily: "'Source Sans 3', 'Source Sans Pro', -apple-system, sans-serif",
      color: colors.text
    }
  }, h("div", {
    style: {
      background: colors.primaryDark,
      color: "#fff",
      padding: mobile ? "10px 14px" : "12px 24px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between"
    }
  }, h("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: mobile ? 8 : 12
    }
  }, h("span", {
    style: {
      fontSize: mobile ? 20 : 24
    }
  }, "\u2600\uFE0F"), h("div", null, h("div", {
    style: {
      fontSize: mobile ? 14 : 17,
      fontWeight: 700,
      letterSpacing: 0.3
    }
  }, t("appTitle", lang)), !mobile && h("div", {
    style: {
      fontSize: 12,
      opacity: 0.7
    }
  }, t("appVersion", lang), " \xB7 ", t("appSubtitle", lang)))), h("div", {
    style: {
      display: "flex",
      gap: 4
    }
  }, h("button", {
    type: "button",
    "aria-pressed": lang === "en",
    onClick: () => setLang("en"),
    style: {
      padding: "4px 10px",
      borderRadius: 4,
      border: "1px solid rgba(255,255,255,0.3)",
      background: lang === "en" ? "rgba(255,255,255,0.2)" : "transparent",
      color: "#fff",
      fontSize: 13,
      cursor: "pointer",
      fontWeight: lang === "en" ? 700 : 400
    }
  }, "EN"), h("button", {
    type: "button",
    "aria-pressed": lang === "sw",
    onClick: () => setLang("sw"),
    style: {
      padding: "4px 10px",
      borderRadius: 4,
      border: "1px solid rgba(255,255,255,0.3)",
      background: lang === "sw" ? "rgba(255,255,255,0.2)" : "transparent",
      color: "#fff",
      fontSize: 13,
      cursor: "pointer",
      fontWeight: lang === "sw" ? 700 : 400
    }
  }, "SW"))), h("div", {
    style: {
      maxWidth: 700,
      margin: "0 auto",
      padding: mobile ? "12px 12px 60px" : "16px 20px 60px"
    }
  }, step === 0 && h("div", null, h("div", {
    style: {
      textAlign: "center",
      padding: "32px 0 24px"
    }
  }, h("div", {
    style: {
      fontSize: 48,
      marginBottom: 12
    }
  }, "\u2600\uFE0F\uD83C\uDF73"), h("h1", {
    style: {
      fontSize: 26,
      fontWeight: 700,
      marginBottom: 8
    }
  }, t("welcomeHeading", lang)), h("p", {
    style: {
      fontSize: 15,
      color: colors.textSecondary,
      maxWidth: 480,
      margin: "0 auto",
      lineHeight: 1.6
    }
  }, t("welcomeBody", lang))), h(Card, null, h("div", {
    style: {
      fontSize: 14,
      lineHeight: 1.7
    }
  }, h("strong", null, t("whatItDoes", lang)), h("br", null), t("whatItDoesBody", lang)), h("div", {
    style: {
      fontSize: 14,
      lineHeight: 1.7,
      marginTop: 12
    }
  }, h("strong", null, t("whatItDoesNot", lang)), h("br", null), t("whatItDoesNotBody", lang))), h("div", {
    style: {
      textAlign: "center",
      marginTop: 20
    }
  }, h(ModeChoice, {
    onStart: start,
    lang: lang
  }))), stepId && h("div", {
    style: {
      textAlign: "right",
      marginTop: 10,
      fontSize: 13
    }
  }, h("button", {
    type: "button",
    "data-testid": "switch-mode",
    onClick: () => switchMode(quick ? "advanced" : "quick"),
    style: {
      background: "none",
      border: "none",
      color: colors.primary,
      textDecoration: "underline",
      cursor: "pointer",
      padding: 0,
      font: "inherit"
    }
  }, t(quick ? "switchToAdvanced" : "switchToQuick", lang))), stepId && h(ProgressBar, {
    step: step,
    totalSteps: total,
    lang: lang
  }), stepId && step >= 2 && h(ProgressiveSummary, {
    data: data,
    step: STEP_IDS.indexOf(stepId) + 1,
    lang: lang
  }), stepId && h(STEP_COMPONENTS[stepId], {
    key: stepId,
    quick: quick,
    data: data,
    onChange: update,
    onNext: step < total ? () => setStep(step + 1) : handleCalculate,
    nextLabel: step < total ? undefined : t("calculateBtn", lang),
    onBack: step > 1 ? () => setStep(step - 1) : undefined,
    lang: lang
  }), step === RESULTS_STEP && results && h(ResultsView, {
    results: results,
    onRestart: restart,
    onEdit: editAnswers,
    onAdvanced: quick ? toAdvanced : null,
    onCoverage: setCoverage,
    onCurrency: setCurrency,
    lang: lang,
    copied: copied,
    setCopied: setCopied
  })));
}
