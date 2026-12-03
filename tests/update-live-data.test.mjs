// Tests for the monthly data update (scripts/update-live-data.mjs): parsing and checks only, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseFx, parseKenyaPassThrough, kenyaPrice, kenyaBlock, readLiveData, writeLiveData } from "../scripts/update-live-data.mjs";

const FX = {
  result: "success", time_last_update_utc: "Tue, 01 Dec 2026 00:02:31 +0000",
  rates: { USD: 1, KES: 130.177879, TZS: 2683.539046, SEK: 10.300202, EUR: 0.918265 }
};

test("exchange rates are read and checked", () => {
  const fx = parseFx(FX, null);
  assert.equal(fx.date, "2026-12-01");
  assert.equal(fx.perUSD.KES, 130.1779);
  assert.throws(() => parseFx({ ...FX, rates: { ...FX.rates, KES: 13 } }, null), /outside/);
  assert.throws(() => parseFx(FX, { perUSD: { KES: 90, TZS: 2683, SEK: 10.3, EUR: 0.92 } }), /over 25%/);
  assert.throws(() => parseFx({ result: "error" }, null), /no rates/);
});

const TABLE = month => `<html><body><h2>Monthly surcharges</h2>
<table><thead><tr><th>Month</th><th>FCC</th><th>FERFA</th><th>IA</th><th>WARMA</th></tr></thead>
<tbody>
<tr><td>2026-08</td><td>3.51</td><td>1.18</td><td>0.48</td><td>0.02</td></tr>
<tr><td>${month}</td><td>3.22</td><td>0.87</td><td>0.48</td><td>0.01</td></tr>
<tr><td>2026-09</td><td>3.00</td><td>1.14</td><td>0.48</td><td>0.01</td></tr>
</tbody></table><p>Other text</p></body></html>`;

test("Kenya pass-through: newest month of the surcharge table", () => {
  const p = parseKenyaPassThrough(TABLE("2026-10"));
  assert.deepEqual(p, { month: "2026-10", fcc: 3.22, ferfa: 0.87, ia: 0.48, wra: 0.01 });
  // (19.00 + 3.22 + 0.87 + 0.48 + 0.01 + 0.08 + 0.95) × 1.16
  assert.equal(kenyaPrice(p), 28.55);
  const b = kenyaBlock(p, new Date("2026-11-22"));
  assert.equal(b.period, "Oct 2026");
  assert.equal(b.ok, true);
  assert.match(b.source, /EPRA pass-through charges for Oct 2026/);
});

test("Kenya pass-through: a changed page is reported, not used", () => {
  assert.throws(() => parseKenyaPassThrough("<p>Loading...</p>"), /header/);
  assert.throws(() => parseKenyaPassThrough(TABLE("2026-10").replace("3.22", "32.2")), /FCC=32.2/);
  assert.throws(() => parseKenyaPassThrough(TABLE("2026-10").replace(/<tr><td>20[\s\S]*<\/tbody>/, "</tbody>")), /no monthly rows/);
});

test("live-data.js can be read and written back unchanged", () => {
  const text = readFileSync(new URL("../src/data/live-data.js", import.meta.url), "utf8");
  const data = readLiveData(text);
  assert.ok(data.fx.perUSD.KES > 0);
  assert.equal(writeLiveData(text, data).includes("const LIVE_DATA = {"), true);
  assert.deepEqual(readLiveData(writeLiveData(text, data)), data);
});
