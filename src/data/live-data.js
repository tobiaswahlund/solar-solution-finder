// Values that change over time. Written by scripts/update-live-data.mjs, which the
// monthly GitHub Action runs (.github/workflows/update-live-data.yml); edit by hand
// only if the job is not used. The app falls back to ASSUMPTIONS when a block is
// missing or marked ok: false.
const LIVE_DATA = {
  "updated": "2026-12-02",
  "fx": {
    "ok": true,
    "date": "2026-12-01",
    "source": "ExchangeRate-API (open.er-api.com)",
    "url": "https://www.exchangerate-api.com",
    "perUSD": { "USD": 1, "KES": 130.18, "TZS": 2683.54, "EUR": 0.9183, "SEK": 10.30 }
  },
  "electricity": {
    "kenya": {
      "ok": true,
      "auto": false,
      "monthly": true,
      "pricePerKWh": 28,
      "currency": "KES",
      "date": "2026-09-18",
      "period": "Sep 2026",
      "source": "Kenya Power small commercial tariff (SC3) with EPRA pass-through charges",
      "url": "https://www.epra.go.ke/electricity-tariff-overview"
    }
  },
  "errors": []
};
