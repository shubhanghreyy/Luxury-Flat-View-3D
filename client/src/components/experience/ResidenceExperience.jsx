import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ChevronDown, ChevronUp, Footprints, Box, X, Info } from 'lucide-react';
import api, { assetUrl } from '../../api/client';
import { STATUS_COLORS, formatPrice, unitTypeLabel } from '../../utils/format';
import { flatKey } from '../three/ModelTower3D';
import WalkIn from './WalkIn';

/**
 * Premium "residence experience" built from the Cycles renders (server/seed/jk/blender_cinematic.py):
 * golden-hour hero with hoverable storeys → click: the floor zooms up to fill the screen as a furnished
 * cut-away with clickable residences → a residence cut-away with room labels → a cinematic walk-in.
 */
export default function ResidenceExperience({ building, onOpenFlat, onOpen3D }) {
  const cine = building.model_meta.cinematic;
  const base = cine.base;
  const floors = useMemo(
    () => [...building.floors].filter((f) => f.level >= 0).sort((a, b) => a.level - b.level),
    [building.floors]
  );
  const [flatsByFloor, setFlatsByFloor] = useState({});
  const [hover, setHover] = useState(null);
  const [zoom, setZoom] = useState(null); // { level, cx, cy } while the hero zooms into a storey
  const [floor, setFloor] = useState(null); // opened floor (full screen)
  const [flat, setFlat] = useState(null); // opened residence
  const [walk, setWalk] = useState(null); // { tag, flat }

  // prices + availability per floor for the hover cards
  useEffect(() => {
    let live = true;
    Promise.all(
      floors.map((f) => api.get(`/floors/${f.id}`).then((r) => [f.level, r.data.data.flats]))
    )
      .then((rows) => live && setFlatsByFloor(Object.fromEntries(rows)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [floors]);

  useEffect(() => {
    document.body.style.overflow = floor || walk ? 'hidden' : '';
    return () => (document.body.style.overflow = '');
  }, [floor, walk]);

  const [W, Hh] = cine.hero.size;
  const storeys = cine.hero.storeys;
  const openFloor = (f) => {
    const poly = storeys[f.level];
    if (!poly) return setFloor(f);
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
    const cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
    setZoom({ level: f.level, cx, cy });
    setTimeout(() => {
      setFloor(f);
      setZoom(null);
    }, 950);
  };

  return (
    <section
      className="relative isolate h-[calc(100svh-61px)] min-h-[600px] w-full overflow-hidden bg-black"
      data-testid="experience"
    >
      <div
        className="absolute inset-0 transition-transform duration-[950ms] ease-in"
        style={
          zoom
            ? { transform: 'scale(2.6)', transformOrigin: `${zoom.cx * 100}% ${zoom.cy * 100}%` }
            : undefined
        }
      >
        <img
          src={assetUrl(base + cine.hero.image)}
          alt={`${building.society_name} at golden hour`}
          className="absolute inset-0 h-full w-full animate-[kenburns_28s_ease-in-out_infinite_alternate] object-cover"
        />
        <svg
          viewBox={`0 0 ${W} ${Hh}`}
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
          role="list"
          aria-label="Floors"
        >
          {floors.map((f) => {
            const poly = storeys[f.level];
            if (!poly) return null;
            const active = hover?.level === f.level;
            return (
              <polygon
                key={f.id}
                role="listitem"
                tabIndex={0}
                aria-label={`${f.label}: ${f.available} available`}
                points={poly.map(([x, y]) => `${x * W},${y * Hh}`).join(' ')}
                className="cursor-pointer outline-none transition-all duration-300"
                fill={active ? 'rgba(232,194,122,0.28)' : 'rgba(255,255,255,0)'}
                stroke={active ? '#f3d9a4' : 'transparent'}
                strokeWidth={3}
                onMouseEnter={() => setHover(f)}
                onMouseLeave={() => setHover((h) => (h?.id === f.id ? null : h))}
                onFocus={() => setHover(f)}
                onClick={() => openFloor(f)}
                onKeyDown={(e) => e.key === 'Enter' && openFloor(f)}
              />
            );
          })}
        </svg>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-navy-900 to-transparent" />

      {/* headline */}
      <div className="pointer-events-none absolute left-6 top-24 max-w-xl sm:left-12 sm:top-28">
        <p className="text-xs uppercase tracking-[0.35em] text-gold-light">
          {building.society_name} · {building.city || 'Patna'}
        </p>
        <h1 className="mt-4 font-display text-5xl leading-[1.05] text-white drop-shadow-lg sm:text-7xl">
          Your Place,
          <br />
          <span className="italic text-gold-light">Your Pace.</span>
        </h1>
        <p className="mt-5 max-w-md text-base text-slate-200/90">
          Hover a floor of the tower to see what&apos;s available. Click it to step inside: every
          residence is furnished, lit and ready to walk through.
        </p>
      </div>

      {/* hover card for a storey */}
      {hover && !zoom && (
        <StoreyCard floor={hover} flats={flatsByFloor[hover.level]} poly={storeys[hover.level]} />
      )}

      <div className="pointer-events-none absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center text-[11px] uppercase tracking-[0.3em] text-white/70 sm:flex">
        Scroll
        <ChevronDown className="mt-1 animate-bounce" size={16} aria-hidden />
      </div>
      <p className="pointer-events-none absolute bottom-3 right-4 text-[10px] text-white/60">
        {cine.credit}
      </p>

      {createPortal(
        <>
          {floor && (
            <FloorStage
              key={floor.id}
              building={building}
              cine={cine}
              floor={floor}
              floors={floors}
              flats={flatsByFloor[floor.level] || []}
              onFloor={setFloor}
              onClose={() => {
                setFloor(null);
                setFlat(null);
              }}
              flat={flat}
              onFlat={setFlat}
              onWalk={(tag, f) => setWalk({ tag, flat: f })}
              onOpenFlat={onOpenFlat}
              onOpen3D={onOpen3D}
            />
          )}
          {walk && (
            <WalkIn
              base={base}
              shots={cine.walkins[walk.tag] || []}
              cutaway={cine.flats[walk.tag]}
              flat={walk.flat}
              onClose={() => setWalk(null)}
            />
          )}
        </>,
        document.body
      )}
    </section>
  );
}

function StoreyCard({ floor, flats, poly }) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const right = Math.max(...xs);
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const prices = (flats || [])
    .filter((f) => f.status === 'Available')
    .map((f) => Number(f.price_inr));
  const types = [...new Set((flats || []).map((f) => unitTypeLabel(f)))];
  return (
    <div
      className="pointer-events-none absolute z-10 w-72 -translate-y-1/2 animate-[fadein_.25s_ease-out] rounded-2xl border border-white/15 bg-black/55 p-4 text-white shadow-2xl backdrop-blur-md"
      style={{
        left: `min(calc(${Math.min(right, 0.78) * 100}% + 16px), calc(100% - 19rem))`,
        top: `${cy * 100}%`,
      }}
    >
      <p className="text-[10px] uppercase tracking-[0.3em] text-gold-light">
        {floor.level === 0 ? 'Ground' : `Level ${floor.level}`}
      </p>
      <p className="mt-1 font-display text-2xl">{floor.label}</p>
      <p className="mt-1 text-sm text-slate-200">
        {floor.total} {floor.level === 0 ? 'shops' : 'residences'} ·{' '}
        <span className="text-status-available">{floor.available} available</span>
      </p>
      {types.length > 0 && <p className="mt-0.5 text-xs text-slate-300">{types.join(' · ')}</p>}
      {prices.length > 0 && (
        <p className="mt-2 text-sm text-gold-light">from {formatPrice(Math.min(...prices))}*</p>
      )}
      <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-white/70">
        Click to explore →
      </p>
    </div>
  );
}

/** Full-screen furnished floor cut-away with clickable residences + side panel. */
function FloorStage({
  building,
  cine,
  floor,
  floors,
  flats,
  onFloor,
  onClose,
  flat,
  onFlat,
  onWalk,
  onOpenFlat,
  onOpen3D,
}) {
  const meta = building.model_meta;
  const plan = meta.levelPlans?.[floor.level];
  const shot = cine.floors[plan];
  const [hover, setHover] = useState(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 30);
    const onKey = (e) => e.key === 'Escape' && (flat ? onFlat(null) : onClose());
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [flat, onClose, onFlat]);
  const byKey = useMemo(() => new Map(flats.map((f) => [flatKey(f.svg_element_id), f])), [flats]);
  const idx = floors.findIndex((f) => f.id === floor.id);
  const layoutTag = (f) => cine.layoutOf?.[plan]?.[flatKey(f.svg_element_id)];

  return (
    <div
      className={`fixed inset-0 z-[70] overflow-hidden bg-[radial-gradient(ellipse_at_center,#1b2c45_0%,#0a1220_55%,#04080f_100%)] text-white transition-all duration-700 ${
        shown ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`${floor.label} — residences`}
      data-testid="floor-stage"
    >
      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 sm:px-8">
        <button
          onClick={flat ? () => onFlat(null) : onClose}
          className="flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm backdrop-blur hover:bg-white/10"
        >
          <ArrowLeft size={16} aria-hidden /> {flat ? floor.label : 'Back to tower'}
        </button>
        <p className="hidden text-xs uppercase tracking-[0.35em] text-white/60 sm:block">
          {building.society_name}
        </p>
        <button
          onClick={onClose}
          aria-label="Close"
          className="rounded-full border border-white/20 bg-white/5 p-2 backdrop-blur hover:bg-white/10"
        >
          <X size={18} />
        </button>
      </div>

      {/* floor switcher */}
      {!flat && (
        <div className="absolute left-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center gap-2 sm:flex">
          <button
            disabled={idx >= floors.length - 1}
            onClick={() => onFloor(floors[idx + 1])}
            className="rounded-full border border-white/20 p-2 disabled:opacity-30"
            aria-label="Floor above"
          >
            <ChevronUp size={18} />
          </button>
          {[...floors].reverse().map((f) => (
            <button
              key={f.id}
              onClick={() => onFloor(f)}
              className={`w-10 rounded-md py-1 text-xs ${f.id === floor.id ? 'bg-gold text-navy-900' : 'text-white/60 hover:text-white'}`}
            >
              {f.level === 0 ? 'G' : f.level}
            </button>
          ))}
          <button
            disabled={idx <= 0}
            onClick={() => onFloor(floors[idx - 1])}
            className="rounded-full border border-white/20 p-2 disabled:opacity-30"
            aria-label="Floor below"
          >
            <ChevronDown size={18} />
          </button>
        </div>
      )}

      {/* stage image */}
      <div className="absolute inset-0 flex items-center justify-center px-4 pb-6 pt-16 lg:pr-[400px]">
        {flat ? (
          <FlatCutaway cine={cine} tag={layoutTag(flat)} />
        ) : shot ? (
          <div
            className={`relative w-full max-w-[1500px] transition-all duration-[900ms] ease-out ${shown ? 'scale-100 opacity-100' : 'scale-75 opacity-0'}`}
            style={{ aspectRatio: `${shot.size[0]} / ${shot.size[1]}` }}
          >
            <img
              src={assetUrl(cine.base + shot.image)}
              alt={`${floor.label} furnished cut-away`}
              className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_40px_60px_rgba(0,0,0,0.6)]"
            />
            <svg
              viewBox={`0 0 ${shot.size[0]} ${shot.size[1]}`}
              className="absolute inset-0 h-full w-full"
            >
              {Object.entries(shot.flats).map(([key, poly]) => {
                const f = byKey.get(key);
                const active = hover === key;
                const color = f ? STATUS_COLORS[f.status] : '#ef4444';
                return (
                  <polygon
                    key={key}
                    points={poly
                      .map(([x, y]) => `${x * shot.size[0]},${y * shot.size[1]}`)
                      .join(' ')}
                    fill={active ? `${color}44` : 'transparent'}
                    stroke={active ? color : 'rgba(255,255,255,0.0)'}
                    strokeWidth={4}
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHover(key)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => f && onFlat(f)}
                  />
                );
              })}
            </svg>
            {Object.entries(shot.flats).map(([key, poly]) => {
              const f = byKey.get(key);
              if (!f) return null;
              const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
              const top = Math.min(...poly.map((p) => p[1]));
              return (
                <button
                  key={key}
                  onClick={() => onFlat(f)}
                  onMouseEnter={() => setHover(key)}
                  onMouseLeave={() => setHover(null)}
                  className={`absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold shadow-lg backdrop-blur transition ${
                    hover === key
                      ? 'scale-110 border-gold bg-black/80'
                      : 'border-white/20 bg-black/55'
                  }`}
                  style={{ left: `${cx * 100}%`, top: `calc(${top * 100}% - 6px)` }}
                >
                  <span
                    className="mr-1.5 inline-block h-2 w-2 rounded-full"
                    style={{ background: STATUS_COLORS[f.status] }}
                  />
                  {f.flat_number} · {unitTypeLabel(f)}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-white/60">This floor has no cut-away render yet.</p>
        )}
      </div>

      {/* side panel */}
      <aside className="absolute bottom-0 right-0 top-0 z-10 hidden w-[380px] overflow-y-auto border-l border-white/10 bg-black/35 p-6 pt-20 backdrop-blur-xl lg:block">
        {flat ? (
          <FlatPanel
            flat={flat}
            tag={layoutTag(flat)}
            cine={cine}
            onWalk={onWalk}
            onOpenFlat={onOpenFlat}
            onOpen3D={onOpen3D}
            floor={floor}
          />
        ) : (
          <>
            <p className="text-[10px] uppercase tracking-[0.35em] text-gold-light">
              {floor.level === 0 ? 'Ground' : `Level ${floor.level}`}
            </p>
            <h2 className="mt-2 font-display text-4xl">{floor.label}</h2>
            <p className="mt-2 text-sm text-white/70">
              {floor.total} {floor.level === 0 ? 'shops' : 'residences'} · {floor.available}{' '}
              available. Select a residence to step inside.
            </p>
            <ul className="mt-6 space-y-2">
              {flats.map((f) => (
                <li key={f.id}>
                  <button
                    onClick={() => onFlat(f)}
                    onMouseEnter={() => setHover(flatKey(f.svg_element_id))}
                    onMouseLeave={() => setHover(null)}
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-gold/60 hover:bg-white/10"
                  >
                    <span>
                      <span
                        className="mr-2 inline-block h-2 w-2 rounded-full"
                        style={{ background: STATUS_COLORS[f.status] }}
                      />
                      <span className="font-semibold">{f.flat_number}</span>
                      <span className="ml-2 text-sm text-white/60">
                        {unitTypeLabel(f)} · {f.carpet_area_sqft} sq ft
                      </span>
                    </span>
                    <span className="text-sm text-gold-light">{formatPrice(f.price_inr)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-6 flex gap-2 text-[11px] text-white/50">
              <Info size={14} className="shrink-0" aria-hidden /> Prices are indicative estimates,
              not from the brochure. Furniture is illustrative.
            </p>
          </>
        )}
      </aside>
    </div>
  );
}

function FlatCutaway({ cine, tag }) {
  const shot = cine.flats?.[tag];
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 30);
    return () => clearTimeout(t);
  }, [tag]);
  if (!shot)
    return <p className="text-white/60">Cut-away render not available for this residence.</p>;
  return (
    <div
      className={`relative w-full max-w-[1300px] transition-all duration-700 ease-out ${shown ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}
      style={{ aspectRatio: `${shot.size[0]} / ${shot.size[1]}` }}
    >
      <img
        src={assetUrl(cine.base + shot.image)}
        alt="Residence cut-away"
        className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_40px_60px_rgba(0,0,0,0.6)]"
      />
      {shot.rooms
        .filter((r) => !['passage', 'hall'].includes(r.kind))
        .map((r, i) => (
          <span
            key={i}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-black/55 px-2 py-0.5 text-center text-[11px] leading-tight text-white shadow backdrop-blur-sm"
            style={{ left: `${r.at[0] * 100}%`, top: `${r.at[1] * 100}%` }}
          >
            {r.name}
            {r.dims && <span className="block text-[10px] text-gold-light">{r.dims}</span>}
          </span>
        ))}
    </div>
  );
}

function FlatPanel({ flat, tag, cine, onWalk, onOpenFlat, onOpen3D, floor }) {
  const canWalk = !!cine.walkins?.[tag]?.length;
  const rows = [
    ['Configuration', unitTypeLabel(flat)],
    ['Carpet area', `${flat.carpet_area_sqft} sq ft`],
    flat.balcony_area_sqft && ['Balcony', `${flat.balcony_area_sqft} sq ft`],
    ['Super area', `${flat.super_area_sqft} sq ft`],
    flat.facing && ['Facing', flat.facing],
  ].filter(Boolean);
  return (
    <div className="animate-[fadein_.4s_ease-out]">
      <p className="text-[10px] uppercase tracking-[0.35em] text-gold-light">{floor.label}</p>
      <h2 className="mt-2 font-display text-4xl">Residence {flat.flat_number}</h2>
      <p className="mt-2 flex items-center gap-2 text-sm">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ background: STATUS_COLORS[flat.status] }}
        />
        {flat.status}
      </p>
      <p className="mt-4 text-3xl text-gold-light">{formatPrice(flat.price_inr)}*</p>
      <dl className="mt-5 grid grid-cols-2 gap-2">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-white/50">{k}</dt>
            <dd className="text-sm font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 space-y-2">
        <button
          disabled={!canWalk}
          onClick={() => onWalk(tag, flat)}
          className="btn-gold w-full justify-center py-3 text-base disabled:opacity-40"
          data-testid="start-walkin"
        >
          <Footprints size={18} aria-hidden /> Start the walk-in
        </button>
        <button
          onClick={() => onOpen3D?.(flat)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 py-2.5 text-sm hover:bg-white/10"
        >
          <Box size={16} aria-hidden /> Explore in live 3D
        </button>
        <button
          onClick={() => onOpenFlat?.(flat)}
          className="w-full rounded-xl py-2 text-sm text-white/70 underline-offset-4 hover:text-white hover:underline"
        >
          Full details, EMI &amp; enquiry →
        </button>
      </div>
      <p className="mt-6 text-[11px] text-white/50">
        *Indicative price, not from the brochure. Renders are illustrative.
      </p>
    </div>
  );
}
