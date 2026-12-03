# Solar Cooking Solution Finder ☀️🍳

Screening tool for school administrators in Kenya and Tanzania to compare solar cooking solutions (Scheffler solar thermal, and solar PV with a chosen share of the energy: full coverage with battery, or part solar with LPG backup) against what the school spends on fuel today, using the same metrics for each.

**Live tool:** https://erwinjason-design.github.io/solar-solution-finder/

**Status:** Prototype v0.6.2-dev. Key assumptions (energy per meal, PV prices) still need expert validation; see `docs/assumptions.md`.

## Use it

Open `index.html` in any browser. It is a single file with everything inside (React included), so it works offline, from a USB stick, or from GitHub Pages. Only the font and, when the school's coordinates are entered, live NASA irradiation are loaded from the internet. Without a connection the page uses the system font and the built-in NASA values.

## Change it

`index.html` is **generated**. Edit the files in `src/`, then rebuild:

```
node build.mjs        # writes index.html (needs Node 18+, no npm install)
npm test              # calculation tests
```

| Folder / file | What is in it |
|---|---|
| `src/engine/assumptions.js` | **Every number the calculations use** (prices, lifetimes, factors). Change values here. |
| `src/engine/data.js` | Foods, currencies, meal times, vendors |
| `src/data/` | Built-in NASA solar irradiation per county/region and simplified official outlines (see `docs/data-sources.md`) |
| `src/engine/location.js` | Coordinates → county/region, monthly irradiation helpers |
| `src/engine/calculate.js` | The calculations: clean inputs → demand → cost and CO2 → size and cost each option → rank |
| `src/engine/recommendation.js` | The recommendation paragraph |
| `src/i18n.js` | All English and Swahili text |
| `src/ui/` | The screens: `steps.js` (questions), `results.js`, `components.js`, `app.js`, `theme.js`; `nasa.js` fetches live NASA data |
| `src/export.js`, `src/content-tips.js` | Copy / WhatsApp summary, cooking tips |
| `src/shell.html` | Page template that `build.mjs` fills in |
| `vendor/` | React 18.2.0 (MIT licence) |
| `tests/` | `engine.test.js` (calculations), `e2e.cjs` (clicks through the real page in a browser) |
| `docs/` | Project spec, decision tree, assumptions register, data sources (current versions) |
| `archive/` | Older versions of the app and documents, kept for reference |

### Browser test

```
npm install --no-save playwright
npx playwright install chromium
node tests/e2e.cjs
```

It fills in the form on desktop and phone sizes, in English and Swahili, with awkward inputs, and fails on any page error or on text like `NaN`, `undefined` or `**`.

## Before school testing

1. 🔴 MJ/meal values from ISC experts
2. 🔴 Real PV vendor quotes (30–80 kW off-grid)
3. 🟡 Swahili review by a native speaker (cooking tips are still English only)
4. 🟡 Regional contact list for next steps
5. 🟡 Parabolic reflector data from experts

## Licence

CC BY-NC 4.0, see `LICENSE.txt`. © 2026 Jason Erwin and contributors. React is © Meta Platforms, Inc., MIT licence (`vendor/REACT-LICENSE.txt`).

Data: solar irradiation from the NASA Langley Research Center (LaRC) POWER Project, funded through the NASA Earth Science/Applied Science Program. Boundaries from geoBoundaries (Runfola et al. 2020, PLOS ONE 15(4): e0231866): Kenya ADM1 public domain (RCMRD), Tanzania ADM1 CC BY 4.0 (Tanzania National Bureau of Statistics), simplified and corrected as described in `docs/data-sources.md`.
