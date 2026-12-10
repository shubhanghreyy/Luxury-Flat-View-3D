# Bundled fallback sample

`housing_sample.csv` is an **illustrative fallback**, not Kaggle data. It is generated with a fixed seed so the demo runs offline and without a Kaggle login. Its per-sq-ft ranges are rough 2024–25 market bands for each locality. It uses the same columns as the Kaggle dataset (`Price, Area, Location, No. of Bedrooms`).

To use the real dataset, add `KAGGLE_USERNAME` / `KAGGLE_KEY` to `server/.env`, or place `Bangalore.csv`, `Mumbai.csv` and `Hyderabad.csv` from
https://www.kaggle.com/datasets/ruchi798/housing-prices-in-metropolitan-areas-of-india in `server/seed/data/kaggle/`, then run `npm run seed` again.
The seed always prefers the real files when they exist and records the source in `flats.source_ref`.
