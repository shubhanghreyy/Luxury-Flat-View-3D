import { useState } from 'react';
import toast from 'react-hot-toast';
import { Compass, GitCompare, Heart, Ruler, Send, X } from 'lucide-react';
import useFetch from '../ui/useFetch';
import Spinner from '../ui/Spinner';
import StatusBadge from '../ui/StatusBadge';
import Photo from '../ui/Photo';
import Modal from '../ui/Modal';
import EmiCalculator from './EmiCalculator';
import EnquiryForm from '../forms/EnquiryForm';
import { useShortlist } from '../../store/shortlist';
import { formatArea, formatPrice, pricePerSqft, unitTypeLabel } from '../../utils/format';

export default function FlatDetailPanel({ flatId, onClose }) {
  const { data, loading, error } = useFetch(flatId ? `/flats/${flatId}` : null);
  const [enquire, setEnquire] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  const shortlisted = useShortlist((s) => s.items.some((i) => i.id === flatId));
  const toggle = useShortlist((s) => s.toggle);
  const addToCompare = useShortlist((s) => s.addToCompare);

  if (!flatId) return null;
  if (loading) return <Spinner label="Loading flat…" />;
  if (error) return <p className="p-4 text-sm text-red-300">{error}</p>;
  const flat = data?.data;
  if (!flat) return null;
  const photos = flat.photos || [];
  const photo = photos[photoIdx % (photos.length || 1)];
  const sold = flat.status === 'Sold';

  const compare = () => {
    const r = addToCompare(flat);
    if (!r.ok) toast.error('You can compare up to 3 flats. Remove one first.');
    else
      toast.success(
        r.reason === 'already' ? 'Already in compare' : `${flat.flat_number} added to compare`
      );
  };

  return (
    <article className="flex flex-col gap-4" aria-label={`Flat ${flat.flat_number} details`}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">
            {flat.society_name} · {flat.building_name} · {flat.floor_label}
          </p>
          <h2 className="mt-1 text-3xl">{flat.flat_number}</h2>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={flat.status} />
          {onClose && (
            <button className="btn-ghost px-2 py-1" onClick={onClose} aria-label="Close details">
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      <Photo
        className="h-44 rounded-xl"
        src={photo?.url}
        alt={`Representative interior photo for ${flat.flat_number}`}
        credit={photo?.credit}
        license={photo?.license}
        source={photo?.source}
      />
      {photos.length > 1 && (
        <div className="flex gap-2" role="tablist" aria-label="Photos">
          {photos.map((p, i) => (
            <button
              key={i}
              className={`h-1.5 flex-1 rounded-full ${i === photoIdx ? 'bg-gold' : 'bg-navy-600'}`}
              onClick={() => setPhotoIdx(i)}
              aria-label={`Photo ${i + 1}`}
            />
          ))}
        </div>
      )}

      <div>
        <p className="text-3xl font-bold text-gold">{formatPrice(flat.price_inr)}</p>
        <p className="text-xs text-slate-400">
          ₹{pricePerSqft(flat)?.toLocaleString('en-IN')} / sq ft (carpet)
        </p>
        {flat.price_note && (
          <p
            className="mt-2 rounded-lg border border-gold/30 bg-gold/5 px-3 py-2 text-[11px] leading-snug text-amber-100/90"
            data-testid="price-note"
          >
            <strong className="text-gold">Indicative price — not from brochure.</strong>{' '}
            {flat.price_note.replace(/^Indicative estimate[^.]*\.\s*/, '')}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        {[
          ['Configuration', unitTypeLabel(flat)],
          ['Facing', flat.facing || '—', Compass],
          ['Carpet area', formatArea(flat.carpet_area_sqft), Ruler],
          ...(flat.balcony_area_sqft
            ? [['Balcony area', formatArea(flat.balcony_area_sqft), Ruler]]
            : []),
          ...(flat.builtup_area_sqft
            ? [['Built-up area', formatArea(flat.builtup_area_sqft), Ruler]]
            : []),
          ['Super area', formatArea(flat.super_area_sqft), Ruler],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-navy-900/70 px-3 py-2">
            <dt className="text-xs text-slate-400">{k}</dt>
            <dd className="font-semibold text-white">{v}</dd>
          </div>
        ))}
      </dl>

      {flat.rooms?.length > 0 && (
        <div>
          <h3 className="mb-1.5 font-sans text-xs font-semibold uppercase tracking-wider text-slate-400">
            Room sizes (brochure)
          </h3>
          <ul
            className="divide-y divide-line/15 rounded-xl bg-navy-900/70 px-3 text-sm"
            data-testid="room-list"
          >
            {flat.rooms.map((r, i) => (
              <li key={i} className="flex justify-between gap-3 py-1.5">
                <span className="text-slate-300">{r.name}</span>
                <span className="font-mono text-xs text-white">{r.size}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          className={shortlisted ? 'btn-gold' : 'btn-ghost'}
          onClick={() => {
            const added = toggle(flat);
            toast.success(
              added
                ? `${flat.flat_number} added to shortlist`
                : `${flat.flat_number} removed from shortlist`
            );
          }}
          aria-pressed={shortlisted}
        >
          <Heart size={16} fill={shortlisted ? 'currentColor' : 'none'} aria-hidden />{' '}
          {shortlisted ? 'Shortlisted' : 'Add to shortlist'}
        </button>
        <button className="btn-ghost" onClick={compare}>
          <GitCompare size={16} aria-hidden /> Compare
        </button>
        <button
          className="btn-gold col-span-2"
          disabled={sold}
          onClick={() => setEnquire(true)}
          title={sold ? 'This flat is sold' : undefined}
        >
          <Send size={16} aria-hidden /> {sold ? 'Sold — enquiries closed' : 'Send enquiry'}
        </button>
      </div>

      <EmiCalculator price={flat.price_inr} />

      {flat.source_ref && (
        <p className="text-[10px] text-slate-500">Data source: {flat.source_ref}</p>
      )}

      <Modal open={enquire} onClose={() => setEnquire(false)} title="Send an enquiry">
        <EnquiryForm flat={flat} onDone={() => setEnquire(false)} />
      </Modal>
    </article>
  );
}
