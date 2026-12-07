"""Offline tests of the SAM search (no internet: monthly-average weather). Run: py -m unittest test_ssf_sam"""
import math
import unittest
from unittest import mock

import ssf_sam


def fake_years(cloudy_week_in=None):
    """PVGIS-like hourly rows (UTC) for 2011 and 2012: clear days, and optionally three cloudy days."""
    import datetime
    rows = []
    for year in (2011, 2012):
        t = datetime.datetime(year, 1, 1)
        while t.year == year:
            local = t.hour + 3
            sun = max(0.0, 900 * math.sin(math.pi * (local - 6) / 12)) if 6 <= local <= 18 else 0.0
            if year == cloudy_week_in and t.month == 6 and 10 <= t.day < 13:
                sun *= 0.3
            rows.append({"time": t.strftime("%Y%m%d:%H10"), "Gb(i)": sun * 0.7, "Gd(i)": sun * 0.3,
                         "H_sun": 50 if sun > 0 else -10, "T2m": 25, "WS10m": 2})
            t += datetime.timedelta(hours=1)
    return {"outputs": {"hourly": rows}}


def payload(**over):
    load = [0.0] * 8760
    for d in range(365):
        for h, kw in ((6, 8), (7, 8), (12, 6), (17, 6), (18, 6)):
            load[d * 24 + h] = kw
    p = {"location": {"lat": -1.29, "lon": 36.82, "tz": 3}, "load_kw": load,
         "monthly_ghi": [6.5, 6.9, 6.7, 5.8, 5.3, 4.6, 4.7, 5.1, 6.0, 6.2, 5.7, 6.0],
         "grid": {"price_per_kwh": 28, "fixed_per_month": 0}, "targets": [100, 99, 90, 70]}
    p.update(over)
    return p


@mock.patch.object(ssf_sam, "pvgis_years", side_effect=RuntimeError("offline"))
@mock.patch.object(ssf_sam, "pvgis_tmy", side_effect=RuntimeError("offline"))
class Search(unittest.TestCase):
    def test_current_system_without_solar_buys_everything(self, *_):
        r = ssf_sam.optimise(payload(), log=lambda *a: None)
        self.assertEqual(r["current"]["coverage"], 0)
        self.assertEqual(r["current"]["grid_kwh"], r["load_kwh"])
        self.assertIn("monthly averages", r["weather"])

    def test_targets_are_met_and_cost_more_the_higher_they_are(self, *_):
        r = ssf_sam.optimise(payload(), log=lambda *a: None)
        by = {o["target"]: o for o in r["options"]}
        for t in (100, 90, 70):
            self.assertGreaterEqual(by[t]["coverage"], t - 0.01)
        self.assertGreaterEqual(by[100]["capex"], by[90]["capex"])
        self.assertGreaterEqual(by[90]["capex"], by[70]["capex"])
        # cooking after sunset needs a battery for 100%
        self.assertGreaterEqual(by[100]["batteries"], 1)
        # inverters cover the cooking peak (8 kW / 5 kW)
        self.assertGreaterEqual(by[100]["inverters"], 2)

    def test_existing_solar_and_battery_count(self, *_):
        r = ssf_sam.optimise(payload(existing={"pv_kw": 10, "battery_kwh": 30, "inverter_kw": 8}), log=lambda *a: None)
        self.assertGreater(r["current"]["coverage"], 40)
        self.assertEqual(r["current"]["panels"], 0)

    def test_new_panels_follow_the_school_roof(self, *_):
        base = ssf_sam.School(payload())
        west = ssf_sam.School(payload(new_pv={"tilt": 30, "azimuth": 270, "mounting": "roof"}))
        ground = ssf_sam.School(payload(new_pv={"mounting": "ground"}))
        self.assertEqual((west.new_tilt, west.new_azimuth), (30, 270))
        self.assertLess(sum(west.new_profile), sum(base.new_profile))  # steep and facing west
        self.assertGreater(sum(ground.new_profile), sum(base.new_profile))  # cooler on an open frame

    def test_peak_from_page_sets_the_inverters(self, *_):
        s = ssf_sam.School(payload(peak_kw=27, appliance="ecooker"))
        self.assertEqual(s.peak, 27)
        self.assertGreaterEqual(s.inverters_for(0), 6)  # 27 kW / 5 kW

    def test_fewer_panels_never_cover_more(self, *_):
        s = ssf_sam.School(payload())
        self.assertLessEqual(s.run(10, 1)["coverage"], s.run(20, 1)["coverage"])


@mock.patch.object(ssf_sam, "pvgis_years", side_effect=RuntimeError("offline"))
@mock.patch.object(ssf_sam, "pvgis_tmy", side_effect=RuntimeError("offline"))
class Checks(unittest.TestCase):
    def test_tiny_imports_do_not_count(self, *_):
        s = ssf_sam.School(payload())
        # far more than enough: SAM's rounding must not keep 100% out of reach
        self.assertEqual(s.run(800, 40)["coverage"], 100)

    def test_99_against_100_and_real_years(self, *_):
        r = ssf_sam.optimise(payload(), log=lambda *a: None)
        self.assertIsNotNone(r["oversize_100"])
        self.assertIn("jump_pct", r["oversize_100"])
        self.assertIn("error", r["real_years"])  # offline: not checked, and said so

    def test_other_use_is_added_to_the_load(self, *_):
        other = [2.0] * 8760
        s = ssf_sam.School(payload(other_load_kw=other))
        self.assertAlmostEqual(s.load_total - sum(s.cooking), 2.0 * 8760)

    def test_real_years_parsed_to_local_time(self, *_):
        years = ssf_sam.weather_years_from_pvgis(fake_years(), -1.3, 36.8, 3)
        self.assertEqual(sorted(years), [2011, 2012])  # 2012 is a leap year: 29 February dropped
        self.assertEqual(len(years[2012]["gh"]), 8760)
        # noon local = 09 UTC: the sun is up at local noon, not at local 3 am
        self.assertGreater(years[2011]["gh"][12], 0)
        self.assertEqual(years[2011]["gh"][3], 0)


@mock.patch.object(ssf_sam, "pvgis_tmy", side_effect=RuntimeError("offline"))
class RealYears(unittest.TestCase):
    def test_worst_year_found_and_sized_for(self, _):
        with mock.patch.object(ssf_sam, "pvgis_years", return_value=fake_years(cloudy_week_in=2012)):
            r = ssf_sam.optimise(payload(targets=[100]), log=lambda *a: None)
        real = r["real_years"]
        self.assertEqual(real["worst_year"], 2012)
        self.assertLess(real["worst_coverage"], 100)
        bigger = real["sized_for_worst"]
        self.assertEqual(bigger["coverage"], 100)
        full = r["options"][0]
        self.assertGreater(bigger["capex"], full["capex"])


if __name__ == "__main__":
    unittest.main()
