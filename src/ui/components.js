// ---------- UI COMPONENTS ----------

// One shared media-query listener for the whole app (was one resize
// listener per Card/Button, i.e. dozens on the results page).
const MOBILE_QUERY = "(max-width: 639px)";
const mobileStore = (() => {
  const mq = window.matchMedia ? window.matchMedia(MOBILE_QUERY) : null;
  const listeners = new Set();
  let value = mq ? mq.matches : window.innerWidth < 640;
  const onChange = () => {
    value = mq ? mq.matches : window.innerWidth < 640;
    listeners.forEach(fn => fn(value));
  };
  if (mq && mq.addEventListener) mq.addEventListener("change", onChange);
  else if (mq && mq.addListener) mq.addListener(onChange);
  else window.addEventListener("resize", onChange);
  return {
    get: () => value,
    subscribe: fn => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
})();
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(mobileStore.get);
  useEffect(() => mobileStore.subscribe(setIsMobile), []);
  return isMobile;
}

// "357 people eating per day (85% attendance)" — the notes only when they change the count
function dinersText(inp, totalDiners, lang) {
  const notes = [];
  if (inp.schoolType === "mixed") notes.push(t("boardingNote", lang, inp.boardingShare));
  if (inp.boardingShare < 100 && inp.attendanceRate < 100) notes.push(t("attendanceNote", lang, inp.attendanceRate));
  return t("dinersPerDay", lang, totalDiners) + (notes.length ? ` (${notes.join(", ")})` : "");
}

function ProgressBar({
  step,
  totalSteps,
  lang
}) {
  const pct = step / totalSteps * 100;
  return h("div", {
    style: {
      padding: "16px 0"
    }
  }, h("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      marginBottom: 6,
      fontSize: 13,
      color: colors.textSecondary
    }
  }, h("span", null, lang === "sw" ? `Hatua ${step} ya ${totalSteps}` : `Step ${step} of ${totalSteps}`), h("span", null, Math.round(pct), "% ", lang === "sw" ? "imekamilika" : "complete")), h("div", {
    style: {
      height: 6,
      borderRadius: 3,
      background: colors.border,
      overflow: "hidden"
    }
  }, h("div", {
    style: {
      height: "100%",
      width: `${pct}%`,
      background: colors.primary,
      borderRadius: 3,
      transition: "width 0.3s ease"
    }
  })));
}
function Card({
  children,
  style,
  testId
}) {
  const mobile = useIsMobile();
  return h("div", {
    "data-testid": testId,
    style: {
      background: colors.card,
      borderRadius: 12,
      border: `1px solid ${colors.border}`,
      padding: mobile ? 16 : 24,
      marginBottom: 16,
      ...style
    }
  }, children);
}
function Label({
  children,
  sub,
  required,
  optional,
  lang
}) {
  return h("div", {
    style: {
      marginBottom: sub ? 4 : 12
    }
  }, h("div", {
    style: {
      fontWeight: 600,
      fontSize: 15,
      color: colors.text,
      marginBottom: 2
    }
  }, children, required && h("span", {
    style: {
      color: colors.danger,
      marginLeft: 3
    }
  }, "*"), optional && h("span", {
    style: {
      fontSize: 12,
      fontWeight: 400,
      color: colors.textSecondary,
      marginLeft: 6
    }
  }, "(", lang === "sw" ? "si lazima" : "optional", ")")), sub && h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary
    }
  }, sub));
}
function InfoTip({
  term,
  lang
}) {
  const [open, setOpen] = useState(false);
  const tips = {
    scheffler: {
      en: "A Scheffler reflector is a large parabolic mirror that concentrates sunlight to a fixed focal point, creating intense heat for cooking. It tracks the sun automatically and can reach temperatures above 300°C.",
      sw: "Kioo cha Scheffler ni kioo kikubwa cha paraboliki kinachokusanya mwanga wa jua kwenye sehemu moja, na kutengeneza joto kali kwa kupikia. Kinafuatilia jua kiotomatiki."
    },
    induction: {
      en: "Induction cooking uses electromagnetic fields to heat pots directly. It's 85-90% efficient (vs 60% for regular electric hotplates) but requires magnetic cookware (stainless steel or cast iron). Aluminium pots don't work.",
      sw: "Kupikia kwa induction kunatumia uwanja wa sumaku kupasha joto sufuria moja kwa moja. Ni bora zaidi (85-90%) lakini inahitaji sufuria za chuma cha pua au cast iron. Sufuria za alumini hazifanyi kazi."
    },
    solarFraction: {
      en: "The percentage of your total cooking energy that comes from solar instead of fuel. A 50% solar fraction means half your cooking energy is free from the sun.",
      sw: "Asilimia ya nishati yako ya kupikia inayotoka kwa jua badala ya mafuta. Sehemu ya jua ya 50% inamaanisha nusu ya nishati yako ya kupikia ni bure kutoka kwa jua."
    },
    payback: {
      en: "The number of years until fuel savings pay back the initial investment cost. After payback, the system saves you money every year.",
      sw: "Idadi ya miaka hadi akiba ya mafuta irudishe gharama ya awali ya uwekezaji. Baada ya kurejesha, mfumo unakuokoa pesa kila mwaka."
    },
    tco: {
      en: "Total Cost of Ownership over 30 years: includes the upfront cost, all maintenance, replacement parts, and remaining fuel costs.",
      sw: "Gharama ya Jumla ya Umiliki kwa miaka 30: inajumuisha gharama ya awali, matengenezo yote, vipuri, na gharama za mafuta zilizobaki."
    },
    energyCostPerMeal: {
      en: "This is the cost of cooking fuel/energy per meal served. It does NOT include the cost of food ingredients, only the energy to cook them.",
      sw: "Hii ni gharama ya mafuta/nishati ya kupikia kwa kila mlo unaotolewa. HAIJUMUISHI gharama ya viungo vya chakula, nishati tu ya kupikia."
    }
  };
  const tip = tips[term];
  if (!tip) return null;
  return h("span", {
    style: {
      position: "relative",
      display: "inline-block",
      marginLeft: 4
    }
  }, h("button", {
    type: "button",
    "aria-label": "?",
    onClick: () => setOpen(!open),
    style: {
      padding: 0,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 18,
      height: 18,
      borderRadius: 9,
      background: colors.primaryLight,
      color: colors.primary,
      fontSize: 11,
      fontWeight: 700,
      cursor: "pointer",
      border: `1px solid ${colors.primary}40`,
      userSelect: "none"
    }
  }, "?"), open && h("div", {
    style: {
      position: "fixed",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      zIndex: 1000,
      width: "min(300px, 85vw)",
      padding: "14px 18px",
      borderRadius: 10,
      background: "#fff",
      border: `1px solid ${colors.border}`,
      boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
      fontSize: 14,
      lineHeight: 1.5,
      color: colors.text
    }
  }, tip[lang] || tip.en, h("div", {
    onClick: () => setOpen(false),
    style: {
      marginTop: 8,
      color: colors.primary,
      cursor: "pointer",
      fontSize: 13,
      fontWeight: 600
    }
  }, lang === "sw" ? "Funga" : "Close")), open && h("div", {
    onClick: () => setOpen(false),
    style: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: "rgba(0,0,0,0.3)",
      zIndex: 999
    }
  }));
}
function CurrencyInput({
  value,
  onChange,
  placeholder,
  currency,
  testId,
  label
}) {
  // Display with commas, store as number
  const displayValue = value === "" || value === undefined || value === null ? "" : Number(value).toLocaleString("en-US");
  const handleChange = e => {
    // Digits only, capped at 12 so huge pastes can't overflow the maths
    const raw = e.target.value.replace(/[^0-9]/g, "").slice(0, 12);
    onChange(raw === "" ? "" : Number(raw));
  };
  return h("div", {
    style: {
      position: "relative"
    }
  }, h("span", {
    style: {
      position: "absolute",
      left: 12,
      top: "50%",
      transform: "translateY(-50%)",
      fontSize: 14,
      color: colors.textSecondary,
      fontWeight: 600
    }
  }, currency), h("input", {
    type: "text",
    inputMode: "numeric",
    "data-testid": testId,
    "aria-label": label,
    value: displayValue,
    onChange: handleChange,
    placeholder: placeholder,
    style: {
      width: "100%",
      padding: "10px 12px 10px 48px",
      borderRadius: 8,
      border: `1px solid ${colors.border}`,
      fontSize: 15,
      outline: "none",
      boxSizing: "border-box",
      transition: "border 0.2s"
    },
    onFocus: e => e.target.style.borderColor = colors.primary,
    onBlur: e => e.target.style.borderColor = colors.border
  }));
}
function ProgressiveSummary({
  data,
  step,
  lang
}) {
  if (step < 2) return null;
  const items = [];
  const inp = normalizeInputs(data);
  const demand = calculateDemand(inp);
  const diners = demand.totalDiners;
  if (diners > 0) {
    items.push(dinersText(inp, diners, lang));
  }
  if (step >= 3 && data.meals?.length > 0 && diners > 0) {
    const annualMeals = demand.annualMeals;
    items.push(lang === "sw" ? `~${annualMeals.toLocaleString("en-US")} milo/mwaka` : `~${annualMeals.toLocaleString("en-US")} meals/yr`);
  }
  if (step >= 4 && inp.mainFoods.length > 0) {
    const hasHigh = inp.mainFoods.some(f => FOOD_ENERGY[f]?.category === "high");
    items.push(hasHigh ? lang === "sw" ? "Menyu ya nishati kubwa" : "High-energy menu" : lang === "sw" ? "Menyu ya nishati ya kati" : "Medium-energy menu");
  }
  if (step >= 5 && data.availableSpace !== "" && data.availableSpace !== undefined) {
    items.push(`${data.availableSpace}m² ${lang === "sw" ? "nafasi" : "space"}`);
  }
  if (step >= 7 && data.monthlyFuelCost) {
    items.push(`${selectedCurrency(data)} ${Number(data.monthlyFuelCost).toLocaleString("en-US")}/${lang === "sw" ? "mwezi" : "mo"}`);
  }
  if (items.length === 0) return null;
  return h("div", {
    style: {
      padding: "8px 14px",
      borderRadius: 8,
      background: colors.primaryLight,
      fontSize: 13,
      color: colors.primaryDark,
      marginBottom: 12,
      display: "flex",
      flexWrap: "wrap",
      gap: 6,
      alignItems: "center"
    }
  }, h("span", {
    style: {
      fontWeight: 600
    }
  }, lang === "sw" ? "Shule yako:" : "Your school:"), items.map((item, i) => h("span", {
    key: i,
    style: {
      padding: "2px 8px",
      borderRadius: 4,
      background: "#fff",
      border: `1px solid ${colors.primary}30`
    }
  }, item)));
}
function Input({
  value,
  onChange,
  type = "number",
  placeholder,
  style,
  ...rest
}) {
  return h("input", {
    ...rest,
    type: type,
    value: value,
    onChange: e => onChange(type === "number" ? e.target.value === "" ? "" : Math.max(0, Number(e.target.value)) : e.target.value),
    placeholder: placeholder,
    style: {
      width: "100%",
      padding: "10px 12px",
      borderRadius: 8,
      border: `1px solid ${colors.border}`,
      fontSize: 15,
      outline: "none",
      boxSizing: "border-box",
      transition: "border 0.2s",
      ...style
    },
    onFocus: e => e.target.style.borderColor = colors.primary,
    onBlur: e => e.target.style.borderColor = colors.border
  });
}
function Select({
  value,
  onChange,
  options,
  style,
  label
}) {
  return h("select", {
    "aria-label": label,
    value: value,
    onChange: e => onChange(e.target.value),
    style: {
      width: "100%",
      padding: "10px 12px",
      borderRadius: 8,
      border: `1px solid ${colors.border}`,
      fontSize: 15,
      background: colors.card,
      outline: "none",
      boxSizing: "border-box",
      cursor: "pointer",
      ...style
    }
  }, options.map(o => h("option", {
    key: o.value,
    value: o.value
  }, o.label)));
}
function Checkbox({
  checked,
  onChange,
  label
}) {
  return h("label", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      padding: "6px 0",
      cursor: "pointer",
      fontSize: 14
    }
  }, h("input", {
    type: "checkbox",
    checked: checked,
    onChange: e => onChange(e.target.checked),
    style: {
      width: 18,
      height: 18,
      accentColor: colors.primary,
      cursor: "pointer"
    }
  }), label);
}
function Button({
  onClick,
  children,
  variant = "primary",
  disabled,
  style,
  testId
}) {
  const mobile = useIsMobile();
  const base = {
    padding: mobile ? "14px 20px" : "12px 24px",
    borderRadius: 8,
    fontSize: 15,
    fontWeight: 600,
    cursor: disabled ? "not-allowed" : "pointer",
    border: "none",
    opacity: disabled ? 0.5 : 1,
    transition: "all 0.2s",
    minHeight: mobile ? 48 : "auto"
  };
  const variants = {
    primary: {
      ...base,
      background: colors.primary,
      color: "#fff"
    },
    secondary: {
      ...base,
      background: "transparent",
      color: colors.primary,
      border: `1.5px solid ${colors.primary}`
    },
    accent: {
      ...base,
      background: colors.accent,
      color: "#fff"
    }
  };
  return h("button", {
    type: "button",
    onClick: onClick,
    disabled: disabled,
    "data-testid": testId,
    style: {
      ...variants[variant],
      ...style
    }
  }, children);
}
function Alert({
  type = "info",
  children
}) {
  const cfg = {
    info: {
      bg: colors.primaryLight,
      border: colors.primary,
      icon: "ℹ️"
    },
    warning: {
      bg: colors.warningLight,
      border: colors.warning,
      icon: "⚠️"
    },
    danger: {
      bg: colors.dangerLight,
      border: colors.danger,
      icon: "🚫"
    },
    success: {
      bg: colors.successLight,
      border: colors.success,
      icon: "✅"
    }
  };
  const c = cfg[type];
  return h("div", {
    style: {
      padding: "12px 16px",
      borderRadius: 8,
      background: c.bg,
      borderLeft: `4px solid ${c.border}`,
      fontSize: 14,
      lineHeight: 1.5,
      marginBottom: 12
    }
  }, c.icon, " ", children);
}

function CollapsibleSection({
  title,
  children,
  defaultOpen = false,
  lang
}) {
  const [open, setOpen] = useState(defaultOpen);
  return h("div", {
    style: {
      marginTop: 10
    }
  }, h("button", {
    type: "button",
    "aria-expanded": open,
    onClick: () => setOpen(!open),
    style: {
      background: "none",
      border: "none",
      width: "100%",
      textAlign: "left",
      font: "inherit",
      display: "flex",
      alignItems: "center",
      gap: 6,
      cursor: "pointer",
      fontSize: 14,
      fontWeight: 600,
      color: colors.primary,
      padding: "6px 0"
    }
  }, h("span", {
    style: {
      fontSize: 12,
      transition: "transform 0.2s",
      transform: open ? "rotate(90deg)" : "rotate(0deg)"
    }
  }, "\u25B6"), title), open && h("div", {
    style: {
      paddingLeft: 4,
      paddingTop: 6
    }
  }, children));
}
function NavButtons({
  onBack,
  onNext,
  nextLabel,
  nextDisabled = false,
  lang = "en"
}) {
  const mobile = useIsMobile();
  return h("div", {
    style: {
      display: "flex",
      flexDirection: mobile ? "column-reverse" : "row",
      justifyContent: "space-between",
      marginTop: 24,
      gap: mobile ? 10 : 0
    }
  }, onBack ? h(Button, {
    variant: "secondary",
    onClick: onBack,
    style: mobile ? {
      width: "100%"
    } : {}
  }, t("back", lang)) : !mobile && h("div", null), h(Button, {
    onClick: onNext,
    disabled: nextDisabled,
    style: mobile ? {
      width: "100%"
    } : {}
  }, nextLabel || t("continueBtn", lang)));
}

// ---------- Currency ----------

// The chosen currency, or the school's country currency by default
function selectedCurrency(data) {
  return CURRENCIES.includes(data.currency) ? data.currency : COUNTRY_CURRENCY[data.country] || "KES";
}

// Changing currency converts the amounts already typed in, so nothing has to be re-entered
function currencyChangePatch(data, code) {
  const from = selectedCurrency(data);
  if (code === from) return {};
  const conv = (v, decimals) => {
    if (v === "" || v === undefined || v === null || !Number.isFinite(Number(v))) return v;
    const f = Math.pow(10, decimals);
    return Math.round(convertAmount(Number(v), from, code) * f) / f;
  };
  const fuelCosts = Object.fromEntries(Object.entries(data.fuelCosts || {}).map(([k, v]) => [k, conv(v, 0)]));
  return {
    currency: code,
    monthlyFuelCost: conv(data.monthlyFuelCost, 0),
    fuelCosts,
    gridPrice: data.gridPrice === undefined ? undefined : conv(data.gridPrice, 3),
    generatorFuelCost: conv(data.generatorFuelCost, 0)
  };
}

function CurrencySelect({
  data,
  onChange,
  lang
}) {
  const code = selectedCurrency(data);
  return h("label", {
    style: {
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
      fontSize: 13,
      color: colors.textSecondary
    }
  }, t("currencyLabel", lang), h("select", {
    "aria-label": t("currencyLabel", lang),
    "data-testid": "currency-select",
    value: code,
    onChange: e => onChange(currencyChangePatch(data, e.target.value)),
    style: {
      padding: "4px 8px",
      borderRadius: 6,
      border: `1px solid ${colors.border}`,
      fontSize: 14,
      background: colors.card
    }
  }, CURRENCIES.map(c => h("option", {
    key: c,
    value: c
  }, c))));
}

// Where the exchange rates come from (shown when a currency other than the country's is used)
function FxNote({
  data,
  lang
}) {
  if (selectedCurrency(data) === (COUNTRY_CURRENCY[data.country] || "KES")) return null;
  const fx = fxInfo();
  return h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 4
    }
  }, fx.live ? t("fxNote", lang, fx.source, fx.date) : t("fxBuiltIn", lang));
}
