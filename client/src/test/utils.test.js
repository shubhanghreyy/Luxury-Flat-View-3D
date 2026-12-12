import { calcEmi } from '../utils/emi';
import { formatPrice, pricePerSqft, floorName, unitTypeLabel } from '../utils/format';
import { flatPolygonsFromSvg } from '../components/three/ModelTower3D';
import { enquirySchema } from '../components/forms/enquirySchema';
import { bestIndex } from '../components/flat/CompareTable';

describe('EMI', () => {
  test('matches P·r·(1+r)^n / ((1+r)^n − 1)', () => {
    // ₹50 L @ 8.5% for 20 years → ₹43,391 (standard bank calculators)
    expect(calcEmi(5000000, 8.5, 20).emi).toBe(43391);
  });
  test('handles zero interest and invalid input', () => {
    expect(calcEmi(120000, 0, 1).emi).toBe(10000);
    expect(calcEmi(0, 8, 10).emi).toBe(0);
  });
});

describe('format', () => {
  test('formats crore / lakh', () => {
    expect(formatPrice(12500000)).toBe('₹1.25 Cr');
    expect(formatPrice(8540000)).toBe('₹85.4 L');
    expect(formatPrice(10000000)).toBe('₹1 Cr');
  });
  test('price per sq ft', () =>
    expect(pricePerSqft({ price_inr: 1000000, carpet_area_sqft: 500 })).toBe(2000));
});

describe('enquiry validation (same rules as server)', () => {
  const future = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const ok = {
    name: 'Asha Rao',
    phone: '9876543210',
    email: 'asha@example.com',
    preferred_visit_date: future,
  };
  test.each(['9876543210', '+919876543210', '+91 98765 43210', '6000000000'])(
    'accepts phone %s',
    (phone) => {
      expect(enquirySchema.safeParse({ ...ok, phone }).success).toBe(true);
    }
  );
  test.each(['12345', '5876543210', '98765432101', 'abcdefghij', '+92 9876543210'])(
    'rejects phone %s',
    (phone) => {
      expect(enquirySchema.safeParse({ ...ok, phone }).success).toBe(false);
    }
  );
  test.each(['a@b', 'plainaddress', '@example.com'])('rejects email %s', (email) => {
    expect(enquirySchema.safeParse({ ...ok, email }).success).toBe(false);
  });
  test('rejects past visit date and short name', () => {
    expect(enquirySchema.safeParse({ ...ok, preferred_visit_date: '2020-01-01' }).success).toBe(
      false
    );
    expect(enquirySchema.safeParse({ ...ok, name: 'A' }).success).toBe(false);
  });
});

describe('compare best value', () => {
  const flats = [
    { price_inr: 100, carpet_area_sqft: 10 },
    { price_inr: 80, carpet_area_sqft: 10 },
  ];
  test('lowest price wins', () =>
    expect(bestIndex(flats, { key: 'price_inr', best: 'min' })).toBe(1));
  test('ties are not highlighted', () =>
    expect(bestIndex(flats, { key: 'carpet_area_sqft', best: 'max' })).toBe(-1));
});

describe('JK Residency helpers', () => {
  test('floor names include the basement', () => {
    expect(floorName(-1)).toBe('Basement');
    expect(floorName(0)).toBe('Ground Floor');
    expect(floorName(6)).toBe('Floor 6');
  });
  test('unit type labels: apartment, duplex, shop', () => {
    expect(unitTypeLabel({ bhk: 3, unit_type: 'Apartment' })).toBe('3 BHK');
    expect(unitTypeLabel({ bhk: 4, unit_type: 'Duplex' })).toBe('4 BHK Duplex');
    expect(unitTypeLabel({ bhk: 0, unit_type: 'Shop' })).toBe('Shop');
  });
  test('flat polygons are read from the floor SVG for the 3D pop-out', () => {
    const polys = flatPolygonsFromSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><g id="flat-101" class="flat"><polygon points="0,0 10,0 10,5"/></g></svg>'
    );
    expect(polys).toEqual([
      {
        id: 'flat-101',
        pts: [
          [0, 0],
          [10, 0],
          [10, 5],
        ],
      },
    ]);
  });
});

describe('furnishing (shared with the Blender pipeline)', async () => {
  const { furnishRoom, inscribedRect, cubicasaKind, FINISH } = await import('../utils/furnish');
  const { flatKey } = await import('../components/three/ModelTower3D');

  test('puts a bed, nightstands and a wardrobe in a 3.6 × 4 m bedroom, all inside the room', () => {
    const items = furnishRoom({ kind: 'bedroom', rect: [0, 0, 3.6, 4], sides: {} });
    const names = items.map((i) => i.item);
    expect(names).toContain('bed');
    expect(names).toContain('wardrobe');
    for (const i of items) {
      expect(i.x).toBeGreaterThanOrEqual(0);
      expect(i.x).toBeLessThanOrEqual(3.6);
      expect(i.y).toBeGreaterThanOrEqual(0);
      expect(i.y).toBeLessThanOrEqual(4);
    }
  });

  test('gives a living room a sofa facing a TV unit', () => {
    const items = furnishRoom({ kind: 'living', rect: [0, 0, 4.2, 5], sides: {} });
    const names = items.map((i) => i.item);
    expect(names).toEqual(expect.arrayContaining(['sofa', 'tv_unit']));
    const sofa = items.find((i) => i.item === 'sofa');
    const tv = items.find((i) => i.item === 'tv_unit');
    expect(Math.abs(Math.abs(sofa.rot - tv.rot) - 180)).toBeLessThan(1);
  });

  test('leaves passages empty and maps CubiCasa classes to room kinds with a finish', () => {
    expect(furnishRoom({ kind: 'passage', rect: [0, 0, 1.2, 6] })).toEqual([]);
    expect(cubicasaKind('Space Bedroom')).toBe('bedroom');
    expect(cubicasaKind('Space Bath')).toBe('toilet');
    expect(FINISH[cubicasaKind('Space LivingRoom')]).toBe('finish_marble');
  });

  test('finds the largest rectangle inside an L-shaped room', () => {
    const L = [
      [0, 0],
      [4, 0],
      [4, 2],
      [2, 2],
      [2, 5],
      [0, 5],
    ];
    const [x0, y0, x1, y1] = inscribedRect(L, 0.1);
    expect((x1 - x0) * (y1 - y0)).toBeCloseTo(10, 0);
  });

  test('maps SVG ids to brochure layout keys', () => {
    expect(flatKey('flat-301')).toBe('01');
    expect(flatKey('flat-605')).toBe('05');
    expect(flatKey('flat-G01')).toBe('S1');
    expect(flatKey(undefined)).toBe(null);
  });
});
