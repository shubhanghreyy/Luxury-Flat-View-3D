import { STATUS_COLORS } from '../../utils/format';

/** Status is shown with colour + text + an icon/pattern so it is not conveyed by colour alone. */
export default function StatusBadge({ status, className = '' }) {
  const icon = { Available: '●', Booked: '◐', Sold: '✕' }[status] || '•';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-navy-900 ${className}`}
      style={{
        background: STATUS_COLORS[status] || '#8fa3bf',
        backgroundImage:
          status === 'Sold'
            ? 'repeating-linear-gradient(45deg, transparent 0 4px, rgba(0,0,0,.12) 4px 6px)'
            : undefined,
      }}
    >
      <span aria-hidden>{icon}</span>
      {status}
    </span>
  );
}
