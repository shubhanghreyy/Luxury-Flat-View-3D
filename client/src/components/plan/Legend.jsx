import { STATUSES, STATUS_COLORS } from '../../utils/format';

/** Legend with live counts + filter chips (BHK, status). Non-matching flats are dimmed. */
export default function Legend({ flats = [], filter, onFilterChange }) {
  const counts = Object.fromEntries(
    STATUSES.map((s) => [s, flats.filter((f) => f.status === s).length])
  );
  const bhks = [...new Set(flats.map((f) => f.bhk))].sort();
  const toggle = (key, value) => {
    const cur = filter[key] || [];
    onFilterChange({
      ...filter,
      [key]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value],
    });
  };
  const active = (filter.status?.length || 0) + (filter.bhk?.length || 0) > 0;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Legend and filters">
      {STATUSES.map((s) => (
        <button
          key={s}
          className={`chip ${filter.status?.includes(s) ? 'chip-active' : ''}`}
          onClick={() => toggle('status', s)}
          aria-pressed={!!filter.status?.includes(s)}
        >
          <span
            className="h-3 w-3 rounded-sm"
            style={{
              background: STATUS_COLORS[s],
              backgroundImage:
                s === 'Sold'
                  ? 'repeating-linear-gradient(45deg, transparent 0 2px, rgba(0,0,0,.35) 2px 3px)'
                  : undefined,
            }}
            aria-hidden
          />
          {s}{' '}
          <span className="text-slate-400" data-testid={`count-${s}`}>
            {counts[s]}
          </span>
        </button>
      ))}
      <span className="mx-1 h-5 w-px bg-line/30" aria-hidden />
      {bhks.map((b) => (
        <button
          key={b}
          className={`chip ${filter.bhk?.includes(b) ? 'chip-active' : ''}`}
          onClick={() => toggle('bhk', b)}
          aria-pressed={!!filter.bhk?.includes(b)}
        >
          {b} BHK
        </button>
      ))}
      {active && (
        <button
          className="text-xs text-gold underline"
          onClick={() => onFilterChange({ status: [], bhk: [] })}
        >
          Clear
        </button>
      )}
    </div>
  );
}
