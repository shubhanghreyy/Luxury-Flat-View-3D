# Luxury Society & Floor Layout Explorer

**An Interactive SVG-Based Floor Plan Platform with Three.js 3D**

**Live demo (frontend showcase): https://luxury-flat-explorer.vercel.app**

VTU Mini Project (BIS585) · Dept. of ISE, Sir M. Visvesvaraya Institute of Technology · 2026-27

![JK Residency at sunset: hover a floor, click it, walk in (Blender Cycles render)](screenshots/06-jk-floor-popout.png)

## Demo

Demo flow:
1. **Home page:** a sunset view of JK Residency. Hover each floor to see its availability and starting price. Click a floor and it opens **full-screen**, furnished.
2. **A residence:** open one to see its cut-away with room names and sizes, then **Start the walk-in**: the camera glides over the cut-away to each room, then steps inside at eye level.
3. **Society page:** the **3D panorama** of the site.
4. **Building page:** the **live 3D tower**. The chosen floor slides out like a drawer and the camera zooms onto flat 301.
5. **2D plan:** the brochure plan, with every flat coloured by its live status from the database, and the flat panel (price, areas, EMI, enquiry).

A step-by-step script for presenting it live is in [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

## Why this project: the need

Buying a flat in a premium society usually starts with a **PDF brochure and a phone call**. That leaves the buyer, the sales team and the developer with real problems:

| Problem today | Who feels it | What this project does about it |
|---|---|---|
| Brochure floor plans are small 2D line drawings. It is hard to judge room sizes, light and how furniture fits, especially for under-construction projects where there is no flat to visit. | Buyers | Every floor and flat can be seen in **3D**: a furnished cut-away, a **walk-in** room by room, and a live Three.js tower where the floor slides out. Room sizes come from the brochure. |
| Brochures are printed once, but **availability changes every day**. Buyers have to call to find out which flats are still free. | Buyers, sales | Each flat in the SVG plan is **linked to a database row** (`svg_element_id`), so its colour shows the live status: Available, Booked or Sold. A status change made by an admin shows up immediately. |
| Comparing flats across floors, towers and societies means juggling several PDFs and price sheets. | Buyers | Filters (city, BHK, price), a **shortlist**, a **side-by-side compare** of up to 3 flats, and an **EMI calculator** on every flat. |
| Enquiries arrive through scattered calls and WhatsApp messages. | Sales | One **enquiry form** per flat (validated) and an **admin inbox** with a dashboard. |
| Adding a new tower or floor layout to a website normally needs a developer. | Developers / admins | Admins **upload a floor SVG without any code change**. It is sanitised, checked against the database, and the result is reported (e.g. "5 / 6 mapped, unmapped: flat-A107"). |

**Objectives** (from the synopsis):
1. Make residential floor plans **interactive**: an SVG shape for each flat, mapped to its database record and coloured by status.
2. Let users explore buildings in **3D**: a tower made from real footprints, floor selection, and 3D floor plans.
3. Give buyers the information they need to decide: price, areas, facing, photos, EMI, shortlist, compare and enquiry.
4. Give admins full **CRUD** over societies, buildings, floors and flats, plus validated SVG uploads.
5. Use **real, openly licensed data**: a real project brochure (JK Residency, Patna), CubiCasa5K plans, OpenStreetMap footprints and Poly Haven assets.


## What it is

Floor Layout Explorer is a full-stack web app for browsing premium residential societies floor by floor:

1. Browse **societies**. Filter them by city, BHK and price, and see "from ₹X Cr" pricing. They include **JK Residency, Patna**, a real project by GenX Infracon whose data comes from its brochure.
2. Open a **building** and see it as a **3D tower**. The tower is extruded from the building's real OpenStreetMap footprint.
3. **Click a floor on the tower**. The camera glides to it and the floor's **interactive SVG plan** opens, with each flat coloured by status (Available / Booked / Sold).
4. Click a flat to get the **detail panel**: price, areas, facing, photos, **EMI calculator**, shortlist, compare and **enquiry**.
   For **JK Residency** the tower is a **3D model built in Blender** from the brochure's floor plans: painted facade, real windows, glass balcony railings, floor finishes (vitrified / anti-skid tiles, wooden bedroom floors) and **furniture in every room** (beds, wardrobes, sofa + TV unit, dining table, kitchen counter, toilets, balcony seating). Clicking a floor **slides it out of the building like a drawer** while the floors above lift away. Its flats are outlined in their status colour; click one to **zoom into it**, then **Walk inside** for an eye-level view of the living room towards its windows and balcony. Each flat's photos include **Cycles renders** of its furnished layout.
5. Switch to **3D Plan** to see the same floor furnished as a dollhouse. For the CubiCasa societies the same Blender furniture library and finishes are placed by room type. Clicking a flat in 3D opens the same panel.
6. The **society page** opens with a **panoramic 3D site view** of all its towers, with Poly Haven sky, lawn, paving, road, trees and painted facades. Click a tower to open it.
7. The **home page** is a full-screen **residence experience** built from photoreal Blender Cycles renders. It shows JK Residency at sunset, with photo-scanned trees, a textured road with markings, street lamps and a compound wall. **Hover a storey** for a card with its residences, availability and starting price. **Click it**: the image zooms into that floor, which opens **full-screen** as a furnished cut-away on a dark stage with clickable residences and a side panel. Pick a residence to see its own cut-away with room labels and sizes. **Start the walk-in** for a story-style tour of each room: a zoomed-out glide over the cut-away to the room, then an eye-level render with a slow camera drift, captions and a progress bar (← → Space Esc).
8. **Admins** manage societies, buildings, floors and flats, change flat status, and **upload floor SVGs without any code change**. Each upload is sanitised and checked against the database, and the result is reported, for example "5 / 6 mapped, unmapped: flat-A107".

### JK Residency (real project, from the brochure)

| | |
|---|---|
| Project | **JK Residency** by **GenX Infracon Pvt Ltd**, Maurya Path, R.P.S. Nagar, near R.P.S. Engineering College, Patna · *"Your Place, Your Pace"* |
| RERA | **BRERAP182828070325251229E00** |
| Levels | Basement (parking) · Ground (parking + Shop 1, Shop 2) · Floors 1–5 (5 flats: 2 × 3 BHK, 3 × 2 BHK) · Floor 6 (4 flats, including **601, a 4 BHK duplex over the 6th and 7th floors**) |
| Units | **31**: 2 shops + 29 flats. Carpet, balcony, built-up and super areas and every room size exactly as printed in the brochure |
| Prices | Not in the brochure. Shown as an **indicative estimate** (super area × ₹5,200/sq ft + ₹40/sq ft floor rise; shops ₹9,500/sq ft) and labelled *"Indicative price — not from brochure"*. Admins can edit them |
| Also from the brochure | Specifications, amenities, payment plan, nearby distances, building render and interior photos |

The brochure pipeline lives in [`server/seed/jk/`](server/seed/jk):

```
extract_brochure.py   PDF → flat outlines (aligned across floor types) + plan PNGs + photos → assets/geometry.json
analyze_plans.py      plan PNGs → walls (raster morphology), doors / windows, railings, rooms (seeded region growing
                      from the brochure labels, room_seeds.py) with their largest inscribed rectangle → assets/plans3d.json
furnish_jk.mjs        rooms → floor finishes + furniture placements + camera spots, using the same rules as the
                      browser (client/src/utils/furnish.js) → assets/furniture.json
blender_cinematic.py  Blender (headless, Cycles): the home-page experience: sunset hero with storey hotspots, furnished
                      floor + residence cut-aways, eye-level room shots → assets/cinematic/*.{jpg,webp} + cinematic.json
blender_build.py      Blender (headless): painted tower shell → assets/jk-tower.glb (one node per storey: L0 … L7),
                      furnished interiors → assets/jk-interior-<floor type>.glb, Cycles renders → assets/renders/*.jpg
data.js               unit areas, room sizes, specs, RERA … transcribed from the brochure
build.js              seed helpers: copies assets to server/uploads/jk-residency, writes clickable floor SVGs, inserts DB rows
```

Shared Blender code is in [`server/seed/blender/`](server/seed/blender): `lib.py` (PBR materials from CC0 Poly Haven textures,
procedural furniture library), `landscape.py` (site for the cinematic renders: sunset HDRI + sun, PBR road / lawn / paving,
kerbs, road markings, compound wall, street lamps, photo-scanned Poly Haven trees and shrubs), `blender_furniture.py` (exports `client/public/models/furniture.glb`, used to furnish the
CubiCasa floors in the browser) and `make_textures.py` (vitrified 600 × 600 and anti-skid tile textures, per the brochure spec).

All generated assets (GLBs, renders, JSON) are committed, so `npm run seed` needs neither the PDF nor Blender. To rebuild them:

```bash
pip install -r server/seed/jk/requirements.txt          # pillow, numpy, scipy (+ brew install poppler)
python server/seed/jk/extract_brochure.py "Genx JK Residency_24-4-2025.pdf"
python server/seed/jk/analyze_plans.py [--debug rooms.png]
node   server/seed/jk/furnish_jk.mjs
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b -P server/seed/blender/blender_furniture.py -- client/public/models/furniture.glb [preview.png]
$B -b -P server/seed/jk/blender_build.py -- server/seed/jk/assets [--preview tower.png] [--render server/seed/jk/assets/renders]
#  --render: Cycles (Metal GPU on Apple silicon), 64 samples + denoiser; ~2–3 min per image on an M1
node   server/seed/blender/fetch_landscape.js            # Poly Haven trees, lamps, sunset HDRI (~470 MB, not committed)
for s in hero floors flats rooms; do                     # one process per section keeps memory low on 8 GB machines
  $B -b -P server/seed/jk/blender_cinematic.py -- server/seed/jk/assets server/seed/jk/assets/cinematic --only $s --samples 24
done                                                     # --preview: quick 1/3-size check
```

### The core idea

Every flat shape in a floor-plan SVG has an `id` that maps to `flats.svg_element_id` in the database:

```xml
<g id="flat-A101" class="flat" data-label="A101"> …rooms and walls… </g>
```

```
flats.svg_element_id = 'flat-A101'   →   status 'Available'   →   fill #7fc8a0
```

Changing a flat's status in the admin panel recolours it in the 2D and 3D viewers immediately. Uploading a new SVG needs no code change.

| Home | Society list |
|---|---|
| ![](screenshots/01-home.png) | ![](screenshots/02-societies.png) |
| **2D plan + detail panel** | **3D plan (dollhouse)** |
| ![](screenshots/04-2d-plan.png) | ![](screenshots/05-3d-plan.png) |
| **JK Residency: brochure plan, clickable** | **JK Residency: society page (RERA, specs)** |
| ![](screenshots/07-jk-2d-plan.png) | ![](screenshots/08-jk-society.png) |
| **Extruded OSM tower (painted facade)** | **JK Residency: floor slides out, furnished** |
| ![](screenshots/03-3d-tower.png) | ![](screenshots/06-jk-floor-popout.png) |
| **JK Residency: flat zoom** | **JK Residency: walk inside** |
| ![](screenshots/09-jk-flat-zoom.png) | ![](screenshots/10-jk-walk-inside.png) |
| **Society panorama** | **Blender Cycles render (flat 301 layout)** |
| ![](screenshots/11-society-panorama.png) | ![](screenshots/12-cycles-render.jpg) |
| **Home: sunset hero, hover a storey** | **Home: floor opens full-screen** |
| ![](screenshots/13-home-hero.png) | ![](screenshots/14-home-floor.png) |
| **Home: residence cut-away** | **Home: walk-in** |
| ![](screenshots/15-home-flat.png) | ![](screenshots/16-home-walkin.png) |

## Features

| Area | Features |
|---|---|
| Home experience | Full-screen photoreal **Cycles render** of JK Residency at sunset (Poly Haven sunset HDRI + sun, photo-scanned trees, PBR road with markings and zebra crossing, kerbs, street lamps, compound wall). SVG hotspots traced from the 3D model over each storey; hover shows a glass card (residences, availability, from-price). Click: the image zooms into that storey, which opens **full-screen** as a furnished cut-away on a dark stage, with a floor switcher, clickable residences and a side panel. A residence opens its own cut-away with room labels and sizes. **Walk-in**: per room, a zoomed-out glide over the cut-away, then the eye-level render with a slow dolly, captions, story-style progress bar, ← → Space Esc |
| Catalogue | Society list with search, city / BHK / price-range filters, sort, pagination, empty states; society page with photo carousel (credited), amenities, OpenStreetMap / Leaflet map, tower cards |
| JK Residency 3D | Blender-built GLB: walls traced from the brochure plans, painted facade (sand plaster, white bands), framed windows on sills, glass sliding doors and railings, wooden balcony soffits, per-room floor finishes, duplex top, roof and water tank. Click a floor and it **slides out like a drawer** while the floors above lift and fade. The furnished interior for that floor type loads in, and flats are outlined in their status colour with labels. Clicking a flat zooms the camera onto it; **Walk inside** drops you at eye level in its living room (wide lens, ceiling lights) looking at the windows / balcony. **3D Plan** shows the furnished storey on its own. Cycles renders of every layout appear in the flat photos |
| Society panorama | All towers of a society on one site: Poly Haven sky panorama (background + image-based light), warm sun with soft shadows, lawn / paving / road textures, instanced trees, painted facades (the Blender model for JK). Auto-orbits, drag to look around, click a tower or its label to open it |
| 3D Tower | Real OSM footprint extruded into stacked floors with a **painted facade** (plaster, framed windows with sills, balconies with glass railings; one paint scheme per tower), flush slab bands, accent columns and a roof crown, sky lighting, soft shadows and trees. Hovering a floor turns it gold and shows "Floor 3 · 4 available"; clicking opens its plan. Orbit controls with limits; the camera animates to the selected floor |
| 2D Plan | Sanitised inline SVG (DOMPurify). Flats are found by `#svg_element_id` and coloured by status. Hover tooltip, click, keyboard (Tab + Enter), svg-pan-zoom (wheel, pinch, ±50% buttons, reset); shapes with no database row show a tooltip and a toast instead of doing nothing, legend with live counts, BHK/status filter chips that dim non-matching flats, hatched pattern for Sold, "Layout coming soon" fallback |
| 3D Plan | Three.js `SVGLoader` parses the same SVG. Walls (`class*="Wall"`) are extruded; rooms (`class^="Space Bedroom"` …) get floor finishes and are **furnished from the Blender furniture library** (`furnish.js` places items against walls by room type and size); flats are outlined in their status colour with labels; click a flat in 3D to open the panel |
| Flat panel | Status badge, BHK / Duplex / Shop, carpet / balcony / built-up / super area, room sizes (JK), indicative-price note, facing, price (₹ Cr / L), ₹/sq ft, photos, EMI calculator `EMI = P·r·(1+r)^n / ((1+r)^n − 1)`, shortlist, compare, enquiry (disabled for Sold) |
| Shortlist & compare | Zustand store persisted to localStorage, badge count in the navbar, up to 3 flats side by side with the best value per row highlighted, toast when adding a 4th |
| Enquiry | react-hook-form + zod using the same rules as the server: Indian mobile `^[6-9]\d{9}$` (optional +91), email, future date. Rate-limited on the server |
| Admin | JWT login (8 h, HS256), dashboard (totals, 14-day enquiry chart, status pie), CRUD for all entities, inline status changes, drag-and-drop SVG upload with mapping report and live preview (unmapped shapes outlined in red), enquiry inbox |
| Security | helmet, CORS, rate limits, zod validation, parameterised SQL only, SVG sanitised on both server and client (`<script>`, `on*`, `<foreignObject>` and external `href` are stripped), `.svg` + `image/svg+xml` + 2 MB limit + content sniffing (a PNG renamed to `.svg` is rejected), `X-Content-Type-Options: nosniff` on uploads |

## Tech stack

**Frontend:** React 18, Vite, React Router v6, Tailwind CSS, three + @react-three/fiber + @react-three/drei, svg-pan-zoom, axios, zustand, react-hook-form + zod, DOMPurify, Leaflet, lucide-react, react-hot-toast
**3D model:** Blender 5 (headless Python script, glTF export) · poppler + Pillow for the brochure extraction
**Backend:** Node.js 20+, Express, mysql2 (promise pool), MySQL 8 (portable SQL), jsonwebtoken, bcryptjs, multer, @xmldom/xmldom + xpath, helmet, cors, express-rate-limit, morgan, dotenv, zod
**Tooling:** npm workspaces, concurrently, ESLint, Prettier, Vitest + React Testing Library, Jest + Supertest, Docker Compose (MySQL + Adminer)

## Architecture

```mermaid
flowchart LR
  subgraph Browser["React SPA (Vite :5173)"]
    UI[Pages and components]
    T3[Three.js tower and 3D plan]
    SV[SVG viewer + DOMPurify]
    ST[(zustand + localStorage)]
  end
  subgraph API["Express REST API (:5050)"]
    R[Routes /api/*]
    MW[helmet · cors · rate-limit · zod · JWT]
    SVC[svgCheck.service<br/>parse · sanitise · map ids]
  end
  DB[(MySQL 8)]
  FS[/uploads: svg · images/]
  SEED[Seed scripts]
  EXT[(CubiCasa5K · OSM · Kaggle<br/>Poly Haven · Wikimedia)]

  UI -- axios JSON --> R
  SV -- GET /uploads/svg --> FS
  R --> MW --> SVC
  R -- parameterised SQL --> DB
  SVC --> FS
  EXT --> SEED --> DB
  SEED --> FS
```

### SVG viewer flow (synopsis slide 15)

```mermaid
flowchart TD
  A[User selects floor<br/>list or 3D tower click] --> B[GET /api/floors/:id]
  B -->|404 or svg_path null| F[Fallback card: Layout coming soon]
  B --> C[Fetch SVG text → DOMPurify → inline into DOM]
  C --> D[For each flat: querySelector #svg_element_id → fill by status]
  D --> E[Attach hover / click / keyboard handlers]
  E --> G[svg-pan-zoom: wheel · pinch · buttons]
  E --> H[Click → FlatDetailPanel]
```

## Database (ER diagram)

```mermaid
erDiagram
  SOCIETIES ||--o{ BUILDINGS : has
  BUILDINGS ||--o{ FLOORS : has
  FLOORS ||--o{ FLATS : has
  FLATS ||--o{ ENQUIRIES : receives
  USERS {
    int id PK
    varchar email UK
    varchar password_hash
    enum role
  }
  SOCIETIES {
    int id PK
    varchar name
    varchar slug UK
    varchar city
    varchar locality
    decimal latitude
    decimal longitude
    json amenities
    json gallery
    varchar developer
    varchar rera_number
    json details "specs, nearby, payment plan"
  }
  BUILDINGS {
    int id PK
    int society_id FK
    varchar name
    varchar slug
    int total_floors
    json footprint_geojson
    decimal floor_height_m
    varchar model_path "Blender GLB (optional)"
    json model_meta
  }
  FLOORS {
    int id PK
    int building_id FK
    int level "-1 basement, 0 ground"
    varchar label
    varchar svg_path
  }
  FLATS {
    int id PK
    int floor_id FK
    varchar flat_number
    varchar svg_element_id "maps to SVG id"
    enum unit_type "Apartment, Duplex, Shop"
    tinyint bhk
    int carpet_area_sqft
    int super_area_sqft
    int balcony_area_sqft
    int builtup_area_sqft
    json rooms
    enum facing
    bigint price_inr
    varchar price_note
    enum status
    json photos
    varchar source_ref
  }
  ENQUIRIES {
    int id PK
    int flat_id FK
    varchar name
    varchar phone
    varchar email
    date preferred_visit_date
    enum status
  }
```

Full schema: [`server/db/schema.sql`](server/db/schema.sql)

## Real open data (loaded by the seed scripts)

| Data | Source | How it is used |
|---|---|---|
| JK Residency | **GenX Infracon brochure** (PDF, 24-04-2025) | Areas, room sizes, plans, specs, RERA, photos. Vector walls are extracted from the PDF and turned into a 3D model in Blender (see above) |
| Floor plans | **CubiCasa5K** (Zenodo, CC BY-NC 4.0) | The seed reads the 5.4 GB zip's index with **HTTP range requests** and extracts only 30 `model.svg` files (~2 MB in total). Each floor plate is composed from 6 real units around a corridor with 2 lifts and 2 staircases. BHK = the number of `Space Bedroom` rooms in the unit |
| Tower footprints | **OpenStreetMap** Overpass API (ODbL) | Real `building=apartments` outlines near Whitefield and Powai, converted to local metres and extruded in Three.js |
| Price / area / BHK | **Kaggle** "Housing Prices in Metropolitan Areas of India" | A row with the same BHK is sampled per flat, and its price/sq ft is scaled to the society. Without Kaggle credentials, a clearly labelled **illustrative** fallback CSV is used (see `server/seed/data/sample/README.md`) |
| Photos | **Wikimedia Commons** API | Only CC BY / CC BY-SA / CC0 / PD files are kept; author and licence are stored and shown on every image |
| Lighting / materials | **Poly Haven** (CC0) | 1k HDRI + concrete texture saved to `client/public/assets/` |

`flats.source_ref` records the exact CubiCasa plan and price row behind each flat. All credits are in `server/seed/data/LICENSES.md` and on the in-app **Data & Asset Credits** page.

## Frontend-only deploy (Vercel)

For a showcase the site can run **without the Express API or MySQL**. `npm run build:static -w client` exports every read-only API response from the running local API into `client/public/snapshot/` (`client/scripts/snapshot.mjs`), builds with `VITE_STATIC=1` and copies `server/uploads` (images, floor SVGs, 3D models, renders) into `client/dist`. In that mode an axios adapter (`client/src/api/staticApi.js`) answers the API calls from the snapshot, with the same filters, sorting and paging as the server. Enquiries and admin are disabled. Deploy the folder with `vercel deploy client/dist --prod`; `client/public/vercel.json` adds the SPA routing.

## Getting started

### Prerequisites
- Node.js **20+** and npm
- MySQL **8+**, either via Docker (`docker compose`) or a local install (e.g. `brew install mysql`)
- *Optional:* Blender 4+/5 and poppler, only if you want to rebuild the JK Residency model from the brochure

### Run it

```bash
git clone https://github.com/shubhanghreyy/Luxury-Flat-View-3D.git && cd Luxury-Flat-View-3D
cp server/.env.example server/.env && cp client/.env.example client/.env
docker compose up -d            # MySQL on 3306, Adminer on http://localhost:8080
npm install                     # root: installs client + server workspaces
npm run seed                    # downloads datasets, builds SVGs, seeds DB
npm run dev                     # client http://localhost:5173 · API http://localhost:5050/api
npm test
```

Then open **http://localhost:5173**.

<details>
<summary>Without Docker (local MySQL)</summary>

```bash
brew install mysql && brew services start mysql
mysql -uroot -e "CREATE DATABASE floor_explorer; CREATE USER 'floor'@'localhost' IDENTIFIED BY 'floorpass'; CREATE USER 'floor'@'127.0.0.1' IDENTIFIED BY 'floorpass'; GRANT ALL ON floor_explorer.* TO 'floor'@'localhost'; GRANT ALL ON floor_explorer.* TO 'floor'@'127.0.0.1';"
```
The default `server/.env` values then work as they are.
</details>

> **Port note:** the API runs on **5050**, not 5000, because macOS uses port 5000 for the AirPlay Receiver. Change `PORT` in `server/.env` and `VITE_PROXY_TARGET` in `client/.env` if needed.

### Admin login
`http://localhost:5173/admin` → **admin@floorexplorer.dev** with the password set in `ADMIN_SEED_PASSWORD` (`server/.env`, default `Admin@12345`).

### Environment variables

| File | Variable | Purpose |
|---|---|---|
| `server/.env` | `PORT` | API port (5050) |
| | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection |
| | `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | `true` for a local MySQL 8/9 without TLS (only honoured for localhost) |
| | `JWT_SECRET`, `JWT_EXPIRES_IN` | Admin JWT (HS256, 8 h) |
| | `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` | Seeded admin account |
| | `KAGGLE_USERNAME`, `KAGGLE_KEY` | *Optional*: download the real Kaggle price dataset |
| | `UNSPLASH_ACCESS_KEY` | *Optional*, reserved; Wikimedia Commons is used by default |
| `client/.env` | `VITE_API_URL` | Leave empty in dev (Vite proxies `/api` and `/uploads`) |
| | `VITE_PROXY_TARGET` | Where the dev proxy sends requests (`http://localhost:5050`) |

`.env` files are git-ignored. Only the `.env.example` files are committed.

### Using the real Kaggle dataset
Either add `KAGGLE_USERNAME` / `KAGGLE_KEY` to `server/.env` (kaggle.com → Settings → *Create New Token*), or download the dataset and put `Bangalore.csv` and `Mumbai.csv` in `server/seed/data/kaggle/`. Then run `npm run seed` again.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Client (Vite :5173) and API (:5050) with reload |
| `npm run seed` | `00_init_db` (schema) → `01_download_datasets` → `02_build_floor_svgs` → `03_seed_db` |
| `npm test` | Jest + Supertest (server) and Vitest + RTL (client) |
| `npm run lint` | ESLint for both workspaces |
| `npm run build -w client` | Production build of the SPA |

Seed output: **3 societies, 5 buildings, 175 units**. Aurelia Heights and Verdant Court each have 2 towers × (Ground + 5 floors) × 6 flats = 144 flats, about 60% Available / 25% Booked / 15% Sold. JK Residency has 1 building with Basement + Ground + 6 floors and 31 units from the brochure (all Available, since the brochure gives no status). One floor (Aurelia Heights · Tower A · Floor 1) deliberately uses `flat-A107` in the SVG while the database has `flat-A106`, to demo the "unmapped flats" check.

## REST API (`/api`)

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/societies?city=&bhk=&minPrice=&maxPrice=&q=&sort=&page=` | List with `from_price`, counts, pagination |
| GET | `/societies/cities` | Distinct cities |
| GET | `/societies/:slug` | Details + buildings + amenities + gallery |
| GET | `/societies/:slug/buildings/:buildingSlug` | Building by slug (same payload as below) |
| GET | `/buildings/:id` | Building + floors (available/booked/sold counts) + footprint + `model_path` / `model_meta` (GLB) |
| GET | `/floors/:id` | `{ floor, svg_path, flats }`; 404 if missing, `svg_path: null` if no SVG |
| GET | `/flats/:id` | Full flat with society/building/floor names |
| GET | `/flats?ids=1,2,3` | Compare (max 3, otherwise 400) |
| POST | `/enquiries` | zod-validated, rate-limited, refuses Sold flats |
| GET | `/stats` | Home page totals + featured building |
| POST | `/auth/login` | `{ token, user }` |
| GET | `/auth/me` | Current admin |
| GET | `/admin/dashboard` | Totals, status split, enquiries per day |
| CRUD | `/admin/societies`, `/admin/buildings`, `/admin/floors`, `/admin/flats` | GET / POST / PUT `/:id` / DELETE `/:id` |
| PATCH | `/admin/flats/:id/status` | `{ status }` |
| GET / PATCH | `/admin/enquiries`, `/admin/enquiries/:id` | Inbox + status update |
| POST | `/admin/floors/:id/svg` | Multipart `file`, returns `{ mapped, total, unmappedSvgIds, flatsWithoutShape, sanitised }` |
| GET | `/admin/floors/:id/svg-report` | Mapping report for the current SVG |
| POST | `/admin/uploads/image` | jpg/png/webp, 5 MB |

Every admin route returns **401** without a valid token. Errors always look like `{ "error": { "code", "message" } }`.

## Tests

```
server  (Jest + Supertest)    27 tests — admin 401s, enquiry validation, SVG upload (.png, renamed PNG, script stripping, 5/6 report),
                                          filters + empty state, missing floor 404, svg_path null, compare max 3,
                                          status change reflected, every seeded svg_element_id exists in its SVG (except the demo one),
                                          JK Residency matches the brochure (31 units, duplex 601, 2 shops, GLB present)
client  (Vitest + RTL)        39 tests — EMI formula, ₹ formatting, phone/email/date validation, compare refuses a 4th flat,
                                          SVG sanitising + colours match status + recolour on change, click/Enter selection,
                                          filter dimming, unmapped outline + click feedback, zoom step, fallback card, legend counts,
                                          society list + empty state, basement/duplex/shop labels, SVG → 3D flat polygons,
                                          furniture placement (bedroom, sofa facing TV, empty passages, inscribed rectangle), layout keys
```

DB-backed server tests are skipped with a warning if the database has not been seeded.

## Project structure

```
├── docker-compose.yml          MySQL 8 + Adminer
├── package.json                npm workspaces: dev · seed · test · lint
├── README.md · DEMO_SCRIPT.md
├── screenshots/
├── server/
│   ├── src/
│   │   ├── index.js · app.js
│   │   ├── config/{db.js, dbOptions.js}
│   │   ├── middleware/{auth.js, validate.js, errorHandler.js, upload.js}
│   │   ├── routes/{auth,societies,buildings,floors,flats,enquiries,admin,stats}.routes.js
│   │   ├── controllers/{public,auth,admin}.controller.js
│   │   ├── services/svgCheck.service.js     parse · sanitise · list ids · mapping report
│   │   └── utils/{schemas.js, AppError.js, asyncHandler.js, json.js}
│   ├── db/{schema.sql, migrations/}
│   ├── seed/
│   │   ├── 00_init_db.js · 01_download_datasets.js · 02_build_floor_svgs.js · 03_seed_db.js
│   │   ├── config.js · lib/remoteZip.js     (HTTP-range ZIP reader for CubiCasa5K)
│   │   ├── demo/                            files for the admin upload demo
│   │   ├── blender/                         shared Blender code: materials, furniture library, CC0 textures
│   │   ├── jk/                              JK Residency: brochure extraction, plan analysis, furnishing, Blender build, data, seed helpers,
│   │   │                                    assets/ (GLBs, renders, plans, photos)
│   │   └── data/ (gitignored downloads, + LICENSES.md and sample/)
│   ├── uploads/{svg/, images/, models/}
│   └── tests/
└── client/
    ├── src/
    │   ├── main.jsx · App.jsx · routes.jsx · index.css
    │   ├── api/client.js
    │   ├── store/{shortlist.js, auth.js}
    │   ├── pages/{Home, SocietyList, SocietyDetail, BuildingView, Compare, Shortlist, Credits, NotFound}.jsx
    │   ├── pages/admin/{AdminLayout, Login, Dashboard, Societies, Buildings, Floors, Flats, Enquiries}.jsx
    │   ├── components/three/{BuildingTower3D, ModelTower3D, FloorPlan3D, SocietyPanorama, SceneEnv, interior}.jsx · facade.js
    │   ├── components/plan/{SvgFloorViewer, Legend, FloorSelector}.jsx · useFloorSvg.js
    │   ├── components/flat/{FlatDetailPanel, FlatCard, CompareTable, EmiCalculator}.jsx
    │   ├── components/forms/{EnquiryForm.jsx, enquirySchema.js}
    │   ├── components/ui/…
    │   ├── utils/{emi.js, format.js, furnish.js}
    │   └── test/
    └── public/ (favicon, models/furniture.glb built in Blender, assets/ downloaded by the seed)
```

## Licence & credits

The code is written for academic use. The data keeps its original licences. CubiCasa5K is **CC BY-NC 4.0 (non-commercial)**, so this project must not be used commercially without replacing those plans. The JK Residency brochure content (data, plans, render, photos) is © GenX Infracon Pvt Ltd and is used here only for this academic demo. See [`server/seed/data/LICENSES.md`](server/seed/data/LICENSES.md) and the in-app **Data & Asset Credits** page.
