import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { assetUrl } from '../../api/client';
import { unitTypeLabel } from '../../utils/format';

const MAP_MS = 1700; // zoomed-out: the cut-away glides to the next room
const ROOM_MS = 5200; // then we step into it (eye-level still, slow camera drift)

/**
 * Cinematic walk-in: for every room, the residence cut-away first zooms towards the room (seen from above,
 * "zoomed out"), then cross-fades into the eye-level render with a slow dolly. Captions + story-style progress.
 */
export default function WalkIn({ base, shots, cutaway, flat, onClose }) {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState('map');
  const [paused, setPaused] = useState(false);
  const n = shots.length;

  const go = useCallback(
    (k) => {
      if (k >= n) return onClose();
      setI(Math.max(0, k));
      setPhase('map');
    },
    [n, onClose]
  );

  useEffect(() => {
    if (paused || !n) return undefined;
    const t = setTimeout(
      () => (phase === 'map' ? setPhase('room') : go(i + 1)),
      phase === 'map' ? MAP_MS : ROOM_MS
    );
    return () => clearTimeout(t);
  }, [phase, i, paused, n, go]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(i + 1);
      if (e.key === 'ArrowLeft') go(i - 1);
      if (e.key === ' ') setPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [i, go, onClose]);

  if (!n) return null;
  const shot = shots[i];
  // where is this room on the cut-away? (match by name, then by kind)
  const label =
    cutaway?.rooms.find((r) => r.name === shot.name) ||
    cutaway?.rooms.find((r) => r.kind === shot.kind);
  const at = label?.at || [0.5, 0.5];

  return (
    <div
      className="fixed inset-0 z-[80] overflow-hidden bg-black text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Walk-in"
      data-testid="walkin"
    >
      {/* 1 · zoomed-out: cut-away gliding to the room */}
      {cutaway && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(ellipse_at_center,#1b2c45_0%,#04080f_100%)] transition-opacity duration-700"
          style={{ opacity: phase === 'map' ? 1 : 0 }}
        >
          <div
            className="relative w-[92vw] max-w-[1400px] transition-transform ease-in-out"
            style={{
              aspectRatio: `${cutaway.size[0]} / ${cutaway.size[1]}`,
              transitionDuration: `${MAP_MS + 300}ms`,
              transformOrigin: `${at[0] * 100}% ${at[1] * 100}%`,
              transform: phase === 'map' ? 'scale(2.1)' : 'scale(2.6)',
            }}
          >
            <img
              src={assetUrl(base + cutaway.image)}
              alt=""
              className="absolute inset-0 h-full w-full object-contain"
            />
            <span
              className="absolute h-6 w-6 rounded-full bg-gold/80"
              style={{
                left: `${at[0] * 100}%`,
                top: `${at[1] * 100}%`,
                transform: 'translate(-50%,-50%)',
              }}
            />
            <span
              className="absolute h-6 w-6 animate-[pulse-ring_1.4s_ease-out_infinite] rounded-full border-2 border-gold"
              style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* 2 · eye level: the room itself, with a slow dolly */}
      {shots.map((s, k) => (
        <img
          key={s.image}
          src={assetUrl(base + s.image)}
          alt={s.title}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
          style={{
            opacity: k === i && phase === 'room' ? 1 : 0,
            animation:
              k === i && phase === 'room'
                ? `${k % 2 ? 'kb-out' : 'kb-in'} ${ROOM_MS + 1200}ms ease-out forwards`
                : 'none',
            animationPlayState: paused ? 'paused' : 'running',
          }}
        />
      ))}
      {/* preload next */}
      {shots[i + 1] && <link rel="preload" as="image" href={assetUrl(base + shots[i + 1].image)} />}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/40" />

      {/* progress */}
      <div className="absolute inset-x-5 top-4 z-10 flex gap-1.5 sm:inset-x-8">
        {shots.map((s, k) => (
          <div key={s.image} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full origin-left bg-white"
              style={
                k < i
                  ? { transform: 'scaleX(1)' }
                  : k === i
                    ? {
                        animation: `progress ${MAP_MS + ROOM_MS}ms linear forwards`,
                        animationPlayState: paused ? 'paused' : 'running',
                      }
                    : { transform: 'scaleX(0)' }
              }
              key={`${k}-${i}`}
            />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-5 top-9 z-10 flex items-center justify-between sm:inset-x-8">
        <p className="text-xs uppercase tracking-[0.3em] text-white/80">
          Residence {flat.flat_number} · {unitTypeLabel(flat)}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play' : 'Pause'}
            className="rounded-full border border-white/25 bg-black/30 p-2 backdrop-blur hover:bg-white/10"
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <button
            onClick={onClose}
            aria-label="Close walk-in"
            className="rounded-full border border-white/25 bg-black/30 p-2 backdrop-blur hover:bg-white/10"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* caption */}
      <div
        key={`${i}-${phase}`}
        className="absolute bottom-10 left-6 z-10 max-w-xl animate-[fadein_.6s_ease-out] sm:left-12"
      >
        <p className="text-[11px] uppercase tracking-[0.35em] text-gold-light">
          {phase === 'map' ? `Room ${i + 1} of ${n}` : shot.dims || shot.name}
        </p>
        <h3 className="mt-2 font-display text-4xl sm:text-6xl">{shot.title}</h3>
      </div>

      <button
        onClick={() => go(i - 1)}
        aria-label="Previous room"
        className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/30 p-3 backdrop-blur hover:bg-black/50"
      >
        <ChevronLeft />
      </button>
      <button
        onClick={() => go(i + 1)}
        aria-label="Next room"
        className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/30 p-3 backdrop-blur hover:bg-black/50"
      >
        <ChevronRight />
      </button>
      <p className="pointer-events-none absolute bottom-3 right-4 z-10 text-[10px] text-white/50">
        Rendered in Blender (Cycles) from the brochure plan · furniture illustrative
      </p>
    </div>
  );
}
