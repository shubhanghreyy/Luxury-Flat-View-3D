import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const MAX_COMPARE = 3;

/** Shortlist + compare selection, persisted to localStorage. */
export const useShortlist = create(
  persist(
    (set, get) => ({
      items: [], // [{ id, flat_number, society_name, building_name, price_inr, bhk, status }]
      compare: [], // flat ids
      isShortlisted: (id) => get().items.some((i) => i.id === id),
      toggle: (flat) => {
        const exists = get().items.some((i) => i.id === flat.id);
        set({
          items: exists
            ? get().items.filter((i) => i.id !== flat.id)
            : [...get().items, pick(flat)],
          compare: exists ? get().compare.filter((c) => c !== flat.id) : get().compare,
        });
        return !exists;
      },
      remove: (id) =>
        set({
          items: get().items.filter((i) => i.id !== id),
          compare: get().compare.filter((c) => c !== id),
        }),
      /** returns { ok, reason } — refuses a 4th flat */
      addToCompare: (flat) => {
        const { compare, items } = get();
        if (compare.includes(flat.id)) return { ok: true, reason: 'already' };
        if (compare.length >= MAX_COMPARE) return { ok: false, reason: 'full' };
        set({
          compare: [...compare, flat.id],
          items: items.some((i) => i.id === flat.id) ? items : [...items, pick(flat)],
        });
        return { ok: true };
      },
      removeFromCompare: (id) => set({ compare: get().compare.filter((c) => c !== id) }),
      clear: () => set({ items: [], compare: [] }),
    }),
    { name: 'fe_shortlist' }
  )
);

function pick(f) {
  return {
    id: f.id,
    flat_number: f.flat_number,
    society_name: f.society_name,
    society_slug: f.society_slug,
    building_name: f.building_name,
    building_slug: f.building_slug,
    floor_label: f.floor_label,
    price_inr: f.price_inr,
    bhk: f.bhk,
    status: f.status,
    carpet_area_sqft: f.carpet_area_sqft,
  };
}
