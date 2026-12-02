# Changelog

## v0.6.2-dev (cleanup)

### Results that change (please review)
- **LPG price now matches the v0.6.1 register.** The code still used KES 3,000 per cylinder for the cost estimate and KES 250/kg for CO2. It now uses KES 2,500 per 13 kg cylinder (KES 192/kg). LPG CO2 figures go up by about 30%; Tanzania uses TZS 3,846/kg.
- **CO2 for mixed fuels** gives each selected fuel an equal share of the spend (unless cylinders or kg are entered). Before, firewood without a kg value counted as 0 kg CO2, and some mixes were counted twice or not at all.
- **Scheffler "conditional" flag** now also shows when the dishes need more ground than the school selected (e.g. a 900-student boarding school needs about 760 m² for its dishes but may have picked the 200 m² option), with a note on the results page.
- Costs, sizes, payback, 30-year totals and ranking are unchanged (checked against the original engine on 7 schools).

### Bugs fixed
- Page ran in "quirks mode" because of stray text before `<!DOCTYPE html>`.
- LPG cost estimate only followed the first digit typed (typing "12" cylinders gave the cost of 1). It now follows the cylinder count until the user types their own cost.
- Staff count "0" was treated as blank (5% of students added); the field also showed empty.
- Clearing "school weeks" gave `NaN` in the recommendation; zero, negative and over-large numbers are now cleaned everywhere.
- Recommendation showed literal `**Scheffler + LPG Hybrid**` and read wrongly when nothing pays back.
- Recommendation said "recover the investment in about 1584.4 years" when savings were tiny; it now says "more than 30 years".
- "999 yrs" payback shown when an option never pays back; now "No payback" / "Over 30 yrs", in Swahili too.
- "Copy Summary" crashed when the page was opened as a file or over plain http (no clipboard API); now falls back and says "Copy failed" if even that fails.
- Undefined colours (`textMuted`, `light`) on the results page.
- Raw fuel key shown, e.g. "Current (lpg)".
- Meal names in the cooking schedule, option names and descriptions, and "yrs" were English only in Swahili mode.
- Font loaded twice; zoom was disabled on phones (accessibility).
- New pages opened scrolled halfway down on phones.
- Copy/WhatsApp summary used a removed field and an unformatted payback.
- If React failed to load, the page said "Loading…" forever.

### Better
- "← Edit answers" on the results page goes back to the last question with all answers kept.
- Cost per meal shows one decimal (KES 4.3, not KES 4).
- Buttons are real buttons (keyboard and screen reader friendly); page language follows EN/SW.

### Faster
- React is inside the page: one file, no third-party CDN, works offline.
- One shared screen-size listener instead of one per card and button (dozens on the results page).

### Organised
- Code split into `src/` (engine, text, screens); `node build.mjs` produces the single `index.html`.
- All numbers in `src/engine/assumptions.js`; the hard-coded ones are now listed in `docs/assumptions.md` §14.
- Current docs in `docs/`, older versions in `archive/`.
- Tests: 23 calculation tests (including 1,000 random schools) and 7 browser click-through tests.
