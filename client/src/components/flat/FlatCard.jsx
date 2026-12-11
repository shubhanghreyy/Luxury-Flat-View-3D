import { Link } from 'react-router-dom';
import { GitCompare, Trash2 } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import { formatArea, formatPrice, unitTypeLabel } from '../../utils/format';

export default function FlatCard({ flat, onRemove, onCompare, inCompare }) {
  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-slate-400">
            {flat.society_name} · {flat.building_name}
            {flat.floor_label ? ` · ${flat.floor_label}` : ''}
          </p>
          <h3 className="text-xl">{flat.flat_number}</h3>
        </div>
        <StatusBadge status={flat.status} />
      </div>
      <div className="flex items-end justify-between">
        <div className="text-sm text-slate-300">
          {unitTypeLabel(flat)} · {formatArea(flat.carpet_area_sqft)}
        </div>
        <div className="text-lg font-bold text-gold">{formatPrice(flat.price_inr)}</div>
      </div>
      <div className="flex gap-2">
        {flat.society_slug && (
          <Link
            to={`/societies/${flat.society_slug}/buildings/${flat.building_slug}?flat=${flat.id}`}
            className="btn-ghost flex-1"
          >
            View on plan
          </Link>
        )}
        {onCompare && (
          <button
            className={inCompare ? 'btn-gold' : 'btn-ghost'}
            onClick={() => onCompare(flat)}
            aria-pressed={inCompare}
            aria-label={`Compare ${flat.flat_number}`}
          >
            <GitCompare size={16} />
          </button>
        )}
        {onRemove && (
          <button
            className="btn-ghost"
            onClick={() => onRemove(flat.id)}
            aria-label={`Remove ${flat.flat_number}`}
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
