/**
 * Furnish every JK Residency flat (rooms from analyze_plans.py) with the shared placement rules
 * in client/src/utils/furnish.js → assets/furniture.json (read by blender_build.py).
 *   node server/seed/jk/furnish_jk.mjs
 * Output coordinates are metres, centred on the building (x east, y south), like the GLB.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { furnishRoom, FINISH } from '../../../client/src/utils/furnish.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const A = path.join(here, 'assets');
const P = JSON.parse(fs.readFileSync(path.join(A, 'plans3d.json'), 'utf8'));
const G = JSON.parse(fs.readFileSync(path.join(A, 'geometry.json'), 'utf8'));
const s = G.frame.metersPerUnit;
const cx = G.frame.width / 2;
const cy = G.frame.height / 2;
const X = (u) => +((u - cx) * s).toFixed(3);
const Y = (v) => +((v - cy) * s).toFixed(3);

const out = { frame: G.frame, plans: {}, views: {} };

/** Camera hints per flat: centre/size (dollhouse), and an eye-level spot in the living room looking at its windows. */
function viewsFor(flat) {
  const rects = flat.rooms.map((r) => [X(r.rect[0]), Y(r.rect[1]), X(r.rect[2]), Y(r.rect[3])]);
  const x0 = Math.min(...rects.map((r) => r[0]));
  const y0 = Math.min(...rects.map((r) => r[1]));
  const x1 = Math.max(...rects.map((r) => r[2]));
  const y1 = Math.max(...rects.map((r) => r[3]));
  const liv = flat.rooms
    .filter((r) => ['living', 'lounge', 'shop'].includes(r.kind))
    .sort((a, b) => b.area_ft2 - a.area_ft2)[0];
  const v = {
    centre: [+((x0 + x1) / 2).toFixed(2), +((y0 + y1) / 2).toFixed(2)],
    size: [+(x1 - x0).toFixed(2), +(y1 - y0).toFixed(2)],
  };
  if (liv) {
    const [a, b, c, d] = [X(liv.rect[0]), Y(liv.rect[1]), X(liv.rect[2]), Y(liv.rect[3])];
    const score = (s) => (liv.rsides[s]?.window || 0) * 2 + (liv.rsides[s]?.outside || 0);
    const side = ['n', 's', 'e', 'w'].sort((p, q) => score(q) - score(p))[0];
    // real-estate photo angle: from a corner of the opposite wall, looking diagonally at the window wall
    const mx = (a + c) / 2;
    const my = (b + d) / 2;
    const lx = (c - a) * 0.2;
    const ly = (d - b) * 0.2;
    const at = {
      n: [mx + lx * 0.6, b],
      s: [mx - lx * 0.6, d],
      w: [a, my - ly * 0.6],
      e: [c, my + ly * 0.6],
    }[side];
    const from = {
      n: [a + lx * 0.7, d - 0.35],
      s: [c - lx * 0.7, b + 0.35],
      w: [c - 0.35, d - ly * 0.7],
      e: [a + 0.35, b + ly * 0.7],
    }[side];
    v.eye = from.map((q) => +q.toFixed(2));
    v.look = at.map((q) => +q.toFixed(2));
  }
  return v;
}
for (const [plan, data] of Object.entries(P.plans)) {
  const flats = {};
  const finishes = [];
  for (const [key, f] of Object.entries(data.flats)) {
    flats[key] = [];
    for (const r of f.rooms) {
      const room = {
        kind: r.kind,
        rect: [X(r.rect[0]), Y(r.rect[1]), X(r.rect[2]), Y(r.rect[3])],
        sides: r.rsides,
      };
      flats[key].push(...furnishRoom(room).map((it) => ({ ...it, room: r.name })));
      finishes.push({
        flat: key,
        kind: r.kind,
        name: r.name,
        material: FINISH[r.kind] || 'finish_marble',
        poly: r.poly.map(([u, v]) => [X(u), Y(v)]),
      });
    }
  }
  for (const c of data.common || []) {
    if (['passage', 'lift', 'hall'].includes(c.kind))
      finishes.push({
        flat: null,
        kind: c.kind,
        name: c.name,
        material: 'finish_marble',
        poly: c.poly.map(([u, v]) => [X(u), Y(v)]),
      });
  }
  out.plans[plan] = { flats, finishes };
  out.views[plan] = Object.fromEntries(
    Object.entries(data.flats).map(([k, f]) => [k, viewsFor(f)])
  );
  console.log(plan, Object.fromEntries(Object.entries(flats).map(([k, v]) => [k, v.length])));
}
fs.writeFileSync(path.join(A, 'furniture.json'), JSON.stringify(out));
