import { render, screen, fireEvent } from '@testing-library/react';
import SvgFloorViewer, { LayoutFallback } from '../components/plan/SvgFloorViewer';
import Legend from '../components/plan/Legend';
import { sanitizeSvg } from '../components/plan/useFloorSvg';

if (!globalThis.CSS) globalThis.CSS = {};
if (!CSS.escape) CSS.escape = (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50">
  <script>window.hacked = true</script>
  <g id="flat-A101" class="flat" onclick="window.hacked = true"><rect class="flat-bg" width="40" height="40"/></g>
  <g id="flat-A102" class="flat"><rect class="flat-bg" x="50" width="40" height="40"/></g>
  <g id="flat-A107" class="flat"><rect class="flat-bg" x="90" width="10" height="10"/></g>
</svg>`;
const flats = [
  {
    id: 1,
    flat_number: 'A101',
    svg_element_id: 'flat-A101',
    bhk: 3,
    status: 'Available',
    price_inr: 15000000,
  },
  {
    id: 2,
    flat_number: 'A102',
    svg_element_id: 'flat-A102',
    bhk: 2,
    status: 'Booked',
    price_inr: 9000000,
  },
];
const fillOf = (c, id) => c.querySelector(`#${id}`).style.fill;

describe('SvgFloorViewer', () => {
  test('sanitises the SVG and colours flats by DB status', () => {
    const { container } = render(<SvgFloorViewer svg={sanitizeSvg(SVG)} flats={flats} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('#flat-A101').getAttribute('onclick')).toBeNull();
    expect(fillOf(container, 'flat-A101')).toBe('rgb(127, 200, 160)'); // #7fc8a0 Available
    expect(fillOf(container, 'flat-A102')).toBe('rgb(240, 189, 79)'); // #f0bd4f Booked
  });

  test('colours update after a status change', () => {
    const svg = sanitizeSvg(SVG);
    const { container, rerender } = render(<SvgFloorViewer svg={svg} flats={flats} />);
    rerender(<SvgFloorViewer svg={svg} flats={[{ ...flats[0], status: 'Sold' }, flats[1]]} />);
    expect(fillOf(container, 'flat-A101')).toBe('rgb(184, 190, 200)'); // #b8bec8 Sold
    expect(container.querySelector('#flat-A101').classList.contains('status-sold')).toBe(true);
  });

  test('click and keyboard Enter select the flat', () => {
    const onSelect = vi.fn();
    const { container } = render(
      <SvgFloorViewer svg={sanitizeSvg(SVG)} flats={flats} onSelectFlat={onSelect} />
    );
    fireEvent.click(container.querySelector('#flat-A102 rect'));
    expect(onSelect).toHaveBeenLastCalledWith(flats[1]);
    const a101 = container.querySelector('#flat-A101');
    expect(a101.getAttribute('tabindex')).toBe('0');
    fireEvent.keyDown(a101, { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith(flats[0]);
  });

  test('filters dim non-matching flats and unmapped shapes are outlined in admin preview', () => {
    const { container } = render(
      <SvgFloorViewer svg={sanitizeSvg(SVG)} flats={flats} filter={{ bhk: [3] }} showUnmapped />
    );
    expect(container.querySelector('#flat-A102').classList.contains('is-dimmed')).toBe(true);
    expect(container.querySelector('#flat-A101').classList.contains('is-dimmed')).toBe(false);
    expect(container.querySelector('#flat-A107').classList.contains('is-unmapped')).toBe(true);
  });

  test('fallback card when the floor has no SVG', () => {
    render(<LayoutFallback />);
    expect(screen.getByTestId('layout-fallback')).toHaveTextContent('Layout coming soon');
  });

  test('legend shows live counts', () => {
    render(<Legend flats={flats} filter={{}} onFilterChange={() => {}} />);
    expect(screen.getByTestId('count-Available')).toHaveTextContent('1');
    expect(screen.getByTestId('count-Booked')).toHaveTextContent('1');
    expect(screen.getByTestId('count-Sold')).toHaveTextContent('0');
  });
});

describe('unmapped shapes and zoom step', () => {
  test('clicking a shape with no DB row gives feedback instead of nothing', () => {
    const onSelect = vi.fn();
    const onUnmapped = vi.fn();
    const { container } = render(
      <SvgFloorViewer
        svg={sanitizeSvg(SVG)}
        flats={flats}
        onSelectFlat={onSelect}
        onUnmapped={onUnmapped}
      />
    );
    const el = container.querySelector('#flat-A107');
    expect(el.getAttribute('tabindex')).toBe('0');
    expect(el.getAttribute('aria-label')).toMatch(/not linked/);
    fireEvent.click(el);
    expect(onUnmapped).toHaveBeenCalledWith('flat-A107');
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.mouseMove(el);
    expect(screen.getByRole('tooltip').textContent).toMatch(/not linked to a flat/);
  });

  test('zoom buttons step by 50%', async () => {
    const { ZOOM_STEP } = await import('../components/plan/SvgFloorViewer');
    expect(ZOOM_STEP).toBe(1.5);
  });
});
