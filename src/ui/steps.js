// ---------- STEP COMPONENTS ----------

function StepLocation({
  data,
  onChange,
  onNext,
  lang
}) {
  const regions = data.country ? Object.keys(REGION_GHI[data.country]) : [];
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
  }, t("step1Desc", lang)), h(Card, null, h(Label, {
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
    onChange: v => onChange({
      country: v,
      region: "",
      ghi: null
    }),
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
  })), data.country && h(Card, null, h(Label, {
    sub: t("regionSub", lang),
    required: true
  }, t("region", lang)), h(Select, {
    value: data.region || "",
    onChange: v => {
      const ghi = REGION_GHI[data.country]?.[v] ?? null;
      onChange({
        region: v,
        ghi
      });
    },
    options: [{
      value: "",
      label: t("selectRegion", lang)
    }, ...regions.map(r => ({
      value: r,
      label: r
    }))]
  }), data.ghi && h("div", {
    style: {
      marginTop: 12,
      padding: "8px 12px",
      background: colors.primaryLight,
      borderRadius: 6,
      fontSize: 13
    }
  }, t("solarIrradiation", lang), " ", h("strong", null, data.ghi, " kWh/m\xB2/day"), data.ghi < ASSUMPTIONS.GHI_KNOCKOUT && h("span", {
    style: {
      color: colors.danger,
      fontWeight: 600
    }
  }, " \u2014 ", t("belowMinimum", lang), " (", ASSUMPTIONS.GHI_KNOCKOUT, ")"))), h(NavButtons, {
    onNext: onNext,
    nextDisabled: !data.country || !data.region,
    lang: lang
  }));
}
function StepHeadcount({
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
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
  })), h(Card, null, h(Label, {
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
    required: true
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
  })), h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextDisabled: !data.studentCount || data.studentCount < 10,
    lang: lang
  }));
}
// "12.5" -> "12:30pm"
function formatMealTime(hour) {
  const h12 = hour >= 13 ? hour - 12 : hour;
  const hInt = Math.floor(h12);
  const mins = Math.round((h12 - hInt) * 60);
  const timeStr = mins > 0 ? `${hInt}:${String(mins).padStart(2, "0")}` : `${hInt}`;
  return `${timeStr}${hour >= 12 ? "pm" : "am"}`;
}
const MEAL_KEYS = {
  breakfast: "mealBreakfast",
  morningTea: "mealMorningTea",
  lunch: "mealLunch",
  afternoonTea: "mealAfternoonTea",
  dinner: "mealDinner"
};
function StepMeals({
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const meals = data.meals || [];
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
    required: true
  }, t("whichMeals", lang)), Object.entries(MEAL_TIMES).map(([key, m]) => h(Checkbox, {
    key: key,
    checked: meals.includes(key),
    onChange: () => toggleMeal(key),
    label: `${t(MEAL_KEYS[key], lang)} (~${formatMealTime(m.hour)})`
  }))), h(Card, null, h(Label, null, t("daysPerWeek", lang)), h(Select, {
    value: data.daysPerWeek || 7,
    onChange: v => onChange({
      daysPerWeek: Number(v)
    }),
    options: [5, 6, 7].map(d => ({
      value: d,
      label: `${d} ${lang === "sw" ? "siku" : "days"}`
    }))
  })), h(Card, null, h(Label, {
    sub: t("schoolWeeksSub", lang)
  }, t("schoolWeeks", lang)), h(Input, {
    value: data.schoolWeeks ?? "",
    onChange: v => onChange({
      schoolWeeks: v
    }),
    placeholder: String(ASSUMPTIONS.DEFAULT_SCHOOL_WEEKS),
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
function StepMenu({
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const mobile = useIsMobile();
  const foods = data.foods || [];
  const toggleFood = f => {
    const next = foods.includes(f) ? foods.filter(x => x !== f) : [...foods, f];
    onChange({
      foods: next
    });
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
  }, t("step4Desc", lang)), h(Card, null, h(Label, {
    required: true
  }, t("selectFoods", lang)), h("div", {
    style: {
      display: "grid",
      gridTemplateColumns: mobile ? "1fr" : "1fr 1fr",
      gap: 0
    }
  }, Object.entries(FOOD_ENERGY).map(([key, f]) => h(Checkbox, {
    key: key,
    checked: foods.includes(key),
    onChange: () => toggleFood(key),
    label: h("span", null, t(FOOD_KEYS[key], lang), " ", h("span", {
      style: {
        fontSize: 11,
        padding: "1px 6px",
        borderRadius: 4,
        marginLeft: 4,
        background: f.category === "high" ? "#FFCDD2" : f.category === "medium" ? "#FFF9C4" : "#C8E6C9",
        color: f.category === "high" ? "#B71C1C" : f.category === "medium" ? "#F57F17" : "#1B5E20"
      }
    }, t(f.category, lang)))
  })))), foods.length > 0 && h(Alert, {
    type: "info"
  }, t("energyProfile", lang), " ", foods.filter(f => FOOD_ENERGY[f]?.category === "high").length > 0 ? t("highEnergyMsg", lang) : t("lowEnergyMsg", lang)), h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextDisabled: foods.length === 0,
    lang: lang
  }));
}
function StepSite({
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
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
    required: true
  }, lang === "sw" ? "Nafasi ya nje inayopatikana karibu na jikoni" : "Outdoor space available near the kitchen"), h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 10
    }
  }, lang === "sw" ? "Fikiria eneo la wazi karibu na jikoni yako:" : "Think of the open area near your kitchen:"), [{
    value: "30",
    label: lang === "sw" ? "Ndogo kuliko darasa (~30m²)" : "Smaller than a classroom (~30m²)"
  }, {
    value: "75",
    label: lang === "sw" ? "Ukubwa wa darasa (50-100m²)" : "About the size of a classroom (50-100m²)"
  }, {
    value: "200",
    label: lang === "sw" ? "Nusu ya uwanja wa mpira (100-300m²)" : "About half a football pitch (100-300m²)"
  }, {
    value: "500",
    label: lang === "sw" ? "Kubwa kuliko uwanja wa mpira (300m²+)" : "Larger than a football pitch (300m²+)"
  }].map(opt => h("label", {
    key: opt.value,
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "10px 12px",
      marginBottom: 6,
      borderRadius: 8,
      cursor: "pointer",
      fontSize: 14,
      background: String(data.availableSpace) === opt.value ? colors.primaryLight : colors.bg,
      border: `1px solid ${String(data.availableSpace) === opt.value ? colors.primary : colors.border}`
    }
  }, h("input", {
    type: "radio",
    name: "space",
    checked: String(data.availableSpace) === opt.value,
    onChange: () => onChange({
      availableSpace: Number(opt.value)
    }),
    style: {
      width: 18,
      height: 18,
      accentColor: colors.primary
    }
  }), opt.label)), data.availableSpace && data.availableSpace < ASSUMPTIONS.SCHEFFLER_MIN_SPACE_M2 && h(Alert, {
    type: "warning"
  }, t("belowSpaceMsg", lang, ASSUMPTIONS.SCHEFFLER_MIN_SPACE_M2))), h(Card, null, h(Label, {
    required: true
  }, t("shading", lang)), h(Select, {
    value: data.shading || "partial",
    onChange: v => onChange({
      shading: v
    }),
    options: [{
      value: "yes",
      label: t("shadingYes", lang)
    }, {
      value: "partial",
      label: t("shadingPartial", lang)
    }, {
      value: "no",
      label: t("shadingNo", lang)
    }]
  }), data.shading === "partial" && h(Alert, {
    type: "warning"
  }, t("shadingWarning", lang))), h(Card, null, h(Label, {
    sub: t("electricalNeedsSub", lang),
    required: true
  }, t("electricalNeeds", lang)), h(Select, {
    value: data.electricalNeeds || "some",
    onChange: v => onChange({
      electricalNeeds: v
    }),
    options: [{
      value: "well_served",
      label: t("elecWellServed", lang)
    }, {
      value: "some",
      label: t("elecSome", lang)
    }, {
      value: "poor",
      label: t("elecPoor", lang)
    }, {
      value: "none",
      label: t("elecNone", lang)
    }]
  }), (data.electricalNeeds === "poor" || data.electricalNeeds === "none") && h(Alert, {
    type: "info"
  }, t("elecPoorWarning", lang))), h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextDisabled: !data.availableSpace,
    lang: lang
  }));
}
function StepFuel({
  data,
  onChange,
  onNext,
  onBack,
  lang
}) {
  const curr = CURRENCY[data.country] || CURRENCY.kenya;
  const cylinderPrice = ASSUMPTIONS.LPG_CYLINDER_PRICE[data.country] || ASSUMPTIONS.LPG_CYLINDER_PRICE.kenya;
  const fuelTypes = data.fuelTypes || (data.fuelType ? [data.fuelType] : ["lpg"]);
  const toggleFuel = f => {
    const next = fuelTypes.includes(f) ? fuelTypes.filter(x => x !== f) : [...fuelTypes, f];
    if (next.length === 0) return; // must have at least one
    onChange({
      fuelTypes: next,
      fuelType: next.length > 1 ? "mixed" : next[0]
    });
  };
  const hasLPG = fuelTypes.includes("lpg");
  const hasBiomass = fuelTypes.includes("firewood") || fuelTypes.includes("charcoal");
  const cookingOnlyNote = lang === "sw" ? "Ingiza mafuta yanayotumika kwa KUPIKIA tu, si kwa kuoga, jenereta, au matumizi mengine." : "Enter fuel used for COOKING only, not for showers, generators, or other uses.";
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
  }, "(", lang === "sw" ? "chagua zote zinazotumika" : "select all that apply", ")")), h(Checkbox, {
    checked: fuelTypes.includes("lpg"),
    onChange: () => toggleFuel("lpg"),
    label: t("fuelLPG", lang)
  }), h(Checkbox, {
    checked: fuelTypes.includes("firewood"),
    onChange: () => toggleFuel("firewood"),
    label: t("fuelFirewood", lang)
  }), h(Checkbox, {
    checked: fuelTypes.includes("charcoal"),
    onChange: () => toggleFuel("charcoal"),
    label: t("fuelCharcoal", lang)
  }), h(Checkbox, {
    checked: fuelTypes.includes("electric"),
    onChange: () => toggleFuel("electric"),
    label: t("fuelElectric", lang)
  })), hasLPG && h(Card, null, h(Label, {
    sub: t("lpgCylindersSub", lang),
    optional: true,
    lang: lang
  }, t("lpgCylinders", lang)), h(Input, {
    value: data.lpgCylinders ?? "",
    min: 0,
    onChange: v => {
      // Keep the cost estimate in sync with the cylinder count until the
      // user types their own monthly cost (was: only on the first keystroke).
      const autoCost = data.monthlyFuelCostAuto || !data.monthlyFuelCost;
      onChange(autoCost ? {
        lpgCylinders: v,
        monthlyFuelCost: v ? Number(v) * cylinderPrice : "",
        monthlyFuelCostAuto: true
      } : {
        lpgCylinders: v
      });
    },
    placeholder: lang === "sw" ? "mf. 8" : "e.g. 8"
  }), data.lpgCylinders ? h("div", {
    style: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 6
    }
  }, lang === "sw" ? `≈ ${curr.symbol} ${(Number(data.lpgCylinders) * cylinderPrice).toLocaleString("en-US")}/mwezi (makadirio kwa ${curr.symbol} ${cylinderPrice.toLocaleString("en-US")}/mtungi)` : `≈ ${curr.symbol} ${(Number(data.lpgCylinders) * cylinderPrice).toLocaleString("en-US")}/month (estimate at ${curr.symbol} ${cylinderPrice.toLocaleString("en-US")}/cylinder)`) : null), hasBiomass && h(Card, null, h(Label, {
    optional: true,
    lang: lang
  }, lang === "sw" ? "Makadirio ya kg za kuni/mkaa kwa mwezi" : "Estimated kg of firewood/charcoal per month"), h(Input, {
    value: data.biomassKg ?? "",
    min: 0,
    onChange: v => onChange({
      biomassKg: v
    }),
    placeholder: "e.g. 2000"
  })), h(Card, null, h(Label, {
    sub: cookingOnlyNote,
    required: true
  }, t("monthlyFuelCost", lang, curr.symbol)), h(CurrencyInput, {
    value: data.monthlyFuelCost,
    onChange: v => onChange({
      monthlyFuelCost: v,
      monthlyFuelCostAuto: false
    }),
    placeholder: data.country === "kenya" ? "48,000" : "800,000",
    currency: curr.symbol
  })), h(Card, null, h(Label, {
    required: true
  }, t("potMaterial", lang), " ", h(InfoTip, {
    term: "induction",
    lang: lang
  })), h("div", {
    style: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 8
    }
  }, t("potMaterialSub", lang)), h(Select, {
    value: data.potMaterial || "aluminum",
    onChange: v => onChange({
      potMaterial: v
    }),
    options: [{
      value: "aluminum",
      label: t("potAluminum", lang)
    }, {
      value: "stainless_steel",
      label: t("potStainless", lang)
    }, {
      value: "cast_iron",
      label: t("potCastIron", lang)
    }, {
      value: "mixed",
      label: t("potMixed", lang)
    }]
  }), (data.potMaterial === "aluminum" || data.potMaterial === "mixed") && h(Alert, {
    type: "info"
  }, t("potWarning", lang))), h(NavButtons, {
    onBack: onBack,
    onNext: onNext,
    nextLabel: t("calculateBtn", lang),
    nextDisabled: !data.monthlyFuelCost,
    lang: lang
  }));
}
