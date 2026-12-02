// Loads the browser engine files into a sandbox so Node tests can call them.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ENGINE_FILES = ["engine/assumptions.js", "engine/data.js", "i18n.js", "engine/calculate.js", "engine/recommendation.js"];

function loadEngine() {
  const code = ENGINE_FILES.map(f => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8")).join("\n;\n");
  const exportNames = ["ASSUMPTIONS", "FOOD_ENERGY", "REGION_GHI", "CURRENCY", "MEAL_TIMES", "NO_PAYBACK",
    "normalizeInputs", "calculateResults", "generateRecommendation", "formatPayback", "t", "T"];
  const ctx = vm.createContext({ console });
  vm.runInContext(`${code}\n;globalThis.__exports = { ${exportNames.join(", ")} };`, ctx);
  return ctx.__exports;
}

module.exports = { loadEngine };
