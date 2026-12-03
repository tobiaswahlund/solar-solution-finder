# Data sources

How the built-in solar data and county/region outlines in `src/data/` were made, and how to rebuild them.

## Solar irradiation — NASA POWER

- **What:** global horizontal irradiation (GHI), parameter `ALLSKY_SFC_SW_DWN`, kWh/m²/day, monthly values.
- **Source:** NASA POWER, community `RE`, https://power.larc.nasa.gov. Native grid 1° × 1° (CERES SYN1deg).
- **Period:** the last 15 complete years, 2011–2025. Each calendar month is the mean over the years; missing values (`-999`) are skipped, so a month uses the years that exist.
- **Annual value:** day-weighted mean of the 12 months. The knockout (4.5 kWh/m²/day) uses this.
- **Least sunny month:** the lowest of the 12 monthly means. Full-coverage PV is sized on it.
- **Credit (required by NASA):** "These data were obtained from the NASA Langley Research Center (LaRC) POWER Project funded through the NASA Earth Science/Applied Science Program." No endorsement by NASA is implied.

### In the app

1. With **coordinates** (typed, pasted from Google Maps, or "Use my location"), `src/ui/nasa.js` fetches the monthly point API live:
   `https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=ALLSKY_SFC_SW_DWN&community=RE&latitude=…&longitude=…&start=<this year−15>&end=<this year−1>&format=JSON`
   (6 s timeout; if the last year is not published yet it tries one year earlier).
2. Otherwise, or when offline, the **built-in table** `src/data/irradiance.js` gives the area average for the county/region.
3. With no region at all, the mean of the country's regions.

The page shows which one was used and the years.

### Built-in table (`src/data/irradiance.js`)

Area average per county/region: every 0.02° grid point inside the outline takes its 1° NASA cell's 15-year monthly mean, and the points are averaged. Small neighbouring counties can share the same values because the NASA cells are larger than they are. 252 NASA cells cover both countries.

Rebuild (any browser console, NASA POWER allows cross-origin requests):
1. Download the outlines (next section) and apply the Tanzania fixes.
2. For each 10° box covering Kenya and Tanzania, call `/api/temporal/monthly/regional?parameters=ALLSKY_SFC_SW_DWN&community=RE&latitude-min=…&latitude-max=…&longitude-min=…&longitude-max=…&start=2011&end=2025&format=JSON`, or the point API once per 1° cell centre.
3. Average each cell's months over the years, then average the cells over each region's 0.02° points as above, rounding to 2 decimals.

## County / region outlines — geoBoundaries

- **Kenya:** gbOpen KEN ADM1, 47 counties, 2020, source RCMRD, public domain.
- **Tanzania:** gbOpen TZA ADM1, 31 regions, 2019, source Tanzania National Bureau of Statistics, **CC BY 4.0** (credit required).
- API: `https://www.geoboundaries.org/api/current/gbOpen/<KEN|TZA>/ADM1/` → `simplifiedGeometryGeoJSON`.
- Citation: Runfola, D. et al. (2020) geoBoundaries: A global database of political administrative boundaries. PLOS ONE 15(4): e0231866.

### Corrections made to the Tanzania file

Some polygons carry the wrong region name in the 2019 file:
- Dodoma polygons with centroid west of 33.5° E are Geita → moved to Geita.
- Mtwara polygons with centroid west of 36° E are Mwanza (Lake Victoria shore and islands) → moved to Mwanza.
- Names: "Tharaka" → "Tharaka-Nithi" (Kenya), "Dar-es-salaam" → "Dar es Salaam".

Resulting areas: Dodoma 42,144 km², Geita 19,867, Mtwara 17,938, Mwanza 11,641 (matching official figures to within simplification error).

### Encoding (`src/data/boundaries.js`)

Douglas–Peucker simplified at 0.015°, coordinates as integers (degrees × 100), delta-encoded per ring:
`[[country, name, [polygon: [outer ring, holes…], …]], …]`, ring = `[x0, y0, dx1, dy1, …]` with x = longitude.
Size about 30 kB. Very small islands drop out at this tolerance, so `findRegion` snaps a point to the nearest outline within 0.15° (~16 km), e.g. Mombasa island. Points farther away are reported as outside Kenya and Tanzania.

## Grid electricity price

Tariffs in both countries are set nationally. The default price, its source and date live in `src/data/live-data.js` (fallback `ELECTRICITY_PRICE_PER_KWH` in `src/engine/assumptions.js`); the school can change it.

**Monthly update (Kenya):** `scripts/update-live-data.mjs` reads the monthly surcharge table (FCC, FERFA, IA, WRA) on https://www.stimatracker.com/historic, a private site that compiles EPRA's Gazette notices (EPRA itself publishes them only as PDF). Price = (SC3 base 19.00 + FCC + FERFA + IA + WRA + ERC 0.08 + REP 5% of base) × 1.16 VAT. The base (July 2025 schedule) is a constant in the script and must be updated by hand when EPRA reviews it. Checks: each charge within a plausible range, total 15–60 KES/kWh; otherwise the last value is kept and an issue is opened.

**Tanzania** has no default: the school enters the price from its bill.

## Exchange rates

Monthly from https://open.er-api.com/v6/latest/USD (ExchangeRate-API, free tier). Checks: each rate within a plausible range and no more than 25% change from the previous month. Fallback rates in `FX_PER_USD`.

- **Kenya, 28 KES/kWh.** Kenya Power small commercial SC3 (240 V, over 100 kWh a month) base energy charge 19.00 KES/kWh from the tariff schedule effective July 2025 (stimatracker.com). Pass-through charges from the EPRA Gazette notice of 18 Sep 2026 (kenyans.co.ke, 20 Sep 2026): fuel energy cost 3.00, forex adjustment about 1.14, water levy 0.0148. Plus ERC levy 0.08, REP levy 5% of the base and 16% VAT: about 27.9–28.1. The monthly inflation adjustment and any fixed charge are not included. Pass-through charges change every month.
- **Tanzania:** no default. For reference, TANESCO T1 is 292 TZS/kWh before VAT (EWURA fact sheet December 2025).
- **Outages** are asked as days a month without power and have no default. For reference, the World Bank Enterprise Surveys give power outages per month for firms: Kenya 3.8 (2018), Tanzania 8.9 (2013).

## Grid CO₂ per kWh

Ember yearly electricity data via Our World in Data (https://ourworldindata.org/grapher/electricity-mix?metric=carbon_intensity), read once on 2 Dec 2026: Kenya 95.44 g/kWh (2025), Tanzania 345.02 g/kWh (2024). Stored as `GRID_CO2_KG_PER_KWH` in `src/engine/assumptions.js`; not updated automatically.

## School calendars

`SCHOOL_CALENDAR` in `src/engine/data.js`, 2026 term dates (2026 is not a leap year, matching SAM's 8,760 hours):

- **Kenya:** terms 5 Jan–2 Apr, 27 Apr–31 Jul, 24 Aug–23 Oct; mid-term breaks 25 Feb–1 Mar and 24–28 Jun. Ministry of Education circular as reported by The Star, 13 Oct 2025 (https://www.the-star.co.ke/news/2025-10-13-government-releases-2026-academic-calendar). KCSE candidates who stay until about 20 Nov are not modelled.
- **Tanzania:** terms 13 Jan–5 Jun and 6 Jul–4 Dec; mid-term breaks 27 Mar–8 Apr and 4–14 Sep. Opening date confirmed by Daily News (https://dailynews.co.tz/?p=124952); the other dates come from reposts of the Ministry circular (https://darasahuru.ac.tz/tanzania-school-calendar-2026/). In 2026 the Ministry later moved the closing date to 13 Nov because of El Niño; the planned 4 Dec is kept as the typical year.

More years and sources: `notes/skolkalender.md` in the project folder.

## Hourly load file for SAM

SAM's electric load takes 8,760 hourly values (kW) from 1 January 00:00 to 31 December 23:00, aligned with the weather file. Both countries' school years run January to December, so no shifting is needed. The file has one number per line and no header.
