// ---------- STEP COMPONENTS ----------

// Irradiation box under the location: annual average, least sunny month, source
function IrradiationInfo({
  data,
  lang
}) {
  if (!data.country || !data.region) return null;
  const irr = normalizeInputs(data).irradiance;
  const sourceKey = irr.source === "live" ? "irrSourceLive" : irr.source === "region" ? "irrSourceRegion" : "irrSourceCountry";
  return h("div", {
    "data-testid": "irradiation",
    style: {
      marginTop: 12,
      padding: "8px 12px",
      background: colors.primaryLight,
      borderRadius: 6,
      fontSize: 13,
      lineHeight: 1.5
    }
  }, t("solarIrradiation", lang), " ", h("strong", null, t("irrAnnual", lang, irr.annual.toFixed(2))), " \xB7 ", t("irrWorst", lang, irr.worst.toFixed(2), t("month_" + MONTH_KEYS[irr.worstMonth], lang)), irr.annual < ASSUMPTIONS.GHI_KNOCKOUT && h("span", {
    style: {
      color: colors.danger,
      fontWeight: 600
    }
  }, ", ", t("belowMinimum", lang), " (", ASSUMPTIONS.GHI_KNOCKOUT, ")"), h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary
    }
  }, data.irradianceStatus === "fetching" ? t("irrFetching", lang) : t(sourceKey, lang, irr.startYear, irr.endYear), data.irradianceStatus === "offline" && h("span", null, " \xB7 ", t("irrOffline", lang))));
}
function StepLocation({
  quick,
  nextLabel,
  data,
  onChange,
  onNext,
  lang
}) {
  const regions = data.country ? regionsFor(data.country) : [];
  const [coordMsg, setCoordMsg] = useState(null); // { key, args, bad }

  // Live NASA data for the school's own coordinates; the built-in table is the fallback
  const lat = data.lat, lon = data.lon;
  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    let cancelled = false;
    onChange({ irradiance: null, irradianceStatus: "fetching" });
    fetchNasaMonthly(lat, lon).then(result => {
      if (cancelled) return;
      onChange(result
        ? { irradiance: { ...result, lat, lon }, irradianceStatus: "live" }
        : { irradiance: null, irradianceStatus: "offline" });
    });
    return () => { cancelled = true; };
  }, [lat, lon]);

  const applyPoint = point => {
    const found = point && findRegion(point.lat, point.lon);
    if (!point) {
      setCoordMsg({ key: "coordsInvalid", bad: true });
      onChange({ lat: null, lon: null, irradiance: null, irradianceStatus: null });
    } else if (!found) {
      setCoordMsg({ key: "coordsOutside", bad: true });
      onChange({ lat: null, lon: null, irradiance: null, irradianceStatus: null });
    } else {
      setCoordMsg({ key: found.snapped ? "coordsSnapped" : "coordsFound", args: [found.region, t(found.country, lang)] });
      onChange({ country: found.country, region: found.region, lat: point.lat, lon: point.lon });
    }
  };
  const onCoordsText = text => {
    onChange({ coordsText: text });
    if (!text.trim()) {
      setCoordMsg(null);
      onChange({ coordsText: text, lat: null, lon: null, irradiance: null, irradianceStatus: null });
      return;
    }
    applyPoint(parseCoordinates(text));
  };
  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setCoordMsg({ key: "locationFailed", bad: true });
      return;
    }
    setCoordMsg({ key: "locating" });
    navigator.geolocation.getCurrentPosition(pos => {
      const point = { lat: Math.round(pos.coords.latitude * 1e4) / 1e4, lon: Math.round(pos.coords.longitude * 1e4) / 1e4 };
      onChange({ coordsText: `${point.lat}, ${point.lon}` });
      applyPoint(point);
    }, () => setCoordMsg({ key: "locationFailed", bad: true }), { timeout: 15000 });
  };
  // Picking country or region by hand drops the coordinates (they would disagree)
  const clearCoords = { coordsText: "", lat: null, lon: null, irradiance: null, irradianceStatus: null };
  return h("div", null, h("h2", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      marginBottom: 4,
      color: colors.text
    }
  }, t("step1Title", lang)), h("p", {
    style: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 20
    }
  }, t("step1Desc", lang)), !quick && h(Card, null, h(Label, {
    sub: t("schoolNameSub", lang),
    optional: true,
    lang: lang
  }, t("schoolName", lang)), h(Input, {
    type: "text",
    value: data.schoolName || "",
    onChange: v => onChange({
      schoolName: v
    }),
    placeholder: t("schoolNamePlaceholder", lang)
  })), h(Card, null, h(Label, {
    required: true
  }, t("country", lang)), h(Select, {
    value: data.country || "",
    onChange: v => {
      setCoordMsg(null);
      onChange({
        country: v,
        region: "",
        ...clearCoords
      });
    },
    options: [{
      value: "",
      label: t("selectCountry", lang)
    }, {
      value: "kenya",
      label: t("kenya", lang)
    }, {
      value: "tanzania",
      label: t("tanzania", lang)
    }]
  }), !quick && h("div", {
    style: {
      marginTop: 16
    }
  }, h(Label, {
    sub: t("coordinatesSub", lang),
    optional: true,
    lang: lang
  }, t("coordinates", lang)), h("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap"
    }
  }, h("div", {
    style: {
      flex: "1 1 220px"
    }
  }, h(Input, {
    type: "text",
    inputMode: "decimal",
    "aria-label": t("coordinates", lang),
    value: data.coordsText || "",
    onChange: onCoordsText,
    placeholder: "-0.0469, 37.6498"
  })), h(Button, {
    onClick: useMyLocation,
    variant: "secondary",
    style: {
      padding: "10px 14px",
      fontSize: 14
    }
  }, "📍 ", t("useMyLocation", lang))), coordMsg && h("div", {
    role: "status",
    style: {
      marginTop: 6,
      fontSize: 13,
      color: coordMsg.bad ? colors.danger : colors.textSecondary
    }
  }, t(coordMsg.key, lang, ...(coordMsg.args || []))))), data.country && h(Card, null, h(Label, {
    sub: t("regionSub", lang),
    required: true
  }, t("region", lang)), h(Select, {
    value: data.region || "",
    onChange: v => {
      setCoordMsg(null);
      onChange({
        region: v,
        ...clearCoords
      });
    },
    options: [{
      value: "",
      label: t("selectRegion", lang)
    }, ...regions.map(r => ({
      value: r,
      label: r
    }))]
  }), h(IrradiationInfo, {
    data: data,
    lang: lang
  })), h(NavButtons, {
    onNext: onNext,
    nextDisabled: !data.country || !data.region || data.irradianceStatus === "fetching",
    lang: lang
  }));
}
function StepHeadcount({
  quick,
  nextLabel,
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const mixed = data.schoolType === "mixed";
  const percentInput = (key, fallback) => h(Input, {
    value: data[key] ?? "",
    min: 0,
    max: 100,
    onChange: v => onChange({
      [key]: v === "" ? "" : Math.min(100, v)
    }),
    placeholder: String(fallback)
  });
  return h("div", null, h("h2", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      marginBottom: 4
    }
  }, t("step2Title", lang)), h("p", {
    style: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 20
    }
  }, t("step2Desc", lang)), h(Card, null, h(Label, {
    sub: t("numStudentsSub", lang),
    required: true
  }, t("numStudents", lang)), h(Input, {
    value: data.studentCount ?? "",
    onChange: v => onChange({
      studentCount: v
    }),
    min: 10,
    max: 20000,
    placeholder: lang === "sw" ? "mf. 400" : "e.g. 400"
  })), !quick && h(Card, null, h(Label, {
    sub: mixed ? t("attendanceSubMixed", lang) : t("attendanceSub", lang)
  }, t("attendance", lang)), percentInput("attendanceRate", (SCHOOL_TYPE_DEFAULTS[data.schoolType] || SCHOOL_TYPE_DEFAULTS.boarding).attendanceRate)), !quick && h(Card, null, h(Label, {
    sub: t("staffCountSub", lang),
    optional: true,
    lang: lang
  }, t("staffCount", lang)), h(Input, {
    value: data.staffCount ?? "",
    min: 0,
    onChange: v => onChange({
      staffCount: v
    }),
    placeholder: lang === "sw" ? "mf. 20" : "e.g. 20"
  })), h(Card, null, h(Label, {
    required: true,
    sub: t("schoolTypeSub", lang)
  }, t("schoolType", lang)), h(Select, {
    value: data.schoolType || "boarding",
    onChange: v => {
      onChange({
        schoolType: v,
        ...SCHOOL_TYPE_DEFAULTS[v]
      });
    },
    options: [{
      value: "boarding",
      label: t("boarding", lang)
    }, {
      value: "day",
      label: t("daySchool", lang)
    }, {
      value: "mixed",
      label: t("mixed", lang)
    }]
  }), mixed && !quick && h("div", {
    style: {
      marginTop: 16
    }
  }, h(Label, {
    sub: t("boardingShareSub", lang)
  }, t("boardingShare", lang)), percentInput("boardingShare", ASSUMPTIONS.DEFAULT_BOARDING_SHARE))), h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextDisabled: !data.studentCount || data.studentCount < 10,
    lang: lang
  }));
}
// 12.5 -> "12:30 pm", 5 -> "5:00 am" (12-hour clock, as used in East Africa)
function formatClock(hour) {
  const totalMin = Math.round(hour * 60);
  const h24 = Math.floor(totalMin / 60) % 24;
  const mins = totalMin % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${h24 >= 12 ? "pm" : "am"}`;
}
// Selectable cooking times: every 15 minutes from 3:00 am to 10:00 pm
const CLOCK_OPTIONS = Array.from({ length: (22 - 3) * 4 + 1 }, (_, i) => 3 + i / 4);
function TimeSelect({ value, onChange, label, disabled }) {
  return h("select", {
    "aria-label": label,
    value: String(value),
    disabled: disabled,
    onChange: e => onChange(Number(e.target.value)),
    style: {
      padding: "6px 8px",
      borderRadius: 6,
      border: `1px solid ${colors.border}`,
      fontSize: 14,
      background: disabled ? colors.bg : "#fff",
      color: disabled ? colors.textSecondary : colors.text
    }
  }, CLOCK_OPTIONS.map(v => h("option", { key: v, value: String(v) }, formatClock(v))));
}
const MEAL_KEYS = {
  breakfast: "mealBreakfast",
  morningTea: "mealMorningTea",
  lunch: "mealLunch",
  afternoonTea: "mealAfternoonTea",
  dinner: "mealDinner"
};
function StepMeals({
  quick,
  nextLabel,
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const meals = data.meals || [];
  const mealTimes = normalizeMealTimes(data.mealTimes);
  const setTime = (m, times) => onChange({
    mealTimes: {
      ...mealTimes,
      [m]: times
    }
  });
  const toggleMeal = m => {
    const next = meals.includes(m) ? meals.filter(x => x !== m) : [...meals, m];
    onChange({
      meals: next
    });
  };
  return h("div", null, h("h2", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      marginBottom: 4
    }
  }, t("step3Title", lang)), h("p", {
    style: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 20
    }
  }, t("step3Desc", lang)), h(Card, null, h(Label, {
    required: true,
    sub: t("mealTimesHint", lang)
  }, t("whichMeals", lang)), Object.keys(MEAL_TIMES).map(key => {
    const on = meals.includes(key);
    const times = mealTimes[key];
    const label = t(MEAL_KEYS[key], lang);
    const solar = isSolarMeal(times);
    return h("div", {
      key: key,
      style: {
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "4px 8px",
        borderBottom: `1px solid ${colors.border}`,
        padding: "4px 0"
      }
    }, h("div", {
      style: {
        flex: "1 1 160px"
      }
    }, h(Checkbox, {
      checked: on,
      onChange: () => toggleMeal(key),
      label: label
    })), !quick && h("div", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontSize: 13,
        color: colors.textSecondary
      }
    }, h(TimeSelect, {
      value: times.start,
      disabled: !on,
      label: `${label}: ${t("cookStart", lang)}`,
      onChange: v => setTime(key, { start: v, end: Math.max(times.end, v + 0.25) })
    }), "\u2013", h(TimeSelect, {
      value: times.end,
      disabled: !on,
      label: `${label}: ${t("cookEnd", lang)}`,
      onChange: v => setTime(key, { start: Math.min(times.start, v - 0.25), end: v })
    }), h("span", {
      title: solar ? t("solarCompatible", lang) : t("backupNeeded", lang),
      style: { width: 20, textAlign: "center", visibility: on ? "visible" : "hidden" }
    }, solar ? "\u2600\uFE0F" : "\uD83D\uDD25")));
  })), !quick && h(Card, null, h(Label, {
    sub: t("schoolWeeksSub", lang, calendarSummary(data.country).weeks, data.country === "tanzania" ? "Tanzania" : "Kenya")
  }, t("schoolWeeks", lang)), h(Input, {
    value: data.schoolWeeks ?? "",
    onChange: v => onChange({
      schoolWeeks: v
    }),
    placeholder: String(calendarSummary(data.country).weeks),
    "aria-label": t("schoolWeeks", lang),
    "data-testid": "weeks-input",
    min: 1,
    max: 52
  })), h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextDisabled: meals.length === 0,
    lang: lang
  }));
}
const FOOD_KEYS = {
  ugali: "foodUgali",
  beans: "foodBeans",
  makande: "foodMakande",
  rice: "foodRice",
  greens: "foodGreens",
  stew: "foodStew",
  porridge: "foodPorridge",
  tea: "foodTea",
  bread: "foodBread",
  eggs: "foodEggs",
  cassava: "foodCassava",
  potatoes: "foodPotatoes"
};
function FoodTag({
  category,
  lang
}) {
  return h("span", {
    style: {
      fontSize: 11,
      padding: "1px 6px",
      borderRadius: 4,
      marginLeft: 4,
      background: category === "high" ? "#FFCDD2" : category === "medium" ? "#FFF9C4" : "#C8E6C9",
      color: category === "high" ? "#B71C1C" : category === "medium" ? "#F57F17" : "#1B5E20"
    }
  }, t(category, lang));
}

// Dishes for one kind of meal (main or light): which dishes, and how often each is served.
// The counts must add up to the group's meals per week (or to 100% in percent mode).
function DishGroup({
  group,
  inp,
  needed,
  data,
  onChange,
  lang
}) {
  const mobile = useIsMobile();
  const foodsKey = group + "Foods", timesKey = group + "FoodTimes", pctKey = group + "FoodPercent";
  const foods = inp[foodsKey];
  const percent = inp.dishShareMode === "percent";
  const values = percent ? inp[pctKey] : inp[timesKey];
  const target = percent ? 100 : needed;
  const total = foods.reduce((s, f) => s + values[f], 0);
  const toggleFood = f => {
    const next = foods.includes(f) ? foods.filter(x => x !== f) : [...foods, f];
    // A new set of dishes starts from an even split, so the totals always match
    const times = evenSplit(needed, next.length), pct = evenSplit(100, next.length);
    onChange({
      [foodsKey]: next,
      [timesKey]: Object.fromEntries(next.map((x, i) => [x, times[i]])),
      [pctKey]: Object.fromEntries(next.map((x, i) => [x, pct[i]]))
    });
  };
  const setValue = (f, v) => onChange({
    [percent ? pctKey : timesKey]: {
      ...values,
      [f]: clamp(Math.round(Number(v) || 0), 0, target)
    }
  });
  const btn = (f, d, text, aria) => h("button", {
    type: "button",
    "aria-label": `${t(FOOD_KEYS[f], lang)}: ${aria}`,
    onClick: () => setValue(f, values[f] + d),
    style: {
      width: 32,
      height: 32,
      borderRadius: 16,
      border: `1px solid ${colors.border}`,
      background: "#fff",
      fontSize: 18,
      cursor: "pointer",
      lineHeight: 1
    }
  }, text);
  const groupName = t(group === "main" ? "groupMain" : "groupLight", lang);
  return h(Card, null, h("div", {
    "data-testid": "dishes-" + group
  }, h(Label, {
    required: true,
    sub: t("dishGroupSub", lang, needed)
  }, groupName), h("div", {
    style: {
      display: "grid",
      gridTemplateColumns: mobile ? "1fr" : "1fr 1fr",
      gap: 0
    }
  }, Object.entries(FOOD_ENERGY).map(([key, f]) => h(Checkbox, {
    key: key,
    checked: foods.includes(key),
    onChange: () => toggleFood(key),
    label: h("span", null, t(FOOD_KEYS[key], lang), " ", h(FoodTag, {
      category: f.category,
      lang: lang
    }))
  }))), foods.length === 1 && h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 8
    }
  }, t(FOOD_KEYS[foods[0]], lang), ": ", percent ? t("dishOnePercent", lang) : t("dishOneDish", lang, needed)), foods.length >= 2 && h("div", {
    style: {
      marginTop: 12,
      borderTop: `1px solid ${colors.border}`
    }
  }, foods.map(f => h("div", {
    key: f,
    "data-testid": `freq-${group}-${f}`,
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      padding: "6px 0",
      borderBottom: `1px solid ${colors.border}`,
      fontSize: 14
    }
  }, h("span", null, t(FOOD_KEYS[f], lang)), percent ? h("span", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 6
    }
  }, h(Input, {
    value: values[f],
    onChange: v => setValue(f, v),
    min: 0,
    max: 100,
    "aria-label": `${t(FOOD_KEYS[f], lang)} %`,
    style: {
      width: 80,
      padding: "6px 8px",
      textAlign: "right"
    }
  }), "%") : h("span", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8
    }
  }, btn(f, -1, "−", t("fewer", lang)), h("span", {
    style: {
      minWidth: 92,
      textAlign: "center"
    }
  }, t("timesPerWeek", lang, values[f])), btn(f, 1, "+", t("more", lang))))), h("div", {
    "data-testid": "total-" + group,
    style: {
      textAlign: "right",
      fontSize: 13,
      fontWeight: 600,
      marginTop: 8,
      color: total === target ? colors.success : colors.danger
    }
  }, total === target ? "✓ " : "", percent ? t("dishTotalPercent", lang, total) : t("dishTotalTimes", lang, total, needed)))));
}
function StepMenu({
  quick,
  nextLabel,
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const [tried, setTried] = useState(false);
  const inp = normalizeInputs(data);
  const check = checkDishPlan(inp);
  const groups = ["main", "light"].filter(g => check[g]);
  const anyMulti = groups.some(g => inp[g + "Foods"].length >= 2);
  // No dishes chosen is fine: the usual school menu is used. Chosen dishes must add up.
  const problems = groups.filter(g => check[g].hasFoods && !check[g].ok).map(g => {
    const c = check[g];
    const name = t(g === "main" ? "groupMainShort" : "groupLightShort", lang);
    if (!c.hasFoods) return t("dishMissing", lang, name);
    return c.unit === "percent" ? t("dishMismatchPercent", lang, name, c.total) : t("dishMismatchTimes", lang, name, c.total, c.needed);
  });
  const mainFoods = inp.mainFoods;
  // The meal choice (previous step) may have changed the number of meals a week:
  // then the stored counts no longer fit, so start again from an even split
  useEffect(() => {
    const patch = {};
    for (const g of groups) {
      const needed = check[g].needed;
      const was = data.dishNeeded && data.dishNeeded[g];
      const foods = inp[g + "Foods"];
      if (was !== undefined && was !== needed && foods.length > 0) {
        const times = evenSplit(needed, foods.length);
        patch[g + "FoodTimes"] = Object.fromEntries(foods.map((f, i) => [f, times[i]]));
      }
    }
    patch.dishNeeded = { main: check.main ? check.main.needed : 0, light: check.light ? check.light.needed : 0 };
    if (Object.keys(patch).length > 1 || JSON.stringify(patch.dishNeeded) !== JSON.stringify(data.dishNeeded)) onChange(patch);
  }, []);
  const next = () => {
    if (problems.length > 0) {
      setTried(true);
      return;
    }
    onNext();
  };
  return h("div", null, h("h2", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      marginBottom: 4
    }
  }, t("step4Title", lang)), h("p", {
    style: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 20
    }
  }, t("step4Desc", lang)), h("div", {
    "data-testid": "menu-default-note",
    style: { ...SUBTEXT, marginBottom: 16 }
  }, "ℹ️ ", t("menuDefaultNote", lang)), anyMulti && h(Card, null, h(Label, {
    sub: t("dishCountHint", lang)
  }, t("dishShareMode", lang)), h("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap"
    }
  }, ["times", "percent"].map(m => h("button", {
    key: m,
    type: "button",
    "aria-pressed": inp.dishShareMode === m,
    onClick: () => onChange({
      dishShareMode: m
    }),
    style: {
      padding: "8px 14px",
      borderRadius: 8,
      fontSize: 14,
      cursor: "pointer",
      border: `1px solid ${inp.dishShareMode === m ? colors.primary : colors.border}`,
      background: inp.dishShareMode === m ? colors.primaryLight : "#fff",
      fontWeight: inp.dishShareMode === m ? 600 : 400
    }
  }, t(m === "times" ? "modeTimes" : "modePercent", lang))))), groups.map(g => h(DishGroup, {
    key: g,
    group: g,
    inp: inp,
    needed: check[g].needed,
    data: data,
    onChange: onChange,
    lang: lang
  })), mainFoods.length > 0 && h(Alert, {
    type: "info"
  }, t("energyProfile", lang), " ", mainFoods.some(f => FOOD_ENERGY[f]?.category === "high") ? t("highEnergyMsg", lang) : t("lowEnergyMsg", lang)), tried && problems.length > 0 && h("div", {
    "data-testid": "dish-warning"
  }, h(Alert, {
    type: "warning"
  }, problems.map((p, i) => h("div", {
    key: i
  }, p)))), h(NavButtons, {
    onBack: onBack,
    onNext: next,
    nextDisabled: false,
    lang: lang
  }));
}
function YesNo({
  value,
  onChange,
  name,
  lang
}) {
  return h("div", {
    role: "radiogroup",
    style: {
      display: "flex",
      gap: 8
    }
  }, ["yes", "no"].map(v => h("label", {
    key: v,
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      padding: "8px 16px",
      borderRadius: 8,
      cursor: "pointer",
      fontSize: 14,
      background: value === v ? colors.primaryLight : colors.bg,
      border: `1px solid ${value === v ? colors.primary : colors.border}`
    }
  }, h("input", {
    type: "radio",
    name: name,
    checked: value === v,
    onChange: () => onChange(v),
    style: {
      width: 18,
      height: 18,
      accentColor: colors.primary
    }
  }), t(v, lang))));
}
// Indented sub-fields shown under a "yes" answer
function SubFields({
  children
}) {
  return h("div", {
    style: {
      marginLeft: 12,
      paddingLeft: 12,
      borderLeft: `3px solid ${colors.primaryLight}`
    }
  }, children);
}
const FIELD = {
  marginTop: 14
};
const SUBTEXT = {
  fontSize: 13,
  color: colors.textSecondary,
  margin: "4px 0 8px"
};
const hasValue = v => v !== "" && v !== null && v !== undefined;
function NumberField({
  label,
  sub,
  value,
  onChange,
  optional,
  required,
  testId,
  lang,
  max,
  width = 160
}) {
  return h("div", {
    style: FIELD
  }, h(Label, {
    optional: optional,
    required: required,
    lang: lang,
    sub: sub
  }, label), h(Input, {
    value: value ?? "",
    onChange: onChange,
    min: 0,
    max: max,
    "aria-label": label,
    "data-testid": testId,
    style: {
      maxWidth: width
    }
  }));
}
function StepSite({
  quick,
  nextLabel,
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const A = ASSUMPTIONS;
  const space = data.availableSpace;
  const hasSpace = hasValue(space);
  const shaded = data.shadedAny === "yes";
  const usable = shaded ? Math.min(Number(data.unshadedSpace) || 0, Number(space) || 0) : Number(space) || 0;
  const tooBig = shaded && hasValue(data.unshadedSpace) && hasSpace && Number(data.unshadedSpace) > Number(space);
  return h("div", null, h("h2", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      marginBottom: 4
    }
  }, t("step5Title", lang)), h("p", {
    style: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 20
    }
  }, t("step5Desc", lang)), h(Card, null, h(Label, {
    required: true,
    sub: t("spaceM2Sub", lang)
  }, t("spaceM2", lang)), h(Input, {
    value: hasSpace ? space : "",
    onChange: v => onChange({
      availableSpace: v
    }),
    placeholder: "m²",
    min: 0,
    "aria-label": t("spaceM2", lang),
    "data-testid": "space-input"
  }), h(CollapsibleSection, {
    title: t("spaceHelpTitle", lang),
    lang: lang
  }, h("div", {
    style: {
      fontSize: 13,
      lineHeight: 1.6,
      color: colors.textSecondary
    }
  }, h("div", null, t("spaceHelpIntro", lang)), h("ul", {
    style: {
      margin: "4px 0 8px",
      paddingLeft: 20
    }
  }, ["spaceHelpClassroom", "spaceHelpVolleyball", "spaceHelpBasketball", "spaceHelpFootball"].map(k => h("li", {
    key: k
  }, t(k, lang)))), h("div", null, t("spaceHelpPacing", lang)), h("div", {
    style: {
      marginTop: 6
    }
  }, t("spaceHelpScheffler", lang, A.SCHEFFLER_DISH_AREA_M2 * A.SCHEFFLER_SPACING_FACTOR, A.SCHEFFLER_MIN_SPACE_M2))))), !quick && h(Card, null, h(Label, {
    optional: true,
    lang: lang,
    sub: t("shadedAnySub", lang)
  }, t("shadedAnyQ", lang)), h(YesNo, {
    name: "shaded",
    value: data.shadedAny,
    onChange: v => onChange({
      shadedAny: v
    }),
    lang: lang
  }), shaded && h(SubFields, null, h(NumberField, {
    label: t("unshadedSpace", lang),
    sub: t("unshadedSpaceSub", lang),
    value: data.unshadedSpace,
    onChange: v => onChange({
      unshadedSpace: v
    }),
    required: true,
    testId: "unshaded-input",
    lang: lang
  }), tooBig && h("div", {
    style: SUBTEXT
  }, t("unshadedTooBig", lang, space))), hasSpace && data.shadedAny && (!shaded || hasValue(data.unshadedSpace)) && usable < A.SCHEFFLER_MIN_SPACE_M2 && h(Alert, {
    type: "warning"
  }, t("belowSpaceMsg", lang, A.SCHEFFLER_MIN_SPACE_M2))), h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextDisabled: !hasSpace || shaded && !hasValue(data.unshadedSpace),
    lang: lang
  }));
}
function StepElectricity({
  quick,
  nextLabel,
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const country = COUNTRY_CURRENCY[data.country] ? data.country : "kenya";
  const code = selectedCurrency(data);
  const elec = normalizeElectricity(data, country, code);
  const def = elec.priceSource;
  // No default price (Tanzania): the school enters the price from its bill
  const defaultPrice = elec.defaultPricePerKWh === null ? null : Math.round(elec.defaultPricePerKWh * 1000) / 1000;
  const priceValue = data.gridPrice === undefined ? defaultPrice ?? "" : data.gridPrice;
  const ownPrice = defaultPrice !== null && !elec.priceIsDefault && Number(data.gridPrice) !== defaultPrice;
  const showPrice = n => n.toLocaleString("en-US", {
    maximumFractionDigits: n < 10 ? 3 : 1
  });
  const solar = data.solarInstalled === "yes",
    battery = data.batteryInstalled === "yes";
  const generator = data.generatorInstalled === "yes";
  const ready = data.gridConnected && (data.gridConnected !== "yes" || elec.pricePerKWh > 0) && (!solar || Number(data.solarKW) > 0) && (!battery || Number(data.batteryKWh) > 0) && (!generator || Number(data.generatorFuelCost) > 0);
  return h("div", null, h("h2", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      marginBottom: 4
    }
  }, t("stepElecTitle", lang)), h("p", {
    style: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 20
    }
  }, t("stepElecDesc", lang)), h(Card, null, h(Label, {
    required: true
  }, t("gridConnectedQ", lang)), h(YesNo, {
    name: "grid",
    value: data.gridConnected,
    onChange: v => onChange({
      gridConnected: v
    }),
    lang: lang
  }), data.gridConnected === "yes" && !quick && h(SubFields, null, h(NumberField, {
    label: t("outageDays", lang),
    sub: t("outageDaysSub", lang),
    value: data.outageDays,
    onChange: v => onChange({
      outageDays: v
    }),
    optional: true,
    max: 31,
    testId: "outage-input",
    lang: lang
  }), h(NumberField, {
    label: t("outageHours", lang),
    sub: t("outageHoursSub_" + country, lang),
    value: data.outageHours,
    onChange: v => onChange({
      outageHours: v
    }),
    optional: true,
    max: 24,
    testId: "outage-hours",
    lang: lang
  }), h("div", {
    style: FIELD
  }, h("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      flexWrap: "wrap",
      gap: 8
    }
  }, h(Label, {
    required: defaultPrice === null
  }, t("gridPrice", lang, code)), h(CurrencySelect, {
    data: data,
    onChange: onChange,
    lang: lang
  })), h(Input, {
    value: priceValue,
    onChange: v => onChange({
      gridPrice: v
    }),
    min: 0,
    step: "any",
    "aria-label": t("gridPrice", lang, code),
    "data-testid": "price-input",
    style: {
      maxWidth: 160
    }
  }), h("div", {
    "data-testid": "price-note",
    style: SUBTEXT
  }, "ℹ️ ", defaultPrice === null ? t("gridPriceEnter", lang) : ownPrice ? t("gridPriceOwn", lang, showPrice(defaultPrice), code) : def.source ? h("span", null, t("priceUpdated", lang, showPrice(defaultPrice), code, def.source, def.period || def.date), def.url && h("span", null, " ", h("a", {
    href: def.url,
    target: "_blank",
    rel: "noopener noreferrer"
  }, def.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "")))) : t("gridPriceDefault", lang, showPrice(defaultPrice), code, t("gridPriceSource_" + country, lang)), def.stale && !ownPrice && h("div", {
    "data-testid": "price-outdated",
    style: {
      color: colors.warning,
      marginTop: 4
    }
  }, "⚠️ ", t("priceOutdated", lang, def.date))), h(FxNote, {
    data: data,
    lang: lang
  })))), !quick && h(Card, null, h(Label, {
    optional: true,
    lang: lang
  }, t("solarInstalledQ", lang)), h(YesNo, {
    name: "solar",
    value: data.solarInstalled,
    onChange: v => onChange({
      solarInstalled: v
    }),
    lang: lang
  }), solar && h(SubFields, null, h(NumberField, {
    label: t("solarCapacity", lang),
    sub: t("solarCapacitySub", lang),
    value: data.solarKW,
    onChange: v => onChange({
      solarKW: v
    }),
    required: true,
    testId: "solar-kw",
    lang: lang
  }), h(NumberField, {
    label: t("solarPanels", lang),
    value: data.solarPanels,
    onChange: v => onChange({
      solarPanels: v
    }),
    optional: true,
    lang: lang
  }), h(NumberField, {
    label: t("solarPanelArea", lang),
    value: data.solarPanelArea,
    onChange: v => onChange({
      solarPanelArea: v
    }),
    optional: true,
    lang: lang
  }), h(NumberField, {
    label: t("solarRoofFree", lang),
    value: data.solarRoofFree,
    onChange: v => onChange({
      solarRoofFree: v
    }),
    optional: true,
    lang: lang
  }))), !quick && h(Card, null, h(Label, {
    optional: true,
    lang: lang
  }, t("batteryQ", lang)), h(YesNo, {
    name: "battery",
    value: data.batteryInstalled,
    onChange: v => onChange({
      batteryInstalled: v
    }),
    lang: lang
  }), battery && h(SubFields, null, h(NumberField, {
    label: t("batteryKWh", lang),
    sub: t("batteryKWhSub", lang),
    value: data.batteryKWh,
    onChange: v => onChange({
      batteryKWh: v
    }),
    required: true,
    testId: "battery-kwh",
    lang: lang
  }), h("div", {
    style: FIELD
  }, h(Label, {
    optional: true,
    lang: lang
  }, t("batteryType", lang)), h(Select, {
    value: data.batteryType || "",
    label: t("batteryType", lang),
    onChange: v => onChange({
      batteryType: v
    }),
    options: [{
      value: "",
      label: t("batteryTypeChoose", lang)
    }, ...BATTERY_TYPES.map(b => ({
      value: b,
      label: t("battery_" + b, lang)
    }))]
  })), h("div", {
    style: FIELD
  }, h(Label, {
    optional: true,
    lang: lang
  }, t("batteryNotes", lang)), h("textarea", {
    value: data.batteryNotes || "",
    onChange: e => onChange({
      batteryNotes: e.target.value
    }),
    placeholder: t("batteryNotesPh", lang),
    "aria-label": t("batteryNotes", lang),
    rows: 3,
    maxLength: 1000,
    style: {
      width: "100%",
      padding: "10px 12px",
      borderRadius: 8,
      border: `1px solid ${colors.border}`,
      fontSize: 15,
      fontFamily: "inherit",
      boxSizing: "border-box"
    }
  })))), !quick && h(Card, null, h(Label, {
    optional: true,
    lang: lang
  }, t("generatorQ", lang)), h(YesNo, {
    name: "generator",
    value: data.generatorInstalled,
    onChange: v => onChange({
      generatorInstalled: v
    }),
    lang: lang
  }), generator && h(SubFields, null, h("div", {
    style: FIELD
  }, h("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      flexWrap: "wrap",
      gap: 8
    }
  }, h(Label, {
    required: true
  }, t("generatorCost", lang, code)), h(CurrencySelect, {
    data: data,
    onChange: onChange,
    lang: lang
  })), h(CurrencyInput, {
    value: data.generatorFuelCost ?? "",
    onChange: v => onChange({
      generatorFuelCost: v
    }),
    placeholder: "",
    currency: code,
    testId: "generator-cost",
    label: t("generatorCost", lang, code)
  })), h(NumberField, {
    label: t("generatorLitres", lang),
    value: data.generatorLitres,
    onChange: v => onChange({
      generatorLitres: v
    }),
    optional: true,
    testId: "generator-litres",
    lang: lang
  }), Number(data.generatorFuelCost) > 0 && Number(data.generatorLitres) > 0 && h("div", {
    "data-testid": "generator-per-litre",
    style: SUBTEXT
  }, t("perLitre", lang, `${code} ${(Math.round(Number(data.generatorFuelCost) / Number(data.generatorLitres) * 100) / 100).toLocaleString("en-US")}`)))), null, h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextDisabled: !ready,
    lang: lang
  }));
}
// The school's pots: size, number and material. Only magnetic pots work on induction.
function PotList({
  data,
  onChange,
  lang
}) {
  const pots = Array.isArray(data.pots) ? data.pots : [];
  const set = (i, patch) => onChange({
    pots: pots.map((p, j) => j === i ? {
      ...p,
      ...patch
    } : p)
  });
  const okLitres = normalizePots(pots).filter(p => POT_MATERIALS[p.material].induction).reduce((s, p) => s + p.litres * p.count, 0);
  const small = {
    background: "none",
    border: "none",
    color: colors.primary,
    textDecoration: "underline",
    cursor: "pointer",
    padding: 0,
    font: "inherit",
    fontSize: 14
  };
  return h(Card, null, h(Label, {
    optional: true,
    lang: lang,
    sub: t("potsSub", lang)
  }, t("potsTitle", lang), " ", h(InfoTip, {
    term: "induction",
    lang: lang
  })), pots.map((p, i) => h("div", {
    key: i,
    "data-testid": "pot-row-" + i,
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap",
      alignItems: "center",
      marginBottom: 8
    }
  }, h(Input, {
    value: p.litres ?? "",
    min: 0,
    "aria-label": t("potLitres", lang),
    "data-testid": "pot-litres-" + i,
    placeholder: t("potLitres", lang),
    onChange: v => set(i, {
      litres: v
    }),
    style: {
      maxWidth: 110
    }
  }), h("span", {
    style: {
      fontSize: 14,
      color: colors.textSecondary
    }
  }, "L \xD7"), h(Input, {
    value: p.count ?? "",
    min: 0,
    "aria-label": t("potCount", lang),
    "data-testid": "pot-count-" + i,
    placeholder: t("potCount", lang),
    onChange: v => set(i, {
      count: v
    }),
    style: {
      maxWidth: 90
    }
  }), h("div", {
    style: {
      flex: "1 1 200px"
    }
  }, h(Select, {
    value: p.material || "aluminum",
    label: t("potMaterialCol", lang) + " " + (i + 1),
    onChange: v => set(i, {
      material: v
    }),
    options: Object.keys(POT_MATERIALS).map(m => ({
      value: m,
      label: t("pot_" + m, lang)
    }))
  })), h("button", {
    type: "button",
    onClick: () => onChange({
      pots: pots.filter((_, j) => j !== i)
    }),
    style: small
  }, t("removePot", lang)))), h("button", {
    type: "button",
    "data-testid": "add-pot",
    onClick: () => onChange({
      pots: [...pots, {
        litres: "",
        material: "aluminum",
        count: ""
      }]
    }),
    style: small
  }, "+ ", t("addPot", lang)), pots.length > 0 && h("div", {
    "data-testid": "pots-ok",
    style: SUBTEXT
  }, t("potsCompatible", lang, okLitres.toLocaleString("en-US"))));
}
function StepFuel({
  quick,
  nextLabel,
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const A = ASSUMPTIONS;
  const country = COUNTRY_CURRENCY[data.country] ? data.country : "kenya";
  const code = selectedCurrency(data);
  const local = COUNTRY_CURRENCY[country];
  const fuelTypes = data.fuelTypes || (data.fuelType ? [data.fuelType] : ["lpg"]);
  const fuelCosts = data.fuelCosts || {};
  const sumOf = (costs, types) => types.reduce((s, f) => s + (Number(costs[f]) || 0), 0);
  const anyCost = types => types.some(f => hasValue(fuelCosts[f]));
  // The total follows the sum of the fuels until the school types its own total
  const totalAuto = data.monthlyFuelCostAuto !== false;
  const withTotal = (patch, costs, types) => totalAuto && types.some(f => hasValue(costs[f])) ? {
    ...patch,
    monthlyFuelCost: sumOf(costs, types),
    monthlyFuelCostAuto: true
  } : patch;
  const toggleFuel = f => {
    const next = fuelTypes.includes(f) ? fuelTypes.filter(x => x !== f) : [...fuelTypes, f];
    if (next.length === 0) return; // must have at least one
    onChange(withTotal({
      fuelTypes: next,
      fuelType: next.length > 1 ? "mixed" : next[0]
    }, fuelCosts, next));
  };
  const setCost = (f, v, extra = {}) => {
    const costs = {
      ...fuelCosts,
      [f]: v
    };
    onChange(withTotal({
      fuelCosts: costs,
      ...extra
    }, costs, fuelTypes));
  };
  const sum = sumOf(fuelCosts, fuelTypes);
  const ownTotal = !totalAuto && anyCost(fuelTypes) && Number(data.monthlyFuelCost) !== sum;
  const fmt = n => `${code} ${Number(n).toLocaleString("en-US")}`;
  const cookingOnlyNote = lang === "sw" ? "Ingiza mafuta yanayotumika kwa KUPIKIA tu, si kwa kuoga, jenereta, au matumizi mengine." : "Enter fuel used for COOKING only, not for showers, generators, or other uses.";
  const fuelName = f => t({
    lpg: "fuelLPG",
    firewood: "fuelFirewood",
    charcoal: "fuelCharcoal",
    electric: "fuelElectric"
  }[f], lang);
  return h("div", null, h("h2", {
    style: {
      fontSize: 22,
      fontWeight: 700,
      marginBottom: 4
    }
  }, t("step6Title", lang)), h("p", {
    style: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 20
    }
  }, t("step6Desc", lang)), h(Card, null, h(Label, {
    required: true
  }, lang === "sw" ? "Aina za mafuta ya kupikia" : "Cooking fuel types", " ", h("span", {
    style: {
      fontSize: 13,
      fontWeight: 400,
      color: colors.textSecondary
    }
  }, "(", lang === "sw" ? "chagua zote zinazotumika" : "select all that apply", ")")), FUELS.map(f => h(Checkbox, {
    key: f,
    checked: fuelTypes.includes(f),
    onChange: () => toggleFuel(f),
    label: fuelName(f)
  }))), !quick && h(Card, null, h("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      flexWrap: "wrap",
      gap: 8
    }
  }, h(Label, {
    sub: t("fuelCostsSub", lang)
  }, t("fuelCostsTitle", lang)), h(CurrencySelect, {
    data: data,
    onChange: onChange,
    lang: lang
  })), h(FxNote, {
    data: data,
    lang: lang
  }), fuelTypes.map(f => h("div", {
    key: f,
    style: FIELD,
    "data-testid": "fuel-" + f
  }, h(Label, {
    optional: true,
    lang: lang
  }, t("fuelCostLabel", lang, fuelName(f))), h(CurrencyInput, {
    value: fuelCosts[f] ?? "",
    onChange: v => setCost(f, v),
    placeholder: "",
    currency: code,
    testId: "cost-" + f,
    label: t("fuelCostLabel", lang, fuelName(f))
  }), f === "lpg" && h("div", {
    style: {
      marginTop: 10,
      display: "flex",
      gap: 16,
      flexWrap: "wrap"
    }
  }, h("div", null, h(Label, {
    optional: true,
    lang: lang
  }, t("lpgCylinders", lang)), h(Input, {
    value: data.lpgCylinders ?? "",
    min: 0,
    "aria-label": t("lpgCylinders", lang),
    "data-testid": "lpg-cylinders",
    onChange: v => onChange({
      lpgCylinders: v
    }),
    placeholder: lang === "sw" ? "mf. 8" : "e.g. 8",
    style: {
      maxWidth: 160
    }
  })), h("div", null, h(Label, {
    required: true
  }, t("lpgCylinderSize", lang)), h(Select, {
    value: String(data.lpgCylinderKg || A.LPG_CYLINDER_KG_BY_COUNTRY[country] || A.LPG_CYLINDER_KG),
    label: t("lpgCylinderSize", lang),
    onChange: v => onChange({
      lpgCylinderKg: Number(v)
    }),
    options: A.LPG_CYLINDER_SIZES_KG.map(kg => ({
      value: String(kg),
      label: kg + " kg"
    })),
    style: {
      maxWidth: 160
    }
  }))), f === "lpg" && Number(data.lpgCylinders) > 0 && Number(fuelCosts.lpg) > 0 && h("div", {
    "data-testid": "lpg-per-cylinder",
    style: SUBTEXT
  }, t("lpgPerCylinder", lang, fmt(Math.round(Number(fuelCosts.lpg) / Number(data.lpgCylinders) * 100) / 100))), (f === "firewood" || f === "charcoal") && h(NumberField, {
    label: t(f === "firewood" ? "firewoodKg" : "charcoalKg", lang),
    value: data[f + "Kg"],
    onChange: v => onChange({
      [f + "Kg"]: v
    }),
    optional: true,
    testId: f + "-kg",
    lang: lang
  })))), h(Card, null, h(Label, {
    sub: cookingOnlyNote,
    required: true
  }, t("totalFuelCost", lang, code)), h(CurrencyInput, {
    value: data.monthlyFuelCost,
    onChange: v => onChange({
      monthlyFuelCost: v,
      monthlyFuelCostAuto: v === "" ? true : false
    }),
    placeholder: code === "KES" ? "48,000" : code === "TZS" ? "800,000" : "",
    currency: code,
    testId: "total-cost",
    label: t("totalFuelCost", lang, code)
  }), anyCost(fuelTypes) && h("div", {
    "data-testid": "total-note",
    style: SUBTEXT
  }, ownTotal ? h("span", null, t("totalIsOwn", lang, fmt(data.monthlyFuelCost || 0), fmt(sum)), " ", h("button", {
    type: "button",
    onClick: () => onChange({
      monthlyFuelCost: sum,
      monthlyFuelCostAuto: true
    }),
    style: {
      background: "none",
      border: "none",
      color: colors.primary,
      textDecoration: "underline",
      cursor: "pointer",
      padding: 0,
      font: "inherit"
    }
  }, t("useSum", lang))) : t("totalIsSum", lang))), !quick && h(PotList, {
    data: data,
    onChange: onChange,
    lang: lang
  }), h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextLabel: nextLabel || t("calculateBtn", lang),
    // Blank amounts are estimated from the spend and a typical price
    nextDisabled: !data.monthlyFuelCost,
    lang: lang
  }));
}
