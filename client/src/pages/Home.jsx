import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building, Building2, Home as HomeIcon, MapPin } from 'lucide-react';
import useFetch from '../components/ui/useFetch';
import BuildingTower3D from '../components/three/BuildingTower3D';
import ModelTower3D from '../components/three/ModelTower3D';
import Spinner from '../components/ui/Spinner';

export default function Home() {
  const stats = useFetch('/stats');
  const featured = stats.data?.data?.featured;
  const building = useFetch(featured ? `/buildings/${featured.building_id}` : null);
  const navigate = useNavigate();
  const s = stats.data?.data;
  const b = building.data?.data;

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(217,164,65,.12),transparent_60%)]" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="mb-4 inline-block rounded-full border border-gold/40 px-3 py-1 text-xs uppercase tracking-[0.2em] text-gold">
              Interactive floor plans · 3D towers
            </p>
            <h1 className="text-4xl leading-tight sm:text-5xl lg:text-6xl">
              Find your floor.
              <br />
              <span className="text-gold">Pick your flat.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-slate-300">
              Browse luxury societies in Bengaluru, Mumbai and Patna — including the real GenX JK
              Residency project with a Blender-built 3D model. Click a floor on the 3D tower,
              explore its live colour-coded plan and compare flats side by side.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/societies" className="btn-gold px-6 py-3 text-base">
                Explore societies <ArrowRight size={18} aria-hidden />
              </Link>
              {featured && (
                <Link
                  to={`/societies/${featured.society_slug}/buildings/${featured.building_slug}`}
                  className="btn-ghost px-6 py-3 text-base"
                >
                  Open {featured.society_name}
                </Link>
              )}
            </div>
            {s && (
              <dl
                className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4"
                aria-label="Platform statistics"
              >
                {[
                  ['Societies', s.societies, Building2],
                  ['Towers', s.buildings, Building],
                  ['Flats', s.flats, HomeIcon],
                  ['Available', s.available, MapPin],
                ].map(([label, value, Icon]) => (
                  <div key={label} className="card px-4 py-3">
                    <Icon size={16} className="text-gold" aria-hidden />
                    <dd className="mt-1 text-2xl font-bold text-white">{value}</dd>
                    <dt className="text-xs uppercase tracking-wider text-slate-400">{label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <div className="card relative p-2">
            {b ? (
              <>
                {b.model_path && b.model_meta ? (
                  <ModelTower3D
                    url={b.model_path}
                    meta={b.model_meta}
                    floors={b.floors}
                    autoRotate
                    className="h-[420px] sm:h-[500px]"
                    onSelectFloor={(f) =>
                      navigate(
                        `/societies/${b.society_slug}/buildings/${b.slug}?floor=${f.id}&view=tower`
                      )
                    }
                  />
                ) : (
                  <BuildingTower3D
                    floors={b.floors}
                    footprint={b.footprint_geojson}
                    autoRotate
                    className="h-[420px] sm:h-[500px]"
                    onSelectFloor={(f) =>
                      navigate(
                        `/societies/${b.society_slug}/buildings/${b.slug}?floor=${f.id}&view=2d`
                      )
                    }
                  />
                )}
                <p className="absolute left-5 top-5 rounded-lg bg-navy-900/80 px-3 py-1.5 text-sm">
                  <span className="font-display text-white">{b.society_name}</span>{' '}
                  <span className="text-slate-400">· {b.name}</span>
                  <br />
                  <span className="text-xs text-gold">
                    {b.model_path
                      ? 'Click any floor: it slides out and its flats pop up in 3D'
                      : 'Click any floor to open its plan'}
                  </span>
                </p>
              </>
            ) : (
              <div className="flex h-[420px] items-center justify-center">
                {stats.error ? (
                  <p className="p-6 text-center text-sm text-red-300">
                    API unavailable: {stats.error}
                  </p>
                ) : (
                  <Spinner label="Loading 3D tower…" />
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            [
              '1 · Pick a tower',
              'Real building footprints from OpenStreetMap, extruded into an interactive 3D tower.',
            ],
            [
              '2 · Click a floor',
              'Every floor opens a live SVG plan built from real CubiCasa5K apartment layouts.',
            ],
            [
              '3 · Choose your flat',
              'Colour-coded availability, EMI calculator, shortlist, compare and instant enquiry.',
            ],
          ].map(([t, d]) => (
            <div key={t} className="card p-6">
              <h3 className="text-lg text-gold">{t}</h3>
              <p className="mt-2 text-sm text-slate-300">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
