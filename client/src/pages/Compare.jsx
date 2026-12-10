import { Link } from 'react-router-dom';
import { GitCompare } from 'lucide-react';
import useFetch from '../components/ui/useFetch';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import CompareTable from '../components/flat/CompareTable';
import { MAX_COMPARE, useShortlist } from '../store/shortlist';

export default function Compare() {
  const ids = useShortlist((s) => s.compare);
  const remove = useShortlist((s) => s.removeFromCompare);
  const { data, loading, error } = useFetch(ids.length ? '/flats' : null, { ids: ids.join(',') });
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl">Compare flats</h1>
      <p className="mt-2 text-slate-400">
        Up to {MAX_COMPARE} flats side by side. The best value in each row is highlighted.
      </p>
      <div className="mt-6">
        {!ids.length ? (
          <EmptyState title="Nothing to compare yet" icon={GitCompare}>
            Open a floor plan, click a flat and choose <b>Compare</b>, or pick flats from your{' '}
            <Link to="/shortlist" className="text-gold underline">
              shortlist
            </Link>
            .
          </EmptyState>
        ) : loading ? (
          <Spinner label="Loading flats…" />
        ) : error ? (
          <EmptyState title="Could not load flats">{error}</EmptyState>
        ) : (
          <CompareTable flats={data?.data || []} onRemove={remove} />
        )}
      </div>
    </div>
  );
}
