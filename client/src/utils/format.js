export const STATUS_COLORS = { Available: '#7fc8a0', Booked: '#f0bd4f', Sold: '#b8bec8' };
export const STATUSES = ['Available', 'Booked', 'Sold'];

/** ₹1.25 Cr / ₹85.4 L */
export function formatPrice(inr) {
  const n = Number(inr);
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2).replace(/\.?0+$/, '')} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1).replace(/\.0$/, '')} L`;
  return `₹${n.toLocaleString('en-IN')}`;
}
export const formatINR = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
export const formatArea = (n) => (n ? `${Number(n).toLocaleString('en-IN')} sq ft` : '—');
export const pricePerSqft = (f) =>
  f.price_inr && f.carpet_area_sqft ? Math.round(f.price_inr / f.carpet_area_sqft) : null;
export const floorName = (level) => {
  const n = Number(level);
  if (n === 0) return 'Ground Floor';
  if (n < 0) return n === -1 ? 'Basement' : `Basement ${-n}`;
  return `Floor ${n}`;
};
export const unitTypeLabel = (f) =>
  !f
    ? ''
    : f.unit_type === 'Shop' || Number(f.bhk) === 0
      ? 'Shop'
      : `${f.bhk} BHK${f.unit_type === 'Duplex' ? ' Duplex' : ''}`;
