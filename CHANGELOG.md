# Changelog

## v0.6.2-dev (change list, December 2026)

### Results that change (please review)
- **Solar data from NASA.** The old hand-typed sunshine table (no source) is replaced by NASA POWER, 15-year monthly means 2011–2025. Example: Nairobi 5.5 → 5.78 kWh/m²/day annual, 4.64 in the least sunny month (July).
- **One solar PV option with a chosen coverage** replaces "PV + Battery" and "PV + LPG". Buttons on the results page: Full coverage (PV + battery, no gas, sized for the least sunny month), 95, 90 (default), 85% or a custom number (PV + battery + LPG for the rest, sized on the annual average). Solar share = the chosen coverage. Battery = coverage × 60% of daily energy, until SAM simulation decides autonomy.
- **When no option pays back within 30 years** the recommendation says that keeping the current fuel is the most economical choice, and mentions the CO₂ cut and possible grants separately, with the least costly option if funded.
- **Mixed schools:** new field "% of students boarding" (default 50%). Boarders eat every serving day at 100%; day students at the attendance rate on weekdays. Mixed default attendance for day students is now 85% (was 90% for everyone) and days/week 7 (was 6).

### Prices with sources, SAM checks (thirteenth round)
- **Solar prices from sources, the same in the quick estimate and SAM.** Panels KES 60,600 per kW (the study's 250 W panel; was 200,000 without a source), LFP battery KES 250,000 for 15.36 kWh and a 5 kW hybrid inverter KES 140,000 (Kenyan shops 2026; were KES 441,800 and a 4 kW unit at KES 160,000). The reference school's solar with induction (90%) goes from KES 18.9 to 8.0 million upfront and pays back in 7 years instead of 19.
- **Upkeep:** 1.5% of the installed price a year in both (GET.invest 2019), instead of KES 5,000 per kW plus a fixed 30,000 or 20,000 without a source.
- **Replacements:** induction hobs and pots at today's price (were 85% and 80%); no price fall was found for them.
- **Dishes:** potatoes 0.74, cassava 0.57 and eggs 0.45 (were 0.50, 0.50, 0.30), from MECS 2023 table 16. Chapati 0.70 is still an estimate.
- **Low sun removes only the Scheffler dish**, not the solar panels.
- **SAM: 100% is flagged when it costs over 15% more than 99%** (was 25%). In 64 test schools 100% always cost 16-29% more and never reached 100% in every real year.
- **SAM: battery limit for day schools.** Three days of battery are now three days the school cooks, not three days of the year's average; 100% could not be reached for most day schools before.
- **SAM: panels age 0.5% a year.** The 30-year cost includes it and the card shows the coverage in year 30.
- **SAM: new panels (advanced).** Roof or ground frame, direction, tilt and how often they are cleaned (dust: 2, 4 or 8% a year). Without answers: roof, 10° towards the equator, cleaned monthly.
- **`sam/INPUTS.md`** lists every SAM input with SAM's default and the question that sets it.

### Lifetimes (twelfth round, Lotta's decisions)
- **Battery and inverter 15 years** (were 10), **induction hob 10 years** (was 6). Panels 30, induction pots 15, e-cookers 10 and Scheffler 30 are unchanged. Sources and reasoning in `docs/sources.md`.
- **SAM uses the same replacement prices as the app**: a battery at 60% and an inverter at 80% of today's price (it used 100%). The share is below 100% because prices fall, not because of inflation.

### SAM: 99% against 100%, real years, the school's other electricity (eleventh round)
- **Tiny grid purchases fixed.** SAM's battery model left imports of well under 1 Wh in some hours even with far more panels and batteries than needed (rounding in its charge steps), so 100% could never be reached exactly. Hourly imports below 1 Wh are no longer counted. The search is also bounded (panels for 4 times the year's load, three days of battery), so it always ends; a target beyond that is shown as not reached.
- **99% next to 100%.** SAM now also sizes 99%. When 100% costs more than 25% more upfront than 99%, the card says so: the last percent buys a lot of equipment for a few bad days, and 99% with the grid or gas for those days is probably the better choice.
- **100% against real years.** SAM sizes on PVGIS's typical year. The 100% system is then simulated with every real year 2005 to 2023 (PVGIS hourly series), the worst year is named with its coverage, and the cheapest system for 100% even in that year is shown with how much more it costs. Without internet the card says the check was not made.
- **The school's other electricity use** (advanced, on the electricity page when the school has grid, solar or a generator): upload a file of hourly kW (8,760 hours, or 24 hours of a school day), or estimate it from the monthly grid kWh and the generator diesel (3 kWh a litre; 20% all the time, the rest in school hours), or from a list of appliances (number, watts, hours a day, when). SAM adds it to the cooking load and sizes for both.

### Built-in e-cookers and sources (tenth round)
- **Third solution: solar PV with built-in e-cookers** (electric pots with the element in the insulated pot, Ecobora). Shown next to the induction option at every chosen coverage, with its own name, description, tips and an info box. The pots are the cookware, so no new pots are bought.
- **E-cooker numbers:** 92% efficiency (MECS 2023: a built-in element uses 77% of a hotplate's electricity for the same dishes, induction 83%; 0.85 × 83 / 77). 0.8 L of pot per person (Ecobora's advice of 300 L for 375 portions). 200 L pots, plus one 100 L pot when 100 L or less is left over, and more pots when the most demanding meal cannot be cooked in its window at the average 4.4 kW a pot (49% of 9 kW). Prices from the Ecobora invoice of 9 April 2026: 200 L USD 3,713.10 and 100 L USD 3,276.40, plus 16% VAT; freight and export fees left out; installation free. Life 10 years.
- **Hourly load and SAM:** the kitchen card shows the e-cooker kitchen and its year of electricity. The SAM card has a choice "Cooking with: Induction hobs / Built-in e-cookers"; for e-cookers the page sends their load and every element on (9 kW a pot) as the peak the inverters must carry.
- **Results that change:** the panels and battery of the quick estimate are now sized on the electricity (heat ÷ efficiency), not on the heat: about 18% more for induction. The induction cost now counts the hobs the kitchen sizing needs (reference school 17 instead of 6), the same rule as the e-cookers, so the two can be compared. The induction option is now named "Solar PV 90% + induction + LPG".
- **Heat per person without fuel amounts: 1.0 MJ instead of 3.0 MJ** (Lotta's decision). Firewood measured in Kenyan school kitchens gives 0.8–2.0 MJ for lunch and supper (Nyambane 2016, Adkins et al. 2010, WRI 2018); 1.0 MJ is the middle. The 3.0 MJ had no named source. Schools without their own fuel amounts get a third of the energy (reference school 1,875 to 625 MJ a day).
- **Sources:** `docs/sources.md` lists every hard-coded or assumed number with its source or reasoning and marks the ones that still need a quote or a decision (heat per person without fuel amounts, induction hob and cookware prices, PV price per kW).

### SAM on your own computer (ninth round)
- **SAM simulation card on the results page.** With `sam/start-sam-server.bat` running, "Run SAM simulation" sends the hourly cooking load, the school's place, its current panels, inverter and battery, the grid price (or gas off the grid) and the standard components to SAM's engine (PySAM) on the same computer. It shows what induction cooking would cost a month with today's system, and the cheapest number of new panels, batteries and inverters for 100, 95, 90, 80 and 70% solar, with upfront and 30-year cost. "Save SAM input" saves the same data as a file for `py sam/ssf_sam.py`.
- **Standard components** from the Yennenga study: 250 W panel SEK 1,200, 15.36 kWh LFP battery SEK 35,000, 4 kW hybrid inverter (KES 40,000 per kW). Weather: PVGIS typical year for the school's coordinates or the middle of its county.
- **Search:** for each number of batteries, the fewest panels that reach the target (binary search on SAM runs); the lowest 30-year cost wins. See `sam/README.md`.

### Energy per dish from a source (eighth round)
- **Dish factors from a school cooking test.** The energy factors per dish now come from firewood measured per dish in a Kenyan school kitchen (ECOCA East Africa / MECS 2025): beans 1.13, ugali 1.09, makande 1.15, porridge 0.96, rice 0.85, tea 0.83, stew 0.82, greens 0.41. Before (no source): ugali and beans 1.30, porridge 0.40, tea 0.25.
- **Breakfast and teas weigh like a main meal.** They used to be 10% of the baseline each; now 50%, like lunch and supper, and the dish decides. In the test a porridge breakfast took as much firewood as a lunch.
- Results that change: a school without its own fuel amounts that serves breakfast gets more energy a day (reference school 1,518 to 1,875 MJ). Breakfast in a short window can now need the most induction hobs (reference school 14 to 17). Schools that enter their own fuel amounts keep the same total; only the share between meals moves.

- **Dishes by kind of meal.** The main-meal list shows only lunch and supper dishes (ugali, beans, makande, rice, greens, stew, cassava, potatoes) and the light-meal list only breakfast and tea dishes (porridge, tea, bread, eggs, cassava). A dish saved on the wrong list is dropped.
- **Your own dish.** "Add your own dish" under each list. Give a name and either an energy factor (the other dishes' factors are shown for comparison) or the fuel it takes: kg of firewood, charcoal or gas, or kWh, each time it is cooked or a week. A weekly amount is shared over the times a week the dish is served. Fuel is compared with rice in the same cooking test (9.6 kg firewood for 427 people = 0.85); other fuels count as firewood with the same useful heat.
- **Battery details for SAM** replace the free text "Other information about the system", which could not be used in the calculation: bank voltage, inverter or charger power (kW), lowest charge level allowed (%), DC or AC connection, and year installed. All optional; the results page lists them next to the hourly file for SAM.
- **Solar and grid details for SAM.** "Number of panels" and "Area the panels cover" (not used by any calculation) are replaced by inverter power (kW AC), type of panels, roof or ground mounting, direction, tilt and year installed. The grid question adds the fixed monthly charge and whether surplus solar can be sold (net metering). All optional and listed on the results page with the battery.

### New (seventh round)
- **Quick or advanced.** The welcome page offers two ways through. Quick asks only the main questions (country and county, number of students, school type, meals, space, grid connection, fuels and monthly fuel spend) and skips the menu page. Advanced asks everything: the quick questions are required, all others are optional. A link on every question page switches between the two and keeps the answers, and the results page of a quick assessment has a button to answer more questions.
- **Backup values for every blank answer.** The school's own answers are always used; a blank answer gets a typical value, and the results page lists each one under "Typical values used":
  - fuel amounts from the spend and a typical price per kg (Kenya: gas KES 263, firewood KES 5, charcoal KES 30; Tanzania: gas TZS 3,900, firewood TZS 100, charcoal TZS 900);
  - Tanzania grid price TZS 236/kWh (TANESCO business price with taxes, June 2025);
  - diesel litres from the generator spend (KES 227.76, TZS 4,086 a litre);
  - the usual menu (ugali, beans and rice; porridge and tea), usual cooking times, full sun on the space, no solar, battery or generator, no pots that work on induction, staff 5% of students, the national calendar.
  - Fuel amounts estimated from prices are used for CO2 only: the heat per person stays at 3.0 MJ until the school enters its own amounts.
- Tanzanian cylinder sizes 15 and 38 kg added; the usual size is 13 kg in Kenya and 15 kg in Tanzania.
- Shade, solar, battery and generator questions, gas cylinders, kg of wood and charcoal, and the menu are no longer required.

### New (sixth round)
- **National school calendars.** School weeks left blank now follow the 2026 term dates: Kenya 235 days in session (33.6 weeks), Tanzania 272 days (38.9 weeks), mid-term breaks excluded. Boarders eat every day in session, day students on weekdays. A typed number of weeks still works as before.
- **Pot list** replaces the single "pots made of" question: size, number and material for each kind of pot (magnetic stainless steel, cast iron and enamelled steel work on induction).
- **Induction kitchen sizing** on the results page: one meal needs 0.5 litres of pot per person; the shortfall is counted in 100-litre pots. The most demanding meal (all weekday diners, the most energy-hungry dish of that kind of meal) must be cooked within its cooking window on 8 kW hobs at 85% efficiency, which gives the number of hobs. Every hob needs a pot. The PV equipment cost is not changed yet.
- **Hourly load for SAM:** a year of 8,760 hourly values (kW, from 1 January 00:00) built from the calendar, school type, meal times and a random menu that follows the dish frequencies (same answers give the same file). Each meal is cooked at full hob power and finishes at the end of its cooking window. Downloads: the SAM file and a meal plan CSV to check it.
- **Heat per person from the school's own fuel.** When every selected fuel has an amount (gas cylinders, kg of firewood and charcoal, electricity spend), the heat that reaches the pots is fuel energy × stove efficiency (gas 50%, firewood 15%, charcoal 25%, electric 60%; calorific values from IPCC 2006). Divided by person-days, this replaces the 3.0 MJ standard value in the hobs, pots, hourly file and PV size. The results page says which basis was used.
- **Outage duration** (hours, optional) next to days without power, with the national averages for comparison.

### New (fifth round)
- **No guessed prices.** The program no longer suggests an LPG cylinder price, a firewood or charcoal price, or a grid price for Tanzania. The school enters them. In Tanzania the grid price is required when the school is on the grid.
- **CO₂ from amounts only:** LPG cylinders (size 6, 13 or 50 kg), kg of firewood and kg of charcoal are required for each selected fuel. Electric cooking uses the spend on electricity divided by the grid price. A fuel without an amount is named under the CO₂ figure.
- **Price per cylinder shown** under the cylinder count ("= KES 2,500 per cylinder") so a typing mistake is easy to spot. The LPG spend is no longer filled in from the cylinder count.
- **Grid CO₂ per country from Ember** (via Our World in Data, read 2 Dec 2026): Kenya 0.095 kg/kWh (2025), Tanzania 0.345 kg/kWh (2024). Was 0.4 for both.
- **Diesel generator question** on the electricity step: monthly diesel spend (required) and litres (optional, with price per litre shown). The results show the spend and, with litres, the CO₂ (2.68 kg/litre, IPCC 2006). Not part of the cooking CO₂.
- **Several PV coverages at once:** the coverage buttons toggle, and each level that is on gets its own row in the comparison.
- The note on unmet electricity needs is shown only with the results, not on the electricity step. Long dashes removed from the texts.

### New (fourth round)
- **Shade as an area:** "Is any of this space shaded?" yes/no; if yes, the unshaded area in m² is asked and only that area is used. Scheffler is no longer flagged conditional for "partial shade", only when the unshaded area is smaller than the dishes need. The PV option shows a note when its panels need more ground than the unshaded space plus the free roof area entered.
- **New step 6 "Current electricity availability"** (7 steps in total) with three boxes: grid (days without power, price), solar (installed capacity in kWp required; panels, panel area and free roof area optional) and battery storage (capacity in kWh required; type and notes optional).
- **Currency choice:** KES, TZS, USD, EUR or SEK on the electricity step, the fuel step and the results page. Default is the country's currency; typed amounts are converted when the currency changes.
- **Spend per fuel:** each selected fuel has an optional monthly spend; they add up to the total, which can be overridden ("Use the sum" goes back). The spend per fuel decides each fuel's CO₂. Firewood and charcoal have separate kg fields.
- **Monthly data update:** `scripts/update-live-data.mjs`, run by `.github/workflows/update-live-data.yml` on the 22nd of each month, updates exchange rates (open.er-api.com) and Kenya's grid price (SC3 base + EPRA pass-through charges via Stimatracker) in `src/data/live-data.js` and rebuilds `index.html`. Values outside plausible ranges are rejected, the last good value is kept and a GitHub issue is opened. The price note shows the source, a link and the date, and "may be outdated" after 45 days.

### Results that change (fourth round)
- **CO₂ factors from IPCC 2006** (Vol. 2 ch. 1, Tables 1.2 and 1.4): firewood 1.83 → 1.75 kg CO₂/kg, charcoal 1.83 → 3.30 kg CO₂/kg, LPG unchanged 2.98.
- **Exchange rates updated:** 155 → 130 KES/USD and 2,650 → 2,684 TZS/USD. Tanzania's equipment costs (priced in KES) go up by about 19% in TZS.
- Charcoal has its own price for estimating kg from spend: KES 40 / TZS 800 per kg (rough estimate; firewood stays KES 15 / TZS 250).

### New (third round)
- **Outdoor space is a number (m²)** instead of four ranges. "Help me estimate the area" lists a classroom (~56 m²), volleyball court (162), basketball court (420), football pitch (~7,000) and how to pace it out. The old "half a football pitch (100–300 m²)" label was wrong and is gone.
- **Electricity questions replace "How well served…":** connected to the grid (yes/no), and if yes, days per month without power and the price per kWh; solar installed (yes/no) with optional kW. The price is filled in with the national average (Kenya ≈ 28 KES/kWh, Tanzania ≈ 345 TZS/kWh) and can be changed. No grid and no solar, or 4+ days a month without power and no solar, counts as unmet electrical needs. The entered price is used for the CO₂ of electric cooking.
- **Main meals and light meals have separate dish lists.** Lunch and dinner have one list, breakfast and tea breaks another, each with its own counts. Energy = main meals × 50% × main-dish factor + light meals × 10% × light-dish factor, so tea no longer lowers the factor of lunch and dinner.
- **Dish counts must add up exactly** to the meals a week of that kind (e.g. 14 main meals in a boarding school with lunch and dinner). Choosing dishes starts from an even split; Continue shows a warning while the numbers don't match. The counts can also be entered as a share of meals (%), which must add up to 100.

### Results that change (third round)
- Reference school (400 students, boarding, three meals, ugali/beans/rice): daily energy 1,594 → 1,602 MJ, because the main-dish factor is now weighted 5/5/4 of 14 and breakfast uses its own factor (1.0 when no light dish is chosen).
- Electric cooking CO₂ uses 28 KES (was 25) or 345 TZS (was 400) per kWh unless the school enters its own price.

### New (second round)
- **Cooking times per meal:** each meal has a start and a ready time (12-hour clock, am/pm) next to its checkbox. A meal counts as solar when at least half its cooking time falls between 9 am and 4 pm; the cooking schedule on the results page follows these times.
- **"Days per week" question removed:** boarding schools serve 7 days, day schools 5, mixed schools 7 for boarders and 5 for day students. Explained under School type.
- **How often each dish is cooked:** with two or more dishes, a box lists them with −/+ buttons for times per week (default: every serving day). The food energy factor is weighted by these numbers instead of a plain average.
- "diners/day" is now "people eating per day".

### New
- Official counties (Kenya, 47) and regions (Tanzania, 31) from geoBoundaries; the field is now "Region / County".
- "Or school coordinates" field and "Use my location" button: country and region/county are filled in automatically, and live NASA data is fetched for the exact point (built-in values when offline).
- Irradiation shown as annual average plus the least sunny month, with source and years.
- "Attendance (%)" field under the number of students; the diner count shows the attendance, e.g. "357 diners/day (85% attendance)".
- Vendors are listed only for solutions still in the results (Thermofield only when Scheffler is shown).
- Column "Fuel cost/meal" renamed "Total cost/meal" (it includes equipment, maintenance and backup fuel).
- Data sources and rebuild steps: `docs/data-sources.md`.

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
