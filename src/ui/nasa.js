// ---------- LIVE NASA POWER DATA ----------
// Monthly GHI for a point, mean of each calendar month over the last 15
// complete years (or the years available). Falls back to the built-in table
// (src/data/irradiance.js) when offline or slow: the caller just gets null.

const NASA_TIMEOUT_MS = 6000;
const NASA_YEARS = 15;

async function fetchNasaMonthly(lat, lon, endYear = new Date().getFullYear() - 1, isRetry = false) {
  const startYear = endYear - NASA_YEARS + 1;
  const url = "https://power.larc.nasa.gov/api/temporal/monthly/point" +
    `?parameters=ALLSKY_SFC_SW_DWN&community=RE&longitude=${lon.toFixed(4)}&latitude=${lat.toFixed(4)}` +
    `&start=${startYear}&end=${endYear}&format=JSON`;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = setTimeout(() => controller && controller.abort(), NASA_TIMEOUT_MS);
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    // Early in a year the last year may not be published yet: try one year earlier
    if (!res.ok) return isRetry ? null : fetchNasaMonthly(lat, lon, endYear - 1, true);
    const json = await res.json();
    const values = json && json.properties && json.properties.parameter && json.properties.parameter.ALLSKY_SFC_SW_DWN;
    if (!values) return null;
    const sums = new Array(12).fill(0), counts = new Array(12).fill(0);
    let first = Infinity, last = -Infinity;
    for (const [key, v] of Object.entries(values)) {
      const month = Number(key.slice(4)); // keys are YYYYMM; month 13 is the annual value
      if (month < 1 || month > 12 || typeof v !== "number" || v < 0) continue; // -999 = missing
      sums[month - 1] += v;
      counts[month - 1] += 1;
      const year = Number(key.slice(0, 4));
      first = Math.min(first, year);
      last = Math.max(last, year);
    }
    if (counts.some(c => c === 0)) return null;
    const monthly = sums.map((s, m) => Math.round(s / counts[m] * 100) / 100);
    return isValidMonthly(monthly) ? { monthly, startYear: first, endYear: last } : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
