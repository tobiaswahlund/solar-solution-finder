# Solar Cooking Solution Finder

## Decision Tree & Assessment Flow — v0.6.1 | April 2026

---

# PART A — USER INPUTS

## Input 1 — Location

| Field | Required | Purpose |
|-------|----------|---------|
| School name | Optional | Report ID |
| Country | **Required** | Currency, vendors |
| Coordinates | Optional | Fills in country and region / county; live NASA GHI for the point |
| Region / County | **Required** | Official Kenya county (47) or Tanzania region (31); built-in NASA GHI |

## Input 2 — Headcount

| Field | Required | Default |
|-------|----------|---------|
| Students | **Required** | — |
| Attendance | Optional | 100% boarding, 85% day / day students in mixed |
| Staff | Optional | 5% of students |
| School type | **Required** | Sets attendance + days/week (7 boarding, 5 day) |
| % of students boarding | Mixed only | 50% |

Auto-set: Boarding → 100%, 7d. Day → 85%, 5d. Mixed → 50% boarding, day students 85%, 7d (day students 5d).

## Input 3 — Meals

| Field | Required |
|-------|----------|
| Meals served | **Required** (multi-select) |
| Days per week | Default from school type |
| School weeks/year | Default 38 |

## Input 4 — Menu

| Field | Required |
|-------|----------|
| Dishes at main meals (lunch, dinner) | **Required** (min 1) when a main meal is served |
| Dishes at light meals (breakfast, teas) | **Required** (min 1) when a light meal is served |
| How often each dish is served | Times per week or % of meals; must add up exactly to the group's meals a week (or 100%). Continue shows a warning otherwise |

Energy multipliers (⚠️ placeholders):

| High | Medium | Low |
|------|--------|-----|
| Ugali 1.30 | Stew 0.90 | Greens 0.50 |
| Beans 1.30 | Rice 0.85 | Porridge 0.40 |
| Makande 1.25 | Chapati 0.70 | Eggs 0.30 |
| | Cassava 0.50 | Tea 0.25 |

## Input 5 — Site & Electrical Needs

| Field | Required | Notes |
|-------|----------|-------|
| Outdoor space | **Required** | Number in m², with "Help me estimate the area" |
| Any shade? | **Required** | Yes → unshaded area (m²) required; only that area counts. Under 50 m² → Scheffler knockout; less than the dishes need → conditional |

Unmet electrical needs (energy priority note) = no solar and either no grid or 4+ days a month without power.

## Input 6 — Current electricity availability

| Field | Required | Notes |
|-------|----------|-------|
| Connected to the grid | **Required** | Yes → days a month without power (optional), price per kWh (sourced default, editable) |
| Solar installed | **Required** | Yes → installed capacity kWp (required); panels, panel area, free roof area (optional) |
| Battery storage | **Required** | Yes → capacity kWh (required); type and notes (optional) |

Solar and battery details are stored and shown, but do not yet change the sizing.

## Input 7 — Fuel & Costs

| Field | Required | Notes |
|-------|----------|-------|
| Fuel types | **Required** | Multi-select: LPG, Firewood, Charcoal, Electric |
| LPG cylinders/mo | Optional | Auto-estimates monthly cost (KES 2,500/cylinder Kenya) |
| Biomass kg/mo | Optional | |
| Monthly cooking fuel | **Required** | Currency-formatted, cooking only |
| Pot material | **Required** | Aluminium → cookware cost for PV |

---

# PART B — KNOCKOUTS

1. Annual average GHI < 4.5 kWh/m²/day → all solar eliminated
2. Space < 50m² OR shading "no" → Scheffler removed. "Partial" → conditional.

---

# PART C — CALCULATIONS

## C0 — Currency
Kenya: ×1.0. Tanzania: ×17.1 (KES→TZS via USD).

## C1 — Energy Demand
```
Diners/day = (students + staff) × (boarding share + day share × attendance)
Annual meals = (boarders × days/week + day eaters × day-student days) × weeks × meals
Daily energy (MJ) = diners × 3.0 × meal_scale × food_multiplier
```

## C2 — Scheffler
```
Dishes = ceil(diners / 50), min 2. Lunch+supper only.
Solar fraction: 55% (L+S), 45% (B+L+S), 65% (L only)
```

## C3 — Solar PV + induction (one option, chosen coverage c)
```
c = 100%: PV = ceil(daily_kWh / (least sunny month GHI × 0.80)), no LPG
c < 100%: PV = ceil(c × daily_kWh / (annual GHI × 0.80)), LPG for the rest
Battery = ceil(c × daily_kWh × 0.6). Solar fraction = c
```
Coverage buttons on the results page: Full, 95, 90 (default), 85%, custom.

## C5 — Economics
```
Savings = fuel × solar_fraction - OPEX
Payback = upfront_cost (local) ÷ savings (local)
Baseline TCO = 30yr with 5%/yr fuel inflation
```

## C6 — CO2
- LPG: kg estimated from cylinders or from cost (KES 192/kg Kenya, TZS 2,500/kg Tanzania)
- Biomass: 1.83 kg CO₂/kg. Electric: 0.4 kg CO₂/kWh. Mixed: 50/50.

## C7 — Opportunity Cost
Only when Scheffler eligible: PV budget minus Scheffler cost = alternative PV for electricity.

---

# PART D — OUTPUTS

All fully translated (EN + SW). Mobile-responsive. Pre-compiled JSX for phone compatibility.

1. **Header** — school name, diners, meals/year, GHI
2. **Baseline** — monthly fuel cost, fuel cost/meal, CO₂/year
3. **Recommendation** — template paragraph. If no option pays back within 30 years: keep the current fuel; CO₂ and grants mentioned separately, with the least costly option if funded
4. **"What to do next"** — vendor tap-to-call, "share with your bursar"
5. **Comparison** — stacked cards (mobile) or table (desktop)
6. **Energy priority** — condensed note + expandable details (unmet electrical needs only)
7. **Solution details** — collapsible: technical specs, induction notice, cooking tips
8. **Schedule** — collapsible: solar/backup per meal
9. **Caveats** — full EN/SW
10. **Vendors** — Thermofield (expanding)
11. **Export** — Copy Summary, Share via WhatsApp, New Assessment

---

# PART E — ASSUMPTIONS

See `assumptions-register-v3-16apr2026.md` for full register.

Key blockers: MJ/meal multipliers (🔴), PV vendor quotes (🔴), Swahili review (🟡).

---

*v0.6.1 — April 2026. LPG pricing update (KES 2,500/13kg), parabolic under investigation.*
