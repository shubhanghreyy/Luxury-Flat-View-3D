import { X } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import { formatArea, formatPrice, pricePerSqft, unitTypeLabel } from '../../utils/format';

/** Side-by-side comparison; the best value in each comparable row is highlighted. */
const ROWS = [
  { key: 'bhk', label: 'Configuration', fmt: (f) => unitTypeLabel(f), best: 'max' },
  {
    key: 'carpet_area_sqft',
    label: 'Carpet area',
    fmt: (f) => formatArea(f.carpet_area_sqft),
    best: 'max',
  },
  {
    key: 'super_area_sqft',
    label: 'Super area',
    fmt: (f) => formatArea(f.super_area_sqft),
    best: 'max',
  },
  { key: 'facing', label: 'Facing', fmt: (f) => f.facing || '—' },
  { key: 'price_inr', label: 'Price', fmt: (f) => formatPrice(f.price_inr), best: 'min' },
  {
    key: 'ppsf',
    label: 'Price / sq ft',
    value: pricePerSqft,
    fmt: (f) => `₹${pricePerSqft(f)?.toLocaleString('en-IN')}`,
    best: 'min',
  },
  { key: 'floor_level', label: 'Floor', fmt: (f) => f.floor_label, best: 'max' },
  { key: 'society', label: 'Society', fmt: (f) => `${f.society_name}, ${f.city}` },
  { key: 'building', label: 'Building', fmt: (f) => f.building_name },
  { key: 'status', label: 'Status', fmt: (f) => <StatusBadge status={f.status} /> },
];

export function bestIndex(flats, row) {
  if (!row.best || flats.length < 2) return -1;
  const vals = flats.map((f) => (row.value ? row.value(f) : f[row.key]));
  if (vals.some((v) => v == null)) return -1;
  const target = row.best === 'max' ? Math.max(...vals) : Math.min(...vals);
  return vals.filter((v) => v === target).length === flats.length ? -1 : vals.indexOf(target);
}

export default function CompareTable({ flats, onRemove }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-line/20">
            <th className="p-4 text-left text-xs uppercase tracking-wider text-slate-400">Flat</th>
            {flats.map((f) => (
              <th key={f.id} className="p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl text-white">{f.flat_number}</span>
                  <button
                    className="btn-ghost px-2 py-1"
                    onClick={() => onRemove(f.id)}
                    aria-label={`Remove ${f.flat_number} from compare`}
                  >
                    <X size={14} />
                  </button>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => {
            const best = bestIndex(flats, row);
            return (
              <tr key={row.key} className="border-b border-line/10 last:border-0">
                <th
                  scope="row"
                  className="p-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400"
                >
                  {row.label}
                </th>
                {flats.map((f, i) => (
                  <td
                    key={f.id}
                    className={`p-4 ${i === best ? 'bg-status-available/10 font-semibold text-status-available' : 'text-slate-200'}`}
                  >
                    {row.fmt(f)}
                    {i === best && <span className="ml-2 text-[10px] uppercase">best</span>}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
