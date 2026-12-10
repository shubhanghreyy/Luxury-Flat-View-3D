# 5-minute demo script

> Before the demo: `npm run dev` is running, the database is freshly seeded (`npm run seed`), and the browser is open at http://localhost:5173. Keep `server/seed/demo/` open in Finder for step 8.

| # | Time | Action | What to say / show |
|---|---|---|---|
| 1 | 0:00 | **Home** page | The 3D tower rotates slowly. Its footprint is a real OpenStreetMap building. Point out the stats tiles (3 societies · 6 towers · 216 flats). |
| 2 | 0:30 | **Explore societies** → City **Bengaluru**, BHK **3** | Filters update the URL and the list. Try City = Mumbai with a very low max price → *"No societies match these filters"* → Clear. Open **Aurelia Heights**: credited Wikimedia gallery, amenities, OSM map. |
| 3 | 1:15 | Click **Tower A** → **3D Tower** tab → hover floors → **click Floor 3** | Hover shows "Floor 3 · N available". The click glides the camera and switches to the **2D plan**, coloured by DB status. Explain the core idea: `<g id="flat-A301">` ↔ `flats.svg_element_id`. Show the legend counts and the BHK/status chips (dimming). Zoom/pan with the wheel and buttons. |
| 4 | 2:00 | Click **Floor 1** on the left → hover/click **A101** | Tooltip "A101 · n BHK · Available". The detail panel shows price, areas, facing, photos and the **EMI calculator** (move the sliders). **Add to shortlist** + **Compare**. Repeat for **A105**, then Tower B → Floor 2 → **B204** → Compare. Open **/compare**: the best value per row is highlighted. Try adding a 4th flat → toast *"You can compare up to 3 flats"*. |
| 5 | 3:00 | Back to the building → **3D Plan** tab | The same SVG parsed with Three.js `SVGLoader`: CubiCasa walls extruded, rooms in status colours. Orbit and click a flat in 3D → the same panel. |
| 6 | 3:30 | On an Available flat → **Send enquiry** | Enter phone `12345` → inline error. Then `98765 43210`, a valid email and a future date → success toast. |
| 7 | 4:00 | Footer → **Admin** → log in (`admin@floorexplorer.dev`) | Dashboard: totals, enquiries chart, status pie; the new enquiry is in the **Enquiries** inbox. **Flats** → search `A102` → change status to **Sold**. Go back to Aurelia Heights · Tower A · Floor 1 → A102 is now grey with hatching. |
| 8 | 4:30 | Admin → **Floors & SVGs** → Aurelia Heights Tower A **Floor 1** → **SVG** | Drop `server/seed/demo/aurelia-tower-a-floor1-missing-id.svg` → red **5 / 6**, *unmapped: flat-A107*, *flats without shape: A106 (flat-A106)*; the preview outlines the unmapped shape in red. Drop `photo.png` → *"Non-SVG uploads rejected"*. Drop `photo-renamed.svg` (a PNG with an .svg name) → rejected by content check. Optionally drop `malicious.svg` → accepted, but `<script>`, `onclick` and `javascript:` were stripped. |
| 9 | 4:50 | Footer → **Data & Asset Credits** | CubiCasa5K (CC BY-NC), OpenStreetMap (ODbL), Kaggle, Poly Haven (CC0), Wikimedia photo credits. Full list in `server/seed/data/LICENSES.md`. |

**Reset after the demo:** `npm run seed` (restores A102, floor SVGs and enquiries).
