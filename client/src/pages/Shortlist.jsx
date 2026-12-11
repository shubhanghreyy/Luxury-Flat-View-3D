import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Heart } from 'lucide-react';
import EmptyState from '../components/ui/EmptyState';
import FlatCard from '../components/flat/FlatCard';
import { useShortlist } from '../store/shortlist';

export default function Shortlist() {
  const { items, compare, remove, addToCompare, removeFromCompare, clear } = useShortlist();
  const onCompare = (flat) => {
    if (compare.includes(flat.id)) return removeFromCompare(flat.id);
    const r = addToCompare(flat);
    if (!r.ok) toast.error('You can compare up to 3 flats. Remove one first.');
  };
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl">Your shortlist</h1>
          <p className="mt-2 text-slate-400">Saved on this device. Select up to 3 to compare.</p>
        </div>
        {items.length > 0 && (
          <div className="flex gap-2">
            <Link to="/compare" className="btn-gold">
              Compare ({compare.length})
            </Link>
            <button className="btn-ghost" onClick={clear}>
              Clear all
            </button>
          </div>
        )}
      </div>
      <div className="mt-6">
        {items.length === 0 ? (
          <EmptyState title="Your shortlist is empty" icon={Heart}>
            Tap <b>Add to shortlist</b> on any flat.{' '}
            <Link to="/societies" className="text-gold underline">
              Browse societies
            </Link>
          </EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((f) => (
              <FlatCard
                key={f.id}
                flat={f}
                onRemove={remove}
                onCompare={onCompare}
                inCompare={compare.includes(f.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
