import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin, Search } from 'lucide-react';
import useFetch from '../components/ui/useFetch';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import Photo from '../components/ui/Photo';
import { formatPrice } from '../utils/format';

const PRICE_STEPS = [
  0, 2500000, 5000000, 7500000, 10000000, 15000000, 20000000, 30000000, 50000000, 100000000,
];

export default function SocietyList() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const cities = useFetch('/societies/cities');
  const query = Object.fromEntries([...params.entries()].filter(([, v]) => v !== ''));
  const { data, loading, error } = useFetch('/societies', query);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) =>
      v === '' || v == null ? next.delete(k) : next.set(k, String(v))
    );
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  // debounce search box
  useEffect(() => {
    const t = setTimeout(() => (q !== (params.get('q') || '') ? update({ q }) : null), 350);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const minIdx = PRICE_STEPS.indexOf(Number(params.get('minPrice') || 0));
  const maxIdx = params.get('maxPrice')
    ? PRICE_STEPS.indexOf(Number(params.get('maxPrice')))
    : PRICE_STEPS.length - 1;
  const rows = data?.data || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-4xl">Societies</h1>
      <p className="mt-2 text-slate-400">
        Premium residential communities with live floor-by-floor availability.
      </p>

      <section className="card mt-6 grid gap-4 p-4 md:grid-cols-12" aria-label="Filters">
        <div className="md:col-span-4">
          <label className="label" htmlFor="search">
            Search
          </label>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-500" aria-hidden />
            <input
              id="search"
              className="input pl-9"
              placeholder="Name, locality or city"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="city">
            City
          </label>
          <select
            id="city"
            className="input"
            value={params.get('city') || ''}
            onChange={(e) => update({ city: e.target.value })}
          >
            <option value="">All cities</option>
            {(cities.data?.data || []).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="bhk">
            BHK
          </label>
          <select
            id="bhk"
            className="input"
            value={params.get('bhk') || ''}
            onChange={(e) => update({ bhk: e.target.value })}
          >
            <option value="">Any</option>
            {[1, 2, 3, 4].map((b) => (
              <option key={b} value={b}>
                {b} BHK
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <span className="label" id="price-label">
            Price{' '}
            {formatPrice(PRICE_STEPS[minIdx]) === '—' ? '₹0' : formatPrice(PRICE_STEPS[minIdx])} –{' '}
            {formatPrice(PRICE_STEPS[maxIdx])}
            {maxIdx === PRICE_STEPS.length - 1 ? '+' : ''}
          </span>
          <div className="flex flex-col gap-1" aria-labelledby="price-label">
            <input
              type="range"
              aria-label="Minimum price"
              min={0}
              max={PRICE_STEPS.length - 1}
              value={minIdx < 0 ? 0 : minIdx}
              onChange={(e) => {
                const i = Math.min(Number(e.target.value), maxIdx - 1);
                update({ minPrice: i > 0 ? PRICE_STEPS[i] : '' });
              }}
              className="accent-[#d9a441]"
            />
            <input
              type="range"
              aria-label="Maximum price"
              min={0}
              max={PRICE_STEPS.length - 1}
              value={maxIdx < 0 ? PRICE_STEPS.length - 1 : maxIdx}
              onChange={(e) => {
                const i = Math.max(Number(e.target.value), minIdx + 1);
                update({ maxPrice: i < PRICE_STEPS.length - 1 ? PRICE_STEPS[i] : '' });
              }}
              className="accent-[#d9a441]"
            />
          </div>
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="sort">
            Sort
          </label>
          <select
            id="sort"
            className="input"
            value={params.get('sort') || 'name'}
            onChange={(e) => update({ sort: e.target.value })}
          >
            <option value="name">Name</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </section>

      <div className="mt-8">
        {loading ? (
          <Spinner label="Loading societies…" />
        ) : error ? (
          <EmptyState title="Could not load societies">{error}</EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState title="No societies match these filters">
            Try a different city, BHK or price range.
            <button
              className="btn-ghost mt-4"
              onClick={() => {
                setQ('');
                setParams({});
              }}
            >
              Clear filters
            </button>
          </EmptyState>
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-400">
              {data.total} {data.total === 1 ? 'society' : 'societies'}
            </p>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((s) => (
                <li key={s.id}>
                  <Link
                    to={`/societies/${s.slug}`}
                    className="card group block overflow-hidden transition hover:-translate-y-1 hover:border-gold/60"
                  >
                    <Photo src={s.cover_image} alt={`${s.name} exterior`} className="h-48" />
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-2xl group-hover:text-gold">{s.name}</h2>
                        {s.from_price && (
                          <p className="whitespace-nowrap text-right text-xs text-slate-400">
                            from
                            <br />
                            <span className="text-lg font-bold text-gold">
                              {formatPrice(s.from_price)}
                            </span>
                          </p>
                        )}
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-sm text-slate-400">
                        <MapPin size={14} aria-hidden /> {s.locality}, {s.city}
                      </p>
                      <p className="mt-3 text-xs text-slate-400">
                        {s.building_count} towers · {s.available_count}/{s.flat_count} available ·{' '}
                        {s.bhk_options.join(', ')} BHK
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            {data.totalPages > 1 && (
              <nav className="mt-8 flex justify-center gap-2" aria-label="Pagination">
                {Array.from({ length: data.totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    className={p === data.page ? 'btn-gold' : 'btn-ghost'}
                    onClick={() => update({ page: p })}
                    aria-current={p === data.page ? 'page' : undefined}
                  >
                    {p}
                  </button>
                ))}
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
