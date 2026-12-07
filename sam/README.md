# SAM simulation on your own computer

The web page makes the school's hourly cooking load. This folder runs SAM (System Advisor Model,
NREL) on that load on your own computer, through PySAM, SAM's calculation engine for Python.
You do not need to install the SAM program itself.

## Start it (Windows)

1. Install Python 3 from <https://www.python.org/downloads/>. Tick **Add python.exe to PATH**
   during the installation. This is only needed once.
2. Double-click `start-sam-server.bat` in this folder. The first time, it installs PySAM, which
   takes a minute. A window opens and says the SAM server is running.
3. Keep the window open. Open the web page (the GitHub Pages address or `index.html` in the
   project folder), fill in a school and go to the results.
4. The card **SAM simulation on this computer** says "The SAM program is running". Press
   **Run SAM simulation**. It takes from half a minute to a few minutes.

Every run is saved in `runs/` (the input and the result as JSON). Weather data is saved in
`cache/` so the next run at the same place is faster.

The page inside claude.ai cannot reach your computer. Use the GitHub Pages address or the
local `index.html`.

Without the server you can press **Save SAM input** and run the file later:

    py ssf_sam.py sam-input-kenya.json

## What it does

1. **Weather.** A typical year (8,760 hours) for the school's coordinates from the EU's PVGIS,
   which covers Africa. Without internet it falls back to the page's monthly averages; that
   version has no cloudy days, so 100% coverage looks too easy.
2. **Today's system.** The school's existing panels, inverter and battery (from the electricity
   page) are simulated with the cooking load: how much electricity must still be bought each
   month, and what it costs. Off the grid, the shortfall is priced as gas.
3. **Sizes for each target** (100, 95, 90, 80 and 70% of the cooking electricity from solar):
   for 0, 1, 2 ... standard batteries, the fewest standard panels that reach the target are found
   (binary search, about 10 simulations). Inverters follow from the cooking peak and the panels.
   The combination with the lowest 30-year cost is kept: equipment and installation, battery and
   inverter replacements every 10 years, and the electricity still bought. More batteries are
   tried until the cost has risen three times in a row.

SAM's models used: PVWatts (version 8) for the panels, and SAM's battery model behind the
meter, charged only from solar, dispatched for self-consumption.

## Induction or built-in e-cookers

The card has a choice **Cooking with: Induction hobs / Built-in e-cookers**. Each has its own hourly
load (85% or 92% efficiency). E-cooker elements switch on and off, so the hourly average is below the
power with every element on; the page sends that power (9 kW a pot) as `peak_kw`, and the inverters
are sized for it.

## 99%, 100% and real years

Targets are 100, 99, 95, 90, 80 and 70%. Hourly imports under 1 Wh (rounding in SAM's battery
model) are not counted. When 100% costs more than 15% more upfront than 99%, the page warns that
100% is oversized. The 100% system is then run with every real year 2005-2023 from PVGIS (hourly
series, cached in `cache/`; the first download is large), and the cheapest system for 100% in the
worst year is shown. Send `"real_years": false` in the input to skip this.

## The school's other electricity use

When the electricity page has the school's other use (a file, the bills or a list of appliances),
the page sends it as `other_load_kw` (8,760 values) and SAM adds it to the cooking.

## Standard components

The same for every school for now, from the Yennenga study (Wahlund & Holm 2026, table 10).

| Component | Size | Price | Source |
|---|---|---|---|
| Panel | 250 W | SEK 1,200 (KES 15,150) | Yennenga study |
| LFP battery | 15.36 kWh, 0.5C, down to 10% | KES 250,000 | Kenyan shops 2026 (size from the Yennenga study) |
| Hybrid inverter | 5 kW | KES 140,000 | Kenyan shops 2026 |
| Installation | 25% of the equipment | | app value |
| Upkeep | 1.5% of the installed price a year | | GET.invest 2019 |

Every input SAM uses, with SAM's own default and the question that sets it: `INPUTS.md`.

The page sends these in the chosen currency; they live in `src/engine/assumptions.js`
(`SAM_COMPONENTS_KES`) and, for the command line, `STANDARD` in `ssf_sam.py`.

## Limits

- Panels face the equator at 10° tilt. Existing panels use the direction and tilt given.
- One typical year. A bad year can have a longer cloudy spell, so a 100% system can still
  fall short. Next step: run the real years 2005 to 2023 from PVGIS for the 100% target.
- The load is the cooking only. The school's other electricity use is not included yet.
- Costs are not discounted and prices do not rise.
