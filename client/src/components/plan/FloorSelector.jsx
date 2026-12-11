import { STATUS_COLORS } from '../../utils/format';

/** Vertical floor list (top floor first) with mini availability bars. */
export default function FloorSelector({ floors = [], selectedId, onSelect }) {
  const list = [...floors].sort((a, b) => b.level - a.level);
  return (
    <nav aria-label="Floors" className="flex flex-col gap-1.5">
      {list.map((f) => {
        const total = f.total || 1;
        const sel = f.id === selectedId;
        return (
          <button
            key={f.id}
            onClick={() => onSelect(f)}
            aria-current={sel ? 'true' : undefined}
            className={`rounded-xl border px-3 py-2 text-left transition ${sel ? 'border-gold bg-gold/10' : 'border-line/25 bg-navy-800 hover:border-line'}`}
          >
            <div className="flex items-center justify-between text-sm">
              <span className={`font-semibold ${sel ? 'text-gold' : 'text-white'}`}>{f.label}</span>
              <span className="text-xs text-slate-400">{f.available} avail.</span>
            </div>
            <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-navy-900" aria-hidden>
              <span
                style={{
                  width: `${(f.available / total) * 100}%`,
                  background: STATUS_COLORS.Available,
                }}
              />
              <span
                style={{ width: `${(f.booked / total) * 100}%`, background: STATUS_COLORS.Booked }}
              />
              <span
                style={{ width: `${(f.sold / total) * 100}%`, background: STATUS_COLORS.Sold }}
              />
            </div>
            {!f.svg_path && (
              <span className="mt-1 block text-[10px] uppercase tracking-wider text-slate-500">
                No layout yet
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
