import * as THREE from 'three';

/** Paint schemes for the extruded towers (one per tower, by index): wall paint, trim, window frames. */
export const PALETTES = [
  { wall: '#e9d8bb', trim: '#fbf7ef', accent: '#a8714f', frame: '#3b3f45' }, // warm sand + terracotta
  { wall: '#dfe3dc', trim: '#ffffff', accent: '#5d7468', frame: '#2f3438' }, // sage white + slate green
  { wall: '#efe3cf', trim: '#fffaf2', accent: '#7b5b45', frame: '#40382f' }, // ivory + walnut
  { wall: '#d9cbb8', trim: '#f6f1e8', accent: '#8a8f99', frame: '#30343a' }, // stone + grey
];

const cache = new Map();

/**
 * Painted facade bay (canvas texture, generated once per palette): rendered plaster with subtle mottling, a
 * framed window with sill and lintel shadow, and a balcony with railing on alternate bays.
 * One texture tile = one bay (3.2 m) × one storey.
 */
export function facadeTexture(palette = PALETTES[0]) {
  const key = JSON.stringify(palette);
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  // plaster with mottling
  g.fillStyle = palette.wall;
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 1400; i++) {
    const a = Math.random() * 0.05;
    g.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(80,60,40,${a})`;
    const r = 2 + Math.random() * 7;
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 256, r, 0, Math.PI * 2);
    g.fill();
  }
  // pilasters between bays (accent paint)
  g.fillStyle = palette.accent;
  g.fillRect(0, 0, 14, 256);
  g.fillRect(498, 0, 14, 256);

  const glass = (x, y, w, h) => {
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#b9d4e8');
    gr.addColorStop(0.45, '#5f86ad');
    gr.addColorStop(1, '#30506f');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.moveTo(x + w * 0.1, y);
    g.lineTo(x + w * 0.32, y);
    g.lineTo(x + w * 0.05, y + h);
    g.lineTo(x, y + h);
    g.lineTo(x, y + h * 0.4);
    g.fill();
  };
  const frame = (x, y, w, h, mullions = 1) => {
    g.strokeStyle = palette.frame;
    g.lineWidth = 6;
    g.strokeRect(x, y, w, h);
    g.lineWidth = 4;
    for (let i = 1; i <= mullions; i++) {
      g.beginPath();
      g.moveTo(x + (w * i) / (mullions + 1), y);
      g.lineTo(x + (w * i) / (mullions + 1), y + h);
      g.stroke();
    }
  };
  // left: window with trim surround, sill and lintel shadow
  g.fillStyle = palette.trim;
  g.fillRect(44, 54, 168, 132);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(54, 64, 148, 8); // reveal shadow
  glass(54, 64, 148, 112);
  frame(54, 64, 148, 112, 1);
  g.fillStyle = palette.trim;
  g.fillRect(36, 186, 184, 10); // sill
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.fillRect(36, 196, 184, 6);
  // right: full-height balcony door + railing
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.fillRect(262, 30, 212, 214); // recess shadow
  glass(272, 40, 192, 200);
  frame(272, 40, 192, 200, 2);
  g.fillStyle = 'rgba(190,220,235,0.35)'; // glass railing
  g.fillRect(254, 168, 228, 76);
  g.fillStyle = palette.frame;
  g.fillRect(254, 162, 228, 7); // handrail
  for (let x = 258; x <= 478; x += 44) g.fillRect(x, 168, 4, 76);
  // storey band
  g.fillStyle = 'rgba(0,0,0,0.08)';
  g.fillRect(0, 246, 512, 10);

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}
