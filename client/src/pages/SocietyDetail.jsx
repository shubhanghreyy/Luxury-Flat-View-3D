import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import L from 'leaflet';
import useFetch from '../components/ui/useFetch';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import Photo from '../components/ui/Photo';
import { formatPrice } from '../utils/format';
import SocietyPanorama from '../components/three/SocietyPanorama';

function Gallery({ photos, name }) {
  const [i, setI] = useState(0);
  if (!photos.length) return <Photo className="h-80 rounded-2xl" alt={`${name} — no photos yet`} />;
  const p = photos[i];
  const go = (d) => setI((i + d + photos.length) % photos.length);
  return (
    <div className="relative" aria-roledescription="carousel" aria-label={`${name} gallery`}>
      <Photo
        className="h-72 rounded-2xl sm:h-96"
        src={p.url}
        alt={`${name} photo ${i + 1} of ${photos.length}`}
        credit={p.credit}
        license={p.license}
        source={p.source}
      />
      {photos.length > 1 && (
        <>
          <button
            className="btn-ghost absolute left-3 top-1/2 -translate-y-1/2 bg-navy-900/80 px-2"
            onClick={() => go(-1)}
            aria-label="Previous photo"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="btn-ghost absolute right-3 top-1/2 -translate-y-1/2 bg-navy-900/80 px-2"
            onClick={() => go(1)}
            aria-label="Next photo"
          >
            <ChevronRight size={18} />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {photos.map((_, k) => (
              <button
                key={k}
                className={`h-2 w-2 rounded-full ${k === i ? 'bg-gold' : 'bg-white/40'}`}
                onClick={() => setI(k)}
                aria-label={`Show photo ${k + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function OsmMap({ lat, lon, name }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || lat == null) return undefined;
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView([lat, lon], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    L.circleMarker([lat, lon], {
      radius: 10,
      color: '#d9a441',
      fillColor: '#d9a441',
      fillOpacity: 0.6,
    })
      .addTo(map)
      .bindPopup(name);
    return () => map.remove();
  }, [lat, lon, name]);
  return <div ref={ref} className="h-64 w-full" role="region" aria-label={`Map showing ${name}`} />;
}

export default function SocietyDetail() {
  const { slug } = useParams();
  const { data, loading, error, status } = useFetch(`/societies/${slug}`);
  const navigate = useNavigate();
  if (loading) return <Spinner full label="Loading society…" />;
  if (error)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState title={status === 404 ? 'Society not found' : 'Could not load society'}>
          {error}
          <Link to="/societies" className="btn-ghost mt-4">
            Back to societies
          </Link>
        </EmptyState>
      </div>
    );
  const s = data.data;
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <Link to="/societies" className="text-sm text-slate-400 hover:text-gold">
        ← All societies
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-5xl">{s.name}</h1>
          <p className="mt-2 flex items-center gap-1 text-slate-400">
            <MapPin size={16} aria-hidden /> {s.locality}, {s.city}
          </p>
          {s.details?.tagline && (
            <p className="mt-1 font-display text-lg italic text-gold">“{s.details.tagline}”</p>
          )}
        </div>
        {(s.developer || s.rera_number) && (
          <dl className="flex flex-wrap gap-3 text-sm" data-testid="developer-info">
            {s.developer && (
              <div className="rounded-xl border border-line/30 bg-navy-800 px-4 py-2">
                <dt className="text-xs text-slate-400">Developer</dt>
                <dd className="font-semibold text-white">{s.developer}</dd>
              </div>
            )}
            {s.rera_number && (
              <div className="rounded-xl border border-status-available/40 bg-navy-800 px-4 py-2">
                <dt className="text-xs text-slate-400">RERA approved</dt>
                <dd className="font-mono text-xs font-semibold text-status-available">
                  {s.rera_number}
                </dd>
              </div>
            )}
          </dl>
        )}
      </div>

      {s.buildings.length > 0 && (
        <section className="card mt-6 p-1.5" aria-label="3D site panorama">
          <SocietyPanorama
            society={s}
            onOpen={(b) => navigate(`/societies/${s.slug}/buildings/${b.slug}`)}
          />
        </section>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <Gallery photos={s.gallery || []} name={s.name} />
          <section>
            <h2 className="text-2xl">About</h2>
            <p className="mt-2 text-slate-300">{s.description}</p>
          </section>
          <section>
            <h2 className="text-2xl">Amenities</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {(s.amenities || []).map((a) => (
                <li key={a} className="chip">
                  <Check size={12} className="text-gold" aria-hidden /> {a}
                </li>
              ))}
            </ul>
          </section>
          {s.details?.specifications && (
            <section>
              <h2 className="text-2xl">Specifications</h2>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                {Object.entries(s.details.specifications).map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-line/20 bg-navy-800/70 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-gold">
                      {k}
                    </dt>
                    <dd className="mt-1 text-sm text-slate-300">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {s.details?.paymentPlan && (
            <section>
              <h2 className="text-2xl">Payment plan</h2>
              <table className="mt-3 w-full overflow-hidden rounded-xl text-sm">
                <tbody>
                  {s.details.paymentPlan.map(([stage, pct]) => (
                    <tr key={stage} className="border-b border-line/15 last:border-0">
                      <td className="py-1.5 text-slate-300">{stage}</td>
                      <td className="py-1.5 text-right font-semibold text-gold">{pct}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-500">
                Plus fixed charges of ₹5,00,000 (generator, lift, parking, intercom) as per the
                brochure.
              </p>
            </section>
          )}
          <section>
            <h2 className="text-2xl">Towers</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {s.buildings.map((b) => (
                <Link
                  key={b.id}
                  to={`/societies/${s.slug}/buildings/${b.slug}`}
                  className="card group flex items-center justify-between p-5 transition hover:border-gold/60"
                >
                  <div>
                    <h3 className="text-xl group-hover:text-gold">{b.name}</h3>
                    <p className="mt-1 text-sm text-slate-400">
                      {b.total_floors} floors · {b.available_count}/{b.flat_count} available
                    </p>
                    {b.from_price && (
                      <p className="mt-1 text-sm text-gold">
                        from {formatPrice(b.from_price)}
                        {s.rera_number ? ' (indicative)' : ''}
                      </p>
                    )}
                    {!!b.has_model && (
                      <p className="mt-1 text-[11px] uppercase tracking-wider text-status-available">
                        Blender 3D model · floors pop out
                      </p>
                    )}
                  </div>
                  <span className="btn-gold">
                    3D view <ArrowRight size={16} aria-hidden />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>
        <aside className="space-y-4">
          <div className="card overflow-hidden">
            <OsmMap lat={s.latitude} lon={s.longitude} name={s.name} />
            <p className="p-3 text-xs text-slate-400">
              {s.locality}, {s.city} · {Number(s.latitude).toFixed(4)},{' '}
              {Number(s.longitude).toFixed(4)}
              {s.details?.locationNote && (
                <span className="block text-slate-500">{s.details.locationNote}</span>
              )}
            </p>
          </div>
          {s.details?.nearby && (
            <div className="card p-4">
              <h2 className="text-lg">Nearby</h2>
              <ul className="mt-2 divide-y divide-line/15 text-sm">
                {s.details.nearby.map(([place, dist]) => (
                  <li key={place} className="flex justify-between gap-2 py-1.5">
                    <span className="text-slate-300">{place}</span>
                    <span className="text-gold">{dist}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {s.details?.credit && (
            <p className="px-1 text-[11px] text-slate-500">Source: {s.details.credit}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
