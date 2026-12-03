// Monthly update of the values that change over time (src/data/live-data.js):
//   - exchange rates (USD, KES, TZS, EUR, SEK) from open.er-api.com
//   - Kenya's grid price: SC3 base tariff + EPRA's monthly pass-through charges
// Run by .github/workflows/update-live-data.yml, or by hand: node scripts/update-live-data.mjs
//
// Every value is checked before it is used. When a source fails or a value looks wrong,
// the last good value is kept, the problem is listed under "errors" and the script exits
// with code 2 so the workflow can open a GitHub issue. Tanzania's tariff is not fetched:
// EWURA publishes it only as PDF orders and it has not changed since 2016.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(root, "src/data/live-data.js");

export const FX_URL = "https://open.er-api.com/v6/latest/USD";
export const KENYA_URL = "https://www.stimatracker.com/historic";

// Units per USD that are plausible; anything outside is treated as a broken source
const FX_RANGE = { KES: [80, 300], TZS: [1500, 6000], EUR: [0.5, 1.5], SEK: [5, 20] };
const FX_MAX_CHANGE = 0.25; // a month-on-month move above 25% is rejected

// Kenya Power small commercial SC3 (240 V, > 100 kWh/month), KES/kWh, schedule from July 2025.
// Changes only when EPRA reviews the base tariff (every few years): update by hand then.
export const KENYA_BASE = 19.0;
const KENYA_ERC_LEVY = 0.08;
const KENYA_REP_SHARE = 0.05; // REP levy, 5% of the base
const KENYA_VAT = 0.16;
// Plausible pass-through charges, KES/kWh
const PASS_RANGE = { fcc: [0, 12], ferfa: [-3, 6], ia: [-1, 3], wra: [0, 0.2] };
const PRICE_RANGE = [15, 60];

export function readLiveData(text) {
  const start = text.indexOf("{", text.indexOf("const LIVE_DATA"));
  const end = text.lastIndexOf("}");
  return JSON.parse(text.slice(start, end + 1));
}

export function writeLiveData(text, data) {
  const start = text.indexOf("{", text.indexOf("const LIVE_DATA"));
  const end = text.lastIndexOf("}");
  return text.slice(0, start) + JSON.stringify(data, null, 2) + text.slice(end + 1);
}

// --- Exchange rates ---

export function parseFx(json, previous) {
  if (!json || json.result !== "success" || !json.rates) throw new Error("exchange-rate reply has no rates");
  const perUSD = { USD: 1 };
  for (const [code, [lo, hi]] of Object.entries(FX_RANGE)) {
    const v = Number(json.rates[code]);
    if (!(v >= lo && v <= hi)) throw new Error(`exchange rate ${code}=${json.rates[code]} is outside ${lo}–${hi}`);
    const old = previous && previous.perUSD && Number(previous.perUSD[code]);
    if (old > 0 && Math.abs(v / old - 1) > FX_MAX_CHANGE) throw new Error(`exchange rate ${code} moved from ${old} to ${v} (over 25%)`);
    perUSD[code] = Math.round(v * 10000) / 10000;
  }
  const date = new Date(json.time_last_update_utc);
  if (!Number.isFinite(date.getTime())) throw new Error("exchange-rate reply has no date");
  return {
    ok: true,
    date: date.toISOString().slice(0, 10),
    source: "ExchangeRate-API (open.er-api.com)",
    url: "https://www.exchangerate-api.com",
    perUSD
  };
}

// --- Kenya pass-through charges ---

const stripTags = html => html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<\/(td|th)>/gi, " | ").replace(/<\/tr>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/[ \t]+/g, " ");

// Finds the table of monthly surcharges (columns FCC, FERFA, IA, WRA/WARMA) and returns
// the newest month: { month: "2026-10", fcc, ferfa, ia, wra }
export function parseKenyaPassThrough(html) {
  const text = stripTags(html);
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  // Header row naming the four charges, in whatever order the page uses
  const headerIdx = lines.findIndex(l => /FCC|Fuel/i.test(l) && /FERFA|Forex/i.test(l) && /\bIA\b|Inflation/i.test(l) && /WR?A|WARMA|Water/i.test(l));
  if (headerIdx < 0) throw new Error("surcharge table header (FCC, FERFA, IA, WRA) not found");
  const cells = l => l.split("|").map(c => c.trim()).filter(c => c !== "");
  const header = cells(lines[headerIdx]);
  const col = re => header.findIndex(h => re.test(h));
  const idx = { fcc: col(/FCC|Fuel/i), ferfa: col(/FERFA|Forex/i), ia: col(/^IA$|Inflation/i), wra: col(/WR?A|WARMA|Water/i) };
  const monthCol = header.findIndex(h => /month|date|period/i.test(h));
  if (Object.values(idx).some(i => i < 0)) throw new Error("surcharge table columns not recognised: " + header.join(", "));
  const rows = [];
  for (const l of lines.slice(headerIdx + 1)) {
    const c = cells(l);
    const m = (monthCol >= 0 ? c[monthCol] : c.find(x => /20\d\d-\d\d/.test(x))) || "";
    const month = (m.match(/20\d\d-\d\d/) || [])[0];
    if (!month) { if (rows.length) break; else continue; } // end of the table
    const num = i => Number(String(c[i]).replace(/[^0-9.\-]/g, ""));
    rows.push({ month, fcc: num(idx.fcc), ferfa: num(idx.ferfa), ia: num(idx.ia), wra: num(idx.wra) });
  }
  if (rows.length === 0) throw new Error("surcharge table has no monthly rows");
  rows.sort((a, b) => b.month.localeCompare(a.month));
  const r = rows[0];
  for (const [k, [lo, hi]] of Object.entries(PASS_RANGE)) {
    if (!(Number.isFinite(r[k]) && r[k] >= lo && r[k] <= hi)) throw new Error(`${k.toUpperCase()}=${r[k]} for ${r.month} is outside ${lo}–${hi}`);
  }
  return r;
}

export function kenyaPrice(p) {
  const energy = KENYA_BASE + p.fcc + p.ferfa + p.ia + p.wra;
  const price = (energy + KENYA_ERC_LEVY + KENYA_REP_SHARE * KENYA_BASE) * (1 + KENYA_VAT);
  return Math.round(price * 100) / 100;
}

export function kenyaBlock(p, today = new Date()) {
  const price = kenyaPrice(p);
  if (!(price >= PRICE_RANGE[0] && price <= PRICE_RANGE[1])) throw new Error(`Kenya price ${price} is outside ${PRICE_RANGE.join("–")}`);
  const [y, m] = p.month.split("-").map(Number);
  const monthName = new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
  return {
    ok: true,
    auto: true,
    monthly: true,
    pricePerKWh: price,
    currency: "KES",
    date: today.toISOString().slice(0, 10),
    period: monthName,
    source: `Kenya Power SC3 tariff + EPRA pass-through charges for ${monthName} (via Stimatracker)`,
    url: KENYA_URL,
    parts: { base: KENYA_BASE, fcc: p.fcc, ferfa: p.ferfa, ia: p.ia, wra: p.wra }
  };
}

async function get(url, as) {
  const res = await fetch(url, { headers: { "User-Agent": "solar-solution-finder-data-update" }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  return as === "json" ? res.json() : res.text();
}

async function main() {
  const text = readFileSync(FILE, "utf8");
  const data = readLiveData(text);
  const errors = [];
  try {
    data.fx = parseFx(await get(FX_URL, "json"), data.fx);
  } catch (e) {
    errors.push("Exchange rates: " + e.message);
  }
  try {
    data.electricity.kenya = kenyaBlock(parseKenyaPassThrough(await get(KENYA_URL, "text")));
  } catch (e) {
    errors.push("Kenya electricity price: " + e.message);
  }
  data.updated = new Date().toISOString().slice(0, 10);
  data.errors = errors;
  writeFileSync(FILE, writeLiveData(text, data));
  console.log(JSON.stringify({ fx: data.fx, kenya: data.electricity.kenya, errors }, null, 2));
  if (errors.length) process.exit(2);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
