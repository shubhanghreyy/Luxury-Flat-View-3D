import { useEffect, useMemo, useRef, useState } from 'react';
import svgPanZoom from 'svg-pan-zoom';
import { Maximize2, ZoomIn, ZoomOut, LayoutTemplate } from 'lucide-react';
import toast from 'react-hot-toast';
import { STATUS_COLORS, formatPrice } from '../../utils/format';

const HATCH = `<pattern id="sold-hatch" patternUnits="userSpaceOnUse" width="10" height="10" patternTransform="rotate(45)">
  <rect width="10" height="10" fill="${STATUS_COLORS.Sold}" fill-opacity="0.25"/><line x1="0" y1="0" x2="0" y2="10" stroke="${STATUS_COLORS.Sold}" stroke-width="3" stroke-opacity="0.7"/></pattern>`;

/** Friendly fallback when the floor has no SVG (or it failed to load). */
export function LayoutFallback({ message = 'Layout coming soon', detail }) {
  return (
    <div
      className="card flex h-full min-h-[360px] flex-col items-center justify-center gap-3 p-8 text-center"
      data-testid="layout-fallback"
    >
      <LayoutTemplate size={40} className="text-line" aria-hidden />
      <h3 className="text-xl">{message}</h3>
      <p className="max-w-sm text-sm text-slate-400">
        {detail ||
          'The floor plan for this level has not been uploaded yet. You can still browse the flats in the list or contact us.'}
      </p>
    </div>
  );
}

/**
 * 2D interactive floor plan (synopsis slide 15 flow):
 * inline sanitised SVG → find each flat by #svg_element_id → colour by status →
 * hover tooltip / click / keyboard → svg-pan-zoom.
 */
export const ZOOM_STEP = 1.5;
export const unitLabel = (f) =>
  f.unit_type === 'Shop' || Number(f.bhk) === 0
    ? 'Shop'
    : `${f.bhk} BHK${f.unit_type === 'Duplex' ? ' Duplex' : ''}`;

export default function SvgFloorViewer({
  svg,
  flats = [],
  selectedSvgId,
  onSelectFlat,
  onUnmapped,
  filter = {},
  showUnmapped = false,
  className = 'h-[560px]',
}) {
  const hostRef = useRef(null);
  const pzRef = useRef(null);
  const [tip, setTip] = useState(null);
  const bySvgId = useMemo(() => new Map(flats.map((f) => [f.svg_element_id, f])), [flats]);
  const onSelectRef = useRef(onSelectFlat);
  onSelectRef.current = onSelectFlat;
  const onUnmappedRef = useRef(onUnmapped);
  onUnmappedRef.current = onUnmapped;
  const mapRef = useRef(bySvgId);
  mapRef.current = bySvgId;

  // 1) inject SVG + pan/zoom + event delegation (only when the SVG itself changes)
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !svg) return undefined;
    host.innerHTML = svg;
    const svgEl = host.querySelector('svg');
    if (!svgEl) return undefined;
    svgEl.removeAttribute('width');
    svgEl.removeAttribute('height');
    svgEl.setAttribute('role', 'img');
    svgEl.setAttribute('aria-label', 'Interactive floor plan');
    const defs =
      svgEl.querySelector('defs') ||
      svgEl.insertBefore(
        document.createElementNS('http://www.w3.org/2000/svg', 'defs'),
        svgEl.firstChild
      );
    defs.insertAdjacentHTML('beforeend', HATCH);

    const flatFrom = (target) => {
      const el = target.closest?.('.flat, [id^="flat-"]');
      return el ? { el, flat: mapRef.current.get(el.id) } : null;
    };
    const onMove = (e) => {
      const hit = flatFrom(e.target);
      if (!hit) return setTip(null);
      const box = host.getBoundingClientRect();
      setTip({
        x: e.clientX - box.left,
        y: e.clientY - box.top,
        flat: hit.flat || null,
        id: hit.el.id,
      });
    };
    // a shape with no DB row gives visible feedback instead of silently doing nothing
    const unmapped = (id) => {
      toast(`This unit (${id || 'no id'}) is not linked to a flat record yet.`, {
        icon: '⚠️',
        id: `unmapped-${id}`,
      });
      onUnmappedRef.current?.(id);
    };
    const onClick = (e) => {
      const hit = flatFrom(e.target);
      if (!hit) return;
      if (hit.flat) onSelectRef.current?.(hit.flat);
      else unmapped(hit.el.id);
    };
    const onKey = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const hit = flatFrom(e.target);
      if (hit) {
        e.preventDefault();
        if (hit.flat) onSelectRef.current?.(hit.flat);
        else unmapped(hit.el.id);
      }
    };
    host.addEventListener('mousemove', onMove);
    host.addEventListener('mouseleave', () => setTip(null));
    host.addEventListener('click', onClick);
    host.addEventListener('keydown', onKey);

    try {
      pzRef.current = svgPanZoom(svgEl, {
        zoomEnabled: true,
        controlIconsEnabled: false,
        fit: true,
        center: true,
        minZoom: 0.6,
        maxZoom: 10,
        zoomScaleSensitivity: 0.35,
        dblClickZoomEnabled: true,
        preventMouseEventsDefault: false,
      });
    } catch {
      pzRef.current = null; // e.g. jsdom in tests
    }
    const onResize = () => {
      pzRef.current?.resize();
      pzRef.current?.fit();
      pzRef.current?.center();
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      host.removeEventListener('mousemove', onMove);
      host.removeEventListener('click', onClick);
      host.removeEventListener('keydown', onKey);
      try {
        pzRef.current?.destroy();
      } catch {
        /* ignore */
      }
      pzRef.current = null;
      host.innerHTML = '';
    };
  }, [svg]);

  // 2) colour / dim / select (runs on status or filter changes without re-injecting)
  useEffect(() => {
    const svgEl = hostRef.current?.querySelector('svg');
    if (!svgEl) return;
    for (const flat of flats) {
      const el = svgEl.querySelector(`#${CSS.escape(flat.svg_element_id)}`);
      if (!el) continue;
      el.style.fill = STATUS_COLORS[flat.status] || '#8fa3bf';
      el.classList.remove('status-available', 'status-booked', 'status-sold', 'is-unmapped');
      el.classList.add(`status-${flat.status.toLowerCase()}`);
      el.dataset.status = flat.status;
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'button');
      el.setAttribute(
        'aria-label',
        `${flat.unit_type === 'Shop' ? '' : 'Flat '}${flat.flat_number}, ${unitLabel(flat)}, ${flat.status}, ${formatPrice(flat.price_inr)}`
      );
      const dim =
        (filter.bhk?.length && !filter.bhk.includes(flat.bhk)) ||
        (filter.status?.length && !filter.status.includes(flat.status));
      el.classList.toggle('is-dimmed', !!dim);
      el.classList.toggle('is-selected', flat.svg_element_id === selectedSvgId);
    }
    // shapes in the SVG with no DB row
    svgEl.querySelectorAll('.flat, [id^="flat-"]').forEach((el) => {
      if (!bySvgId.has(el.id)) {
        el.style.fill = '#475569';
        el.classList.add('no-record');
        el.classList.toggle('is-unmapped', showUnmapped);
        el.setAttribute('tabindex', '0');
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `Unit ${el.id} — not linked to a flat record`);
      }
    });
  }, [flats, bySvgId, filter, selectedSvgId, showUnmapped, svg]);

  const zoom = (factor) => () => pzRef.current?.zoomBy(factor);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-line/30 bg-navy-800 ${className}`}
    >
      <div ref={hostRef} className="floor-svg h-full w-full" data-testid="svg-host" />
      <div className="absolute right-3 top-3 flex flex-col gap-1">
        <button
          className="btn-ghost bg-navy-900/80 px-2"
          onClick={zoom(ZOOM_STEP)}
          aria-label="Zoom in"
        >
          <ZoomIn size={16} />
        </button>
        <button
          className="btn-ghost bg-navy-900/80 px-2"
          onClick={zoom(1 / ZOOM_STEP)}
          aria-label="Zoom out"
        >
          <ZoomOut size={16} />
        </button>
        <button
          className="btn-ghost bg-navy-900/80 px-2"
          onClick={() => {
            pzRef.current?.resetZoom();
            pzRef.current?.fit();
            pzRef.current?.center();
          }}
          aria-label="Reset view"
        >
          <Maximize2 size={16} />
        </button>
      </div>
      {tip && (
        <div
          className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-gold/60 bg-navy-900/95 px-3 py-1.5 text-sm font-semibold text-white shadow-xl"
          style={{ left: tip.x + 14, top: tip.y + 14 }}
          role="tooltip"
        >
          {tip.flat ? (
            <>
              {tip.flat.flat_number} · {unitLabel(tip.flat)} · {tip.flat.status}
              <span className="ml-2 font-normal text-gold">{formatPrice(tip.flat.price_inr)}</span>
            </>
          ) : (
            <span className="text-red-200">{tip.id || 'Unit'} · not linked to a flat yet</span>
          )}
        </div>
      )}
    </div>
  );
}
