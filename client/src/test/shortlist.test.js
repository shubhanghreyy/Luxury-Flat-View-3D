import { useShortlist } from '../store/shortlist';

const flat = (id) => ({ id, flat_number: `A10${id}`, price_inr: 1e7, bhk: 2, status: 'Available' });

beforeEach(() => useShortlist.getState().clear());

test('compare refuses a 4th flat', () => {
  const s = useShortlist.getState();
  expect(s.addToCompare(flat(1)).ok).toBe(true);
  expect(s.addToCompare(flat(2)).ok).toBe(true);
  expect(s.addToCompare(flat(3)).ok).toBe(true);
  expect(useShortlist.getState().addToCompare(flat(4))).toEqual({ ok: false, reason: 'full' });
  expect(useShortlist.getState().compare).toEqual([1, 2, 3]);
});

test('shortlist toggles and persists to localStorage', () => {
  useShortlist.getState().toggle(flat(7));
  expect(useShortlist.getState().items.map((i) => i.id)).toEqual([7]);
  expect(JSON.parse(localStorage.getItem('fe_shortlist')).state.items[0].id).toBe(7);
  useShortlist.getState().toggle(flat(7));
  expect(useShortlist.getState().items).toEqual([]);
});
