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
| Charcoal stove | 25% | Between a metal jiko (about 20%, water boiling test) and the Kenya Ceramic Jiko (28–35%, average 34%, tests at the University of Nairobi and KIRDI; 27.9% at CREEC): GVEP/Clean Cooking Alliance (<https://cleancooking.org/wp-content/uploads/2021/07/437-1.pdf>). Lab tests overstate real kitchens. | Source |
| Electric (school's own electric cooking, for its heat) | 60% | Same as the hotplate above; schools that cook on electricity mostly use plates or boiling pans | Reasoned |

---

## Energy demand

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Heat per person and day when the school's fuel amounts are missing | 1.0 MJ (lunch + supper, dish factor 1.0) | Firewood measured in Kenyan school kitchens, converted to heat (19 MJ/kg, 15–25% stove efficiency, so ±50%): Nyambane 2016, 65 secondary schools in Trans-Nzoia, 0.52 kg a student-day, about 2.0 MJ; Adkins et al. 2010, primary schools in Siaya, 0.18 kg a student and lunch, about 0.5 MJ a meal, 1.0 MJ for two; WRI 2018, Jamhuri High School, about 0.8 MJ for three meals. Insulated electric cookers need much less: ECOCA 2025, 0.23 MJ of electricity a person-day (with solar pre-heated water); Ecobora, 8.8 kWh for 375 portions. 1.0 MJ is the middle of the firewood measurements. Was 3.0 MJ ("literature 2.4–3.8 MJ", no named source), briefly 0.5. Lotta's decision 2026-12-03. Details: `notes/matenergi-kallor.md` in the project folder. | Reasoned from source |
| Main meal share | 50% of the day each | Two main meals share the day equally | Reasoned |
| Light meal share | 50% | ECOCA 2025: a porridge breakfast took as much firewood as a lunch (11.2 kg against 10.1) | Source |
| Dish factors | ugali 1.09, beans 1.13, makande 1.15, rice 0.85, greens 0.41, stew 0.82, porridge 0.96, tea 0.83 | ECOCA 2025 p. 10, firewood per dish for about 427 people | Source |
| Potatoes, cassava, eggs | 0.74, 0.57, 0.45 | Electricity per person in Kenyan homes, against rice 1.5 MJ: potatoes 1.3, sweet potatoes/tubers 1.0 (cassava is in this group), boiled eggs 0.8. × 0.85 / 1.5. MECS 2023, *An In-depth Exploration of Cooking Entirely with Electricity in Kenya*, table 16 p.36 (<https://mecs.org.uk/wp-content/uploads/2023/05/An-In-depth-Exploration-of-Cooking-Entirely-with-Electricity-in-Kenya.pdf>). Beans in the same table give 1.13, as in the school test. Was 0.50, 0.50, 0.30. | Source |
| Chapati | 0.70 | No measurement found (MECS cooking diaries, eCookbook, eCAP checked). Estimate. | Missing |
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
| Hob price | KES 125,000 per 8 kW hob | No Kenyan price online: Sheffield Africa (Nairobi) sells 3.5–14 kW commercial induction on quote only. Abroad: Buffalo 5 kW GBP 213 (about KES 36,000, UK, without VAT); Luus 15 kW stock-pot boiler AUD 6,750 (about KES 570,000). 125,000 fits between them with freight, duty and VAT. Efficiency 85%: ENERGY STAR (<https://www.energystar.gov/about/2021_residential_induction_cooking_tops>). | **Reasoned: quote needed** |
| Hob life | 10 years, replaced at 85% of the price | Commercial cooking equipment (ranges, stovetops) lasts 10–15 years (Kitchenall 2024, <https://www.kitchenall.com/blog/commercial-kitchen-restaurant-equipment-lifespan.html>). No source for induction hobs in Kenyan schools was found (MECS *Making the Switch* 2025 and *School eCook Transitions* 2025, ECOCA 2025 and eCAP 2023 have no lifetime, price or efficiency for institutional induction hobs). Was 6 years (no source). | Reasoned from source |
| Pot volume per person | 0.5 L | Magnificat School and Kibasila (Tanzania), pots in use | Source |
| New pots | 100 L | Biggest common size for one 8 kW hob | Reasoned |
| Cookware set | KES 200,000 per 400 diners, 15 years | Induction needs magnetic steel; the aluminium sufurias in most schools do not work. Aluminium 100 L KES 16,000 in Nairobi (Bansi Suppliers, <https://bansisuppliers.co.ke/?p=25162>); a stainless 95 L induction pot USD 296 in the US (KaTom). Stainless with freight about 2.5–3 times aluminium, so 4–5 big pots per 400 diners cost KES 150,000–250,000. No Kenyan stainless price found. | **Reasoned: quote needed** |

---

## Solar PV, battery and inverter (the quick estimate on the results page)

The panels and battery are sized on the electricity: the day's heat divided by the appliance's
efficiency (85% induction, 92% e-cookers). Before December 2026 they were sized on the heat itself,
which made them about 15% too small.

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| PV panels | KES 60,600 per kW (+25% mounting and installation) | The standard panel below: 250 W for KES 15,150. Same as SAM. Was KES 200,000 (no source). Check: a whole grid-tied system of 10 kW costs from KES 1.2 million installed in Kenya (KES 120,000 per kW, panels and inverter; Solar Company Kenya, a comparison site, not an installer: <https://solar-company-kenya.pages.dev/solar-prices-kenya>); here panels and inverter come to about KES 104,000 per kW installed. | Source |
| LFP battery | KES 16,276 per kWh (+25%) | The standard battery below, same as SAM. Was 40,000. | Source |
| Inverter | KES 28,000 per kW (+25%) | The standard inverter below, same as SAM. Was 40,000. | Source |
| Wiring, mounting, installation | 25% of the equipment | Common rule of thumb for small commercial systems | Reasoned |
| PV losses | 20% (derate 0.80) | PVWatts default 14% system losses, inverter 96%, plus heat in a tropical climate | Reasoned from source |
| Inverter oversize | 10% | Headroom over the array | Reasoned |
| Upkeep | 1.5% of the installed price of panels, battery and inverter a year | GET.invest 2019, 50 kWp PV and battery at a Ugandan hospital: 1.5% a year for cleaning at least twice a year, technician visits, spares and insurance (<https://www.get-invest.eu/wp-content/uploads/2020/11/GETinvest-Market-Insights_UGA_Captive_CS-Hospital_2019.pdf>). NREL ATB 2024: about USD 19 per kW a year for commercial PV. Schools often skip it, and unfunded upkeep is the main reason solar at schools and clinics fails (World Bank/ESMAP 2010; SolarAid Malawi 2022: 21 of 24 clinics failed or underperformed). Same in the app and in SAM. Was KES 5,000 per kW plus a fixed KES 30,000 or 20,000 (no source). | Source |
| Replacement price, battery 60% | share of today's price | Not inflation: all costs are in today's money. A steady fall of about 3% a year (NREL ATB 2024, moderate: battery systems 36.5% cheaper 2022–2035) gives 0.97^15 = 63% after 15 years. Faster in the past: about 90% 2010–2023 (IEA 2024). A steady percentage, not a straight line, since a line would reach zero. Same in the app and in SAM. | Source |
| Replacement price, inverter 80%, hob 100%, pots 100% | share of today's price | Inverter prices have mostly stopped falling (EnergySage); about 1.5% a year gives 80% after 15 years. No price trend found for induction hobs or steel pots, so no fall (hob and pots were 85% and 80%, no source). | Reasoned from source |
| Panel degradation | 0.5% a year | SAM's PVWatts default; Jordan & Kurtz (NREL 2013): median 0.5%, mean 0.8% of 2,128 rates (<https://www.nrel.gov/docs/fy13osti/56690.pdf>). NREL PV Fleet 2024: 0.75% median, 0.88% in hot climates. Used in SAM's 30-year cost (energy from a mid-life run) and shown as the last year's coverage. | Source |
| Battery size | 60% of the day's electricity × coverage | Placeholder until the SAM simulation; SAM replaces it | Reasoned |
| Panel life | 30 years | Typical panel warranty is 25–30 years | Source |
| Battery life | 15 years, replaced at 60% of today's price | LFP is rated 4,000–6,000 cycles, about 11–16 years at one cycle a day; NREL ATB uses 15 years (<https://atb.nrel.gov/electricity/2024/residential_battery_storage>). In practice schools and clinics do not replace on schedule but run batteries until they fail, often with no money set aside (Devex 2019, <https://www.devex.com/news/solar-holds-promise-for-remote-health-facilities-but-key-gaps-remain-94773>; Uganda Auditor General 2016: replacement "was not catered for"). Those reports are about lead-acid (4–10 years); no field data for LFP at schools was found. So the useful life, not a recommended age. Lotta's decision 2026-12-03 (was 10). | Reasoned from source |
| Inverter life | 15 years, replaced at 80% | Warranty usually 5–10 years; in use often 10–15. Lotta's decision 2026-12-03 (was 10). | Reasoned |
| Ground area | 6 m² per kW with spacing | 250 W panel ≈ 1.6 m²; rows need space between them | Reasoned |

## SAM standard components (sam/ssf_sam.py)

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Panel | 250 W, SEK 1,200 (KES 15,150) | Thesis table 10 | Source |
| LFP battery | 15.36 kWh, 0.5C, down to 10%, KES 250,000 | Size from the thesis (table 2). Price in Kenyan shops 2026: Betech Solarmax 15.36 kWh KES 250,000 (<https://www.betech.co.ke/solarmax-15-36kwh-lithium-battery-51-2v-300ah-lifepo>), SolarShop Felicity 15 kWh KES 253,000. The thesis paid SEK 35,000 (KES 441,800) in Burkina Faso. | Source |
| Hybrid inverter | 5 kW, KES 140,000 | Kenyan shops 2026 with VAT: Deye 5 kW KES 133,500 (Kenya Tech Store), Growatt SPF 5000 ES KES 149,640 (TDK). 5 kW is the common size in Kenya; the thesis used 4 kW without a price. | Source |
| SEK to KES | 12.6 | Exchange rate December 2026 | Source |
| Tilt | 10°, facing the equator | Near the equator a small tilt lets rain clean the panels | Reasoned |
| PV losses in SAM | 14%, with the 2% for dust replaced by 2, 4 or 8% (cleaned weekly, monthly, rarely; blank = monthly) | PVWatts default. Dust: at least 3–4% even with cleaning (Ilse et al. 2019, Joule, <https://elib.dlr.de/129424/1/Joule-ils.pdf>); about 13% after 90 days without cleaning in Mombasa (Technical University of Mombasa 2025, estimated from photos). | Source |
| New panels' mounting, tilt, direction | roof, 10°, towards the equator unless the school says | Advanced questions; on a roof panels run hotter (SAM roof mount) | Reasoned |
| DC/AC ratio | 1.2 | PVWatts default | Source |
| Weather | PVGIS typical year | EU Joint Research Centre, covers Africa | Source |

---

## SAM search and checks

| Value | Number | Source or reasoning | Status |
|---|---|---|---|
| Imports not counted | below 1 Wh in an hour | SAM's battery model leaves imports of this size even with far too much solar and battery (tested: 0.01 kWh a year with 200 kW and 600 kWh against a 50 kWh day) | Reasoned |
| Oversize warning | 100% costs over 15% more upfront than 99% | 64 test schools (150-1,500 students, day/boarding/mixed, 1-3 meals, induction and e-cookers, Nairobi PVGIS weather): 100% cost 16-29% more than 99% in every case, and none reached 100% in all real years 2005-2023 (worst years 98.2-99.2%). Limit = one point under the lowest jump (Lotta's rule, 2026-12-03). `OVERSIZE_JUMP` in `sam/ssf_sam.py`. Other places in Kenya not tested (no PVGIS data in the cloud). | Reasoned from test runs |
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
| Least sun | 4.5 kWh/m² a day (annual average); below it only the Scheffler dish is removed | A concentrator uses only direct sun; concentrating solar usually needs about 5.5 kWh/m² a day of direct sun (DNI ≥ 2,000 kWh/m² a year; Lovegrove & Stein 2012). Panels need no limit: Germany has about 3 (World Bank 2020, Global Photovoltaic Power Potential). No county in the app is below 4.5 (lowest: Kagera 5.05). Better tested on DNI; to confirm with ISC. | Reasoned from source |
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
