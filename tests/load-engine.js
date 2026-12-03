// Loads the browser engine files into a sandbox so Node tests can call them.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ENGINE_FILES = ["engine/assumptions.js", "data/live-data.js", "engine/data.js", "data/irradiance.js", "data/boundaries.js",
  "engine/location.js", "i18n.js", "engine/calculate.js", "engine/hourly.js", "engine/recommendation.js"];

function loadEngine() {
  const code = ENGINE_FILES.map(f => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8")).join("\n;\n");
  const exportNames = ["normalizeInputsForTest", "calculateDemand", "ASSUMPTIONS", "LIVE_DATA", "FOOD_ENERGY", "CURRENCIES", "currencyFor", "convertAmount", "electricityDefault", "fxInfo", "MEAL_TIMES", "NO_PAYBACK", "VENDORS",
    "REGION_IRRADIANCE_MONTHLY", "regionsFor", "findRegion", "parseCoordinates", "annualFromMonthly", "solutionName",
    "normalizeMealTimes", "isSolarMeal", "checkDishPlan", "dishPlanOk", "mealsPerWeek", "evenSplit", "normalizeElectricity",
    "normalizeInputs", "calculateResults", "SCHOOL_CALENDAR", "calendarSummary", "schoolDays", "inductionKitchen", "ecookerKitchen", "otherLoad", "parseLoadFile", "convertAmount", "hourlyLoad", "samLoadCSV", "mealPlanCSV", "shareSlots", "generateRecommendation", "formatPayback", "t", "T"];
  const ctx = vm.createContext({ console });
  vm.runInContext(`${code}\n;globalThis.__exports = { ${exportNames.join(", ")} };`, ctx);
  return ctx.__exports;
}

module.exports = { loadEngine };
