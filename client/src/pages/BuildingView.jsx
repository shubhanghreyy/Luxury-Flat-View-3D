import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Box, Building2, Layers } from 'lucide-react';
import api from '../api/client';
import useFetch from '../components/ui/useFetch';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import FloorSelector from '../components/plan/FloorSelector';
import Legend from '../components/plan/Legend';
import SvgFloorViewer, { LayoutFallback } from '../components/plan/SvgFloorViewer';
import useFloorSvg from '../components/plan/useFloorSvg';
import BuildingTower3D from '../components/three/BuildingTower3D';
import FloorPlan3D from '../components/three/FloorPlan3D';
import FlatDetailPanel from '../components/flat/FlatDetailPanel';

const TABS = [
  { id: 'tower', label: '3D Tower', icon: Building2 },
  { id: '2d', label: '2D Plan', icon: Layers },
  { id: '3d', label: '3D Plan', icon: Box },
];

export default function BuildingView() {
  const { slug, buildingSlug } = useParams();
  const [params, setParams] = useSearchParams();
  const building = useFetch(`/societies/${slug}/buildings/${buildingSlug}`);
  const b = building.data?.data;
  const view = params.get('view') || 'tower';
  const floorParam = Number(params.get('floor')) || null;
  const flatParam = Number(params.get('flat')) || null;
  const [filter, setFilter] = useState({ status: [], bhk: [] });

  const setQuery = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v == null ? next.delete(k) : next.set(k, String(v))));
    setParams(next, { replace: true });
  };

  // ?flat=ID (e.g. from shortlist) → jump to that flat's floor
  useEffect(() => {
    if (flatParam && !floorParam) {
      api.get(`/flats/${flatParam}`).then((r) => setQuery({ floor: r.data.data.floor_id, view: '2d' })).catch(() => {});
    }
  }, [flatParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedFloor = useMemo(() => {
    if (!b) return null;
    return b.floors.find((f) => f.id === floorParam) || [...b.floors].sort((x, y) => x.level - y.level)[Math.min(1, b.floors.length - 1)];
  }, [b, floorParam]);

  const floor = useFetch(selectedFloor ? `/floors/${selectedFloor.id}` : null);
  const floorData = floor.data?.data;
  const svg = useFloorSvg(floorData ? floorData.svg_path : undefined);
  const flats = floorData?.flats || [];
  const selectedFlat = flats.find((f) => f.id === flatParam) || null;

  if (building.loading) return <Spinner full label="Loading building…" />;
  if (building.error)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState title="Building not found">
          {building.error}
          <Link to={`/societies/${slug}`} className="btn-ghost mt-4">
            Back to society
          </Link>
        </EmptyState>
      </div>
    );

  const onSelectFloor = (f) => setQuery({ floor: f.id, flat: null, view: view === 'tower' ? '2d' : view });
  const onSelectFlat = (f) => setQuery({ flat: f.id });

  const planArea = () => {
    if (floor.loading || svg.status === 'loading') return <Spinner label="Loading floor plan…" />;
    if (floor.error) return <LayoutFallback message="Floor not found" detail={floor.error} />;
    if (svg.status === 'missing' || svg.status === 'error') return <LayoutFallback />;
    if (view === '3d') return <FloorPlan3D svgText={svg.svg} flats={flats} selectedSvgId={selectedFlat?.svg_element_id} onSelectFlat={onSelectFlat} />;
    return <SvgFloorViewer svg={svg.svg} flats={flats} filter={filter} selectedSvgId={selectedFlat?.svg_element_id} onSelectFlat={onSelectFlat} />;
  };

  return (
    <div className="mx-auto max-w-[1500px] px-4 py-6">
      <nav className="text-sm text-slate-400" aria-label="Breadcrumb">
        <Link to="/societies" className="hover:text-gold">
          Societies
        </Link>{' '}
        /{' '}
        <Link to={`/societies/${slug}`} className="hover:text-gold">
          {b.society_name}
        </Link>{' '}
        / <span className="text-white">{b.name}</span>
      </nav>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl">
          {b.society_name} <span className="text-gold">· {b.name}</span>
        </h1>
        <div className="flex rounded-xl border border-line/30 bg-navy-800 p-1" role="tablist" aria-label="View mode">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={view === t.id}
              onClick={() => setQuery({ view: t.id })}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${view === t.id ? 'bg-gold text-navy-900' : 'text-slate-300 hover:text-white'}`}
            >
              <t.icon size={15} aria-hidden /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[210px_minmax(0,1fr)_380px]">
        <aside className="order-2 lg:order-1">
          <h2 className="mb-2 font-sans text-xs font-semibold uppercase tracking-wider text-slate-400">Floors</h2>
          <FloorSelector floors={b.floors} selectedId={selectedFloor?.id} onSelect={onSelectFloor} />
        </aside>

        <section className="order-1 min-w-0 lg:order-2" aria-label="Viewer">
          {view === 'tower' ? (
            <div className="card p-2">
              <BuildingTower3D floors={b.floors} footprint={b.footprint_geojson} selectedFloorId={selectedFloor?.id} onSelectFloor={onSelectFloor} className="h-[480px] sm:h-[600px]" />
              <p className="px-3 py-2 text-sm text-slate-400">
                Hover a floor to see availability · <span className="text-gold">click a floor to open its plan</span>
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl">{selectedFloor?.label}</h2>
                <Legend flats={flats} filter={filter} onFilterChange={setFilter} />
              </div>
              {planArea()}
            </div>
          )}
        </section>

        <aside className="order-3 hidden lg:block" aria-label="Flat details">
          <div className="card sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto p-5">
            {selectedFlat ? (
              <FlatDetailPanel flatId={selectedFlat.id} onClose={() => setQuery({ flat: null })} />
            ) : (
              <div className="py-10 text-center text-sm text-slate-400">
                <Layers className="mx-auto mb-3 text-line" aria-hidden />
                {view === 'tower' ? 'Pick a floor on the tower to see its flats.' : 'Click a flat on the plan to see its details, EMI and enquiry options.'}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile: detail panel as a bottom sheet */}
      {selectedFlat && (
        <div className="fixed inset-x-0 bottom-0 z-40 max-h-[80vh] overflow-y-auto rounded-t-3xl border-t border-gold/40 bg-navy-800 p-5 shadow-2xl lg:hidden">
          <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-line/50" aria-hidden />
          <FlatDetailPanel flatId={selectedFlat.id} onClose={() => setQuery({ flat: null })} />
        </div>
      )}
    </div>
  );
}
