/**
 * Furniture placement for one room (pure JS, no three.js) — shared by
 *   • the browser (CubiCasa floors of Aurelia Heights / Verdant Court) and
 *   • server/seed/jk/furnish_jk.mjs (JK Residency → Blender build + Cycles renders).
 *
 * Coordinates: metres in the plan frame (x → east, y → south). A room is
 *   { kind, rect: [x0, y0, x1, y1], sides?: { n|s|w|e: { solid, window, outside } } }
 * Each item returned is { item, x, y, rot, w, d }: centre, rotation in degrees about the vertical axis
 * (0 = the item's back against the NORTH wall; -90 east, 180 south, 90 west) and target footprint.
 * Library items are modelled in Blender with the back at -Z (three.js) / +Y (Blender) and these nominal sizes:
 */
export const ITEMS = {
  bed: [1.8, 2.1],
  nightstand: [0.45, 0.4],
  wardrobe: [1.8, 0.6],
  tv_unit: [1.8, 0.42],
  sofa: [2.2, 0.92],
  armchair: [0.85, 0.85],
  coffee_table: [1.1, 0.6],
  rug: [2.4, 1.7],
  dining4: [1.6, 1.6],
  dining6: [2.4, 1.6],
  counter: [1.0, 0.6],
  upper_cabinet: [1.0, 0.35],
  fridge: [0.7, 0.7],
  hob: [0.6, 0.5],
  sink: [0.7, 0.48],
  wc: [0.4, 0.65],
  basin: [0.6, 0.45],
  shower: [0.9, 0.9],
  plant_big: [0.6, 0.6],
  plant_small: [0.4, 0.4],
  bistro: [1.1, 0.7],
  lounger: [0.7, 1.9],
  shop_counter: [2.0, 0.6],
  shelf: [1.0, 0.4],
  washer: [0.6, 0.6],
  console: [1.2, 0.35],
  desk: [1.2, 0.6],
};

const SIDES = ['n', 'e', 's', 'w'];
const ROT = { n: 0, e: -90, s: 180, w: 90 };
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const PERP = { n: ['w', 'e'], s: ['w', 'e'], e: ['n', 's'], w: ['n', 's'] };

/** Room helper: wall length / depth for a side, and placement against it. */
function frame(rect) {
  const [x0, y0, x1, y1] = rect;
  const W = x1 - x0;
  const D = y1 - y0;
  const len = (s) => (s === 'n' || s === 's' ? W : D);
  const depth = (s) => (s === 'n' || s === 's' ? D : W);
  /**
   * Put an item of footprint w×d with its back against side s.
   * t = distance of the item's centre along the wall, measured from the wall start (west end for n/s,
   * north end for e/w); off = extra distance from the wall.
   */
  const at = (s, item, t, w, d, off = 0) => {
    const k = off + d / 2;
    let x;
    let y;
    if (s === 'n') [x, y] = [x0 + t, y0 + k];
    else if (s === 's') [x, y] = [x0 + t, y1 - k];
    else if (s === 'w') [x, y] = [x0 + k, y0 + t];
    else [x, y] = [x1 - k, y0 + t];
    return { item, x: r3(x), y: r3(y), rot: ROT[s], w: r3(w), d: r3(d) };
  };
  return { x0, y0, x1, y1, W, D, len, depth, at };
}

const r3 = (v) => Math.round(v * 1000) / 1000;
const side = (room, s) => room.sides?.[s] || { solid: 1, window: 0, outside: 0 };
/** How good a side is as a "back wall" for furniture. */
const wallScore = (room, s) => {
  const q = side(room, s);
  return q.solid * 2 - q.window * 1.5 - q.outside * 2;
};
const best = (room, list, f) =>
  [...list].sort(
    (a, b) => wallScore(room, b) + (f?.(b) || 0) - (wallScore(room, a) + (f?.(a) || 0))
  )[0];

function bedroom(room) {
  const F = frame(room.rect);
  const out = [];
  const head = best(
    room,
    SIDES,
    (s) => (F.len(s) >= 2.4 ? 0.6 : -1) + (F.depth(s) >= 2.8 ? 0.3 : -1)
  );
  const L = F.len(head);
  const P = F.depth(head);
  const bw = L >= 3.0 ? 1.8 : L >= 2.5 ? 1.5 : Math.max(0.9, L - 0.5);
  const bl = Math.min(2.1, P - 0.6);
  if (bl < 1.5) return out;
  out.push(F.at(head, 'bed', L / 2, bw, bl));
  const ns = L >= bw + 1.0;
  if (ns) {
    out.push(F.at(head, 'nightstand', L / 2 - bw / 2 - 0.27, 0.45, 0.4));
    out.push(F.at(head, 'nightstand', L / 2 + bw / 2 + 0.27, 0.45, 0.4));
  }
  out.push(F.at(head, 'rug', L / 2, Math.min(bw + 0.8, L - 0.3), 1.3, bl - 0.75));
  const foot = P - bl;
  const opp = OPP[head];
  let tv = false;
  if (foot >= 1.2 && wallScore(room, opp) > 0.4) {
    out.push(F.at(opp, 'tv_unit', F.len(opp) / 2, Math.min(1.5, F.len(opp) - 0.8), 0.4));
    tv = true;
  }
  // wardrobe: beside the bed if the gap allows, else on the foot wall
  const gap = (L - bw) / 2 - (ns ? 0.5 : 0.05);
  const [pa, pb] = PERP[head];
  const pside = best(room, [pa, pb]);
  const wl = Math.min(1.8, P - 0.7);
  if (gap >= 0.7 && wl >= 0.9) {
    // along the perpendicular wall, starting just past the nightstand
    const startFromHead = 0.55;
    const headIsStart = head === 'n' || head === 'w';
    const t = headIsStart ? startFromHead + wl / 2 : F.len(pside) - startFromHead - wl / 2;
    out.push(F.at(pside, 'wardrobe', t, wl, 0.6));
  } else if (foot >= 1.4) {
    const ol = F.len(opp);
    const ww = Math.min(1.8, ol - (tv ? 1.7 : 0.3));
    if (ww >= 0.9) out.push(F.at(opp, 'wardrobe', ww / 2 + 0.05, ww, 0.6));
  }
  // plant in the corner farthest from the wardrobe side
  const other = pside === pa ? pb : pa;
  if (F.len(other) > 2.6) out.push(F.at(other, 'plant_small', F.len(other) - 0.35, 0.4, 0.4, 0.05));
  return out;
}

function living(room, withDining) {
  const F = frame(room.rect);
  const out = [];
  const longX = F.W >= F.D;
  const Llong = longX ? F.W : F.D;
  const across = longX ? F.D : F.W;
  const ends = longX ? ['w', 'e'] : ['n', 's'];
  const split = withDining && Llong / across >= 1.45 && Llong >= 4.6;
  // living part at the end with the more solid end wall (the TV wall)
  const tvEnd = best(room, ends);
  const otherEnd = OPP[tvEnd];
  const livLen = split ? Math.min(Llong * 0.6, 4.6) : Llong;
  const startsAtTv = tvEnd === 'w' || tvEnd === 'n';
  const mid = across / 2;
  // positions along the long axis, as offsets from the TV wall
  const sofaW = Math.min(2.2, across - 0.7);
  const tvW = Math.min(1.8, across - 0.6);
  if (across >= 2.4 && livLen >= 3.0) {
    out.push(F.at(tvEnd, 'tv_unit', mid, tvW, 0.42));
    const sofaOff = Math.min(livLen - 0.95, 3.1);
    // sofa faces the TV: its back is toward the far end → rotate as if against the opposite wall
    const s = F.at(tvEnd, 'sofa', mid, sofaW, 0.92, sofaOff);
    s.rot = ROT[otherEnd];
    out.push(s);
    out.push(F.at(tvEnd, 'coffee_table', mid, Math.min(1.1, sofaW - 0.6), 0.6, sofaOff - 1.0));
    out.push(F.at(tvEnd, 'rug', mid, Math.min(2.4, across - 0.5), Math.min(1.9, sofaOff), 0.6));
    if (across >= 3.3) {
      const [a] = PERP[tvEnd];
      const ac = F.at(a, 'armchair', startsAtTv ? 1.6 : F.len(a) - 1.6, 0.8, 0.8, 0.1);
      out.push(ac);
    }
    out.push(F.at(tvEnd, 'plant_big', across - 0.35, 0.55, 0.55, 0.05));
  } else if (across >= 1.8) {
    out.push(F.at(tvEnd, 'sofa', mid, Math.min(2.0, across - 0.5), 0.9));
  }
  if (split) {
    const dLen = Llong - livLen;
    const six = dLen >= 2.6 && across >= 2.6;
    const tw = six ? 2.4 : 1.6;
    const td = 1.6;
    // dining centre: middle of the dining part
    const off = livLen + dLen / 2;
    const it = F.at(
      tvEnd,
      six ? 'dining6' : 'dining4',
      mid,
      Math.min(tw, across - 0.4),
      Math.min(td, dLen - 0.3),
      off - td / 2
    );
    // table's long side runs across the room when the dining part is wider than long
    if (across > dLen && six) it.rot = ROT[PERP[tvEnd][0]];
    out.push(it);
    out.push(F.at(otherEnd, 'console', 0.75, 1.1, 0.35));
  }
  return out;
}

function dining(room) {
  const F = frame(room.rect);
  const longX = F.W >= F.D;
  const six = Math.max(F.W, F.D) >= 3.1 && Math.min(F.W, F.D) >= 2.4;
  const it = {
    item: six ? 'dining6' : 'dining4',
    x: r3((F.x0 + F.x1) / 2),
    y: r3((F.y0 + F.y1) / 2),
    rot: longX ? 0 : 90,
    w: r3(Math.min(six ? 2.4 : 1.6, Math.max(F.W, F.D) - 0.4)),
    d: r3(Math.min(1.6, Math.min(F.W, F.D) - 0.3)),
  };
  return it.d > 1 ? [it] : [];
}

function kitchen(room) {
  const F = frame(room.rect);
  const out = [];
  const a = best(room, SIDES, (s) => F.len(s) * 0.4);
  const La = F.len(a);
  const n = Math.max(1, Math.floor((La - 0.05) / 0.6));
  const runA = Math.min(La - 0.05, n * 0.6);
  out.push(F.at(a, 'counter', runA / 2, runA, 0.6));
  if (F.depth(a) > 1.6) out.push(F.at(a, 'upper_cabinet', runA / 2, runA, 0.35));
  out.push(F.at(a, 'hob', Math.min(runA - 0.4, Math.max(0.4, runA * 0.65)), 0.6, 0.5, 0.05));
  // L-run on the better perpendicular wall
  const b = best(room, PERP[a]);
  const startAtA = (a === 'n' && b !== 'n') || (a === 'w' && b !== 'w');
  const Lb = F.len(b) - 0.6;
  if (F.depth(a) >= 1.9 && Lb >= 0.8) {
    const runB = Math.min(Lb - (Lb > 2.0 ? 0.75 : 0), 2.4);
    const t = startAtA ? 0.6 + runB / 2 : F.len(b) - 0.6 - runB / 2;
    out.push(F.at(b, 'counter', t, runB, 0.6));
    out.push(F.at(b, 'sink', t, 0.7, 0.48, 0.05));
    if (Lb > 2.0) {
      const tf = startAtA ? F.len(b) - 0.4 : 0.4;
      out.push(F.at(b, 'fridge', tf, 0.7, 0.7));
    }
  } else {
    out.push(F.at(a, 'sink', Math.max(0.4, runA * 0.25), 0.7, 0.48, 0.05));
  }
  return out;
}

function toilet(room) {
  const F = frame(room.rect);
  const out = [];
  const short = F.W < F.D ? ['n', 's'] : ['w', 'e'];
  const w = best(room, short);
  if (F.len(w) < 0.7 || F.depth(w) < 0.9) return out;
  out.push(F.at(w, 'wc', 0.35, 0.4, 0.65));
  const [pa, pb] = PERP[w];
  const ps = best(room, [pa, pb]);
  const headStart = w === 'n' || w === 'w';
  if (F.depth(w) >= 1.4)
    out.push(F.at(ps, 'basin', headStart ? F.len(ps) - 0.45 : 0.45, 0.55, 0.42));
  if (F.W * F.D >= 2.5 && F.depth(w) >= 2.0) {
    const o = OPP[w];
    out.push(F.at(o, 'shower', F.len(o) - 0.5, 0.9, 0.9));
  }
  return out;
}

function outdoor(room, big) {
  const F = frame(room.rect);
  const out = [];
  // back against the building (most solid wall), facing the view
  const back = best(room, SIDES, (s) => F.len(s) * 0.3);
  const L = F.len(back);
  const P = F.depth(back);
  if (big && P >= 1.8 && L >= 2.2) {
    out.push(F.at(back, 'lounger', L / 2 - 0.5, 0.7, Math.min(1.9, P - 0.2)));
    if (L >= 3.2) out.push(F.at(back, 'lounger', L / 2 + 0.5, 0.7, Math.min(1.9, P - 0.2)));
  } else if (P >= 0.95 && L >= 1.6) {
    out.push(F.at(back, 'bistro', L / 2, Math.min(1.1, L - 0.6), Math.min(0.7, P - 0.15)));
  }
  if (L >= 1.2) {
    out.push(F.at(back, 'plant_big', 0.35, 0.5, 0.5, 0.05));
    if (L >= 2.4) out.push(F.at(back, 'plant_small', L - 0.3, 0.4, 0.4, 0.05));
  }
  return out;
}

function dress(room) {
  const F = frame(room.rect);
  const longX = F.W >= F.D;
  const [a, b] = longX ? ['n', 's'] : ['w', 'e'];
  const L = F.len(a) - 0.2;
  const out = [F.at(a, 'wardrobe', L / 2 + 0.1, L, 0.6)];
  if (F.depth(a) >= 2.0) out.push(F.at(b, 'wardrobe', L / 2 + 0.1, L, 0.6));
  return out;
}

function shop(room) {
  const F = frame(room.rect);
  const back = best(room, SIDES);
  const L = F.len(back);
  const out = [F.at(back, 'shop_counter', L / 2, Math.min(2.2, L - 1), 0.6, 1.2)];
  for (const s of PERP[back]) {
    const n = Math.floor((F.len(s) - 1.2) / 1.05);
    for (let i = 0; i < n; i++) out.push(F.at(s, 'shelf', 0.6 + i * 1.05 + 0.5, 1.0, 0.4));
  }
  return out;
}

function utility(room) {
  const F = frame(room.rect);
  const s = best(room, SIDES);
  return F.len(s) >= 0.7 && F.depth(s) >= 0.8 ? [F.at(s, 'washer', 0.4, 0.6, 0.6)] : [];
}

/** All items for one room (empty for passages, stairs, lifts…). */
export function furnishRoom(room) {
  const F = frame(room.rect);
  if (F.W < 0.6 || F.D < 0.6) return [];
  switch (room.kind) {
    case 'bedroom':
      return bedroom(room);
    case 'living':
      return living(room, true);
    case 'lounge':
      return living(room, false);
    case 'dining':
      return dining(room);
    case 'kitchen':
      return kitchen(room);
    case 'toilet':
      return toilet(room);
    case 'balcony':
      return outdoor(room, false);
    case 'terrace':
      return outdoor(room, true);
    case 'dress':
      return dress(room);
    case 'shop':
      return shop(room);
    case 'utility':
      return utility(room);
    default:
      return [];
  }
}

/** Floor finish per room kind (matches the material swatches in furniture.glb). */
export const FINISH = {
  bedroom: 'finish_wood',
  living: 'finish_marble',
  lounge: 'finish_marble',
  dining: 'finish_marble',
  passage: 'finish_marble',
  hall: 'finish_marble',
  dress: 'finish_wood',
  kitchen: 'finish_tile',
  toilet: 'finish_tile',
  utility: 'finish_tile',
  balcony: 'finish_outdoor',
  terrace: 'finish_outdoor',
  shop: 'finish_marble',
};

/** CubiCasa5K room class → room kind. */
export function cubicasaKind(cls = '') {
  if (/Bedroom/.test(cls)) return 'bedroom';
  if (/LivingRoom|Den/.test(cls)) return 'living';
  if (/Dining/.test(cls)) return 'dining';
  if (/Kitchen/.test(cls)) return 'kitchen';
  if (/Bath|Sauna|Toilet/.test(cls)) return 'toilet';
  if (/Outdoor|Balcony|Terrace|Porch|Patio/.test(cls)) return 'balcony';
  if (/Closet|WalkIn/.test(cls)) return 'dress';
  if (/Utility|Laundry/.test(cls)) return 'utility';
  if (/Entry|Hall|Corridor|DraughtLobby/.test(cls)) return 'passage';
  return 'other';
}

/** Largest axis-aligned rectangle inside a polygon (metres), sampled on a grid. */
export function inscribedRect(poly, cell = 0.1) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const W = Math.max(1, Math.ceil((Math.max(...xs) - minX) / cell));
  const H = Math.max(1, Math.ceil((Math.max(...ys) - minY) / cell));
  if (W * H > 250000) return [minX, minY, Math.max(...xs), Math.max(...ys)];
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi) c = !c;
    }
    return c;
  };
  const h = new Array(W).fill(0);
  let bestA = 0;
  let out = null;
  for (let gy = 0; gy < H; gy++) {
    for (let gx = 0; gx < W; gx++)
      h[gx] = inside(minX + (gx + 0.5) * cell, minY + (gy + 0.5) * cell) ? h[gx] + 1 : 0;
    const st = [];
    for (let gx = 0; gx <= W; gx++) {
      const cur = gx < W ? h[gx] : 0;
      let start = gx;
      while (st.length && st[st.length - 1][1] >= cur) {
        const [sx, sh] = st.pop();
        if (sh * (gx - sx) > bestA) {
          bestA = sh * (gx - sx);
          out = [
            minX + sx * cell,
            minY + (gy - sh + 1) * cell,
            minX + gx * cell,
            minY + (gy + 1) * cell,
          ];
        }
        start = sx;
      }
      st.push([start, cur]);
    }
  }
  return out || [minX, minY, Math.max(...xs), Math.max(...ys)];
}
