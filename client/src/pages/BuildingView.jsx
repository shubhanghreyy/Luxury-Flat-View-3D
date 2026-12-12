import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Box, Building2, Eye, Layers, Orbit, X } from 'lucide-react';
import toast from 'react-hot-toast';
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
import ModelTower3D, { flatKey } from '../components/three/ModelTower3D';
import FlatDetailPanel from '../components/flat/FlatDetailPanel';
import { STATUS_COLORS, formatPrice, unitTypeLabel } from '../utils/format';

/** Right-hand panel when a floor is selected but no flat yet (keeps the panel in step with the selection). */
function FloorSummary({ floor, flats, loading, onSelectFlat, onOpen, onClear, hasModel, view }) {
  return (
    <div className="space-y-4" data-testid="floor-summary">
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">Selected floor</p>
          <h2 className="text-2xl">{floor.label}</h2>
        </div>
        <button
          className="btn-ghost px-2 py-1"
          onClick={onClear}
          aria-label="Clear floor selection"
        >
          <X size={16} />
        </button>
      </header>
      <div className="grid grid-cols-3 gap-2 text-center text-sm">
        {[
          ['Available', floor.available],
          ['Booked', floor.booked],
          ['Sold', floor.sold],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-navy-900/70 py-2">
            <p className="text-lg font-bold" style={{ color: STATUS_COLORS[k] }}>
              {v}
            </p>
            <p className="text-[11px] text-slate-400">{k}</p>
          </div>
        ))}
      </div>
      {loading ? (
        <Spinner label="Loading flats…" />
      ) : flats.length === 0 ? (
        <p className="rounded-xl bg-navy-900/70 p-3 text-sm text-slate-400">
          No units on this level{floor.level < 0 ? ' (parking).' : '.'}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {flats.map((f) => (
            <li key={f.id}>
              <button
                onClick={() => onSelectFlat(f)}
                className="flex w-full items-center justify-between rounded-xl border border-line/25 bg-navy-900/60 px-3 py-2 text-left text-sm transition hover:border-gold"
              >
                <span>
                  <span
                    className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                    style={{ background: STATUS_COLORS[f.status] }}
                    aria-hidden
                  />
                  <strong className="text-white">{f.flat_number}</strong>{' '}
                  <span className="text-slate-400">· {unitTypeLabel(f)}</span>
                </span>
                <span className="text-gold">{formatPrice(f.price_inr)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-slate-400">
        {view === 'tower' && hasModel
          ? 'Click a unit on the opened floor, or pick one from the list.'
          : 'Click a flat on the plan or in the list to see its details, EMI and enquiry options.'}
      </p>
      <div className="flex gap-2">
        {view !== '2d' && (
          <button className="btn-ghost flex-1" onClick={() => onOpen('2d')}>
            <Layers size={15} aria-hidden /> 2D plan
          </button>
        )}
        {view !== '3d' && (
          <button className="btn-ghost flex-1" onClick={() => onOpen('3d')}>
            <Box size={15} aria-hidden /> 3D plan
          </button>
        )}
      </div>
    </div>
  );
}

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
  const inside = params.get('inside') === '1';
  const [filter, setFilter] = useState({ status: [], bhk: [] });

  const setQuery = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) =>
      v == null ? next.delete(k) : next.set(k, String(v))
    );
    setParams(next, { replace: true });
  };

  // ?flat=ID (e.g. from shortlist) → jump to that flat's floor
  useEffect(() => {
    if (flatParam && !floorParam) {
      api
        .get(`/flats/${flatParam}`)
        .then((r) => setQuery({ floor: r.data.data.floor_id, view: '2d' }))
        .catch(() => {});
    }
  }, [flatParam]); // eslint-disable-line react-hooks/exhaustive-deps

  // No hidden default: the selected floor is exactly the one in the URL (issue: "Floor 1 preselected but panel says pick a floor").
  const selectedFloor = useMemo(
    () => (b ? b.floors.find((f) => f.id === floorParam) || null : null),
    [b, floorParam]
  );
  const hasModel = !!(b?.model_path && b?.model_meta);

  // Plan views need a floor: pick the lowest floor that has units and put it in the URL, so the UI and URL agree.
  useEffect(() => {
    if (!b || selectedFloor || view === 'tower' || flatParam) return;
    const sorted = [...b.floors].sort((x, y) => x.level - y.level);
    // prefer the first residential floor (JK's ground floor is parking + 2 shops)
    const first =
      sorted.find((f) => f.level >= 1 && f.total > 0) ||
      sorted.find((f) => f.total > 0) ||
      b.floors[0];
    if (first) setQuery({ floor: first.id });
  }, [b, selectedFloor, view, flatParam]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Model buildings (Blender GLB) open the floor in place on the 3D tower; extruded towers jump to the 2D plan.
  const onSelectFloor = (f) =>
    setQuery({
      floor: f.id,
      flat: null,
      inside: null,
      view: view === 'tower' && !hasModel ? '2d' : view,
    });
  const onSelectFlat = (f) => setQuery({ flat: f.id, inside: null });
  const onUnmapped = (id) =>
    toast(`This unit (${id}) is not linked to a flat record yet.`, {
      icon: '⚠️',
      id: `unmapped-${id}`,
    });
  const modelProps = hasModel && {
    url: b.model_path,
    meta: b.model_meta,
    floors: b.floors,
    selectedFloor,
    onSelectFloor,
    planSvg: svg.status === 'ready' ? svg.svg : null,
    flats,
    selectedSvgId: selectedFlat?.svg_element_id,
    onSelectFlat,
    onUnmapped,
    inside,
  };
  // "Walk inside" needs a camera spot for this flat's layout (from the Blender/furnish pipeline)
  const plan = hasModel && selectedFloor ? b.model_meta.levelPlans?.[selectedFloor.level] : null;
  const canWalk = !!(
    selectedFlat &&
    plan &&
    b.model_meta.views?.[plan]?.[flatKey(selectedFlat.svg_element_id)]?.eye
  );
  const walkToggle = canWalk && (
    <button
      className="btn-gold absolute bottom-10 right-4 shadow-xl"
      onClick={() => setQuery({ inside: inside ? null : '1' })}
      data-testid="walk-inside"
    >
      {inside ? (
        <>
          <Orbit size={16} aria-hidden /> Back to dollhouse view
        </>
      ) : (
        <>
          <Eye size={16} aria-hidden /> Walk inside {selectedFlat.flat_number}
        </>
      )}
    </button>
  );

  const planArea = () => {
    if (floor.loading || svg.status === 'loading') return <Spinner label="Loading floor plan…" />;
    if (floor.error) return <LayoutFallback message="Floor not found" detail={floor.error} />;
    if (svg.status === 'missing' || svg.status === 'error') return <LayoutFallback />;
    if (view === '3d' && hasModel) {
      if (selectedFloor?.level < 0)
        return (
          <LayoutFallback
            message="Parking level"
            detail="The basement is parking only. Pick a floor with flats to see it in 3D."
          />
        );
      return (
        <div className="relative">
          <ModelTower3D {...modelProps} isolate className="h-[600px]" />
          {walkToggle}
        </div>
      );
    }
    if (view === '3d')
      return (
        <FloorPlan3D
          svgText={svg.svg}
          flats={flats}
          selectedSvgId={selectedFlat?.svg_element_id}
          onSelectFlat={onSelectFlat}
        />
      );
    return (
      <SvgFloorViewer
        svg={svg.svg}
        flats={flats}
        filter={filter}
        selectedSvgId={selectedFlat?.svg_element_id}
        onSelectFlat={onSelectFlat}
        onUnmapped={onUnmapped}
      />
    );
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
        <div
          className="flex rounded-xl border border-line/30 bg-navy-800 p-1"
          role="tablist"
          aria-label="View mode"
        >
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
          <h2 className="mb-2 font-sans text-xs font-semibold uppercase tracking-wider text-slate-400">
            Floors
          </h2>
          <FloorSelector
            floors={b.floors}
            selectedId={selectedFloor?.id}
            onSelect={onSelectFloor}
          />
        </aside>

        <section className="order-1 min-w-0 lg:order-2" aria-label="Viewer">
          {view === 'tower' ? (
            <div className="card relative p-2">
              {hasModel ? (
                <ModelTower3D {...modelProps} className="h-[520px] sm:h-[660px]" />
              ) : (
                <BuildingTower3D
                  floors={b.floors}
                  footprint={b.footprint_geojson}
                  paletteIndex={b.id}
                  selectedFloorId={selectedFloor?.id}
                  onSelectFloor={onSelectFloor}
                  className="h-[480px] sm:h-[600px]"
                />
              )}
              {hasModel && walkToggle}
              {hasModel && selectedFloor && (
                <button
                  className="btn-ghost absolute right-4 top-4 bg-navy-900/85"
                  onClick={() => setQuery({ floor: null, flat: null, inside: null })}
                >
                  <X size={15} aria-hidden /> Close {selectedFloor.label}
                </button>
              )}
              <p className="px-3 py-2 text-sm text-slate-400">
                {hasModel ? (
                  <>
                    Tap or hover a floor to see availability ·{' '}
                    <span className="text-gold">
                      click it: the floor slides out of the tower, furnished, in 3D
                    </span>{' '}
                    · click a flat to zoom in, then walk inside
                  </>
                ) : (
                  <>
                    Tap or hover a floor to see availability ·{' '}
                    <span className="text-gold">click a floor to open its plan</span>
                  </>
                )}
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
            ) : selectedFloor ? (
              <FloorSummary
                floor={selectedFloor}
                flats={flats}
                loading={floor.loading}
                onSelectFlat={onSelectFlat}
                onOpen={(v) => setQuery({ view: v })}
                onClear={() => setQuery({ floor: null, flat: null, view: 'tower' })}
                hasModel={hasModel}
                view={view}
              />
            ) : (
              <div className="py-10 text-center text-sm text-slate-400">
                <Layers className="mx-auto mb-3 text-line" aria-hidden />
                Pick a floor on the tower or in the list to see its flats.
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
