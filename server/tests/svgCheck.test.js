const {
  sanitiseSvg,
  listFlatIds,
  mappingReport,
  parseSvg,
} = require('../src/services/svgCheck.service');

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
  <script>alert(1)</script>
  <foreignObject><div>x</div></foreignObject>
  <g id="flat-A101" class="flat" onclick="steal()"><rect width="1" height="1"/></g>
  <g id="flat-A102" class="flat"><rect width="1" height="1"/></g>
  <a href="https://evil.example"><text>x</text></a>
  <use href="#flat-A101"/>
</svg>`;

describe('svgCheck.service', () => {
  test('strips script, foreignObject, on* handlers and external hrefs', () => {
    const { svg, removed } = sanitiseSvg(SVG);
    expect(svg).not.toMatch(/<script/i);
    expect(svg).not.toMatch(/foreignObject/);
    expect(svg).not.toMatch(/onclick/);
    expect(svg).not.toMatch(/evil\.example/);
    expect(svg).toMatch(/href="#flat-A101"/); // internal refs kept
    expect(removed).toEqual(
      expect.arrayContaining(['<script>', '<foreignObject>', '@onclick', '@href'])
    );
  });

  test('lists flat ids', () => {
    expect(listFlatIds(SVG).sort()).toEqual(['flat-A101', 'flat-A102']);
  });

  test('builds a mapping report', () => {
    const report = mappingReport(
      ['flat-A101', 'flat-A107'],
      [
        { id: 1, flat_number: 'A101', svg_element_id: 'flat-A101' },
        { id: 2, flat_number: 'A106', svg_element_id: 'flat-A106' },
      ]
    );
    expect(report).toMatchObject({ mapped: 1, total: 2, unmappedSvgIds: ['flat-A107'] });
    expect(report.flatsWithoutShape[0].flat_number).toBe('A106');
  });

  test('rejects a PNG renamed to .svg and malformed XML', () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    expect(() => parseSvg(png)).toThrow(/Non-SVG/);
    expect(() => parseSvg('<svg><g></svg>')).toThrow(/Non-SVG/);
    expect(() => parseSvg('<html><body/></html>')).toThrow(/Non-SVG/);
  });
});
