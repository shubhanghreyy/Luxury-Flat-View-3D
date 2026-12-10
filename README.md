# Luxury Society & Floor Layout Explorer

**An Interactive SVG-Based Floor Plan Platform with Three.js 3D**

VTU Mini Project (BIS585) · Dept. of ISE, Sir M. Visvesvaraya Institute of Technology · 2026-27

![3D tower](screenshots/03-3d-tower.png)

## What it is

Floor Layout Explorer is a full-stack web app for browsing premium residential societies floor by floor:

1. Browse **societies**. Filter them by city, BHK and price, and see "from ₹X Cr" pricing.
2. Open a **building** and see it as a **3D tower**. The tower is extruded from the building's real OpenStreetMap footprint.
3. **Click a floor on the tower**. The camera glides to it and the floor's **interactive SVG plan** opens, with each flat coloured by status (Available / Booked / Sold).
4. Click a flat to get the **detail panel**: price, areas, facing, photos, **EMI calculator**, shortlist, compare and **enquiry**.
5. Switch to **3D Plan** to see the same floor as a dollhouse. Walls are extruded from the SVG, and clicking a flat in 3D opens the same panel.
6. **Admins** manage societies, buildings, floors and flats, change flat status, and **upload floor SVGs without any code change**. Each upload is sanitised and checked against the database, and the result is reported, for example "5 / 6 mapped, unmapped: flat-A107".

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

## Features

| Area | Features |
|---|---|
| Catalogue | Society list with search, city / BHK / price-range filters, sort, pagination, empty states; society page with photo carousel (credited), amenities, OpenStreetMap / Leaflet map, tower cards |
| 3D Tower | Real OSM footprint extruded into stacked floors with glass and concrete materials, Poly Haven HDRI lighting, soft shadows and trees. Hovering a floor turns it gold and shows "Floor 3 · 4 available"; clicking opens its plan. Orbit controls with limits; the camera animates to the selected floor |
| 2D Plan | Sanitised inline SVG (DOMPurify). Flats are found by `#svg_element_id` and coloured by status. Hover tooltip, click, keyboard (Tab + Enter), svg-pan-zoom (wheel, pinch, buttons, reset), legend with live counts, BHK/status filter chips that dim non-matching flats, hatched pattern for Sold, "Layout coming soon" fallback |
| 3D Plan | Three.js `SVGLoader` parses the same SVG. Walls (`class*="Wall"`) are extruded and rooms (`class^="Space"`) are filled with the status colour; click a flat in 3D to open the panel |
| Flat panel | Status badge, BHK, carpet/super area, facing, price (₹ Cr / L), ₹/sq ft, photos, EMI calculator `EMI = P·r·(1+r)^n / ((1+r)^n − 1)`, shortlist, compare, enquiry (disabled for Sold) |
| Shortlist & compare | Zustand store persisted to localStorage, badge count in the navbar, up to 3 flats side by side with the best value per row highlighted, toast when adding a 4th |
| Enquiry | react-hook-form + zod using the same rules as the server: Indian mobile `^[6-9]\d{9}$` (optional +91), email, future date. Rate-limited on the server |
| Admin | JWT login (8 h, HS256), dashboard (totals, 14-day enquiry chart, status pie), CRUD for all entities, inline status changes, drag-and-drop SVG upload with mapping report and live preview (unmapped shapes outlined in red), enquiry inbox |
| Security | helmet, CORS, rate limits, zod validation, parameterised SQL only, SVG sanitised on both server and client (`<script>`, `on*`, `<foreignObject>` and external `href` are stripped), `.svg` + `image/svg+xml` + 2 MB limit + content sniffing (a PNG renamed to `.svg` is rejected), `X-Content-Type-Options: nosniff` on uploads |

## Tech stack

**Frontend:** React 18, Vite, React Router v6, Tailwind CSS, three + @react-three/fiber + @react-three/drei, svg-pan-zoom, axios, zustand, react-hook-form + zod, DOMPurify, Leaflet, lucide-react, react-hot-toast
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
  }
  BUILDINGS {
    int id PK
    int society_id FK
    varchar name
    varchar slug
    int total_floors
    json footprint_geojson
    decimal floor_height_m
  }
  FLOORS {
    int id PK
    int building_id FK
    int level
    varchar label
    varchar svg_path
  }
  FLATS {
    int id PK
    int floor_id FK
    varchar flat_number
    varchar svg_element_id "maps to SVG id"
    tinyint bhk
    int carpet_area_sqft
    int super_area_sqft
    enum facing
    bigint price_inr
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
| Floor plans | **CubiCasa5K** (Zenodo, CC BY-NC 4.0) | The seed reads the 5.4 GB zip's index with **HTTP range requests** and extracts only 30 `model.svg` files (~2 MB in total). Each floor plate is composed from 6 real units around a corridor with 2 lifts and 2 staircases. BHK = the number of `Space Bedroom` rooms in the unit |
| Tower footprints | **OpenStreetMap** Overpass API (ODbL) | Real `building=apartments` outlines near Whitefield, Powai and Gachibowli, converted to local metres and extruded in Three.js |
| Price / area / BHK | **Kaggle** "Housing Prices in Metropolitan Areas of India" | A row with the same BHK is sampled per flat, and its price/sq ft is scaled to the society. Without Kaggle credentials, a clearly labelled **illustrative** fallback CSV is used (see `server/seed/data/sample/README.md`) |
| Photos | **Wikimedia Commons** API | Only CC BY / CC BY-SA / CC0 / PD files are kept; author and licence are stored and shown on every image |
| Lighting / materials | **Poly Haven** (CC0) | 1k HDRI + concrete texture saved to `client/public/assets/` |

`flats.source_ref` records the exact CubiCasa plan and price row behind each flat. All credits are in `server/seed/data/LICENSES.md` and on the in-app **Data & Asset Credits** page.

## Getting started

### Prerequisites
- Node.js **20+** and npm
- MySQL **8+**, either via Docker (`docker compose`) or a local install (e.g. `brew install mysql`)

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
Either add `KAGGLE_USERNAME` / `KAGGLE_KEY` to `server/.env` (kaggle.com → Settings → *Create New Token*), or download the dataset and put `Bangalore.csv`, `Mumbai.csv` and `Hyderabad.csv` in `server/seed/data/kaggle/`. Then run `npm run seed` again.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Client (Vite :5173) and API (:5050) with reload |
| `npm run seed` | `00_init_db` (schema) → `01_download_datasets` → `02_build_floor_svgs` → `03_seed_db` |
| `npm test` | Jest + Supertest (server) and Vitest + RTL (client) |
| `npm run lint` | ESLint for both workspaces |
| `npm run build -w client` | Production build of the SPA |

Seed output: 3 societies × 2 towers × (Ground + 5 floors) × 6 flats = **216 flats**, about 60% Available / 25% Booked / 15% Sold. One floor (Aurelia Heights · Tower A · Floor 1) deliberately uses `flat-A107` in the SVG while the database has `flat-A106`, to demo the "unmapped flats" check.

## REST API (`/api`)

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/societies?city=&bhk=&minPrice=&maxPrice=&q=&sort=&page=` | List with `from_price`, counts, pagination |
| GET | `/societies/cities` | Distinct cities |
| GET | `/societies/:slug` | Details + buildings + amenities + gallery |
| GET | `/societies/:slug/buildings/:buildingSlug` | Building by slug (same payload as below) |
| GET | `/buildings/:id` | Building + floors (available/booked/sold counts) + footprint |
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
server  (Jest + Supertest)    26 tests — admin 401s, enquiry validation, SVG upload (.png, renamed PNG, script stripping, 5/6 report),
                                          filters + empty state, missing floor 404, svg_path null, compare max 3,
                                          status change reflected, every seeded svg_element_id exists in its SVG (except the demo one)
client  (Vitest + RTL)        29 tests — EMI formula, ₹ formatting, phone/email/date validation, compare refuses a 4th flat,
                                          SVG sanitising + colours match status + recolour on change, click/Enter selection,
                                          filter dimming, unmapped outline, fallback card, legend counts, society list + empty state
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
    │   ├── components/three/{BuildingTower3D, FloorPlan3D, SceneEnv}.jsx
    │   ├── components/plan/{SvgFloorViewer, Legend, FloorSelector}.jsx · useFloorSvg.js
    │   ├── components/flat/{FlatDetailPanel, FlatCard, CompareTable, EmiCalculator}.jsx
    │   ├── components/forms/{EnquiryForm.jsx, enquirySchema.js}
    │   ├── components/ui/…
    │   ├── utils/{emi.js, format.js}
    │   └── test/
    └── public/ (favicon, assets/ downloaded by the seed)
```

## Licence & credits

The code is written for academic use. The data keeps its original licences. CubiCasa5K is **CC BY-NC 4.0 (non-commercial)**, so this project must not be used commercially without replacing those plans. See [`server/seed/data/LICENSES.md`](server/seed/data/LICENSES.md) and the in-app **Data & Asset Credits** page.
