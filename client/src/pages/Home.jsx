import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building, Building2, Home as HomeIcon, MapPin } from 'lucide-react';
import useFetch from '../components/ui/useFetch';
import BuildingTower3D from '../components/three/BuildingTower3D';
import ModelTower3D from '../components/three/ModelTower3D';
import Spinner from '../components/ui/Spinner';
import ResidenceExperience from '../components/experience/ResidenceExperience';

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
        {b?.model_meta?.cinematic ? (
          <ResidenceExperience
            building={b}
            onOpenFlat={(f) =>
              navigate(
                `/societies/${b.society_slug}/buildings/${b.slug}?floor=${f.floor_id}&flat=${f.id}&view=2d`
              )
            }
            onOpen3D={(f) =>
              navigate(
                `/societies/${b.society_slug}/buildings/${b.slug}?floor=${f.floor_id}&flat=${f.id}&view=tower`
              )
            }
          />
        ) : (
          <div className="mx-auto max-w-[1600px] px-3 pt-4 sm:px-4">
            {/* Large, full-width 3D view of the featured (Blender-built) tower */}
            <div className="card relative overflow-hidden p-1.5" data-testid="hero-3d">
              {b ? (
                b.model_path && b.model_meta ? (
                  <ModelTower3D
                    url={b.model_path}
                    meta={b.model_meta}
                    floors={b.floors}
                    autoRotate
                    shift={0.2}
                    className="h-[68vh] min-h-[520px] lg:h-[78vh]"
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
                    paletteIndex={b.id}
                    autoRotate
                    className="h-[68vh] min-h-[520px] lg:h-[78vh]"
                    onSelectFloor={(f) =>
                      navigate(
                        `/societies/${b.society_slug}/buildings/${b.slug}?floor=${f.id}&view=2d`
                      )
                    }
                  />
                )
              ) : (
                <div className="flex h-[68vh] min-h-[520px] items-center justify-center lg:h-[78vh]">
                  {stats.error ? (
                    <p className="p-6 text-center text-sm text-red-300">
                      API unavailable: {stats.error}
                    </p>
                  ) : (
                    <Spinner label="Loading 3D tower…" />
                  )}
                </div>
              )}
              <div className="pointer-events-none absolute left-4 top-4 max-w-md rounded-2xl border border-white/10 bg-navy-900/80 p-5 shadow-2xl backdrop-blur sm:left-6 sm:top-6 sm:p-6">
                <p className="mb-3 inline-block rounded-full border border-gold/40 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-gold">
                  Interactive floor plans · 3D towers
                </p>
                <h1 className="text-3xl leading-tight sm:text-4xl lg:text-5xl">
                  Find your floor.
                  <br />
                  <span className="text-gold">Pick your flat.</span>
                </h1>
                {b && (
                  <p className="mt-3 text-sm text-slate-200">
                    <span className="font-display text-white">{b.society_name}</span>
                    <span className="text-slate-400"> · {b.name}</span>
                    <br />
                    <span className="text-gold">
                      {b.model_path
                        ? 'Click any floor: it slides out of the tower with its furnished flats'
                        : 'Click any floor to open its plan'}
                    </span>
                  </p>
                )}
                <div className="pointer-events-auto mt-5 flex flex-wrap gap-2">
                  <Link to="/societies" className="btn-gold px-5 py-2.5">
                    Explore societies <ArrowRight size={18} aria-hidden />
                  </Link>
                  {featured && (
                    <Link
                      to={`/societies/${featured.society_slug}/buildings/${featured.building_slug}`}
                      className="btn-ghost bg-navy-900/60 px-5 py-2.5"
                    >
                      Open {featured.society_name}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="mx-auto max-w-7xl px-4 pt-8">
          <p className="max-w-3xl text-lg text-slate-300">
            Browse luxury societies in Bengaluru, Mumbai and Patna, including the real GenX JK
            Residency project, modelled in Blender with painted facades, floor finishes and
            furniture. Click a floor on the 3D tower, walk into a flat, explore its live
            colour-coded plan and compare flats side by side.
          </p>
          {s && (
            <dl
              className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4"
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
