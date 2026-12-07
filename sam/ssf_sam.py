"""SAM simulation of a school's electricity for induction cooking.

Runs NREL's System Advisor Model engine (PySAM) on this computer:
  * PVWatts for the solar panels (existing and new),
  * SAM's battery model, behind the meter, charged only from solar,
  * the hourly cooking load made by the Solar Solution Finder (8,760 hours, kW).

It simulates the school's current system, then searches for the cheapest number of standard
panels, batteries and inverters for each coverage target (share of the cooking electricity
that solar and batteries supply over a year).

Used by server.py (the web page calls it) or from the command line:
    py ssf_sam.py payload.json            (payload saved with "Download SAM input")
"""

import json
import math
import os
import sys
import time
import urllib.request

import PySAM.Battery as Battery
import PySAM.BatteryTools as BatteryTools
import PySAM.Pvwattsv8 as Pvwatts

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
HOURS = 8760

# Standard components, the same for every school for now (see docs/sources.md, "SAM"); the web app
# has the same values (SAM_COMPONENTS_KES) and sends them. 250 W panel SEK 1,200 (Yennenga study,
# Wahlund & Holm 2026); LFP battery 15.36 kWh KES 250,000 and 5 kW hybrid inverter KES 140,000
# (Kenyan shops 2026). Prices in KES (1 SEK = 12.6 KES); the web page sends the chosen currency.
STANDARD = {
    "panel_w": 250, "panel_price": 15150,
    "battery_kwh": 15.36, "battery_price": 250000, "battery_c_rate": 0.5, "battery_min_soc": 10,
    "inverter_kw": 5, "inverter_price": 140000,
    "install_fraction": 0.25,  # mounting, wiring, transport, commissioning (app's BOS_FRACTION)
    "years": 30, "battery_life": 15, "inverter_life": 15,
    # upkeep a year, share of the installed price (GET.invest 2019: 1.5%)
    "om_share": 0.015,
    # a replacement costs this share of today's price (prices fall), the same as the web app
    "battery_replace": 0.60, "inverter_replace": 0.80,
    "tilt": 10, "dc_ac_ratio": 1.2, "losses": 14,
    # panels give this much less each year (%): SAM's own default for PVWatts, NREL (Jordan & Kurtz 2013)
    "degradation": 0.5,
}
TARGETS = [100, 99, 95, 90, 80, 70]
# SAM's battery model leaves tiny imports (well under 1 Wh) in some hours even when solar and the
# battery are more than enough: rounding in its charge and discharge steps. Below this they are not
# counted, so 100% can be reached instead of the search growing the system for nothing.
NOISE_KWH = 0.001
# 100% is flagged as oversized when its upfront cost is this much above 99%'s: the last percent
# then buys a lot of equipment for a few bad days, and 99% with the grid or gas for those days
# is the sounder choice. Set from 64 test schools (2026-12-03: 150-1,500 students; day, boarding,
# mixed; one to three meals; induction and e-cookers; Nairobi PVGIS weather): 100% cost 16-29%
# more than 99% in every one, and none reached 100% in every real year 2005-2023 (worst years
# 98.2-99.2%). So 100% is always oversized there; the limit is one point under the lowest jump
# (Lotta's rule). See notes/scenarier-100.md in the project files.
OVERSIZE_JUMP = 0.15
# Real years for the 100% check (PVGIS hourly series; v5.3 has 2005-2023, v5.2 2005-2020)
REAL_YEARS = (2005, 2023)


# ---------- Weather ----------

def pvgis_tmy(lat, lon):
    """Typical meteorological year from the EU's PVGIS (free, covers Africa), cached per place."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f"pvgis_tmy_{lat:.3f}_{lon:.3f}.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    last = None
    for version in ("v5_3", "v5_2"):
        url = f"https://re.jrc.ec.europa.eu/api/{version}/tmy?lat={lat:.4f}&lon={lon:.4f}&outputformat=json"
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                data = json.loads(r.read().decode("utf-8"))
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f)
            return data
        except Exception as e:  # try the older API version, then give up
            last = e
    raise RuntimeError(f"PVGIS could not be reached: {last}")


def pvgis_years(lat, lon):
    """Hourly sun and temperature for every real year 2005-2023 from PVGIS, on a horizontal plane,
    cached per place. About 170,000 hours, so the first download takes a while."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f"pvgis_years_{lat:.3f}_{lon:.3f}.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    last = None
    for version, end in (("v5_3", REAL_YEARS[1]), ("v5_2", 2020)):
        url = (f"https://re.jrc.ec.europa.eu/api/{version}/seriescalc?lat={lat:.4f}&lon={lon:.4f}"
               f"&startyear={REAL_YEARS[0]}&endyear={end}&angle=0&aspect=0&components=1&outputformat=json")
        try:
            with urllib.request.urlopen(url, timeout=300) as r:
                data = json.loads(r.read().decode("utf-8"))
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f)
            return data
        except Exception as e:
            last = e
    raise RuntimeError(f"PVGIS real years could not be reached: {last}")


def weather_years_from_pvgis(data, lat, lon, tz):
    """One SAM weather dict per real year, in local time, 8,760 hours (29 February dropped).
    PVGIS gives the beam and diffuse sun on a horizontal plane and the sun's height, so the beam
    perpendicular to the sun is beam / sin(height)."""
    rows = data["outputs"]["hourly"]
    by_year = {}
    for r in rows:
        stamp = r["time"]  # yyyymmdd:hhmm in UTC
        if stamp[4:8] == "0229":
            continue
        by_year.setdefault(int(stamp[:4]), []).append(r)
    years = {}
    for year, rs in sorted(by_year.items()):
        if len(rs) < HOURS:
            continue
        rs = rs[:HOURS]
        local = [rs[(i - tz) % HOURS] for i in range(HOURS)]
        w = {"lat": lat, "lon": lon, "tz": tz, "elev": 0, "year": [], "month": [], "day": [], "hour": [],
             "minute": [], "gh": [], "dn": [], "df": [], "tdry": [], "wspd": []}
        for i, r in enumerate(local):
            stamp = rs[i]["time"]
            beam_h = max(0.0, r.get("Gb(i)", 0) or 0)
            diffuse = max(0.0, r.get("Gd(i)", 0) or 0)
            height = r.get("H_sun", 0) or 0
            sin_h = math.sin(math.radians(height))
            w["year"].append(2019); w["month"].append(int(stamp[4:6])); w["day"].append(int(stamp[6:8]))
            w["hour"].append(int(stamp[9:11])); w["minute"].append(0)
            w["gh"].append(beam_h + diffuse); w["df"].append(diffuse)
            w["dn"].append(min(1100.0, beam_h / sin_h) if sin_h > 0.05 else 0.0)
            w["tdry"].append(r.get("T2m", 24)); w["wspd"].append(r.get("WS10m", 2))
        years[year] = w
    if not years:
        raise RuntimeError("PVGIS returned no whole years")
    return years


def weather_from_pvgis(data, tz):
    """SAM weather dict in local time. PVGIS gives UTC hours: shift by the time zone."""
    rows = data["outputs"]["tmy_hourly"]
    loc = data["inputs"]["location"]
    if len(rows) < HOURS:
        raise RuntimeError("PVGIS returned fewer than 8,760 hours")
    rows = rows[:HOURS]
    local = [rows[(i - tz) % HOURS] for i in range(HOURS)]
    w = {"lat": loc["latitude"], "lon": loc["longitude"], "tz": tz, "elev": loc.get("elevation", 0),
         "year": [], "month": [], "day": [], "hour": [], "minute": [],
         "gh": [], "dn": [], "df": [], "tdry": [], "wspd": []}
    for i, r in enumerate(local):
        stamp = rows[i]["time(UTC)"]  # yyyymmdd:hhmm, used for the calendar only
        w["year"].append(2019); w["month"].append(int(stamp[4:6])); w["day"].append(int(stamp[6:8]))
        w["hour"].append(int(stamp[9:11])); w["minute"].append(0)
        w["gh"].append(r["G(h)"]); w["dn"].append(r["Gb(n)"]); w["df"].append(r["Gd(h)"])
        w["tdry"].append(r["T2m"]); w["wspd"].append(r["WS10m"])
    return w


MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]


def weather_from_monthly(lat, lon, tz, monthly_ghi):
    """Rough fallback without internet: the same sunny day shape every day of a month, scaled to
    the month's mean (kWh/m2/day). It has no cloudy days, so 100% coverage is too optimistic."""
    w = {"lat": lat, "lon": lon, "tz": tz, "elev": 0, "year": [], "month": [], "day": [], "hour": [],
         "minute": [], "gh": [], "dn": [], "df": [], "tdry": [], "wspd": []}
    shape = [max(0.0, math.sin(math.pi * (h + 0.5 - 6) / 12)) for h in range(24)]
    total = sum(shape)
    for m, days in enumerate(MONTH_DAYS):
        for d in range(days):
            for h in range(24):
                g = monthly_ghi[m] * 1000 * shape[h] / total
                beam = 0.75 * g
                w["year"].append(2019); w["month"].append(m + 1); w["day"].append(d + 1)
                w["hour"].append(h); w["minute"].append(0)
                w["gh"].append(g); w["df"].append(g - beam)
                w["dn"].append(beam / shape[h] if shape[h] > 0.05 else 0.0)
                w["tdry"].append(24.0); w["wspd"].append(2.0)
    return w


def get_weather(p):
    loc = p["location"]
    tz = loc.get("tz", 3)
    try:
        return weather_from_pvgis(pvgis_tmy(loc["lat"], loc["lon"]), tz), "PVGIS typical year"
    except Exception as e:
        if not p.get("monthly_ghi"):
            raise
        print("  No PVGIS weather, using monthly averages:", e)
        return weather_from_monthly(loc["lat"], loc["lon"], tz, p["monthly_ghi"]), "monthly averages (no internet: rough)"


# ---------- Simulation ----------

def pv_per_kw(weather, tilt, azimuth, std, ground=False):
    """Hourly AC output (kW) of 1 kW of panels. On a roof the panels run hotter than on an open
    frame on the ground (SAM: fixed roof mount against fixed open rack)."""
    m = Pvwatts.default("PVWattsBatteryCommercial")
    m.SolarResource.solar_resource_data = weather
    d = m.SystemDesign
    d.system_capacity = 1
    d.tilt = tilt
    d.azimuth = azimuth
    d.dc_ac_ratio = std["dc_ac_ratio"]
    d.losses = std["losses"]
    d.array_type = 0 if ground else 1  # fixed open rack on the ground, or fixed roof mount
    m.execute()
    return list(m.Outputs.gen)


def simulate(load, gen, batt_kwh, batt_kw, min_soc):
    """Grid (or backup) energy needed each hour after solar and the battery, kWh."""
    if batt_kwh <= 0:
        return [x if x > NOISE_KWH else 0.0 for x in (l - g for l, g in zip(load, gen))]
    b = Battery.default("StandaloneBatteryResidential")
    b.BatterySystem.en_standalone_batt = 0
    b.BatterySystem.batt_meter_position = 0  # behind the meter
    b.BatterySystem.batt_replacement_option = 0
    b.BatteryCell.batt_chem = 1  # lithium-ion
    b.Lifetime.analysis_period = 1
    b.Lifetime.system_use_lifetime_output = 0
    b.SystemOutput.gen = gen
    b.Load.load = load
    BatteryTools.battery_model_sizing(b, max(batt_kw, 0.1), batt_kwh, 48)  # 48 V bank: SAM rounds up to whole cells
    b.BatteryCell.batt_minimum_SOC = min_soc
    b.BatteryCell.batt_maximum_SOC = 100
    b.BatteryCell.batt_initial_SOC = 50
    dispatch = b.BatteryDispatch
    dispatch.batt_dispatch_choice = 5  # self-consumption: store surplus solar, use it when solar is short
    dispatch.batt_dispatch_auto_can_gridcharge = 0
    dispatch.batt_dispatch_charge_only_system_exceeds_load = 1
    dispatch.batt_dispatch_discharge_only_load_exceeds_system = 1
    b.execute()
    return [-x if -x > NOISE_KWH else 0.0 for x in b.Outputs.grid_power]


def monthly(hourly):
    out, i = [], 0
    for days in MONTH_DAYS:
        n = days * 24
        out.append(sum(hourly[i:i + n]))
        i += n
    return out


class School:
    """Everything that stays the same between simulations of one school."""

    def __init__(self, p):
        self.p = p
        self.std = {**STANDARD, **(p.get("components") or {})}
        self.cooking = [max(0.0, float(x)) for x in p["load_kw"]][:HOURS]
        if len(self.cooking) != HOURS:
            raise ValueError("load_kw must have 8,760 hourly values")
        # The school's other electricity use (lights, computers, pumps...), when the page sends it
        other = p.get("other_load_kw") or []
        self.other = [max(0.0, float(x)) for x in other][:HOURS] if len(other) >= HOURS else [0.0] * HOURS
        self.load = [c + o for c, o in zip(self.cooking, self.other)]
        self.weather, self.weather_source = get_weather(p)
        lat = p["location"]["lat"]
        equator = 180 if lat >= 0 else 0  # panels face the equator
        ex = p.get("existing") or {}
        self.ex_pv = max(0.0, ex.get("pv_kw") or 0)
        self.ex_batt = max(0.0, ex.get("battery_kwh") or 0)
        self.ex_batt_kw = ex.get("battery_power_kw") or 0
        self.ex_inv = max(0.0, ex.get("inverter_kw") or 0)
        self.min_soc = ex.get("min_soc") if ex.get("min_soc") is not None else self.std["battery_min_soc"]
        # The new panels: the school's roof tilt and direction when the page sends them
        npv = p.get("new_pv") or {}
        self.new_tilt = npv.get("tilt") if npv.get("tilt") is not None else self.std["tilt"]
        self.new_azimuth = npv.get("azimuth") if npv.get("azimuth") is not None else equator
        self.new_ground = npv.get("mounting") == "ground"
        self.new_profile = pv_per_kw(self.weather, self.new_tilt, self.new_azimuth, self.std, self.new_ground)
        if self.ex_pv > 0:
            self.ex_profile = pv_per_kw(self.weather, ex.get("tilt") if ex.get("tilt") is not None else self.std["tilt"],
                                        ex.get("azimuth") if ex.get("azimuth") is not None else equator, self.std,
                                        ex.get("mounting") == "ground")
        else:
            self.ex_profile = [0.0] * HOURS
        self.load_total = sum(self.load)
        # Inverters must carry the cooking peak. E-cooker elements switch on and off, so the hourly
        # average is below the power with every element on: the page sends that as peak_kw.
        self.peak = max(max(self.load), float(p.get("peak_kw") or 0) + max(self.other))
        self.appliance = p.get("appliance") or "induction"
        g = p.get("grid") or {}
        self.price = g.get("price_per_kwh") or 0  # grid price, or backup fuel per kWh off grid
        self.fixed = g.get("fixed_per_month") or 0
        self.runs = 0
        self.cache = {}

    def inverters_for(self, panels):
        """Standard inverters needed: AC power for the cooking peak and for the panels."""
        s = self.std
        pv_kw = self.ex_pv + panels * s["panel_w"] / 1000
        need = max(self.peak, pv_kw / s["dc_ac_ratio"]) - self.ex_inv
        return max(0, math.ceil(need / s["inverter_kw"] - 1e-9))

    def use_weather(self, weather, label):
        """Simulate with other weather (a real year) from now on; the result cache starts over."""
        lat = self.p["location"]["lat"]
        equator = 180 if lat >= 0 else 0
        ex = self.p.get("existing") or {}
        self.new_profile = pv_per_kw(weather, self.new_tilt, self.new_azimuth, self.std, self.new_ground)
        if self.ex_pv > 0:
            self.ex_profile = pv_per_kw(weather, ex.get("tilt") if ex.get("tilt") is not None else self.std["tilt"],
                                        ex.get("azimuth") if ex.get("azimuth") is not None else equator, self.std,
                                        ex.get("mounting") == "ground")
        self.weather_label = label
        self.cache = {}

    def run(self, panels, batteries, age=0):
        """One year with this many new panels and batteries. age: years the panels have aged
        (they give degradation % less each year), 0 = new."""
        key = (panels, batteries, age)
        if key in self.cache:
            return self.cache[key]
        s = self.std
        new_kw = panels * s["panel_w"] / 1000
        aged = (1 - s.get("degradation", 0) / 100) ** age
        gen = [(self.ex_pv * a + new_kw * b) * aged for a, b in zip(self.ex_profile, self.new_profile)]
        batt_kwh = self.ex_batt + batteries * s["battery_kwh"]
        inverters = self.inverters_for(panels)
        ac_kw = self.ex_inv + inverters * s["inverter_kw"]
        batt_kw = self.ex_batt_kw + batteries * s["battery_kwh"] * s["battery_c_rate"]
        if self.ex_batt > 0 and not self.ex_batt_kw:
            batt_kw += self.ex_batt * s["battery_c_rate"]
        if ac_kw > 0:
            batt_kw = min(batt_kw, ac_kw)
        grid = simulate(self.load, gen, batt_kwh, batt_kw, self.min_soc)
        self.runs += 1
        r = self.result(panels, batteries, inverters, gen, grid)
        self.cache[key] = r
        return r

    def with_ageing(self, r):
        """The option over its whole life: the panels lose degradation % a year, so the grid or gas
        energy is taken from a run at mid-life (about the average of the years), and the coverage
        in the last year is shown. The search itself sizes the system as new."""
        s = self.std
        if not s.get("degradation"):
            return r
        years = s["years"]
        mid = self.run(r["panels"], r["batteries"], age=years // 2)
        last = self.run(r["panels"], r["batteries"], age=years - 1)
        out = dict(r)
        out["energy_cost_year_avg"] = mid["energy_cost_year"]
        out["total_cost"] = round(r["capex"] + r["replacements"] + (mid["energy_cost_year"] + r.get("upkeep_year", 0)) * years)
        out["coverage_last_year"] = last["coverage"]
        return out

    def result(self, panels, batteries, inverters, gen, grid):
        s = self.std
        imported = sum(grid)
        coverage = 100.0 * (1 - imported / self.load_total) if self.load_total > 0 else 100.0
        equipment = panels * s["panel_price"] + batteries * s["battery_price"] + inverters * s["inverter_price"]
        capex = equipment * (1 + s["install_fraction"])
        years = s["years"]
        battery_swaps = max(0, math.ceil(years / s["battery_life"]) - 1)
        inverter_swaps = max(0, math.ceil(years / s["inverter_life"]) - 1)
        replacements = (battery_swaps * batteries * s["battery_price"] * s.get("battery_replace", 1) +
                        inverter_swaps * inverters * s["inverter_price"] * s.get("inverter_replace", 1))
        grid_monthly = monthly(grid)
        cost_monthly = [kwh * self.price + (self.fixed if self.fixed else 0) for kwh in grid_monthly]
        energy_cost_year = sum(cost_monthly)
        upkeep_year = capex * s.get("om_share", 0)
        return {
            "panels": panels, "batteries": batteries, "inverters": inverters,
            "new_pv_kw": round(panels * s["panel_w"] / 1000, 2),
            "new_battery_kwh": round(batteries * s["battery_kwh"], 2),
            "new_inverter_kw": inverters * s["inverter_kw"],
            "coverage": round(coverage, 2),
            "solar_kwh": round(sum(gen)),
            "grid_kwh": round(imported),
            "grid_kwh_monthly": [round(x, 1) for x in grid_monthly],
            "cost_monthly": [round(x) for x in cost_monthly],
            "energy_cost_year": round(energy_cost_year),
            "capex": round(capex),
            "replacements": round(replacements),
            "upkeep_year": round(upkeep_year),
            "total_cost": round(capex + replacements + (energy_cost_year + upkeep_year) * years),
        }


def min_panels(school, batteries, target, hi):
    """Fewest panels that reach the target with this many batteries, or None. Coverage rises with
    panels, so a binary search needs about log2(hi) simulations."""
    if school.run(hi, batteries)["coverage"] < target:
        return None
    lo = 0
    if school.run(0, batteries)["coverage"] >= target:
        return 0
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if school.run(mid, batteries)["coverage"] >= target:
            hi = mid
        else:
            lo = mid
    return hi


def bounds(school):
    """Search limits: panels for 4 times the year's load (whatever the weather), batteries for three
    days of the load. A day is an average day the school cooks, not an average of the whole year:
    a day school cooks on about half the days, and the year's average would allow only one and a
    half real days. The search can never grow beyond these, so it always ends; a target that
    needs more is reported as not reached."""
    s = school.std
    per_panel = sum(school.new_profile) * s["panel_w"] / 1000
    hi = max(1, math.ceil(4 * school.load_total / per_panel)) if per_panel > 0 else 1
    days = [sum(school.load[d * 24:(d + 1) * 24]) for d in range(365)]
    used = [x for x in days if x > 0.05 * max(days)] or [0.0]
    day_kwh = sum(used) / len(used)
    max_batteries = max(3, math.ceil(3 * day_kwh / s["battery_kwh"]))
    return hi, max_batteries


def search(school, target):
    """Cheapest panels + batteries over the years for one target, or None. For every battery count
    the fewest panels that reach the target; more batteries until the cost has risen 3 times."""
    hi, max_batteries = bounds(school)
    best, worse = None, 0
    for b in range(0, max_batteries + 1):
        n = min_panels(school, b, target, hi)
        if n is None:
            continue
        r = school.run(n, b)
        if best is None or r["total_cost"] < best["total_cost"]:
            best, worse = r, 0
        else:
            worse += 1
            if worse >= 3:
                break
    return best


def real_years_check(school, p, full, log):
    """The 100% system against every real year 2005-2023: its coverage each year, and the cheapest
    system that reaches 100% even in the worst year."""
    loc = p["location"]
    lat, lon, tz = loc["lat"], loc["lon"], loc.get("tz", 3)
    try:
        years = weather_years_from_pvgis(pvgis_years(lat, lon), lat, lon, tz)
    except Exception as e:
        log(f"  real years not checked: {e}")
        return {"error": str(e)}
    coverage = {}
    for year, w in years.items():
        school.use_weather(w, str(year))
        coverage[year] = school.run(full["panels"], full["batteries"])["coverage"]
    worst = min(coverage, key=coverage.get)
    out = {"years": [min(years), max(years)], "coverage_by_year": coverage,
           "worst_year": worst, "worst_coverage": coverage[worst]}
    log(f"  100% system in real years: worst {worst} with {coverage[worst]}%")
    if coverage[worst] < 100:
        school.use_weather(years[worst], str(worst))
        best = search(school, 100)
        if best:
            out["sized_for_worst"] = best
            out["extra_capex_pct"] = round(100 * (best["capex"] - full["capex"]) / full["capex"]) if full["capex"] else None
            log(f"  100% in {worst}: {best['panels']} panels, {best['batteries']} batteries")
        else:
            out["sized_for_worst"] = {"unreachable": True}
    return out


def optimise(p, log=print):
    """For each target, the cheapest panels + batteries + inverters over the years (30-year cost:
    equipment, replacements and the grid or backup energy still needed). Then two checks of 100%:
    how much more it costs than 99% (a big jump means oversized), and how it does in the real
    years 2005-2023."""
    t0 = time.time()
    school = School(p)
    s = school.std
    targets = sorted(set(p.get("targets") or TARGETS), reverse=True)
    current = school.with_ageing(school.run(0, 0))
    log(f"  current system: {current['coverage']}% of the electricity from solar")
    options = []
    for target in targets:
        if current["coverage"] >= target:
            options.append({**school.with_ageing(current), "target": target})
            continue
        best = search(school, target)
        if best:
            best = school.with_ageing(best)
            options.append({**best, "target": target})
            log(f"  {target}%: {best['panels']} panels, {best['batteries']} batteries, {best['inverters']} inverters")
        else:
            options.append({"target": target, "unreachable": True})
            log(f"  {target}%: not reached within the sizes tried")
    by = {o["target"]: o for o in options if not o.get("unreachable")}
    oversize = None
    if 100 in by and 99 in by and by[99]["capex"] > 0:
        jump = (by[100]["capex"] - by[99]["capex"]) / by[99]["capex"]
        oversize = {"jump_pct": round(100 * jump), "flag": jump > OVERSIZE_JUMP, "limit_pct": round(100 * OVERSIZE_JUMP)}
    real = None
    if 100 in by and by[100]["panels"] + by[100]["batteries"] > 0 and p.get("real_years", True):
        real = real_years_check(school, p, by[100], log)
    cheapest = min(by.values(), key=lambda o: o["total_cost"], default=None)
    return {
        "version": 2,
        "weather": school.weather_source,
        "components": s,
        "load_kwh": round(school.load_total),
        "cooking_kwh": round(sum(school.cooking)),
        "other_kwh": round(sum(school.other)),
        "peak_kw": round(school.peak, 1),
        "appliance": school.appliance,
        "current": current,
        "options": options,
        "cheapest_target": cheapest["target"] if cheapest else None,
        "oversize_100": oversize,
        "real_years": real,
        "simulations": school.runs,
        "seconds": round(time.time() - t0, 1),
    }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    with open(sys.argv[1], encoding="utf-8") as f:
        payload = json.load(f)
    result = optimise(payload)
    out = os.path.splitext(sys.argv[1])[0] + "-result.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=1)
    print("Saved", out)
