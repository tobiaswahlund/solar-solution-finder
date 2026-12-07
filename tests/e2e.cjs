// Browser click-through of the built index.html.
//   npm install --no-save playwright   (once)
//   node tests/e2e.cjs                 (CHROME=/path/to/chrome to pick a browser)
const path = require("path");
const assert = require("assert/strict");
const { chromium } = require("playwright");

const PAGE = "file://" + path.join(__dirname, "..", "index.html");
const BAD_TEXT = /\*\*|NaN|undefined|Infinity|999 yrs|\{\d\}|\[object Object\]|about \d{3,}(\.\d)? years/;

async function open(browser, { mobile = false, nasa = null } = {}) {
  const context = await browser.newContext(mobile
    ? { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // (the blocked font below logs "Failed to load resource"; that one is expected)
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  // Block the web font and NASA so the test also proves the page works offline
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.route(/power\.larc\.nasa\.gov/, r => (nasa ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(nasa) }) : r.abort()));
  await page.goto(PAGE);
  return { page, errors, context };
}

const next = page => page.getByRole("button", { name: /Continue|Endelea/ }).click();

async function fillForm(page, o = {}) {
  await page.getByRole("button", { name: /Advanced assessment|Tathmini kamili/ }).click();
  const selects = page.locator("select");
  await selects.nth(0).selectOption(o.country || "kenya");
  await selects.nth(1).selectOption(o.region || "Nairobi");
  await next(page);

  await page.getByPlaceholder(/400/).fill(String(o.students ?? 400));
  if (o.staff !== undefined) await page.getByPlaceholder(/20/).fill(String(o.staff));
  await next(page);

  if (o.weeks !== undefined) await page.getByTestId("weeks-input").fill(String(o.weeks));
  await next(page);

  await chooseDishes(page, ["Ugali", "Beans|Maharage"], ["Tea|Chai"]);
  await next(page);

  await fillSite(page, o);
  await next(page);
  await fillElectricity(page, o);
  await next(page);

  if (o.lpgCost !== undefined) await page.getByTestId("cost-lpg").fill(String(o.lpgCost));
  const cyl = page.getByTestId("lpg-cylinders");
  for (const ch of String(o.cylinders ?? 19)) await cyl.press(ch); // type key by key like a person
  if (o.fuelCost !== undefined) await page.getByTestId("total-cost").fill(String(o.fuelCost));
  for (const [i, pot] of (o.pots || []).entries()) {
    await page.getByTestId("add-pot").click();
    await page.getByTestId("pot-litres-" + i).fill(String(pot.litres));
    await page.getByTestId("pot-count-" + i).fill(String(pot.count));
    await page.getByTestId("pot-row-" + i).locator("select").selectOption(pot.material);
  }
  await page.getByRole("button", { name: /Calculate|Kokotoa/ }).click();
}

async function chooseDishes(page, main, light) {
  for (const f of main) await page.getByTestId("dishes-main").getByText(new RegExp(`^(${f})`)).first().click();
  for (const f of light) await page.getByTestId("dishes-light").getByText(new RegExp(`^(${f})`)).first().click();
}

async function fillSite(page, o = {}) {
  await page.getByTestId("space-input").fill(String(o.space ?? 200));
  await page.locator('input[name="shaded"]').nth(1).check(); // no shade
}

async function fillElectricity(page, o = {}) {
  await page.locator('input[name="grid"]').nth(o.grid === "no" ? 1 : 0).check();
  await page.locator('input[name="solar"]').nth(o.solar === "yes" ? 0 : 1).check();
  await page.locator('input[name="battery"]').nth(1).check();
  await page.locator('input[name="generator"]').nth(1).check();
  // Tanzania has no default price: the school enters it
  if (o.grid !== "no" && (await page.getByTestId("price-input").inputValue()) === "") await page.getByTestId("price-input").fill("357");
  if (o.afterElectricity) await o.afterElectricity(page);
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("desktop English: full flow, clean results, edit answers", async browser => {
  const { page, errors } = await open(browser);
  assert.equal(await page.evaluate(() => document.compatMode), "CSS1Compat"); // no quirks mode
  await fillForm(page, { fuelCost: 150000 });
  await page.getByText("Recommendation", { exact: true }).waitFor();
  const body = await page.innerText("#root");
  assert.doesNotMatch(body, BAD_TEXT);
  assert.ok(await page.locator("strong", { hasText: /Scheffler|Solar PV/ }).count() > 0, "bold option name");
  assert.match(body, /Current \(LPG\)/);

  await page.getByRole("button", { name: /Edit answers/ }).first().click();
  assert.equal(await page.getByTestId("total-cost").inputValue(), "150,000");
  await page.getByTestId("total-cost").fill("900000");
  await page.getByRole("button", { name: /Calculate/ }).click();
  assert.match(await page.innerText("#root"), /KES 900,000/);
  assert.deepEqual(errors, []);
});

test("mobile Swahili: full flow in Swahili", async browser => {
  const { page, errors } = await open(browser, { mobile: true });
  await page.getByRole("button", { name: "SW" }).click();
  assert.equal(await page.evaluate(() => document.documentElement.lang), "sw");
  await fillForm(page, { country: "tanzania", region: "Dodoma", fuelCost: 2500000 });
  await page.getByText("Pendekezo", { exact: true }).waitFor();
  const body = await page.innerText("#root");
  assert.doesNotMatch(body, BAD_TEXT);
  assert.match(body, /TZS/);
  assert.doesNotMatch(body, /yrs\b/);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(width <= 375, `no sideways scroll on phones (scrollWidth ${width})`);
  assert.deepEqual(errors, []);
});

test("edge inputs: staff 0, cleared weeks, typed cylinders, small space", async browser => {
  const { page, errors } = await open(browser);
  await fillForm(page, { staff: 0, weeks: "", cylinders: 12, lpgCost: 30000, space: 30 });
  const body = await page.innerText("#root");
  assert.match(body, /400 people eating per day/); // staff 0 is zero, not 5%
  assert.match(body, /KES 30,000/); // the LPG spend became the total
  assert.doesNotMatch(body, /Scheffler \+ LPG Hybrid/); // 30 m² rules Scheffler out
  assert.doesNotMatch(body, BAD_TEXT);
  assert.deepEqual(errors, []);
});

test("space shortfall is shown", async browser => {
  const { page, errors } = await open(browser);
  await fillForm(page, { students: 900, space: 200, fuelCost: 400000 });
  assert.match(await page.innerText("#root"), /more than the space you selected/);
  assert.deepEqual(errors, []);
});

test("copy summary works from a file:// page", async browser => {
  const { page, errors } = await open(browser);
  await fillForm(page, { fuelCost: 150000 });
  await page.getByRole("button", { name: /Copy Summary/ }).click();
  await page.getByRole("button", { name: /Copied|Copy failed/ }).waitFor();
  assert.deepEqual(errors, []);
});

test("each step opens at the top of the page", async browser => {
  const { page } = await open(browser, { mobile: true });
  await page.getByRole("button", { name: /Advanced assessment/ }).click();
  await page.locator("select").nth(0).selectOption("kenya");
  await page.locator("select").nth(1).selectOption("Nairobi");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await next(page);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
});

// A NASA POWER monthly reply: 2011–2025, 6.0 every month except 4.0 in July, one missing value
function fakeNasa() {
  const values = {};
  for (let y = 2011; y <= 2025; y++) {
    for (let m = 1; m <= 13; m++) values[`${y}${String(m).padStart(2, "0")}`] = m === 7 ? 4.0 : 6.0;
  }
  values["201503"] = -999;
  return { properties: { parameter: { ALLSKY_SFC_SW_DWN: values } } };
}

test("coordinates fill in country and county, live NASA data is used", async browser => {
  const { page, errors } = await open(browser, { nasa: fakeNasa() });
  await page.getByRole("button", { name: /Advanced assessment/ }).click();
  await page.getByLabel("Or school coordinates").fill("-0.0469, 37.6498");
  await page.getByText("Found: Meru, Kenya").waitFor();
  assert.equal(await page.locator("select").nth(0).inputValue(), "kenya");
  assert.equal(await page.locator("select").nth(1).inputValue(), "Meru");
  const irr = page.getByTestId("irradiation");
  await irr.getByText(/for your coordinates/).waitFor();
  const text = await irr.innerText();
  assert.match(text, /4\.00 in the least sunny month \(July\)/);
  assert.match(text, /2011–2025/);
  assert.match(await page.locator("label, div").filter({ hasText: /^Region \/ County/ }).first().innerText(), /Region \/ County/);
  assert.deepEqual(errors, []);
});

test("offline: coordinates fall back to the built-in county values", async browser => {
  const { page, errors } = await open(browser);
  await page.getByRole("button", { name: /Advanced assessment/ }).click();
  await page.getByLabel("Or school coordinates").fill("1.29 S, 36.82 E");
  await page.getByTestId("irradiation").getByText(/not reachable/).waitFor();
  assert.match(await page.getByTestId("irradiation").innerText(), /average over the region \/ county/);
  await page.getByLabel("Or school coordinates").fill("0.31, 32.58"); // Kampala
  await page.getByText(/outside Kenya and Tanzania/).waitFor();
  assert.deepEqual(errors, []);
});

test("attendance and boarding share change the diner count", async browser => {
  const { page, errors } = await open(browser);
  await page.getByRole("button", { name: /Advanced assessment/ }).click();
  await page.locator("select").nth(0).selectOption("kenya");
  await page.locator("select").nth(1).selectOption("Nairobi");
  await next(page);
  await page.getByPlaceholder(/400/).fill("400");
  await page.locator("select").nth(0).selectOption("mixed");
  await page.getByText("% of students boarding").waitFor();
  await page.getByPlaceholder("85").fill("80");
  await page.getByPlaceholder("50").fill("25");
  await next(page);
  // (100 + 20 staff×…): 420 × (25% + 75% × 80%) = 357
  assert.match(await page.innerText("#root"), /357 people eating per day \(25% boarding, 80% attendance\)/);
  assert.deepEqual(errors, []);
});

test("meal cooking times use am/pm and decide solar or backup", async browser => {
  const { page, errors } = await open(browser);
  await page.getByRole("button", { name: /Advanced assessment/ }).click();
  await page.locator("select").nth(0).selectOption("kenya");
  await page.locator("select").nth(1).selectOption("Nairobi");
  await next(page);
  await page.getByPlaceholder(/400/).fill("400");
  await next(page);
  assert.equal(await page.getByText("Days per week").count(), 0);
  const dinnerStart = page.getByLabel("Dinner: Cooking starts");
  assert.equal(await dinnerStart.locator("option:checked").innerText(), "3:30 pm");
  await page.getByLabel("Dinner: Ready").selectOption({ label: "4:00 pm" });
  await page.getByLabel("Dinner: Cooking starts").selectOption({ label: "1:00 pm" }); // now 1–4 pm: solar
  await next(page);
  await chooseDishes(page, ["Ugali", "Greens"], ["Tea"]);
  await page.getByTestId("freq-main-ugali").getByRole("button", { name: /More/ }).waitFor();
  assert.match(await page.getByTestId("freq-main-ugali").innerText(), /7 × per week/);
  await page.getByTestId("freq-main-greens").getByRole("button", { name: /Fewer/ }).click();
  assert.match(await page.getByTestId("freq-main-greens").innerText(), /6 × per week/);
  assert.match(await page.getByTestId("total-main").innerText(), /13 of 14 meals/);
  // 13 of 14: Continue shows a warning and stays on the page
  await next(page);
  assert.match(await page.getByTestId("dish-warning").innerText(), /Main meals: 13 of 14 meals a week are filled in/);
  await page.getByTestId("freq-main-ugali").getByRole("button", { name: /More/ }).click();
  assert.equal(await page.getByTestId("dish-warning").count(), 0);
  await next(page);
  await fillSite(page);
  await next(page);
  await fillElectricity(page);
  await next(page);
  await page.getByTestId("total-cost").fill("150000");
  await page.getByTestId("lpg-cylinders").fill("19");
  await page.getByRole("button", { name: /Calculate/ }).click();
  await page.getByText("Cooking Schedule Notes").click();
  const body = await page.innerText("#root");
  assert.match(body, /Dinner \(1:00 pm–4:00 pm\)[\s\S]{0,40}Solar compatible/);
  assert.match(body, /Breakfast \(5:00 am–6:30 am\)[\s\S]{0,40}Backup fuel needed/);
  assert.deepEqual(errors, []);
});

test("dish shares in percent, area help and electricity questions", async browser => {
  const { page, errors } = await open(browser);
  await page.getByRole("button", { name: /Advanced assessment/ }).click();
  await page.locator("select").nth(0).selectOption("kenya");
  await page.locator("select").nth(1).selectOption("Nairobi");
  await next(page);
  await page.getByPlaceholder(/400/).fill("400");
  await next(page);
  await next(page);
  await chooseDishes(page, ["Rice", "Beans"], ["Porridge", "Tea"]);
  await page.getByRole("button", { name: "Share of meals (%)" }).click();
  await page.getByLabel("Rice %").fill("70");
  assert.match(await page.getByTestId("total-main").innerText(), /120% of 100%/);
  await next(page);
  assert.match(await page.getByTestId("dish-warning").innerText(), /add up to 120%/);
  await page.getByLabel("Beans / pulses / lentils %").fill("30");
  await next(page);
  // Space: a typed number, with help for estimating
  await page.getByRole("button", { name: /Help me estimate the area/ }).click();
  assert.match(await page.innerText("#root"), /basketball court \(28 × 15 m\): 420 m²/);
  const cont = page.getByRole("button", { name: /Continue/ });
  assert.equal(await cont.isDisabled(), true);
  await page.getByTestId("space-input").fill("300");
  // Shade: yes, then the unshaded area is required
  await page.locator('input[name="shaded"]').nth(0).check();
  assert.equal(await cont.isDisabled(), true);
  await page.getByTestId("unshaded-input").fill("30");
  assert.match(await page.innerText("#root"), /Below 50m²/);
  await page.getByTestId("unshaded-input").fill("250");
  await next(page);
  // Step 6: electricity, three boxes
  assert.match(await page.innerText("#root"), /Current electricity availability/);
  assert.match(await page.innerText("#root"), /Step 6 of 7/);
  await page.locator('input[name="grid"]').nth(0).check();
  // The price is filled in with a sourced value and can be changed
  assert.equal(await page.getByTestId("price-input").inputValue(), "28");
  assert.match(await page.getByTestId("price-note").innerText(), /28 KES\/kWh including VAT, from Kenya Power/);
  await page.getByTestId("price-input").fill("32");
  assert.match(await page.getByTestId("price-note").innerText(), /Your own price is used/);
  await page.getByTestId("outage-input").fill("6");
  await page.getByTestId("outage-hours").fill("3");
  await page.getByTestId("grid-fixed").fill("1500");
  await page.getByLabel("Can the school sell surplus solar power to the grid?").selectOption("no");
  assert.match(await page.innerText("#root"), /about 3\.5 outages a month, each about 2\.4 hours/);
  await page.locator('input[name="solar"]').nth(0).check();
  await page.locator('input[name="battery"]').nth(0).check();
  assert.equal(await cont.isDisabled(), true); // capacities are required
  await page.getByTestId("solar-kw").fill("5");
  assert.equal(await page.getByText("Number of panels").count(), 0);
  await page.getByTestId("solar-inverter").fill("5");
  await page.getByLabel("Type of panels").selectOption("mono");
  await page.getByLabel("Which way the panels face").selectOption("north");
  await page.getByTestId("solar-tilt").fill("10");
  await page.getByTestId("battery-kwh").fill("10");
  await page.getByLabel("Battery type").selectOption("lifepo4");
  assert.equal(await page.getByText("Other information about the system").count(), 0);
  await page.getByLabel("Battery bank voltage").selectOption("48");
  await page.getByTestId("battery-power").fill("5");
  await page.getByTestId("battery-min-soc").fill("20");
  await page.getByLabel("How the battery is connected").selectOption("dc");
  await page.getByTestId("battery-year").fill("2022");
  assert.equal(await cont.isDisabled(), false); // the generator question is optional (blank = no generator)
  await page.locator('input[name="generator"]').nth(0).check();
  assert.equal(await cont.isDisabled(), true); // the diesel spend is required
  await page.getByTestId("generator-cost").fill("20000");
  await page.getByTestId("generator-litres").fill("100");
  assert.match(await page.getByTestId("generator-per-litre").innerText(), /KES 200 per litre/);
  assert.equal(await cont.isDisabled(), false);
  await page.locator('input[name="solar"]').nth(1).check();
  assert.doesNotMatch(await page.innerText("#root"), /unmet electrical needs/); // shown with the results instead
  await next(page);
  // Step 7: spend per fuel adds up to the total; the total can be overridden
  await page.getByText(/^Firewood$/).click();
  await page.getByTestId("cost-lpg").fill("100000");
  await page.getByTestId("cost-firewood").fill("50000");
  assert.equal(await page.getByTestId("total-cost").inputValue(), "150,000");
  await page.getByTestId("total-cost").fill("160000");
  assert.match(await page.getByTestId("total-note").innerText(), /Your own total is used \(KES 160,000\); the fuels above add up to KES 150,000/);
  await page.getByRole("button", { name: "Use the sum" }).click();
  assert.equal(await page.getByTestId("total-cost").inputValue(), "150,000");
  await page.getByTestId("total-cost").fill("150000");
  // the amounts are optional (estimated from the spend when blank)
  const calc = page.getByRole("button", { name: /Calculate/ });
  assert.equal(await calc.isDisabled(), false);
  await page.getByTestId("lpg-cylinders").fill("40");
  assert.match(await page.getByTestId("lpg-per-cylinder").innerText(), /KES 2,500 per cylinder/);
  await page.getByTestId("firewood-kg").fill("3000");
  assert.equal(await calc.isDisabled(), false);
  await calc.click();
  await page.getByText("Recommendation", { exact: true }).waitFor();
  const body = await page.innerText("#root");
  assert.match(body, /unmet electrical needs/);
  assert.match(await page.getByTestId("generator-result").innerText(), /KES 20,000 a month on diesel\. 100 litres a month is about 268 kg CO₂/);
  assert.match(await page.getByTestId("kitchen-grid").innerText(), /KES 32\/kWh, KES 1,500\/month, no, days per month without power 6, 3 h/);
  assert.match(await page.getByTestId("kitchen-battery").innerText(), /10 kWh, Lithium iron phosphate \(LiFePO4\), 48 V, 5 kW, lowest charge level allowed 20%, DC, 2022/);
  assert.equal(await page.getByTestId("co2-missing").count(), 0);
  assert.doesNotMatch(body, BAD_TEXT);
  assert.deepEqual(errors, []);
});

test("currency can be changed and typed amounts are converted", async browser => {
  const { page, errors } = await open(browser);
  await fillForm(page, { fuelCost: 150000 });
  await page.getByText("Recommendation", { exact: true }).waitFor();
  assert.match(await page.innerText("#root"), /KES /);
  await page.getByTestId("currency-select").selectOption("EUR");
  const body = await page.innerText("#root");
  assert.match(body, /EUR /);
  assert.doesNotMatch(body, /KES \d/);
  assert.doesNotMatch(body, BAD_TEXT);
  // back to the form: the total was converted
  await page.getByRole("button", { name: /Edit answers/ }).click();
  const eur = Number((await page.getByTestId("total-cost").inputValue()).replace(/,/g, ""));
  assert.ok(eur > 900 && eur < 1300, String(eur));
  assert.deepEqual(errors, []);
});

test("pot list, hobs and the hourly file for SAM", async browser => {
  const { page, errors } = await open(browser);
  await fillForm(page, { fuelCost: 150000, pots: [{ litres: 100, count: 1, material: "stainless_magnetic" }, { litres: 200, count: 2, material: "aluminum" }] });
  const kitchen = page.getByTestId("kitchen");
  await kitchen.waitFor();
  assert.match(await page.getByTestId("kitchen-pots").innerText(), /needs about 210 litres .* Your induction pots hold 100 litres\. New 100-litre pots needed: 2/);
  assert.match(await page.getByTestId("kitchen-hobs").innerText(), /induction hobs of 8 kW\. The most demanding meal is lunch/);
  assert.match(await page.getByTestId("kitchen-year").innerText(), /on 235 school days \(Kenya school calendar\)/);
  assert.match(await page.getByTestId("kitchen-ecooker").innerText(), /Built-in e-cookers instead: [\d,]+ L of pots for [\d,]+ people \(0\.8 L each\): \d+ × 200 L/);
  // the e-cooker row: own pots, price from the invoice
  assert.match(await page.getByTestId("ecooker-info-90").innerText(), /Ecobora invoice of April 2026 with 16% VAT/);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-sam").click()]);
  assert.equal(download.suggestedFilename(), "school-cooking-load-kenya-8760-kW.csv");
  const text = require("fs").readFileSync(await download.path(), "utf8");
  assert.equal(text.trim().split("\n").length, 8760);
  // back to the form: the pots are kept
  await page.getByRole("button", { name: /Edit answers/ }).first().click();
  assert.equal(await page.getByTestId("pot-litres-1").inputValue(), "200");
  assert.match(await page.getByTestId("pots-ok").innerText(), /100 litres of your pots work on induction/);
  assert.deepEqual(errors, []);
});

test("PV coverage buttons recompute the results", async browser => {
  const { page, errors } = await open(browser);
  await fillForm(page, { fuelCost: 150000 });
  assert.equal(await page.getByTestId("coverage-90").getAttribute("aria-pressed"), "true");
  assert.match(await page.innerText("#root"), /Solar PV 90% \+ induction \+ LPG/);
  assert.match(await page.innerText("#root"), /Total cost\/meal/);
  // levels toggle on and off; each one that is on gets its own row
  await page.getByTestId("coverage-100").click();
  let body = await page.innerText("#root");
  assert.match(body, /Solar PV \+ Battery \+ induction \(full coverage\)/);
  assert.match(body, /Solar PV 90% \+ induction \+ LPG/);
  await page.getByTestId("coverage-90").click();
  assert.equal(await page.getByTestId("coverage-90").getAttribute("aria-pressed"), "false");
  assert.doesNotMatch(await page.innerText("#root"), /Solar PV 90% \+ induction \+ LPG/);
  await page.getByTestId("coverage-100").click(); // the last one stays on
  assert.equal(await page.getByTestId("coverage-100").getAttribute("aria-pressed"), "true");
  await page.getByTestId("coverage-custom").click();
  await page.getByLabel("Custom %").fill("70");
  await page.getByText("Solar PV 70% + induction + LPG").first().waitFor();
  assert.match(await page.innerText("#root"), /Solar PV 70% \+ built-in e-cookers \+ LPG/);
  assert.match(await page.innerText("#root"), /Solar PV \+ Battery \+ induction \(full coverage\)/);
  assert.doesNotMatch(await page.innerText("#root"), BAD_TEXT);
  assert.deepEqual(errors, []);
});

test("Thermofield is only listed when Scheffler is in the results", async browser => {
  const a = await open(browser);
  await fillForm(a.page, { space: 30, fuelCost: 150000 }); // too small for Scheffler
  assert.doesNotMatch(await a.page.innerText("#root"), /Thermofield/);
  assert.match(await a.page.innerText("#root"), /No vendors are listed yet/);
  const b = await open(browser);
  await fillForm(b.page, { fuelCost: 150000 });
  assert.match(await b.page.innerText("#root"), /Thermofield/);
});

test("quick assessment: main questions only, typical values listed, switch to advanced", async browser => {
  const { page, errors } = await open(browser);
  await page.getByTestId("start-quick").click();
  const root = () => page.innerText("#root");
  assert.match(await root(), /Step 1 of 6/);
  assert.equal(await page.getByLabel("Or school coordinates").count(), 0);
  await page.locator("select").nth(0).selectOption("tanzania");
  await page.locator("select").nth(1).selectOption("Arusha");
  await next(page);
  await page.getByPlaceholder("e.g. 400").fill("300");
  assert.doesNotMatch(await root(), /Staff who eat/);
  await next(page);
  assert.equal(await page.getByLabel("Lunch: Cooking starts").count(), 0); // usual times
  await next(page); // straight to the site: no menu page
  await page.getByTestId("space-input").fill("120");
  assert.equal(await page.locator('input[name="shaded"]').count(), 0);
  await next(page);
  await page.locator('input[name="grid"]').nth(0).check();
  assert.equal(await page.getByTestId("price-input").count(), 0);
  assert.equal(await page.locator('input[name="solar"]').count(), 0);
  await next(page);
  assert.equal(await page.getByTestId("lpg-cylinders").count(), 0);
  assert.equal(await page.getByTestId("add-pot").count(), 0);
  await page.getByTestId("total-cost").fill("900000");
  await page.getByRole("button", { name: /Calculate|Hesabu/ }).click();
  await page.getByTestId("assumed").waitFor();
  const assumed = await page.getByTestId("assumed").innerText();
  assert.match(assumed, /Gas: about [\d.]+ cylinders of 15 kg a month, from your spend at a typical TZS 58,500 a cylinder/);
  assert.match(assumed, /Lunch and supper: ugali \(stiff maize porridge\), beans/);
  assert.match(assumed, /Electricity price: TZS 236 per kWh/);
  assert.match(assumed, /Tanzania school calendar 2026/);
  assert.doesNotMatch(await root(), BAD_TEXT);
  // more exact: the advanced questions keep the answers so far
  await page.getByTestId("more-exact").click();
  assert.match(await root(), /Step 1 of 7/);
  assert.equal(await page.locator("select").nth(1).inputValue(), "Arusha");
  assert.equal(await page.getByLabel("Or school coordinates").count(), 1);
  await page.getByTestId("switch-mode").click(); // back to quick on the same page
  assert.match(await root(), /Step 1 of 6/);
  assert.deepEqual(errors, []);
});

test("menu: dishes by kind of meal, and the school's own dish", async browser => {
  const { page, errors, context } = await open(browser);
  await page.getByRole("button", { name: /Advanced assessment/ }).click();
  await page.locator("select").nth(0).selectOption("kenya");
  await page.locator("select").nth(1).selectOption("Nairobi");
  await next(page);
  await page.getByPlaceholder(/400/).fill("400");
  await next(page);
  await next(page);
  const main = page.getByTestId("dishes-main"), light = page.getByTestId("dishes-light");
  assert.equal(await main.getByText(/^Tea/).count(), 0);
  assert.equal(await main.getByText(/^Porridge/).count(), 0);
  assert.equal(await light.getByText(/^Ugali/).count(), 0);
  assert.equal(await light.getByText(/^Porridge/).count(), 1);
  // own dish from a factor
  await chooseDishes(page, ["Ugali"], []);
  await page.getByTestId("add-dish-main").click();
  await page.getByTestId("custom-name-custom_1").fill("Githeri");
  await page.getByTestId("custom-factor-custom_1").fill("1.2");
  assert.match(await page.getByTestId("custom-result-custom_1").innerText(), /Energy factor 1.2, about 0.6 MJ/);
  assert.match(await page.getByTestId("freq-main-custom_1").innerText(), /Githeri\s*.*7 × per week/s);
  assert.match(await page.getByTestId("custom-custom_1").innerText(), /Beans [^,]*1.13/);
  // own light dish from fuel: 2 kg of gas each time
  await page.getByTestId("add-dish-light").click();
  await page.getByTestId("custom-name-custom_2").fill("Mandazi");
  await page.getByTestId("custom-custom_2").locator("select").first().selectOption("fuel");
  await page.getByTestId("custom-amount-custom_2").fill("2");
  await page.getByTestId("custom-custom_2").locator("select").nth(1).selectOption("lpg");
  assert.match(await page.getByTestId("custom-result-custom_2").innerText(), /Energy factor \d/);
  // a dish without a name stops Continue
  await page.getByTestId("custom-name-custom_2").fill("");
  await next(page);
  assert.match(await page.getByTestId("dish-warning").innerText(), /Own dish: give the dish a name/);
  await page.getByTestId("remove-custom_2").click();
  await next(page);
  assert.equal(await page.getByTestId("dish-warning").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("SAM card: finds the local SAM program, runs it and shows the options", async browser => {
  const { page, errors, context } = await open(browser);
  let sent = null;
  // SAM_LIVE=1 uses a real sam/server.py on this computer; otherwise the program is mocked
  if (!process.env.SAM_LIVE) {
    await page.route(/127\.0\.0\.1:8765\/health/, r => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ ok: true }) }));
    await page.route(/127\.0\.0\.1:8765\/simulate/, r => {
      sent = JSON.parse(r.request().postData());
      const opt = (target, panels, batteries) => ({ target, panels, batteries, inverters: 34, new_pv_kw: panels / 4, new_battery_kwh: batteries * 15.36,
        coverage: target, capex: 1000000 * target, cost_monthly: new Array(12).fill(1000), total_cost: 2000000 * target, grid_kwh_monthly: new Array(12).fill(10) });
      r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({
        weather: "PVGIS typical year", simulations: 120, seconds: 14.2, cheapest_target: 95,
        components: { panel_w: 250, battery_kwh: 15.36, inverter_kw: 4, years: 30 },
        current: { grid_kwh: 143963, cost_monthly: new Array(12).fill(335914), coverage: 0 },
        options: [opt(100, 776, 27), opt(95, 651, 23), { target: 70, unreachable: true }] }) });
    });
  }
  await fillForm(page, { fuelCost: 150000 });
  await page.getByText("Recommendation", { exact: true }).waitFor();
  const status = page.getByTestId("sam-status");
  await page.waitForFunction(() => !/Looking for/.test(document.querySelector('[data-testid="sam-status"]').innerText));
  assert.match(await status.innerText(), /is running on this computer/);
  await page.getByTestId("sam-run").click();
  await page.getByTestId("sam-result").waitFor({ timeout: 600000 });
  assert.match(await page.getByTestId("sam-today").innerText(), /kWh a year from the grid, on average KES [\d,]+ a month\. Solar covers [\d.]+% of the cooking electricity/);
  assert.match(await page.getByTestId("sam-option-100").innerText(), /100%.*\d+ \(.*kW\).*\d+ \(.*kWh\)/s);
  assert.match(await page.getByTestId("sam-notes").innerText(), /250 W panel, 15.36 kWh LFP battery, 4 kW hybrid inverter/);
  if (sent) {
    assert.equal(sent.load_kw.length, 8760);
    assert.equal(sent.currency, "KES");
    assert.equal(sent.location.source, "region"); // no coordinates: the middle of Nairobi county
    assert.ok(Math.abs(sent.location.lat + 1.3) < 0.2 && Math.abs(sent.location.lon - 36.85) < 0.3);
    assert.equal(sent.grid.kind, "grid");
    assert.equal(sent.components.panel_price, 15150);
    assert.equal(sent.appliance, "induction");
    assert.match(await page.getByTestId("sam-option-70").innerText(), /Not reached/);
    // the same with built-in e-cookers: their load, and every element on as the peak
    const inductionKWh = sent.load_kw.reduce((a, b) => a + b, 0);
    await page.getByTestId("sam-appliance-ecooker").click();
    assert.equal(await page.getByTestId("sam-result").count(), 0);
    await page.getByTestId("sam-run").click();
    await page.getByTestId("sam-result").waitFor();
    assert.equal(sent.appliance, "ecooker");
    assert.ok(Math.abs(sent.load_kw.reduce((a, b) => a + b, 0) - inductionKWh * 0.85 / 0.92) < 5);
    assert.ok(sent.peak_kw >= 9 && sent.peak_kw % 9 === 0);
  }
  assert.doesNotMatch(await page.getByTestId("sam").innerText(), BAD_TEXT);
  assert.deepEqual(errors, []);
  await context.close();
});

test("other electricity use: file or estimate, sent to SAM with the 99/100% checks", async browser => {
  const { page, errors } = await open(browser);
  let sent = null;
  await page.route(/127\.0\.0\.1:8765\/health/, r => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ ok: true }) }));
  await page.route(/127\.0\.0\.1:8765\/simulate/, r => {
    sent = JSON.parse(r.request().postData());
    const opt = (target, panels, batteries, capex) => ({ target, panels, batteries, inverters: 3, new_pv_kw: panels / 4, new_battery_kwh: batteries * 15.36,
      coverage: target, coverage_last_year: target - 3, capex, cost_monthly: new Array(12).fill(100), total_cost: capex * 2, grid_kwh_monthly: new Array(12).fill(1) });
    r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({
      weather: "PVGIS typical year", simulations: 80, seconds: 9, cheapest_target: 99, load_kwh: 30000, cooking_kwh: 20000, other_kwh: 10000,
      components: { panel_w: 250, battery_kwh: 15.36, inverter_kw: 4, years: 30, degradation: 0.5 },
      current: { grid_kwh: 30000, cost_monthly: new Array(12).fill(70000), coverage: 0 },
      oversize_100: { jump_pct: 60, flag: true, limit_pct: 25 },
      real_years: { years: [2005, 2023], worst_year: 2011, worst_coverage: 97.4, sized_for_worst: opt(100, 300, 9, 9000000), extra_capex_pct: 80 },
      options: [opt(100, 200, 6, 5000000), opt(99, 150, 4, 3125000)] }) });
  });
  const day = Array.from({ length: 24 }, (_, h) => (h >= 7 && h < 17 ? 4 : 0.5)).join("\n");
  await fillForm(page, {
    fuelCost: 150000,
    afterElectricity: async p => {
      await p.getByTestId("other-use-file").click();
      await p.getByTestId("other-use-upload").setInputFiles({ name: "school-day.csv", mimeType: "text/csv", buffer: Buffer.from("kW\n" + day) });
      await p.getByTestId("other-use-file-ok").waitFor();
      assert.match(await p.getByTestId("other-use-file-ok").innerText(), /Read school-day\.csv: 24 values, [\d,]+ kWh a year, at most 4 kW/);
      // a wrong file is explained
      await p.getByTestId("other-use-upload").setInputFiles({ name: "bad.csv", mimeType: "text/csv", buffer: Buffer.from("1\n2\n3") });
      assert.match(await p.getByTestId("other-use-error").innerText(), /has 3 values\. It needs 8,760/);
      // an estimate from a list of appliances instead
      await p.getByTestId("other-use-estimate").click();
      await p.getByTestId("other-grid-kwh").fill("800");
      assert.match(await p.getByTestId("other-use-result").innerText(), /About [\d,]+ kWh a year/);
      await p.getByTestId("appliance-add").click();
      await p.getByTestId("appliance-count-a1").fill("40");
      await p.getByTestId("appliance-watts-a1").fill("25");
      await p.getByTestId("appliance-hours-a1").fill("4");
      await p.getByTestId("appliance-a1").locator("select").selectOption("evening");
      assert.match(await p.getByTestId("other-use-result").innerText(), /at most 1 kW in one hour/);
      // where new panels would go: a west-facing roof at 20 degrees, rarely cleaned
      const pv = p.getByTestId("new-pv").locator("select");
      await pv.nth(0).selectOption("roof");
      await pv.nth(1).selectOption("west");
      await p.getByTestId("new-pv-tilt").fill("20");
      await pv.nth(2).selectOption("rarely");
    }
  });
  await page.getByText("Recommendation", { exact: true }).waitFor();
  assert.match(await page.getByTestId("kitchen-other").innerText(), /from the appliance list: [\d,]+ kWh a year, at most 1 kW/);
  await page.waitForFunction(() => /is running/.test(document.querySelector('[data-testid="sam-status"]').innerText));
  await page.getByTestId("sam-run").click();
  await page.getByTestId("sam-result").waitFor();
  assert.equal(sent.other_load_kw.length, 8760);
  assert.equal(Math.max(...sent.other_load_kw), 1);
  assert.deepEqual(sent.new_pv, { tilt: 20, azimuth: 270, mounting: "roof" });
  assert.equal(sent.components.losses, 20); // SAM's 14% with 8% dust instead of 2%
  assert.match(await page.getByTestId("sam-ageing").innerText(), /0\.5% less electricity each year.*in year 30 the 100% option covers 97%/);
  assert.match(await page.getByTestId("sam-other").innerText(), /20,000 kWh of cooking and 10,000 kWh of the school's other electricity/);
  assert.match(await page.getByTestId("sam-oversize").innerText(), /100% costs 60% more upfront than 99%/);
  assert.match(await page.getByTestId("sam-years").innerText(), /worst year is 2011, when the 100% system covers 97\.4%\. Reaching 100% even in 2011 takes 300 panels and 9 batteries/);
  assert.doesNotMatch(await page.getByTestId("sam").innerText(), BAD_TEXT);
  assert.deepEqual(errors, []);
});

test("SAM card: says how to start the program when it is not running", async browser => {
  const { page, errors, context } = await open(browser);
  await page.route(/127\.0\.0\.1:8765/, r => r.abort());
  await fillForm(page, { fuelCost: 150000 });
  await page.getByText("Recommendation", { exact: true }).waitFor();
  await page.waitForFunction(() => /not running/.test(document.querySelector('[data-testid="sam-status"]').innerText));
  assert.match(await page.getByTestId("sam-status").innerText(), /start-sam-server\.bat/);
  assert.equal(await page.getByTestId("sam-run").isDisabled(), true);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("sam-download").click()]);
  const json = JSON.parse(require("fs").readFileSync(await download.path(), "utf8"));
  assert.equal(json.load_kw.length, 8760);
  assert.deepEqual(errors, []);
  await context.close();
});

test("a page without React shows a message instead of 'Loading…' forever", async browser => {
  const { page, context } = await open(browser);
  await page.addInitScript(() => Object.defineProperty(window, "React", { get: () => undefined, set: () => {} }));
  await page.reload();
  assert.match(await page.innerText("#root"), /could not start/);
  await context.close();
});

(async () => {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  let failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn(browser);
      console.log(`ok   ${name}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${name}\n     ${e.message.slice(0, 600).split("\n").join("\n     ")}`);
    }
  }
  await browser.close();
  console.log(`\n${tests.length - failed}/${tests.length} passed`);
  process.exit(failed ? 1 : 0);
})();
