// ============================================================
// LOCATION — counties/regions, coordinates and solar irradiation.
// Uses the built-in tables in src/data/ (works offline).
// ============================================================

const MONTH_DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_KEYS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// Official county (Kenya) / region (Tanzania) names for a country, A–Z
function regionsFor(country) {
  return REGION_IRRADIANCE_MONTHLY.filter(r => r[0] === country).map(r => r[1]);
}

function regionMonthly(country, region) {
  const row = REGION_IRRADIANCE_MONTHLY.find(r => r[0] === country && r[1] === region);
  return row ? row[2].slice() : null;
}

// Plain mean over the country's regions; only used when no region is known
function countryMonthly(country) {
  const rows = REGION_IRRADIANCE_MONTHLY.filter(r => r[0] === country);
  if (rows.length === 0) return null;
  return MONTH_DAYS.map((_, m) => Math.round(rows.reduce((s, r) => s + r[2][m], 0) / rows.length * 100) / 100);
}

function isValidMonthly(monthly) {
  return Array.isArray(monthly) && monthly.length === 12 &&
    monthly.every(v => typeof v === "number" && Number.isFinite(v) && v > 0 && v < 15);
}

// Day-weighted annual mean, kWh/m²/day
function annualFromMonthly(monthly) {
  const total = monthly.reduce((s, v, m) => s + v * MONTH_DAYS[m], 0);
  return Math.round(total / 365.25 * 100) / 100;
}

// Least sunny calendar month: { value, month (0–11) }
function worstMonth(monthly) {
  let month = 0;
  monthly.forEach((v, m) => { if (v < monthly[month]) month = m; });
  return { value: monthly[month], month };
}

// ---- Coordinates ----

// Accepts "-1.2921, 36.8219", "1.2921 S 36.8219 E", "1.29°S, 36.82°E"
// or a Google Maps link containing "@-1.29,36.82". Returns { lat, lon } or null.
function parseCoordinates(text) {
  if (typeof text !== "string") return null;
  const s = text.trim();
  if (!s) return null;
  const at = s.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (at) return checkLatLon(Number(at[1]), Number(at[2]));
  const re = /(-?\d+(?:[.,]\d+)?)\s*°?\s*([NSEW])?/gi;
  const parts = [];
  let m;
  while ((m = re.exec(s)) !== null && parts.length < 2) {
    parts.push({ v: Number(m[1].replace(",", ".")), dir: (m[2] || "").toUpperCase() });
  }
  if (parts.length !== 2) return null;
  let lat, lon;
  if (parts[0].dir === "E" || parts[0].dir === "W") { lon = parts[0]; lat = parts[1]; } else { lat = parts[0]; lon = parts[1]; }
  const latV = lat.dir === "S" ? -Math.abs(lat.v) : lat.v;
  const lonV = lon.dir === "W" ? -Math.abs(lon.v) : lon.v;
  return checkLatLon(latV, lonV);
}

function checkLatLon(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

// ---- Point in county / region ----

let decodedBoundaries = null;

// Rings are stored as integer lon/lat × 100, delta-encoded (see src/data/boundaries.js)
// A point for the weather data: the school's coordinates, else the middle of its county or
// region, else the capital
function schoolLocation(inp) {
  if (Number.isFinite(inp.lat) && Number.isFinite(inp.lon)) return { lat: inp.lat, lon: inp.lon, source: "coordinates" };
  const b = inp.region && decodeBoundaries().find(x => x.country === inp.country && x.region === inp.region);
  if (b) return { lat: Math.round((b.box[1] + b.box[3]) / 2 * 1000) / 1000, lon: Math.round((b.box[0] + b.box[2]) / 2 * 1000) / 1000, source: "region" };
  return inp.country === "tanzania" ? { lat: -6.79, lon: 39.21, source: "country" } : { lat: -1.29, lon: 36.82, source: "country" };
}

function decodeBoundaries() {
  if (decodedBoundaries) return decodedBoundaries;
  decodedBoundaries = REGION_BOUNDARIES.map(([country, region, polygons]) => {
    const polys = polygons.map(rings => rings.map(r => {
      const pts = [];
      let x = 0, y = 0;
      for (let i = 0; i < r.length; i += 2) {
        x += r[i]; y += r[i + 1];
        pts.push([x / 100, y / 100]);
      }
      return pts;
    }));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of polys) for (const [x, y] of p[0]) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    return { country, region, polys, box: [minX, minY, maxX, maxY] };
  });
  return decodedBoundaries;
}

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : clampUnit(((px - ax) * dx + (py - ay) * dy) / len2);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function clampUnit(v) {
  return Math.max(0, Math.min(1, v));
}

// Max distance (degrees, ~16 km) to snap a point that falls just outside
// the simplified outlines, e.g. on a small island or the coast.
const SNAP_DISTANCE_DEG = 0.15;

// Returns { country, region, snapped } or null when outside Kenya and Tanzania
function findRegion(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const all = decodeBoundaries();
  for (const b of all) {
    const [x0, y0, x1, y1] = b.box;
    if (lon < x0 || lon > x1 || lat < y0 || lat > y1) continue;
    for (const rings of b.polys) {
      if (inRing(lon, lat, rings[0]) && !rings.slice(1).some(h => inRing(lon, lat, h))) {
        return { country: b.country, region: b.region, snapped: false };
      }
    }
  }
  let best = null, bestD = SNAP_DISTANCE_DEG;
  for (const b of all) {
    const [x0, y0, x1, y1] = b.box;
    if (lon < x0 - bestD || lon > x1 + bestD || lat < y0 - bestD || lat > y1 + bestD) continue;
    for (const rings of b.polys) {
      const r = rings[0];
      for (let i = 0; i < r.length; i++) {
        const d = distToSegment(lon, lat, r[i], r[(i + 1) % r.length]);
        if (d < bestD) { bestD = d; best = b; }
      }
    }
  }
  return best ? { country: best.country, region: best.region, snapped: true } : null;
}
