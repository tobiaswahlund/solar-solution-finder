// Browser click-through of the built index.html.
//   npm install --no-save playwright   (once)
//   node tests/e2e.cjs                 (CHROME=/path/to/chrome to pick a browser)
const path = require("path");
const assert = require("assert/strict");
const { chromium } = require("playwright");

const PAGE = "file://" + path.join(__dirname, "..", "index.html");
const BAD_TEXT = /\*\*|NaN|undefined|Infinity|999 yrs|\{\d\}|\[object Object\]|about \d{3,}(\.\d)? years/;

async function open(browser, { mobile = false } = {}) {
  const context = await browser.newContext(mobile
    ? { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // (the blocked font below logs "Failed to load resource"; that one is expected)
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  // Block the web font so the test also proves the page works offline
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(PAGE);
  return { page, errors, context };
}

const next = page => page.getByRole("button", { name: /Continue|Endelea/ }).click();

async function fillForm(page, o = {}) {
  await page.getByRole("button", { name: /Start Assessment|Anza Tathmini/ }).click();
  const selects = page.locator("select");
  await selects.nth(0).selectOption(o.country || "kenya");
  await selects.nth(1).selectOption(o.region || "Nairobi");
  await next(page);

  await page.getByPlaceholder(/400/).fill(String(o.students ?? 400));
  if (o.staff !== undefined) await page.getByPlaceholder(/20/).fill(String(o.staff));
  await next(page);

  if (o.weeks !== undefined) await page.getByPlaceholder("38").fill(String(o.weeks));
  await next(page);

  await page.getByText(/^Ugali/).first().click();
  await page.getByText(/^(Beans|Maharage)/).first().click();
  await next(page);

  await page.locator('input[type="radio"]').nth(o.spaceIndex ?? 2).check();
  await next(page);

  if (o.cylinders !== undefined) {
    const cyl = page.getByPlaceholder(/8$/);
    for (const ch of String(o.cylinders)) await cyl.press(ch); // type key by key like a person
  }
  if (o.fuelCost !== undefined) await page.locator('input[inputmode="numeric"]').fill(String(o.fuelCost));
  await page.getByRole("button", { name: /Calculate|Kokotoa/ }).click();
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
  assert.equal(await page.locator('input[inputmode="numeric"]').inputValue(), "150,000");
  await page.locator('input[inputmode="numeric"]').fill("900000");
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
  await fillForm(page, { staff: 0, weeks: "", cylinders: 12, spaceIndex: 0 });
  const body = await page.innerText("#root");
  assert.match(body, /400 diners/); // staff 0 is zero, not 5%
  assert.match(body, /KES 30,000/); // 12 cylinders × 2,500 (estimate followed every keystroke)
  assert.doesNotMatch(body, /Scheffler \+ LPG Hybrid/); // 30 m² rules Scheffler out
  assert.doesNotMatch(body, BAD_TEXT);
  assert.deepEqual(errors, []);
});

test("space shortfall is shown", async browser => {
  const { page, errors } = await open(browser);
  await fillForm(page, { students: 900, spaceIndex: 2, fuelCost: 400000 });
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
  await page.getByRole("button", { name: /Start Assessment/ }).click();
  await page.locator("select").nth(0).selectOption("kenya");
  await page.locator("select").nth(1).selectOption("Nairobi");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await next(page);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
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
