# Sources for every number in the calculation

Every hard-coded or assumed number in `src/engine/assumptions.js` and `sam/ssf_sam.py`, with where it
comes from. Read December 2026.

**Status**

- **Source**: a published report, a supplier's invoice or quote, or an official statistic.
- **Reasoned**: no direct source; the reasoning is given and is judged reasonable.
- **Missing**: no source and only a rough guess. Needs a quote, a measurement or a decision.

Short names used below:

- *Thesis*: Wahlund & Holm (2026), master's thesis on solar cooking at Yennenga, Burkina Faso.
- *ECOCA 2025*: ECOCA East Africa / MECS (2025), *Transitioning Church-based Institutions to
  Solar-powered e-Cooking in Kenya*, <https://mecs.org.uk/wp-content/uploads/2026/04/Transitioning-Church-based-Institutions-to-Solar-powered-e-Cooking-in-Kenya.pdf>
- *MECS 2023*: MECS (2023), *Comparing energy consumption and costs from cooking across the MECS
  programme*, <https://mecs.org.uk/wp-content/uploads/2023/03/Comparing-energy-consumption-and-costs-from-cooking-across-the-MECS-programme.pdf>
- *Ecobora invoice*: Ecobora Company, Nairobi, invoice EB-123-2026, 9 April 2026 (in the project files).
- *Ecobora chat*: WhatsApp conversation with Ecobora (Joy), 2026, screenshots in the project files.
- *Making the Switch*: CLASP, e-cooking in nine Kenyan schools,
  <https://www.clasp.ngo/updates/ecooking-in-kenyan-schools/>
- *Thermofield*: Thermofield quote and notes for Scheffler dishes, March 2024 (ISC).

---

## Built-in e-cookers (new)

Electric pots with the heating element built into the insulated pot wall (Ecobora).

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Sizes | 200 L and 100 L, 9 kW each | Ecobora invoice; power from the Ecobora chat. Thesis table 15 lists the same two sizes. | Source |
| Price 200 L | USD 3,713.10 + 16% VAT = USD 4,307.20 | Ecobora invoice, line 2 | Source |
| Price 100 L | USD 3,276.40 + 16% VAT = USD 3,800.62 | Ecobora invoice, line 1 | Source |
| VAT | 16% | Ecobora invoice (Kenyan VAT, charged on the cookers only) | Source |
| Freight, AWB, handling, documents, agency fees | left out | On the invoice (USD 2,470) but for export to Burkina Faso. A Kenyan school buys in Nairobi. | Reasoned |
| Installation | included in the price | Ecobora invoice terms: "Free installation of the cookstove" | Source |
| Efficiency (electricity to heat in the food) | 92% | MECS 2023 table 8: for the same dishes a rice cooker (element built into the pot, like Ecobora) uses 77% of a hotplate's electricity and induction 83%. Relative to induction's 85%: 0.85 × 83 / 77 = 0.92. Insulated walls and a closed lid keep the heat in. | Reasoned from source |
| Pot volume per person | 0.8 L | Ecobora chat: for 375 portions (140 kg of food) they advised 300 L of pots (200 + 100 L) | Source |
| Average draw while cooking | 49% of 9 kW = 4.4 kW | Ecobora chat: 8.8 kWh for a 2-hour batch on a 9 kW pot. Thesis table 15 gives the same 4.4 kW average. | Source |
| Peak (inverter sizing in SAM) | 9 kW per pot, all on | Every element can be on at once when cold food is heated | Reasoned |
| Life | 10 years | Warranty is 3 years (Making the Switch). Stainless pot with replaceable element and thermostat; 10 years is the same as the battery and inverter. | Reasoned |
| Replacement | 100% of today's price | No price fall assumed | Reasoned |

Sizing: enough 200 L pots for 0.8 L per weekday diner, one 100 L pot when 100 L or less is left over,
and more 200 L pots if the most demanding meal cannot be cooked within its window at 4.4 kW a pot.

---

## Appliance efficiencies (electricity or fuel to heat in the pot)

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Induction | 85% | Villacis et al. (2015), Ecuador lab tests: 82–91% depending on the pot (via the MECS blog *Not all induction cookware is created equal*). EPRI measured 76–77% for commercial units. 85% is in the middle. | Source |
| Induction, informational | 90% | Upper end of the same range; shown as text only | Source |
| Resistive hotplate, informational | 60% | ACEEE (2014) gives 74% for electric coil (<https://www.aceee.org/files/proceedings/2014/data/papers/9-702.pdf>). 60% is lower and only shown as text. | Source (value lower than source) |
| LPG stove | 50% | Shen et al. (2018), lab tests of LPG stoves: 51 ± 6% (<https://pmc.ncbi.nlm.nih.gov/articles/PMC7362386>) | Source |
| Firewood stove (school kitchen) | 15% | Adkins et al. (2010), institutional stoves in Kenyan schools, Energy for Sustainable Development (<https://qsel.columbia.edu/assets/uploads/blog/2013/06/Adkins-cookstove-Kenya-paper-Energy-for-S.D.-version-8.10.pdf>). Three-stone fires are 10–20%. | Source |
| Charcoal stove | 25% | The Kenya Ceramic Jiko is said to save 20–50% of the charcoal of a metal jiko; no published efficiency was found. | Reasoned |
| Electric (school's own electric cooking, for its heat) | 60% | Same as the hotplate above; schools that cook on electricity mostly use plates or boiling pans | Reasoned |

---

## Energy demand

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Heat per person and day when the school's fuel amounts are missing | 1.0 MJ (lunch + supper, dish factor 1.0) | Firewood measured in Kenyan school kitchens, converted to heat (19 MJ/kg, 15–25% stove efficiency, so ±50%): Nyambane 2016, 65 secondary schools in Trans-Nzoia, 0.52 kg a student-day, about 2.0 MJ; Adkins et al. 2010, primary schools in Siaya, 0.18 kg a student and lunch, about 0.5 MJ a meal, 1.0 MJ for two; WRI 2018, Jamhuri High School, about 0.8 MJ for three meals. Insulated electric cookers need much less: ECOCA 2025, 0.23 MJ of electricity a person-day (with solar pre-heated water); Ecobora, 8.8 kWh for 375 portions. 1.0 MJ is the middle of the firewood measurements. Was 3.0 MJ ("literature 2.4–3.8 MJ", no named source), briefly 0.5. Lotta's decision 2026-12-03. Details: `notes/matenergi-kallor.md` in the project folder. | Reasoned from source |
| Main meal share | 50% of the day each | Two main meals share the day equally | Reasoned |
| Light meal share | 50% | ECOCA 2025: a porridge breakfast took as much firewood as a lunch (11.2 kg against 10.1) | Source |
| Dish factors | ugali 1.09, beans 1.13, makande 1.15, rice 0.85, greens 0.41, stew 0.82, porridge 0.96, tea 0.83 | ECOCA 2025 p. 10, firewood per dish for about 427 people | Source |
| Dish factors without source | chapati 0.70, cassava and potatoes 0.50, eggs 0.30 | Estimates: less cooking time than the dishes above | Missing |
| Own dish compared with rice | 9.626 kg firewood for 427 people = 0.85 | ECOCA 2025 p. 10 | Source |
| Staff eating when left blank | 5% of students | Rough estimate | Reasoned |
| Attendance of day students | 85% | Typical attendance; the school can change it | Reasoned |
| School weeks without a calendar | 38 | Kenyan school year about 39 weeks less mid-term breaks | Reasoned |
| School calendar | terms and breaks | Kenya Ministry of Education and Tanzania MoEST calendars, see `docs/data-sources.md` | Source |

---

## Induction kitchen

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Hob power | 8 kW | Commercial stock-pot induction hobs are sold at 5–10 kW for pots up to about 100 L (56 cm) | Reasoned |
| Hobs | enough for the most demanding meal within its cooking window, at least 2, at least 2 per 200 diners | Same rule as the e-cookers, so they can be compared | Reasoned |
| Hob price | KES 125,000 | No quote | **Missing: quote needed** |
| Hob life | 10 years, replaced at 85% of the price | Commercial cooking equipment (ranges, stovetops) lasts 10–15 years (Kitchenall 2024, <https://www.kitchenall.com/blog/commercial-kitchen-restaurant-equipment-lifespan.html>). No source for induction hobs in Kenyan schools was found (MECS *Making the Switch* 2025 and *School eCook Transitions* 2025, ECOCA 2025 and eCAP 2023 have no lifetime, price or efficiency for institutional induction hobs). Was 6 years (no source). | Reasoned from source |
| Pot volume per person | 0.5 L | Magnificat School and Kibasila (Tanzania), pots in use | Source |
| New pots | 100 L | Biggest common size for one 8 kW hob | Reasoned |
| Cookware set | KES 200,000 per 400 diners, 15 years | No quote | **Missing: quote needed** |

---

## Solar PV, battery and inverter (the quick estimate on the results page)

The panels and battery are sized on the electricity: the day's heat divided by the appliance's
efficiency (85% induction, 92% e-cookers). Before December 2026 they were sized on the heat itself,
which made them about 15% too small.

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| PV installed | KES 200,000 per kW | Kenyan installers quote KES 120,000–130,000 per kW installed for commercial systems (<https://solar-company-kenya.pages.dev/commercial-solar-kenya>, June 2026). 200,000 plus 25% for wiring and installation is probably too high. | **Missing: probably high, quote needed** |
| LFP battery | KES 40,000 per kWh | KES 33,000–35,000 per kWh (<https://solar-company-kenya.pages.dev/solar-batteries-kenya>, June 2026) | Source (a little high) |
| Inverter | KES 40,000 per kW | KES 24,000–38,000 per kW (same site) | Source (at the top) |
| Wiring, mounting, installation | 25% of the equipment | Common rule of thumb for small commercial systems | Reasoned |
| PV losses | 20% (derate 0.80) | PVWatts default 14% system losses, inverter 96%, plus heat in a tropical climate | Reasoned from source |
| Inverter oversize | 10% | Headroom over the array | Reasoned |
| Maintenance | KES 5,000 per kW a year | About 2.5% of the installed price, as in NREL ATB | Reasoned from source |
| Replacement price, battery 60% | share of today's price | Not inflation: all costs are in today's money. Prices of the part fall: LFP battery packs fell by roughly 80% from 2013 to 2023 (BloombergNEF price surveys); 60% assumes a much slower fall over the next 15 years. Same in the app and in SAM. | Reasoned from source |
| Replacement price, inverter 80%, hob 85%, pots 80% | share of today's price | Electronics and steel fall more slowly than battery cells. From the app's first version; no source. | Reasoned |
| Fixed maintenance | KES 30,000 a year (full), 20,000 (with gas backup) | Battery checks and service visit; no source | Missing |
| Battery size | 60% of the day's electricity × coverage | Placeholder until the SAM simulation; SAM replaces it | Reasoned |
| Panel life | 30 years | Typical panel warranty is 25–30 years | Source |
| Battery life | 15 years, replaced at 60% of today's price | LFP is rated 4,000–6,000 cycles, about 11–16 years at one cycle a day; NREL ATB uses 15 years (<https://atb.nrel.gov/electricity/2024/residential_battery_storage>). In practice schools and clinics do not replace on schedule but run batteries until they fail, often with no money set aside (Devex 2019, <https://www.devex.com/news/solar-holds-promise-for-remote-health-facilities-but-key-gaps-remain-94773>; Uganda Auditor General 2016: replacement "was not catered for"). Those reports are about lead-acid (4–10 years); no field data for LFP at schools was found. So the useful life, not a recommended age. Lotta's decision 2026-12-03 (was 10). | Reasoned from source |
| Inverter life | 15 years, replaced at 80% | Warranty usually 5–10 years; in use often 10–15. Lotta's decision 2026-12-03 (was 10). | Reasoned |
| Ground area | 6 m² per kW with spacing | 250 W panel ≈ 1.6 m²; rows need space between them | Reasoned |

## SAM standard components (sam/ssf_sam.py)

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Panel | 250 W, SEK 1,200 (KES 15,150) | Thesis table 10 | Source |
| LFP battery | 15.36 kWh, 0.5C, down to 10%, SEK 35,000 (KES 441,800) | Thesis table 10 | Source |
| Hybrid inverter | 4 kW, KES 160,000 | Size from the thesis; price = KES 40,000 per kW above | Reasoned |
| SEK to KES | 12.6 | Exchange rate December 2026 | Source |
| Tilt | 10°, facing the equator | Near the equator a small tilt lets rain clean the panels | Reasoned |
| PV losses in SAM | 14% | PVWatts default | Source |
| DC/AC ratio | 1.2 | PVWatts default | Source |
| Weather | PVGIS typical year | EU Joint Research Centre, covers Africa | Source |

---

## SAM search and checks

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Imports not counted | below 1 Wh in an hour | SAM's battery model leaves imports of this size even with far too much solar and battery (tested: 0.01 kWh a year with 200 kW and 600 kWh against a 50 kWh day) | Reasoned |
| Oversize warning | 100% costs over 25% more upfront than 99% | Lotta's suggestion; the limit is a judgement and can be changed (`OVERSIZE_JUMP` in `sam/ssf_sam.py`) | Reasoned |
| Real years | 2005 to 2023, PVGIS hourly series on a horizontal plane | EU JRC PVGIS 5.3 | Source |
| Search limits | panels for 4 times the year's load, batteries for three days of load (Lotta's decision 2026-12-03) | Keeps the search finite; more than this is not a sensible cooking system | Reasoned |

## The school's other electricity use

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Diesel generator output | 3 kWh a litre | Manufacturers' fuel charts for 10–50 kW sets: about 0.33 L per kWh at half to three-quarter load (20 kW set: about 1.3 US gallons an hour at 15 kW) | Reasoned from source |
| Spread of a monthly bill | 20% all the time, 80% on school days 07–17 (and 18–22 where students board) | Rough school shape: fridges, security lights and routers run all the time; lights, computers and pumps in school hours | Reasoned |
| Appliance windows | day 07–17, evening 18–22, night 22–06, or all day every day | Plain school day | Reasoned |

## Scheffler dishes

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Dish cost, installation, kitchen changes, upkeep | KES 700,000, 70,000, 200,000; 15,000 + 60,000 a year | Thermofield | Source |
| Dish area, spacing | 16 m², 40 m² of ground per dish | Thermofield | Source |
| Dishes | 1 per 50 students, at least 2 | Thermofield: 4 dishes for 200 students | Source |
| Solar share | 55% (lunch + supper), 45% (three meals), 65% (lunch only) | Thermofield experience | Source |
| Least space | 50 m² | Confirmed by ISC | Source |
| Least sun | 4.5 kWh/m² a day | To be confirmed with ISC | Missing |
| Life | 30 years | Thermofield | Source |

---

## Fuel, CO2, money

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Energy in LPG, firewood, charcoal | 47.3, 15.6, 29.5 MJ/kg | IPCC 2006 Guidelines vol. 2 ch. 1 table 1.2 | Source |
| CO2 from LPG, firewood, charcoal, diesel | 2.98, 1.75, 3.30 kg/kg; 2.68 kg/L | IPCC 2006 table 1.4 | Source |
| Grid CO2 | Kenya 0.095, Tanzania 0.345 kg/kWh | Ember via Our World in Data | Source |
| Fuel prices when only the spend is given | see `notes/antaganden-kallor.md` | KNBS, EPRA, EWURA, newspapers | Source |
| Grid price | live, monthly | EPRA / GlobalPetrolPrices, see `docs/data-sources.md` | Source |
| Exchange rates | live, monthly | see `docs/data-sources.md` | Source |
| Horizon | 30 years | Panel life | Reasoned |
| Fuel prices rise | 5% a year | Roughly the Kenyan inflation rate | Reasoned |
| Discount rate | 8% (not used) | Totals are not discounted | Reasoned |
