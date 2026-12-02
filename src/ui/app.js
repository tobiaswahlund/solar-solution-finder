// ---------- MAIN APP ----------

const TOTAL_STEPS = 6;
const RESULTS_STEP = 7;
const INITIAL_DATA = {
  country: "",
  region: "",
  ghi: null,
  schoolName: "",
  studentCount: "",
  staffCount: "",
  schoolType: "boarding",
  attendanceRate: 100,
  meals: ["breakfast", "lunch", "dinner"],
  daysPerWeek: 7,
  schoolWeeks: 38,
  foods: [],
  availableSpace: "",
  shading: "partial",
  electricalNeeds: "some",
  fuelType: "lpg",
  fuelTypes: ["lpg"],
  lpgCylinders: "",
  biomassKg: "",
  monthlyFuelCost: "",
  monthlyFuelCostAuto: false,
  potMaterial: "aluminum"
};
function SolutionFinder() {
  const [step, setStep] = useState(0); // 0 = welcome, 1–6 = questions, 7 = results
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
  const editAnswers = () => setStep(TOTAL_STEPS);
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
  }, h(Button, {
    onClick: () => setStep(1),
    style: {
      padding: "14px 40px",
      fontSize: 17
    }
  }, t("startBtn", lang)))), step >= 1 && step <= 6 && h(ProgressBar, {
    step: step,
    totalSteps: TOTAL_STEPS,
    lang: lang
  }), step >= 2 && step <= 6 && h(ProgressiveSummary, {
    data: data,
    step: step,
    lang: lang
  }), step === 1 && h(StepLocation, {
    data: data,
    onChange: update,
    onNext: () => setStep(2),
    lang: lang
  }), step === 2 && h(StepHeadcount, {
    data: data,
    onChange: update,
    onNext: () => setStep(3),
    onBack: () => setStep(1),
    lang: lang
  }), step === 3 && h(StepMeals, {
    data: data,
    onChange: update,
    onNext: () => setStep(4),
    onBack: () => setStep(2),
    lang: lang
  }), step === 4 && h(StepMenu, {
    data: data,
    onChange: update,
    onNext: () => setStep(5),
    onBack: () => setStep(3),
    lang: lang
  }), step === 5 && h(StepSite, {
    data: data,
    onChange: update,
    onNext: () => setStep(6),
    onBack: () => setStep(4),
    lang: lang
  }), step === 6 && h(StepFuel, {
    data: data,
    onChange: update,
    onNext: handleCalculate,
    onBack: () => setStep(5),
    lang: lang
  }), step === RESULTS_STEP && results && h(ResultsView, {
    results: results,
    onRestart: restart,
    onEdit: editAnswers,
    lang: lang,
    copied: copied,
    setCopied: setCopied
  })));
}
