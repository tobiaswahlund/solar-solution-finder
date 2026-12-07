# What goes into the SAM simulation

Every input the SAM program (`ssf_sam.py`) uses.
- **SAM default** is the value PySAM 7.1 starts from: `Pvwattsv8` "PVWattsBatteryCommercial" and `Battery` "StandaloneBatteryResidential".
- **From the school** names the question that sets the input. Questions marked *advanced* are optional and only asked in advanced mode.
- Sources for the numbers are in `docs/sources.md`.

## Weather and place

| Input | SAM name | Value used | SAM default | From the school |
|---|---|---|---|---|
| Place | `lat`, `lon` | School's coordinates, else the middle of its county | none | Coordinates or county |
| Time zone | `tz` | +3 (East Africa) | none | No |
| Hourly sun, temperature, wind | `solar_resource_data` | PVGIS typical year (SARAH3), for the 100% check also every real year 2005–2023 | none | No (from the place) |
| Without internet | | The county's monthly averages spread over a clear-sky day. Too optimistic for 100%. | | No |

## Electricity used

| Input | SAM name | Value used | From the school |
|---|---|---|---|
| Cooking, kW each hour | `load` | Made from meals, meal times, dishes, attendance and the school calendar (`src/engine/hourly.js`) | Meals, times, dishes, students, school type |
| Other electricity, kW each hour | added to `load` | A file of 8,760 or 24 hourly values, or an estimate from bills, diesel or a list of appliances | *advanced*: other electricity use |
| Peak power the inverters must carry | | Hob power, or every e-cooker element on at once (9 kW a pot) | Cooking appliance |

## Solar panels (PVWatts)

| Input | SAM name | Value used | SAM default | From the school |
|---|---|---|---|---|
| Size | `system_capacity` | Searched: whole 250 W panels | 540 kW | No |
| Tilt, new panels | `tilt` | 10° unless given | 20° | *advanced*: tilt of the roof or frame |
| Direction, new panels | `azimuth` | Towards the equator (0° south of it, 180° north of it) unless given | 180° | *advanced*: which way it faces |
| Mounting | `array_type` | Roof (1) unless the school says ground frame (0); panels on a roof run hotter | 1 (roof) | *advanced*: roof or ground |
| Module type | `module_type` | Standard (0) | 0 | No |
| DC to AC ratio | `dc_ac_ratio` | 1.2 | 1.15 | No |
| Inverter efficiency | `inv_eff` | 96% | 96% | No |
| Ground cover ratio | `gcr` | 0.3 | 0.3 | No |
| Losses | `losses` | 14% (SAM's default, which holds 2% for dust), with the dust part replaced by 2, 4 or 8% for weekly, monthly or rare cleaning. 16% when blank. | 14.08% | *advanced*: how often the panels are cleaned |
| Ageing | (lifetime mode, not used) | 0.5% less a year: the 30-year cost takes its grid or gas energy from a mid-life run, and the card shows the last year's coverage | 0.5%/yr in SAM's lifetime mode | No |
| Existing panels | own `tilt`, `azimuth`, `array_type` | kW, tilt, direction and mounting as the school gave them | | Electricity page |

## Battery

| Input | SAM name | Value used | SAM default | From the school |
|---|---|---|---|---|
| Chemistry | `batt_chem` | Lithium-ion (1) | 1 | No |
| Size | `batt_computed_bank_capacity` | Searched: whole 15.36 kWh LFP batteries, plus the school's own | | Existing battery kWh |
| Power | `batt_power_*_max` | 0.5 C (7.7 kW a battery), at most the inverters' power | | Existing battery power |
| Lowest charge | `batt_minimum_SOC` | 10% unless the school gave its own | 15% | Existing battery: lowest charge level |
| Highest charge | `batt_maximum_SOC` | 100% | 95% | No |
| Starting charge | `batt_initial_SOC` | 50% | 50% | No |
| Charging | dispatch choice 5 | Self-consumption: only from surplus solar, never from the grid | | No |
| Battery voltage | `BatteryTools.battery_model_sizing` | 48 V bank | | No |
| Converter efficiencies | `batt_ac_dc_efficiency` etc. | SAM's defaults: 96%, 96%, 99% | 96, 96, 99 | No |

## Money

| Input | Value used | From the school |
|---|---|---|
| Panel | 250 W, KES 15,150 | No |
| Battery | 15.36 kWh, KES 250,000 | No |
| Inverter | 5 kW hybrid, KES 140,000 | No |
| Mounting, wiring, transport, commissioning | +25% of the equipment | No |
| Upkeep | 1.5% of the installed price a year | No |
| Battery and inverter life | 15 years, replaced at 60% and 80% of today's price | No |
| Years compared | 30 | No |
| Grid price and fixed charge | The school's own, else the country's default | Electricity page |
| Selling surplus | Net metering when the school says so | Electricity page |
| Off the grid | The shortfall is cooked with gas, priced per kWh of heat | Fuel answers |

## Not used yet

These exist in SAM but are left at their defaults or not used. They would matter for a detailed design, less for a first sizing.
- **Shading:** `shading_*`. The school's shading answer only sets the free space.
- **Snow loss and bifacial panels:** not relevant.
- **Battery capacity fade:** `batt_life_model`. The battery is replaced at 15 years instead.
- **Grid outages:** grid outage hours could be added if schools know them.
- **Discounting:** the totals are in today's money and not discounted.
