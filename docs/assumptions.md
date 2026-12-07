# Solar Cooking Solution Finder — Assumptions Register

## v0.6.1 | April 2026

**Status:** ✅ Confirmed | 🟡 TBC | 🔴 BLOCKING

---

## 1. School & Demand

| # | Assumption | Value | Status |
|---|-----------|-------|--------|
| 1 | All meals hot cooked | Yes | ✅ |
| 15 | School year | 38 weeks | ✅ |
| 17 | Attendance: boarding/day | 100% / 85% (editable "Attendance" field) | 🟡 |
| 17 | Mixed school | Boarders 100% every serving day; day students at the attendance rate (85% default), weekdays only. Share boarding is entered, default 50% | 🟡 |
| 17 | Staff default | 5% of students | 🟡 |
| 17 | Days/week: boarding/day/mixed | 7 / 5 / boarders 7, day students 5 (set by school type, not asked) | ✅ |
| 19a | Meal cooking times | Default start–ready: breakfast 5:00–6:30 am, morning tea 9–10 am, lunch 10 am–12:30 pm, afternoon tea 2:30–3:30 pm, dinner 3:30–6 pm. Editable | 🟡 |
| 19b | Solar meal | ≥ 50% of cooking time inside 9 am–4 pm | 🟡 |
| 31a | Food energy factor | Separate for main meals (lunch, dinner) and light meals (breakfast, teas): mean of each group's dishes weighted by times per week or % of meals. Counts must add up to the group's meals a week (or 100%). No light dish chosen = factor 1.0 | 🟡 |
| 31 | Energy/student/day | 1.0 MJ (L+S baseline; was 3.0 MJ, changed 2026-12-03, see `docs/sources.md`) | 🟡 |

---

## 2. Food Energy Intensity

Energy per serving of each dish relative to the others, rice = 0.85. Source: a whole-school cooking test in one Kenyan school kitchen, firewood per dish cooked for about 427 people (ECOCA East Africa / MECS 2025, *Transitioning Church-based Institutions to Solar-powered e-Cooking in Kenya*, p. 10). Factor = kg of firewood ÷ 9.626 (rice) × 0.85. One school and one test, so 🟡.

| Food | Firewood in the test | Multiplier | Status |
|------|------|-----------|--------|
| Makande | ndengu 13.0 kg (maize and pulses, similar) | 1.15 | 🟡 |
| Beans | 12.8 kg | 1.13 | 🟡 |
| Ugali | 12.3 kg | 1.09 | 🟡 |
| Porridge | 10.9 kg | 0.96 | 🟡 |
| Rice | 9.6 kg | 0.85 | 🟡 |
| Tea | 9.4 kg (mid-morning meal) | 0.83 | 🟡 |
| Stew/meat | 9.3 kg (vegetables and beef) | 0.82 | 🟡 |
| Greens | 4.6 kg (cabbage, sukuma) | 0.41 | 🟡 |
| Chapati | no source | 0.70 | 🔴 |
| Potatoes | MECS 2023 table 16 (homes, electricity per person) | 0.74 | 🟡 |
| Cassava | MECS 2023 table 16 (tubers) | 0.57 | 🟡 |
| Eggs | MECS 2023 table 16 | 0.45 | 🟡 |

Earlier values (no source): ugali and beans 1.30, makande 1.25, stew 0.90, greens 0.50, porridge 0.40, tea 0.25.

**The school's own dishes.** A school can add a dish with its own factor, or with the fuel it takes. Fuel is turned into a factor by comparing it with rice in the cooking test: factor = (useful heat per person) ÷ (9.626 kg firewood × 15.6 MJ/kg × 15% ÷ 427 people) × 0.85. Gas, charcoal and electricity count as firewood with the same useful heat (stove efficiencies in §Fuel). 🟡

---

## 3. Solar Resource

| # | Assumption | Value | Status |
|---|-----------|-------|--------|
| 2 | GHI knockout | 4.5 kWh/m²/day, annual average | 🟡 |
| 2a | Irradiation data | NASA POWER monthly GHI, 15-year mean (2011–2025). Live for the school's coordinates when online, otherwise built-in county/region area average (see `docs/data-sources.md`) | ✅ |
| 2b | PV full-coverage sizing month | Least sunny calendar month | ✅ |
| 24 | Solar days/yr | 235 | 🟡 |
| 19 | Thermal window | 09:00–16:00 | 🟡 |

---

## 4. Scheffler (Thermofield, March 2024)

| # | Assumption | Value | Status |
|---|-----------|-------|--------|
| 3 | Min space | 50m² unshaded | ✅ |
| — | Shade | Only the unshaded area counts; under 50 m² knocks out Scheffler | ✅ |
| — | Space input | Number in m², with help for estimating | ✅ |
| 6 | Efficiency | 55% | 🟡 |
| 9 | Lifespan | 30 yr | ✅ |
| — | Capacity | 1 per 50 students, L+S only | ✅ |
| 16a | Cost | KES 770k/dish | ✅ Vendor |
| 32 | Solar fraction L+S | 55% | 🟡 |
| 32 | Solar fraction B+L+S | 45% | 🟡 |
| 32 | Solar fraction L only | 65% | 🟡 |

---

## 5. Solar PV (market estimates)

| # | Assumption | Value | Status |
|---|-----------|-------|--------|
| 16b | PV panels | KES 60.6k/kW (standard panel, same as SAM) | 🟡 |
| 16c | LFP battery | KES 16.3k/kWh (Kenyan shops 2026) | ✅ |
| 16d | Inverter | KES 28k/kW (Kenyan shops 2026) | ✅ |
| 16e | BOS + install | 25% | 🟡 |
| — | PV derate | 0.80 | ✅ |
| 8 | Panel life | 30 yr | ✅ |

---

## 6. Component Lifetimes

| Component | Life | Replacements | Cost factor | Status |
|-----------|------|-------------|------------|--------|
| PV panels | 30 yr | 0 | — | ✅ |
| LFP batteries | 15 yr | 1 | 60% | 🟡 |
| Inverter | 15 yr | 1 | 80% | 🟡 |
| Induction burners | 10 yr | 2 | 85% | 🟡 |
| Cookware | 15 yr | 1 | 80% | 🟡 |
| Scheffler | 30 yr | 0 | — | ✅ |

---

## 7. Induction (PV only)

| # | Assumption | Value | Status |
|---|-----------|-------|--------|
| 25 | Required | Mandatory | ✅ |
| 26 | Burner cost | KES 125k/unit | 🟡 |
| 27 | Cookware set | KES 200k | 🟡 |
| 29 | Efficiency | 90% | ✅ |

---

## 8. Financial

| # | Assumption | Value | Status |
|---|-----------|-------|--------|
| 10 | Horizon | 30 yr | ✅ |
| 11 | Discount rate | 8% | 🟡 |
| 12 | Fuel inflation | 5%/yr | 🟡 |
| — | Baseline TCO | 30yr with inflation | ✅ |

---

## 9. LPG Pricing (v0.6.1 update)

| Item | Kenya (KES) | Tanzania (TZS) | Source | Status |
|------|-------------|-----------------|--------|--------|
| 13kg cylinder refill | **2,500** | ~50,000 | Asulmas vendor | ✅ Updated |
| 6kg cylinder refill | 1,200 | — | Asulmas vendor | ✅ |
| 13kg initial purchase | 8,000 | — | Asulmas vendor | ✅ |
| 6kg initial purchase | 4,500 | — | Asulmas vendor | ✅ |
| Implied KES/kg (13kg) | **192** | ~3,846 | Derived | ✅ |

Previous values: KES 3,000/cylinder, KES 250/kg. Updated April 2026.

---

## 10. Currency

| Value | Rate | Status |
|-------|------|--------|
| KES/USD | 155 | 🟡 Fixed |
| TZS/USD | 2,650 | 🟡 Fixed |
| KES→TZS | ≈17.1 | Derived |

---

## 11. CO2

| Fuel | Factor | Status |
|------|--------|--------|
| LPG | 2.98 kg/kg (IPCC 2006 Vol. 2 ch. 1: 47.3 TJ/Gg × 63,100 kg/TJ) | ✅ |
| Firewood | 1.75 kg/kg (15.6 TJ/Gg × 112,000 kg/TJ) | ✅ |
| Charcoal | 3.30 kg/kg (29.5 TJ/Gg × 112,000 kg/TJ) | ✅ |
| Not counted | CH4/N2O, charcoal kiln emissions, renewable share of wood (fNRB) | 🟡 Method choice |
| Electric | Kenya 0.095, Tanzania 0.345 kg/kWh (Ember via Our World in Data, 2025 and 2024) | ✅ |
| Diesel (generator, shown separately) | 2.68 kg/litre (43.0 TJ/Gg × 74,100 kg/TJ × 0.84 kg/l) | ✅ |
| Amounts | CO2 only from entered amounts: cylinders × size (6/13/50 kg), kg firewood, kg charcoal, electric spend ÷ grid price. Nothing is estimated from guessed prices | ✅ |
| Exchange rates | Monthly from open.er-api.com (src/data/live-data.js); fallback 130 KES, 2,680 TZS, 0.92 EUR, 10.3 SEK per USD | ✅ |
| PV ground area | 6 m² per kWp incl. spacing (only for a note) | 🟡 |
| Grid electricity price (default, editable) | Kenya 28 KES/kWh: Kenya Power SC3 base 19.00 (July 2025 schedule) + fuel 3.00 + forex 1.14 + WRA 0.01 (EPRA notice 18 Sep 2026) + ERC 0.08 + REP 5% + 16% VAT; inflation adjustment not included. Tanzania: no default, the school enters its price. See docs/data-sources.md | 🟡 |
| Unreliable grid | 4 or more days a month without power and no solar = unmet electrical needs | 🟡 |

---

## 12. UX Assumptions

| Assumption | Value | Status |
|-----------|-------|--------|
| Space help: classroom / volleyball / basketball / football pitch | ~56 / 162 / 420 / ~7,000 m² (space is typed in m²) | ✅ |
| Space help: one pace | ~0.75 m | 🟡 |

---

## 13. Parabolic Reflector — Under Investigation

| Parameter | Known value | Source | Status |
|-----------|-------------|--------|--------|
| Cost | KES 22,000/cooker | Asulmas | ✅ |
| Power | 300-350W (1.5m²) | SCI | ✅ |
| Capacity | 6-10 people | SCI | ✅ |
| Space | ~6m²/cooker | SCI | ✅ |
| Solar fraction | **Unknown** | — | 🔴 |
| Fireless cooker cost | **Unknown** | — | 🔴 |
| Lifetime | **Unknown** | — | 🔴 |
| Cooking time/meal | **Unknown** | — | 🔴 |
| Operator model | **Unknown** | — | 🔴 |
| OPEX | **Unknown** | — | 🔴 |
| Institutional case studies | **Unknown** | — | 🟡 |

Sent to experts April 2026. Not integrated into tool until critical gaps addressed.

---

## 14. Values that were hard-coded in the code (named in v0.6.2-dev)

These numbers were already used by the calculations but were not in this register. They now live in `src/engine/assumptions.js` with the same values.

| Assumption | Value | Status |
|-----------|-------|--------|
| Main meal (lunch, dinner) share of daily energy | 50% each | 🟡 |
| Light meal (breakfast, teas) share | 50% each, like a main meal; the dish factor sets the difference (in the cooking test a porridge breakfast took 11.2 kg firewood, lunch 10.1 kg) | 🟡 |
| Ground area per Scheffler dish | 16 m² × 2.5 spacing = 40 m² | 🟡 |
| Minimum Scheffler dishes | 2 | 🟡 |
| Scheffler kitchen modifications | KES 200,000 | 🟡 |
| Pot volume per person for one meal | 0.5 L (Magnificat School and Kibasila Primary, Tanzania) | 🟡 |
| New pots | 100 L each | 🟡 |
| Induction hob | 8 kW, one pot each | 🟡 |
| Induction efficiency (kitchen sizing, hourly load) | 85% | 🟡 |
| Heat per person and day | From the school's fuel amounts; 1.0 MJ when an amount is missing or only estimated | 🟡 |

### SAM simulation (sam/)

| Assumption | Value | Status |
|---|---|---|
| Standard panel | 250 W, SEK 1,200 (KES 15,150), Yennenga study table 10 | 🟡 |
| Standard battery | LFP 15.36 kWh, KES 250,000 (Kenyan shops 2026), 0.5C, down to 10% | ✅ |
| Standard hybrid inverter | 5 kW, KES 140,000 (Kenyan shops 2026) | ✅ |
| Installation | 25% of the equipment | 🟡 |
| Panels | on a roof facing the equator at 10° unless the school says; PVWatts losses 14% with dust by cleaning (2/4/8%); DC/AC 1.2; 0.5% less a year | 🟡 |
| Weather | PVGIS typical year; monthly averages without internet (no cloudy days) | 🟡 |
| Battery and inverter life | 15 years, replaced at 60% and 80% of today's price; 30-year cost undiscounted | 🟡 |
| Load | cooking only | 🟡 |

### Built-in e-cookers (Ecobora)

Every value with its source: `docs/sources.md`.

| Assumption | Value | Status |
|---|---|---|
| Sizes and prices | 200 L USD 3,713.10, 100 L USD 3,276.40, 9 kW each, plus 16% VAT; freight left out, installation free (Ecobora invoice, April 2026) | ✅ Vendor |
| Efficiency | 92% (MECS 2023, built-in element vs induction) | 🟡 |
| Pot volume per person | 0.8 L (Ecobora: 300 L for 375 portions) | 🟡 |
| Average draw while cooking | 4.4 kW a pot, 49% of 9 kW (Ecobora, thesis table 15) | 🟡 |
| Life | 10 years (warranty 3 years) | 🟡 |
| PV, battery | sized on the electricity, heat ÷ 92% | ✅ |

### Backup values for blank answers

Used only when the school leaves the answer blank; listed on the results page. Sources: `notes/antaganden-kallor.md` in the project folder.

| Answer left blank | Backup value | Source | Status |
|---|---|---|---|
| Gas cylinders a month | spend ÷ typical price: Kenya KES 263/kg, Tanzania TZS 3,900/kg | Kenya: 13 kg refill KES 3,419, KNBS via Nation, Sep 2026. Tanzania: 15 kg refill TZS 55,000 to 60,000, The Citizen street survey | 🟡 |
| kg of firewood a month | spend ÷ Kenya KES 5/kg, Tanzania TZS 100/kg | Kenya: canter load (about 3 t) KES 15,000, BeyondForest 2026. Tanzania: no source found, Kenya price converted | 🔴 rough |
| kg of charcoal a month | spend ÷ Kenya KES 30/kg, Tanzania TZS 900/kg | Kenya: 90 kg sack KES 1,800 to 2,800, BeyondForest 2026 (KNBS retail per kg is KES 99.5, Sep 2026). Tanzania: sack TZS 32,000 to 70,000, The Citizen | 🟡 |
| Grid price, Tanzania | TZS 236/kWh incl. taxes | GlobalPetrolPrices, business price June 2025 (EWURA, TANESCO) | 🟡 |
| Diesel litres (generator) | spend ÷ KES 227.76 or TZS 4,086 a litre | EPRA Nairobi Nov 2026; EWURA Dar es Salaam Oct 2026 | ✅ |
| Usual cylinder | 13 kg Kenya, 15 kg Tanzania | market sizes | ✅ |
| Dishes | ugali, beans, rice (main); porridge, tea (light), equally often | usual school menu | 🟡 |
| Cooking times | breakfast 5:00–6:30, lunch 10:00–12:30, supper 3:30–6:00 pm | earlier default | 🟡 |
| Shade | none | | 🟡 |
| Solar, battery, generator | none | | 🟡 |
| Pots | none work on induction | most school pots are aluminium | 🟡 |
| Staff eating | 5% of students | | 🟡 |
| Attendance, boarding share | 85%, 50% | | 🟡 |
| School weeks | national calendar 2026 | | ✅ |
| Share of fuel energy reaching the pot | Gas 50%, firewood 15%, charcoal 25%, electric 60% | 🔴 rough |
| Calorific values | LPG 47.3, firewood 15.6, charcoal 29.5 MJ/kg (IPCC 2006) | ✅ |
| Hourly cooking | full hob power, finishing at the end of the cooking window | 🟡 |
| Boarders at mid-term breaks | all go home | 🟡 |
| Scheffler O&M | KES 15,000/dish/yr + KES 60,000/yr | 🟡 |
| Scheffler solar fraction, other meal patterns | 35% | 🟡 |
| PV inverter oversize | 1.1 × array | 🟡 |
| PV upkeep | 1.5% of the installed price a year (GET.invest 2019), in the app and SAM | ✅ |
| PV coverage | User choice: Full (100%), 95, 90 (default), 85% or custom 10–100%. Solar share = coverage | ✅ |
| PV array | Full: daily kWh ÷ (least sunny month × 0.8). Below 100%: coverage × daily kWh ÷ (annual average × 0.8) | 🟡 |
| PV battery | coverage × 60% of daily energy. Placeholder until SAM simulation sets autonomy | 🟡 |
| Induction burners | 2 per 200 diners, minimum 2 | 🟡 |
| Cookware sets | 1 per 400 diners | 🟡 |

Known model limitations (not changed, for discussion): the 8% discount rate is not used (all totals are undiscounted); the Scheffler "lunch only" fraction (65%) also applies when breakfast is served. The PV battery size does not yet depend on when meals are served.

---

## Change Log

| Version | Changes |
|---------|---------|
| v0.1 | Initial |
| v0.2 | Battery 6→10yr, inverter, induction, PV components |
| v0.3 | Realistic PV costs, energy priority, bilingual |
| v0.4 | Currency fix, solar fraction fix, dish sizing, savings formula |
| v0.5 | CO2 fix. UX: required/optional, multi-select fuel, formatting, tooltips, progressive summary |
| v0.5.1 | School type→days/week, full results translation, clean restart, dead fields |
| v0.6 | Mobile responsive. Plain language. Collapsible results. CTA. Space range picker. LPG auto-estimate. Shading default flipped. All remaining English translated. Hooks fixes. Pre-compiled HTML. GitHub Pages deploy. |
| v0.6.1 | LPG pricing: KES 3,000→2,500/cylinder, KES 250→192/kg (Asulmas vendor data). Parabolic reflector data gap analysis initiated. |
| v0.6.2-dev | The code now actually uses the v0.6.1 LPG prices (it still used 3,000 and 250). Mixed-fuel CO2 shares spend equally across selected fuels. Scheffler is flagged "conditional" when the dishes need more space than selected. Section 14 added. |

---

*Update when assumptions change.*
