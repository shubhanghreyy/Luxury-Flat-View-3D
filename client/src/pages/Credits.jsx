import { ExternalLink } from 'lucide-react';

const SOURCES = [
  {
    name: 'CubiCasa5K',
    what: 'Real apartment floor plans (SVG rooms and walls) composed into every floor plate.',
    license: 'CC BY-NC 4.0',
    by: 'Kalervo, Ylioinas, Häikiö, Karhu, Kannala — CubiCasa',
    url: 'https://zenodo.org/records/2613548',
  },
  {
    name: 'OpenStreetMap',
    what: 'Real residential building footprints near each locality (Overpass API), extruded into the 3D towers. Map tiles on society pages.',
    license: 'ODbL 1.0',
    by: '© OpenStreetMap contributors',
    url: 'https://www.openstreetmap.org/copyright',
  },
  {
    name: 'Housing Prices in Metropolitan Areas of India (Kaggle)',
    what: 'Price, area and BHK rows for the Bengaluru and Mumbai demo societies. A clearly-labelled fallback sample is used if the dataset is not downloaded.',
    license: 'See dataset page',
    by: 'Ruchi Bhatia (ruchi798)',
    url: 'https://www.kaggle.com/datasets/ruchi798/housing-prices-in-metropolitan-areas-of-india',
  },
  {
    name: 'GenX Infracon — JK Residency brochure (24-04-2025)',
    what: 'All JK Residency data: unit areas, room sizes, floor plans, specifications, amenities, RERA number and photos. The 3D model, furnished interiors and Cycles renders are generated in Blender (headless) from the brochure’s floor plans; furniture is illustrative. Prices are indicative estimates, not from the brochure.',
    license: '© GenX Infracon Pvt Ltd',
    by: 'GenX Infracon Pvt Ltd, Patna',
    url: 'https://www.blender.org',
  },
  {
    name: 'Poly Haven',
    what: 'Sky panoramas (Kloofendal 48d Partly Cloudy; Industrial Sunset 02 Pure Sky for the home-page renders) and HDRI lighting; photo-scanned 3D models (Island Tree 02, Quiver Tree 02, Shrub 04, Street Lamp 01) in the Blender site; grass, asphalt, paving and concrete textures; wood, laminate, tile, granite, leather, fabric and plaster textures used for the Blender furniture, floors and facades.',
    license: 'CC0',
    by: 'Poly Haven',
    url: 'https://polyhaven.com/license',
  },
  {
    name: 'Wikimedia Commons',
    what: 'Society and interior photographs; each photo shows its author and licence on the image.',
    license: 'CC BY / CC BY-SA / CC0 (per file)',
    by: 'Individual photographers (credited on each image)',
    url: 'https://commons.wikimedia.org',
  },
  {
    name: 'Open-source libraries',
    what: 'Blender (GPL), React, Three.js, react-three-fiber, drei, svg-pan-zoom, Leaflet, Tailwind CSS, Express, MySQL.',
    license: 'MIT / BSD / GPL (MySQL server)',
    by: 'Respective authors',
    url: 'https://github.com',
  },
];

export default function Credits() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-4xl">Data &amp; Asset Credits</h1>
      <p className="mt-2 text-slate-400">
        Built for academic, non-commercial use. Every dataset is loaded by the seed scripts and
        recorded in <code>server/seed/data/LICENSES.md</code>.
      </p>
      <ul className="mt-8 space-y-4">
        {SOURCES.map((s) => (
          <li key={s.name} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-xl">{s.name}</h2>
              <span className="chip chip-active">{s.license}</span>
            </div>
            <p className="mt-2 text-sm text-slate-300">{s.what}</p>
            <p className="mt-2 text-xs text-slate-400">{s.by}</p>
            <a
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-sm text-gold hover:underline"
            >
              Source <ExternalLink size={12} aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
