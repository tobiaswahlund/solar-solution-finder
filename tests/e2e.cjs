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
  assert.match(await page.innerText("#root"), /about 3\.5 outages a month, each about 2\.4 hours/);
  await page.locator('input[name="solar"]').nth(0).check();
  await page.locator('input[name="battery"]').nth(0).check();
  assert.equal(await cont.isDisabled(), true); // capacities are required
  await page.getByTestId("solar-kw").fill("5");
  await page.getByTestId("battery-kwh").fill("10");
  await page.getByLabel("Battery type").selectOption("lifepo4");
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
  assert.match(await page.innerText("#root"), /Solar PV 90% \+ LPG/);
  assert.match(await page.innerText("#root"), /Total cost\/meal/);
  // levels toggle on and off; each one that is on gets its own row
  await page.getByTestId("coverage-100").click();
  let body = await page.innerText("#root");
  assert.match(body, /Solar PV \+ Battery \(full coverage\)/);
  assert.match(body, /Solar PV 90% \+ LPG/);
  await page.getByTestId("coverage-90").click();
  assert.equal(await page.getByTestId("coverage-90").getAttribute("aria-pressed"), "false");
  assert.doesNotMatch(await page.innerText("#root"), /Solar PV 90% \+ LPG/);
  await page.getByTestId("coverage-100").click(); // the last one stays on
  assert.equal(await page.getByTestId("coverage-100").getAttribute("aria-pressed"), "true");
  await page.getByTestId("coverage-custom").click();
  await page.getByLabel("Custom %").fill("70");
  await page.getByText("Solar PV 70% + LPG").first().waitFor();
  assert.match(await page.innerText("#root"), /Solar PV \+ Battery \(full coverage\)/);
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
