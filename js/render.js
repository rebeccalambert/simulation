// Draws the dollhouse. Reads state, never changes it.
import { HOMES, VENUES, ACTIONS, SOCIALS } from './data.js';
import { level } from './vices.js';
import { baby, minor, kidsHome, lives, cribSpot } from './family.js';
import { age } from './sim.js';
export const W = 390, FH = 168, ROOF = 20, H = ROOF + FH * 3 + 8;
const floorY = f => ROOF + FH * (f + 1) - 12;
const INK = '#1d1a33';
const here = S => S.at || S.home, building = S => (S.at ? VENUES[S.at] : HOMES[S.home]), inside = S => (S.at ? 'venue' : 'home'); // whatever the player is standing in
const smooth = new Map(); let bubbles = [];
let lastPlace = ''; let staticLayer = null, staticKey = '';

const mix = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
const SKY = [[0, '#141433', '#2a2350'], [360, '#2b2a5c', '#e58a6b'], [480, '#7cc4ea', '#f7dfb4'], [960, '#5fb4e8', '#cfeaf2'], [1110, '#4a5aa8', '#ff9a5c'], [1200, '#231f4d', '#7a3f73'], [1320, '#141433', '#2a2350'], [1500, '#101029', '#221c44']];
export function sky(m) { let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] <= m) i++; const a = SKY[i], b = SKY[i + 1], t = Math.min(1, Math.max(0, (m - a[0]) / (b[0] - a[0]))); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; }

const rr = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } };
const box = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

// ---------- rooms ----------
const ROOMS = {
  apartment: [
    [0, 8, 166, '#f0b63f', '#e0a22c', 'stripe'], [0, 174, 160, '#c8587d', '#b84a6f', 'dot'],
    [1, 8, 326, '#2f8f83', '#288075', 'panel'],
    [2, 8, 180, '#ef7350', '#e0633f', 'tile'], [2, 188, 90, '#8ccbe6', '#75bbd9', 'tile'], [2, 278, 56, '#6a5aa6', '#5e4f98', 'stripe'],
  ],
  house: [
    [0, 8, 176, '#7fbf9a', '#6fb08a', 'stripe'], [0, 190, 144, '#e9b872', '#dca75d', 'panel'],
    [1, 8, 174, '#5b7fb8', '#5074ac', 'dot'], [1, 188, 146, '#a9dcd2', '#94cdc2', 'tile'],
    [2, 8, 142, '#d9705c', '#cb614d', 'panel'], [2, 156, 126, '#f3d27a', '#e8c363', 'tile'], [2, 282, 52, '#7a6a52', '#6d5e47', 'stripe'],
  ],
  loft: [
    [0, 8, 172, '#4b4f7a', '#43476f', 'panel'], [0, 186, 148, '#e58fa5', '#d97f96', 'stripe'],
    [1, 8, 326, '#e9e2d6', '#d9d0c1', 'panel'],
    [2, 8, 180, '#2c6e73', '#256267', 'tile'], [2, 194, 88, '#d8d4e6', '#c6c1d8', 'tile'], [2, 282, 52, '#c39a4d', '#b68d41', 'stripe'],
  ],
  gym: [[1, 8, 326, '#3c4a66', '#34415b', 'panel'], [2, 8, 326, '#f08a4b', '#e27b3c', 'stripe']],
  school: [[1, 8, 176, '#c9dfb4', '#b9d1a2', 'panel'], [1, 190, 144, '#e2b26a', '#d5a45a', 'panel'], [2, 8, 326, '#7f9fd1', '#7292c5', 'panel']],
  bar: [[1, 8, 166, '#3f6b52', '#376048', 'panel'], [1, 180, 154, '#5a2f74', '#4f2868', 'dot'], [2, 8, 326, '#8c3f4a', '#7e3641', 'panel']],
  motel: [[1, 8, 286, '#8a8f4e', '#7d8245', 'stripe'], [1, 294, 50, '#b9c4b0', '#a8b49f', 'tile'], [1, 344, 38, '#6d5644', '#614c3b', 'panel']],
};
function wall(c, [f, x, w, a, b, pat]) {
  const y = ROOF + FH * f + 8, h = FH - 20; box(c, x, y, w, h, a); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = b;
  if (pat === 'stripe') for (let i = x + 6; i < x + w; i += 18) c.fillRect(i, y, 7, h);
  if (pat === 'dot') for (let j = 0; j < h; j += 16) for (let i = (j / 16) % 2 * 9; i < w; i += 18) { c.beginPath(); c.arc(x + i, y + j + 6, 2.6, 0, 7); c.fill(); }
  if (pat === 'panel') { c.fillRect(x, y + h - 46, w, 46); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x, y + h - 48, w, 3); }
  if (pat === 'tile') { for (let j = y + h - 66; j < y + h; j += 11) c.fillRect(x, j, w, 1.5); for (let i = x; i < x + w; i += 11) c.fillRect(i, y + h - 66, 1.5, 66); }
  c.fillStyle = 'rgba(29,26,51,.16)'; c.fillRect(x, y, w, 6); c.restore();
  box(c, x, y + h, w, 5, '#8a5638'); box(c, x, y + h + 5, w, 3, '#6d412a');
}
function crib(c, x, b) { rr(c, x - 20, b - 34, 40, 5, 2, '#fff'); for (let i = 0; i < 6; i++) box(c, x - 19 + i * 7.2, b - 30, 2, 24, '#fff'); box(c, x - 20, b - 9, 40, 4, '#fff'); box(c, x - 19, b - 6, 3, 6, '#fff'); box(c, x + 16, b - 6, 3, 6, '#fff'); }
const LOOK = { // outside: wall, trim, stairwell, steps
  apartment: ['#5a3352', '#3a2140', '#43396b', '#c9824c'], house: ['#8a5b3c', '#54708f', '#5d6f57', '#e3b98a'], loft: ['#39405c', '#20253b', '#2c3350', '#d7c391'],
  gym: ['#2b3145', '#1d2233', '#262c40', '#8b94a8'], school: ['#a4553e', '#6d3528', '#4c5f86', '#d9c7a0'], bar: ['#42202c', '#2b141d', '#3a1f33', '#a86a3d'],
};
const WINDOWS = {
  apartment: [[94, 0, 116, 40, 40], [232, 0, 116, 40, 40], [206, 1, 122, 46, 42], [82, 2, 122, 32, 32]], motel: [[110, 1, 118, 50, 38]],
  house: [[96, 0, 120, 42, 42], [220, 0, 120, 38, 40], [92, 1, 118, 42, 40], [60, 2, 120, 44, 42], [228, 2, 124, 34, 28]], loft: [[84, 0, 138, 70, 92], [222, 0, 124, 42, 48], [66, 1, 144, 52, 100], [128, 1, 144, 52, 100], [190, 1, 144, 52, 100], [92, 2, 126, 38, 34]],
  gym: [[136, 2, 124, 58, 40], [208, 2, 124, 58, 40]], school: [[128, 2, 128, 40, 44], [262, 1, 130, 44, 40]], bar: [],
};
const door = (c, o, b, col) => { rr(c, o.x - 18, b - 100, 36, 100, 2, INK); rr(c, o.x - 15, b - 97, 30, 97, 2, col); rr(c, o.x - 10, b - 90, 20, 36, 2, 'rgba(255,255,255,.28)'); c.fillStyle = '#f6d36b'; c.beginPath(); c.arc(o.x + 10, b - 46, 2.6, 0, 7); c.fill(); };
const plant = (c, x, b, s = 1) => { rr(c, x - 7 * s, b - 14 * s, 14 * s, 14 * s, 2, '#c9824c'); c.fillStyle = '#3f8f4f'; for (const [dx, h] of [[-8, 30], [0, 40], [8, 32]]) { c.beginPath(); c.ellipse(x + dx * s * .7, b - (h - 6) * s, 5 * s, 13 * s, dx * .04, 0, 7); c.fill(); } };
const label = (c, t, x, y, size, col) => { c.fillStyle = col; c.font = `900 ${size}px ui-rounded, system-ui`; c.textAlign = 'center'; c.fillText(t, x, y); c.textAlign = 'left'; };
const FIT = { // one drawing per object in a place you visit: (canvas, object, floor y)
  treadmill: (c, o, b) => { rr(c, o.x - 34, b - 8, 68, 8, 3, INK); box(c, o.x - 30, b - 10, 58, 3, '#6a678a'); box(c, o.x + 26, b - 52, 4, 46, '#8b94a8'); rr(c, o.x + 16, b - 60, 20, 11, 3, '#33304f'); rr(c, o.x + 19, b - 58, 14, 6, 1, '#5fe08a'); },
  rack: (c, o, b) => { for (const x of [-38, 34]) box(c, o.x + x, b - 78, 4, 78, '#8b94a8'); for (const y of [30, 54]) { box(c, o.x - 38, b - y, 76, 3, '#8b94a8'); for (let i = 0; i < 4; i++) rr(c, o.x - 31 + i * 17, b - y - 10, 12, 10, 3, ['#d23c2c', '#f2c14e', '#3558b8', '#33304f'][i]); } },
  bag: (c, o, b) => { box(c, o.x - 1, b - 140, 2, 44, '#b7c0d1'); rr(c, o.x - 12, b - 98, 24, 64, 9, '#c23a2b'); box(c, o.x - 12, b - 80, 24, 4, '#8e2318'); },
  juice: (c, o, b) => { rr(c, o.x - 46, b - 40, 92, 40, 3, '#3f8f4f'); box(c, o.x - 49, b - 43, 98, 6, '#f7ead6'); for (const [i, col] of ['#8fd14f', '#ffb02e', '#ff6f6f'].entries()) rr(c, o.x - 34 + i * 15, b - 58, 9, 15, 2, col); rr(c, o.x + 18, b - 66, 16, 23, 3, '#dfe6ee'); rr(c, o.x + 20, b - 58, 12, 14, 2, '#8fd14f'); rr(c, o.x - 34, b - 104, 68, 20, 4, '#fff'); label(c, 'JUICE?', o.x, b - 89, 13, '#2d6e3b'); },
  board: (c, o, b) => { rr(c, o.x - 54, b - 116, 108, 50, 3, '#a86a3d'); rr(c, o.x - 50, b - 112, 100, 42, 1, '#2f5d4a'); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(o.x - 40, b - 100); c.lineTo(o.x + 4, b - 100); c.moveTo(o.x - 40, b - 91); c.lineTo(o.x - 12, b - 91); c.moveTo(o.x + 18, b - 80); c.lineTo(o.x + 28, b - 102); c.lineTo(o.x + 40, b - 80); c.closePath(); c.stroke(); for (const x of [-46, 26]) { box(c, o.x + x, b - 26, 26, 4, '#c9824c'); box(c, o.x + x + 3, b - 22, 3, 22, '#7d4b29'); box(c, o.x + x + 20, b - 22, 3, 22, '#7d4b29'); } },
  bench: (c, o, b) => { box(c, o.x - 44, b - 36, 88, 7, '#a86a3d'); box(c, o.x - 40, b - 29, 6, 29, '#7d4b29'); box(c, o.x + 34, b - 29, 6, 29, '#7d4b29'); rr(c, o.x + 12, b - 48, 20, 12, 2, '#3558b8'); rr(c, o.x - 44, b - 78, 32, 28, 2, '#c98f4c'); box(c, o.x - 38, b - 74, 3, 18, INK); box(c, o.x - 42, b - 74, 11, 5, '#8b94a8'); box(c, o.x - 22, b - 74, 3, 20, '#d23c2c'); },
  books: (c, o, b) => { rr(c, o.x - 40, b - 112, 80, 112, 2, '#7d4b29'); const col = ['#e2553f', '#f2c14e', '#3558b8', '#5fc9a8', '#f7ead6', '#c8587d']; for (let s = 0; s < 4; s++) { box(c, o.x - 36, b - 108 + s * 27, 72, 23, '#4f2d1a'); for (let i = 0; i < 9; i++) { const h = 15 + (i * 5 + s * 3) % 7; box(c, o.x - 34 + i * 7.6, b - 85 + s * 27 - h, 6, h, col[(i * 2 + s) % 6]); } } },
  podium: (c, o, b) => { c.fillStyle = '#a86a3d'; c.beginPath(); c.moveTo(o.x - 19, b - 46); c.lineTo(o.x + 19, b - 46); c.lineTo(o.x + 14, b); c.lineTo(o.x - 14, b); c.fill(); box(c, o.x - 21, b - 50, 42, 5, '#7d4b29'); box(c, o.x + 8, b - 64, 2, 15, INK); rr(c, o.x + 5, b - 69, 8, 8, 4, INK); },
  vending: (c, o, b) => { rr(c, o.x - 21, b - 92, 42, 92, 3, '#c23a2b'); rr(c, o.x - 17, b - 86, 25, 58, 2, '#1d2a44'); for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) rr(c, o.x - 14 + x * 7.4, b - 82 + y * 14, 5, 8, 1, ['#f2c14e', '#5fc9a8', '#ff8fa8', '#8fe0ff'][(x + y * 2) % 4]); rr(c, o.x + 11, b - 70, 6, 13, 1, '#5fe08a'); rr(c, o.x - 16, b - 20, 23, 10, 2, INK); },
  pool: (c, o, b) => { box(c, o.x - 46, b - 22, 8, 22, '#5b3420'); box(c, o.x + 38, b - 22, 8, 22, '#5b3420'); rr(c, o.x - 54, b - 34, 108, 14, 4, '#7d4b29'); box(c, o.x - 49, b - 36, 98, 5, '#2f9e62'); for (const [x, col] of [[-28, '#fff'], [8, '#e2553f'], [16, '#f2c14e'], [24, '#3558b8']]) { c.fillStyle = col; c.beginPath(); c.arc(o.x + x, b - 38, 3, 0, 7); c.fill(); } box(c, o.x - 1, ROOF + FH * o.f + 8, 2, 26, INK); c.fillStyle = '#3f8f4f'; c.beginPath(); c.moveTo(o.x - 24, ROOF + FH * o.f + 50); c.lineTo(o.x - 10, ROOF + FH * o.f + 32); c.lineTo(o.x + 10, ROOF + FH * o.f + 32); c.lineTo(o.x + 24, ROOF + FH * o.f + 50); c.fill(); },
  floor: (c, o, b) => { for (let i = 0; i < 8; i++) box(c, o.x - 60 + i * 15, b - 3, 15, 5, ['#ff5f8a', '#ffd23f', '#5fe0d0', '#9a7bff'][i % 4]); box(c, o.x - 1, ROOF + FH * o.f + 8, 2, 18, '#d5cdf0'); for (const x of [-64, 56]) { rr(c, o.x + x, b - 52, 20, 52, 2, INK); for (const y of [38, 16]) { c.fillStyle = '#6a678a'; c.beginPath(); c.arc(o.x + x + 10, b - y, 7, 0, 7); c.fill(); } } },
  taps: (c, o, b) => { for (const y of [104, 80]) { box(c, o.x - 60, b - y, 120, 4, '#4f2d1a'); for (let i = 0; i < 10; i++) { const h = 11 + (i * 7) % 6; rr(c, o.x - 56 + i * 12, b - y - h, 6, h, 2, ['#3f8f4f', '#b8622d', '#d7c391', '#8ccbe6', '#c8587d'][(i + y) % 5]); } } rr(c, o.x - 66, b - 40, 132, 40, 3, '#6d3f2b'); box(c, o.x - 70, b - 44, 140, 7, '#c9824c'); for (const x of [-14, -4, 6]) { box(c, o.x + x, b - 60, 4, 17, '#d7c391'); rr(c, o.x + x - 1, b - 67, 6, 9, 2, INK); } },
  booth: (c, o, b) => { rr(c, o.x - 37, b - 50, 16, 50, 5, '#c23a2b'); rr(c, o.x + 21, b - 50, 16, 50, 5, '#c23a2b'); rr(c, o.x - 37, b - 20, 26, 20, 3, '#99281c'); rr(c, o.x + 11, b - 20, 26, 20, 3, '#99281c'); box(c, o.x - 14, b - 32, 28, 4, '#c9824c'); box(c, o.x - 2, b - 28, 4, 28, INK); },
};
function furniture(c, home, fam) {
  const O = HOMES[home].objs, y = f => floorY(f);
  const bed = (o, col, w = 88) => { const b = y(o.f), x = o.x - w / 2; rr(c, x - 3, b - 44, 9, 44, 3, '#6d3f2b'); rr(c, x + w - 5, b - 26, 8, 26, 3, '#6d3f2b'); rr(c, x, b - 22, w, 14, 4, '#f7f1ee'); rr(c, x + 5, b - 31, 24, 12, 6, '#fff'); rr(c, x + 27, b - 26, w - 29, 18, 5, col); };
  bed(O.bed, home === 'motel' ? '#a3654e' : '#3558b8', home === 'motel' ? 84 : 92); if (O.bed2 && fam.older) { bed(O.bed2, '#5fc9a8'); if (fam.older > 1) { const b = y(0) - 40, x = O.bed2.x; box(c, x - 49, b - 22, 5, 62, '#6d3f2b'); box(c, x + 41, b - 22, 5, 62, '#6d3f2b'); bed({ f: 0, x, w: 92 }, '#5fc9a8'); c.save(); c.translate(0, -40); bed({ f: 0, x }, '#ff9a5c', 92); c.restore(); } } else if (O.bed2 && !fam.babies) bed(O.bed2, '#f2c14e');
  { const o = O.sofa, b = y(o.f), w = o.w, col = home === 'motel' ? '#b0603f' : '#e2553f'; rr(c, o.x - w / 2, b - 40, w, 34, 9, col); rr(c, o.x - w / 2 - 5, b - 27, 13, 25, 6, '#b8402f'); rr(c, o.x + w / 2 - 8, b - 27, 13, 25, 6, '#b8402f'); rr(c, o.x - w / 2 + 7, b - 22, w - 14, 12, 4, '#f07a62'); box(c, o.x - w / 2 + 2, b - 4, 5, 4, INK); box(c, o.x + w / 2 - 7, b - 4, 5, 4, INK); }
  { const o = O.weights, b = y(o.f); c.fillStyle = '#33304f'; c.fillRect(o.x - 17, b - 9, 34, 3); for (const d of [-17, -12, 10, 15]) rr(c, o.x + d - 2, b - 16, 5, 16, 2, '#33304f'); }
  { const o = O.desk, b = y(o.f), w = o.w - 6; box(c, o.x - w / 2, b - 34, w, 5, '#a86a3d'); box(c, o.x - w / 2 + 3, b - 29, 4, 29, '#7d4b29'); box(c, o.x + w / 2 - 7, b - 29, 4, 29, '#7d4b29'); rr(c, o.x + 2, b - 53, 25, 18, 2, '#33304f'); rr(c, o.x + 4, b - 51, 21, 14, 1, '#9fe3e8'); box(c, o.x - 1, b - 36, 30, 2, '#6a678a'); }
  const small = home === 'motel';
  { const o = O.fridge, b = y(o.f), h = small ? 40 : 88, w = small ? 25 : 36; rr(c, o.x - w / 2, b - h, w, h, 4, '#e9eef5'); box(c, o.x - w / 2, b - h * .62, w, 2, '#b7c0d1'); box(c, o.x + w / 2 - 7, b - h + 8, 2.5, h * .2, '#8b94a8'); if (!small) { rr(c, o.x - 10, b - 80, 9, 9, 1, '#f2c14e'); rr(c, o.x - 1, b - 46, 8, 10, 1, '#ff8fa8'); } }
  { const o = O.stove, b = y(o.f), w = small ? 24 : 38; rr(c, o.x - w / 2, b - 38, w, 38, 3, small ? '#7d4b29' : '#f3f0ea'); box(c, o.x - w / 2, b - 40, w, 4, INK); if (!small) rr(c, o.x - 13, b - 27, 26, 18, 3, '#3b3760'); rr(c, o.x - 8, b - 49, 16, 9, 2, '#8b94a8'); box(c, o.x + 8, b - 47, 9, 2, '#33304f'); }
  { const o = O.counter, b = y(o.f) + (o.yo || 0); if (!small) { rr(c, o.x - 23, b - 38, 46, 38, 2, '#c9824c'); box(c, o.x - 25, b - 41, 50, 5, '#f7ead6'); box(c, o.x - 1, b - 36, 2, 32, '#a86a3d'); } else box(c, o.x - 13, b - 12, 26, 3, '#5b3a22'); const t = small ? b - 12 : b - 41; rr(c, o.x - 18 + (small ? 7 : 0), t - 15, 12, 15, 2, '#33304f'); rr(c, o.x + 4, t - 17, 6, 17, 2, '#3f8f4f'); box(c, o.x + 5.5, t - 23, 3, 7, '#3f8f4f'); if (!small) { rr(c, o.x + 12, t - 13, 6, 13, 2, '#b8622d'); box(c, o.x + 13.5, t - 18, 3, 6, '#b8622d'); } }
  if (!O.toolbox.hide) { const o = O.toolbox, b = y(o.f); rr(c, o.x - 13, b - 15, 26, 15, 2, '#d23c2c'); box(c, o.x - 13, b - 10, 26, 2, '#99281c'); c.strokeStyle = '#33304f'; c.lineWidth = 2.5; c.strokeRect(o.x - 5, b - 20, 10, 5); }
  { const o = O.mirror, b = y(o.f), w = small ? 17 : 24; rr(c, o.x - w / 2 - 2, b - 88, w + 4, 34, 5, '#fff'); rr(c, o.x - w / 2, b - 86, w, 30, 4, '#cfeef7'); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(o.x - 5, b - 64); c.lineTo(o.x + 5, b - 78); c.stroke(); rr(c, o.x - w / 2, b - 40, w, 8, 4, '#fff'); box(c, o.x - 2.5, b - 33, 5, 33, '#dfe6ee'); }
  { const o = O.shower, b = y(o.f), w = o.w - 4; rr(c, o.x - w / 2, b - 106, w, 106, 3, 'rgba(255,255,255,.35)'); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(o.x - w / 2, b - 106, w, 106); box(c, o.x - 2, b - 102, 4, 9, '#8b94a8'); rr(c, o.x - 8, b - 94, 16, 4, 2, '#8b94a8'); box(c, o.x - w / 2, b - 6, w, 6, '#e9eef5'); }
  { const o = O.door, b = y(o.f); rr(c, o.x - 18, b - 100, 36, 100, 2, '#4a2b1f'); rr(c, o.x - 15, b - 97, 30, 97, 2, small ? '#3f8f7f' : '#d8432f'); rr(c, o.x - 10, b - 90, 20, 30, 2, 'rgba(0,0,0,.14)'); rr(c, o.x - 10, b - 50, 20, 38, 2, 'rgba(0,0,0,.14)'); c.fillStyle = '#f6d36b'; c.beginPath(); c.arc(o.x + 10, b - 48, 2.6, 0, 7); c.fill(); if (small) { c.fillStyle = '#fff'; c.font = '800 13px ui-rounded, system-ui'; c.textAlign = 'center'; c.fillText('9', o.x, b - 70); } }
  // things with no job but plenty of character
  if (HOMES[home].tv && home !== 'apartment') { const o = HOMES[home].tv, b = y(o.f); rr(c, o.x - 20, b - 30, 40, 30, 2, home === 'loft' ? '#d7c391' : '#6d3f2b'); rr(c, o.x - 24, b - 64, 48, 32, 3, INK); }
  const blocks = () => { if (!fam.older && !fam.babies) return; const { f, x } = HOMES[home].toys, b = y(f); rr(c, x, b - 12, 12, 12, 2, '#e2553f'); rr(c, x + 13, b - 12, 12, 12, 2, '#3558b8'); rr(c, x + 6, b - 24, 12, 12, 2, '#f2c14e'); };
  const art = (x, f, h, w, hh, a, b) => { const t = y(f) - h; rr(c, x - 2, t - 2, w + 4, hh + 4, 1, INK); box(c, x, t, w, hh, a); box(c, x, t + hh * .6, w, hh * .4, b); };
  if (home === 'house') { blocks(); art(20, 1, 112, 34, 26, '#f7ead6', '#5fc9a8'); art(110, 2, 112, 28, 34, '#ffd23f', '#e2553f'); art(284, 0, 112, 28, 26, '#8ccbe6', '#3f8f4f'); plant(c, 164, y(1), .8); rr(c, 72, y(2) - 2, 78, 4, 2, '#f2c14e'); }
  if (home === 'loft') { blocks(); plant(c, 208, y(1), 1.25); art(256, 1, 122, 62, 46, '#ff8fa8', '#3558b8'); art(22, 0, 116, 34, 44, '#d7c391', '#e2553f'); rr(c, 86, y(1) - 2, 116, 4, 2, '#c8587d'); }
  if (home === 'apartment') {
    { const b = y(1); rr(c, 20, b - 32, 40, 32, 2, '#6d3f2b'); rr(c, 17, b - 66, 46, 32, 3, INK); }
    { const b = y(0); c.save(); c.translate(150, b - 4); c.rotate(.16); rr(c, -9, -26, 18, 26, 9, '#d9772f'); c.fillStyle = INK; c.beginPath(); c.arc(0, -15, 4, 0, 7); c.fill(); box(c, -2, -58, 4, 36, '#6d3f2b'); c.restore(); rr(c, 24, b - 104, 28, 36, 1, '#e2553f'); c.fillStyle = '#fff'; c.beginPath(); c.arc(38, b - 88, 8, 0, 7); c.fill(); }
    { const b = y(0); if (!(fam.babies && fam.older)) { rr(c, 186, b - 40, 26, 40, 2, '#8a4a68'); box(c, 189, b - 27, 20, 2, '#6b3650'); box(c, 189, b - 14, 20, 2, '#6b3650'); rr(c, 192, b - 53, 12, 13, 3, '#3f8f4f'); } if (fam.older || fam.babies) { rr(c, 302, b - 12, 12, 12, 2, '#e2553f'); rr(c, 315, b - 12, 12, 12, 2, '#3558b8'); rr(c, 308, b - 24, 12, 12, 2, '#f2c14e'); } }
    { const b = y(1); for (const [x, yy, w, h, col] of [[96, 118, 22, 28, '#f7ead6'], [124, 112, 30, 22, '#f2c14e'], [126, 88, 20, 14, '#ff8fa8']]) { rr(c, x - 2, b - yy - 2, w + 4, h + 4, 1, INK); box(c, x, b - yy, w, h, col); } box(c, 306, b - 34 - 14, 7, 14, '#f2c14e'); }
  }
}
function stairs(c, home, first) {
  { const y = floorY, [, , wallCol, step] = LOOK[home];
    for (let f = first; f < 3; f++) { const b = y(f); box(c, 334, ROOF + FH * f + 8, 48, FH - 20, wallCol); for (let s = 0; s < 9; s++) if (f > first) box(c, 338 + s * 4.6, b - 14 - s * 15.5, 44 - s * 4.6, 4, step); if (f === first) { box(c, 340, b - 30, 36, 3, step); for (let i = 0; i < 5; i++) box(c, 342 + i * 8, b - 30, 2.5, 30, step); } box(c, 334, b, 48, 5, '#8a5638'); box(c, 334, b + 5, 48, 3, '#6d412a'); }
  }
}
function buildStatic(home, scale, fam) {
  const cv = document.createElement('canvas'); cv.width = Math.ceil(W * scale); cv.height = Math.ceil(H * scale); const c = cv.getContext('2d'); c.scale(scale, scale);
  if (home === 'apartment') {
    c.fillStyle = '#3a2140'; c.beginPath(); c.moveTo(-2, ROOF + 6); c.lineTo(20, 2); c.lineTo(370, 2); c.lineTo(392, ROOF + 6); c.fill(); rr(c, 296, -8, 26, 22, 1, '#5a3352');
    box(c, 2, ROOF, 386, H, '#5a3352'); for (const r of ROOMS.apartment) wall(c, r);
    box(c, 170, ROOF + 8, 6, FH - 14, '#5a3352'); box(c, 184, ROOF + FH * 2 + 8, 6, 44, '#5a3352'); box(c, 274, ROOF + FH * 2 + 8, 6, 44, '#5a3352');
  } else if (home === 'house') {
    const [w, t] = LOOK.house; rr(c, 60, -12, 24, 34, 1, '#a4553e'); c.fillStyle = t; c.beginPath(); c.moveTo(-6, ROOF + 8); c.lineTo(46, 0); c.lineTo(344, 0); c.lineTo(396, ROOF + 8); c.fill(); box(c, 2, ROOF + 6, 386, H, w); for (const r of ROOMS.house) wall(c, r);
    box(c, 184, ROOF + 8, 6, FH - 14, w); box(c, 182, ROOF + FH + 8, 6, 50, w); box(c, 150, ROOF + FH * 2 + 8, 6, 44, w); box(c, 279, ROOF + FH * 2 + 8, 5, 44, w);
  } else if (home === 'loft') {
    const [w, t] = LOOK.loft; box(c, -2, ROOF - 4, 394, 12, t); for (let i = 0; i < 20; i++) box(c, 6 + i * 20, ROOF - 16, 2, 13, '#d7c391'); box(c, 6, ROOF - 18, 380, 3, '#d7c391'); box(c, 2, ROOF + 6, 386, H, w); for (const r of ROOMS.loft) wall(c, r);
    box(c, 180, ROOF + 8, 6, FH - 14, w); box(c, 188, ROOF + FH * 2 + 8, 6, 44, w); box(c, 279, ROOF + FH * 2 + 8, 5, 44, w);
  } else if (VENUES[home]) {
    const [w, t] = LOOK[home], top = ROOF + FH; box(c, 2, top, 386, H, w); if (home === 'school') { c.fillStyle = t; c.beginPath(); c.moveTo(-4, top + 8); c.lineTo(120, top - 4); c.lineTo(195, top - 40); c.lineTo(270, top - 4); c.lineTo(394, top + 8); c.fill(); c.fillStyle = '#f7ead6'; c.beginPath(); c.arc(195, top - 14, 12, 0, 7); c.fill(); box(c, 194, top - 23, 2, 10, INK); box(c, 194, top - 15, 8, 2, INK); } else box(c, -2, top - 6, 394, 14, t);
    if (home !== 'bar') { const y = home === 'school' ? top - 62 : top - 44; if (home === 'gym') { rr(c, 92, y - 16, 206, 42, 6, INK); box(c, 120, y + 26, 5, 14, INK); box(c, 265, y + 26, 5, 14, INK); label(c, 'PAIN STATION', 195, y + 12, 24, '#ffd23f'); } else { rr(c, 106, y - 24, 178, 26, 4, '#f7ead6'); label(c, 'NIGHT SCHOOL', 195, y - 5, 18, '#6d3528'); } }
    for (const r of ROOMS[home]) wall(c, r); if (ROOMS[home].length > 2) { const x = ROOMS[home][1][1] - 6; box(c, x, top + 8, 6, home === 'bar' ? 50 : FH - 14, w); }
    for (const [id, o] of Object.entries(VENUES[home].objs)) id === 'door' ? door(c, o, floorY(o.f), { gym: '#ffb02e', school: '#3f7f73', bar: '#c8587d' }[home]) : FIT[id](c, o, floorY(o.f));
    if (home === 'gym') { rr(c, 236, floorY(2) - 26, 40, 5, 2, '#33304f'); box(c, 240, floorY(2) - 21, 4, 21, '#33304f'); box(c, 268, floorY(2) - 21, 4, 21, '#33304f'); rr(c, 84, floorY(1) - 138, 130, 30, 3, 'rgba(207,238,247,.35)'); label(c, 'NO CRYING', 149, floorY(1) - 118, 15, '#fff'); } if (home === 'school') plant(c, 268, floorY(2), .8);
    stairs(c, home, 1); return cv;
  } else {
    box(c, 2, ROOF, 386, H, '#4d4a63'); box(c, -2, ROOF - 6, 394, 10, '#35324a');
    for (const f of [0, 2]) for (let i = 0; i < 3; i++) { const x = 20 + i * 122, b = floorY(f); rr(c, x, b - 92, 34, 92, 2, ['#3f7f73', '#7f3f52', '#7f6a3f'][(i + f) % 3]); rr(c, x + 44, b - 84, 52, 46, 2, '#2a2745'); c.fillStyle = 'rgba(255,255,255,.7)'; c.font = '700 12px ui-rounded, system-ui'; c.fillText(String(f === 0 ? 13 + i : 3 + i), x + 11, b - 66); box(c, 2, b, 386, 8, '#35324a'); }
    for (const r of ROOMS.motel) wall(c, r);
    c.textAlign = 'left';
  }
  furniture(c, home, fam); if (home !== 'motel') stairs(c, home, 0); return cv;
}

// ---------- people ----------
function hair(c, st, col, back) {
  c.fillStyle = col;
  if (back) { if (st === 'long') rr(c, -15, -76, 30, 44, 12, col); if (st === 'bob') rr(c, -16, -76, 32, 30, 11, col); if (st === 'bun') { c.beginPath(); c.arc(0, -81, 7.5, 0, 7); c.fill(); } if (st === 'curly') for (const [x, y] of [[-13, -66], [13, -66], [-14, -57], [14, -57], [-9, -75], [9, -75], [0, -78]]) { c.beginPath(); c.arc(x, y, 7.5, 0, 7); c.fill(); } return; }
  c.save(); c.beginPath(); c.roundRect(-14, -75, 28, 29, 13); c.clip();
  if (st === 'buzz') { c.globalAlpha = .75; c.fillRect(-15, -76, 30, 9); } else if (st === 'short') { c.beginPath(); c.moveTo(-15, -60); c.lineTo(-15, -78); c.lineTo(16, -78); c.lineTo(16, -62); c.quadraticCurveTo(6, -70, -4, -66); c.closePath(); c.fill(); } else { c.beginPath(); c.moveTo(-15, -56); c.lineTo(-15, -78); c.lineTo(16, -78); c.lineTo(16, -58); c.quadraticCurveTo(12, -68, 2, -69); c.quadraticCurveTo(-10, -68, -15, -56); c.fill(); }
  c.restore();
}
const shade = (hex, k) => mix(hex, k < 0 ? '#1d1a33' : '#ffffff', Math.abs(k));
function head(c, L, o) {
  const grey = o.age > 58 ? '#c9c7d1' : L.hair; hair(c, L.style, grey, true); rr(c, -14, -75, 28, 29, 13, L.skin); hair(c, L.style, grey, false);
  c.fillStyle = INK; const blink = o.sleep || (o.t * 1000 + (o.seed || 0) * 700) % 3700 < 130, ex = 2;
  if (blink) { c.fillRect(ex - 8, -59, 5, 1.8); c.fillRect(ex + 3, -59, 5, 1.8); } else { c.beginPath(); c.arc(ex - 5.5, -59, 2.2, 0, 7); c.arc(ex + 5.5, -59, 2.2, 0, 7); c.fill(); }
  c.strokeStyle = INK; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath();
  if (o.mood < 0) { c.arc(ex, -49, 3.4, Math.PI * 1.15, Math.PI * 1.85); const kid = o.age < 18, out = kid ? -63 : -65, inn = kid ? -65.5 : -63; c.moveTo(ex - 9, out); c.lineTo(ex - 3, inn); c.moveTo(ex + 9, out); c.lineTo(ex + 3, inn); } else if (o.mood > 0) c.arc(ex, -54, 4, .15 * Math.PI, .85 * Math.PI); else { c.moveTo(ex - 3, -51.5); c.lineTo(ex + 3, -51.5); } c.stroke();
  const hot = o.drunk || 0; c.fillStyle = `rgba(226,70,55,${.25 + hot * .17})`; c.beginPath(); c.arc(ex - 9, -54, 2.8 + hot * .45, 0, 7); c.arc(ex + 9, -54, 2.8 + hot * .45, 0, 7); c.fill();
}
export function drawPerson(c, L, x, y, o) {
  c.save(); c.translate(x, y); if (o.pose !== 'lie' && o.pose !== 'bust') { c.fillStyle = 'rgba(20,16,40,.22)'; c.beginPath(); c.ellipse(0, 0, 15, 3.4, 0, 0, 7); c.fill(); }
  const k = o.k || 1; c.scale(k, k); c.scale(o.face < 0 ? -1 : 1, 1); const t = o.t, legs = '#2f3358', w = o.pose === 'walk' ? Math.sin(t * 13) : 0;
  if (o.pose === 'lie') { c.translate(-26 / k, -25 / k); c.rotate(-Math.PI / 2); c.translate(0, 58); head(c, L, { ...o, sleep: o.sleep }); c.restore(); return; }
  if (o.drunk) { c.translate(Math.sin(t * 1.7) * o.drunk * 1.4, 0); c.rotate(Math.sin(t * 1.7) * .035 * o.drunk); }
  const bob = o.pose === 'walk' ? -Math.abs(w) * 2 : Math.sin(t * 2.2 + (o.seed || 0)) * .6; const sit = o.pose === 'sit';
  if (sit) c.translate(0, -8);
  c.strokeStyle = legs; c.lineCap = 'round'; c.lineWidth = 7.5; c.beginPath();
  if (sit) { c.moveTo(-3, -13); c.lineTo(9, -11); c.lineTo(10, 3); c.moveTo(4, -13); c.lineTo(14, -11); c.lineTo(15, 3); } else { c.moveTo(-4.5, -20); c.lineTo(-4.5 + w * 6, -4); c.moveTo(4.5, -20); c.lineTo(4.5 - w * 6, -4); } c.stroke();
  c.translate(0, bob); rr(c, -11, -49, 22, 32, 9, L.shirt);
  const arm = (x1, x2, y2) => { c.strokeStyle = shade(L.shirt, -.16); c.lineWidth = 6.5; c.beginPath(); c.moveTo(x1, -42); c.lineTo((x1 + x2) / 2, (-42 + y2) / 2 + 1); c.stroke(); c.strokeStyle = L.skin; c.lineWidth = 5.5; c.beginPath(); c.moveTo((x1 + x2) / 2, (-42 + y2) / 2 + 1); c.lineTo(x2, y2); c.stroke(); };
  const wob = Math.sin(t * 9) * 3;
  if (o.pose === 'lift') { const u = Math.sin(t * 3.4) * 9; head(c, L, o); arm(-9, -13, -64 + u); arm(9, 13, -64 + u); box(c, -24, -67 + u, 48, 3, INK); rr(c, -29, -74 + u, 6, 17, 2, INK); rr(c, 23, -74 + u, 6, 17, 2, INK); }
  else { if (o.pose === 'use') { arm(-8, 13, -31 + wob); arm(8, 18, -33 - wob); } else if (o.pose === 'talk') { arm(-9, -12, -24); arm(9, 17, -38 + wob * 1.4); } else if (sit) { arm(-8, 7, -20); arm(8, 14, -22 + wob * .4); } else { arm(-10, -11 - w * 5, -23); arm(10, 11 + w * 5, -23); } head(c, L, o); }
  c.restore();
}
// Children are smaller, with bigger heads for their height.
export const sizeOf = a => a >= 17 ? 1 : a < 3 ? .5 : .54 + (a - 3) * .031;
export function portrait(cv, p, mood = 0, bg = '#f0b63f', age = 20) { const d = Math.min(3, devicePixelRatio || 1), s = cv.clientWidth || 72; cv.width = cv.height = s * d; const c = cv.getContext('2d'); const k = (s * d) / 50; c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height); c.scale(k, k); drawPerson(c, p.look, 25, 88, { pose: 'bust', face: 1, t: 1, mood, age }); }

// ---------- the frame ----------
export const view = { scale: 1, ox: 0, oy: 0 };
export function addPops(list) { for (const p of list) { const n = bubbles.filter(b => b.id === p.id && b.t < .9).length; bubbles.push({ ...p, t: -n * .55 }); } if (bubbles.length > 30) bubbles.splice(0, bubbles.length - 30); }
export function resetView() { smooth.clear(); bubbles = []; }
export function hit(px, py, S) { // canvas css px -> person or object
  const x = (px - view.ox) / view.scale, y = (py - view.oy) / view.scale;
  let best = null, bd = 34; for (const p of Object.values(S.people)) { if (p.where !== inside(S) || !p.alive) continue; const s = smooth.get(p.id); if (!s) continue; const d = Math.hypot((s.x - x) * 1.25, (s.y - 36 - y) * .8); if (d < bd) { bd = d; best = p.id; } }
  if (best) return { person: best };
  let o = null, od = 1e9; for (const [id, q] of Object.entries(building(S).objs)) { if (q.hide || id === 'bed2') continue; const b = floorY(q.f) + (q.yo || 0); if (Math.abs(q.x - x) < q.w / 2 + 8 && y > b - q.h - 6 && y < b + 12) { const d = Math.abs(q.x - x); if (d < od) { od = d; o = id; } } }
  return o ? { obj: o } : null;
}
export function draw(c, cw, ch, S, dt, t, speed, ageOf) {
  const dpr = c.canvas.width / cw; c.setTransform(dpr, 0, 0, dpr, 0, 0); const [a, b] = sky(S.minute); const g = c.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, cw, ch);
  const night = S.minute > 1170 || S.minute < 400; if (night) { c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 26; i++) c.fillRect((i * 97.3) % cw, (i * 53.7) % (ch * .8), 1.6, 1.6); }
  const sc = Math.min(cw / W, ch / H); view.scale = sc; view.ox = (cw - W * sc) / 2; view.oy = ch - H * sc; const at0 = kidsHome(S), fam = { babies: at0.filter(k => baby(S, k)).length, older: at0.filter(k => !baby(S, k)).length }; const key = here(S) + sc.toFixed(3) + dpr + fam.babies + Math.min(2, fam.older); if (key !== staticKey) { staticLayer = buildStatic(here(S), sc * dpr, fam); staticKey = key; }
  c.save(); c.translate(view.ox, view.oy); c.scale(sc, sc); c.drawImage(staticLayer, 0, 0, staticLayer.width / (sc * dpr), staticLayer.height / (sc * dpr));
  const win = (x, y, w, h) => { rr(c, x - 3, y - 3, w + 6, h + 6, 3, '#fff'); const q = c.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); c.fillStyle = q; c.fillRect(x, y, w, h); box(c, x + w / 2 - 1, y, 2, h, '#fff'); };
  if (here(S) !== lastPlace) { smooth.clear(); lastPlace = here(S); }
  for (const [x, f, up, w, h] of WINDOWS[here(S)]) { win(x, floorY(f) - up, w, h); if (here(S) === 'loft' && f === 1) { c.fillStyle = 'rgba(29,26,51,.4)'; for (let i = 0; i < 5; i++) { const bh = 18 + (i * 23 + x) % 38; c.fillRect(x + i * w / 5, floorY(f) - up + h - bh, w / 5 - 1, bh); } } }
  if (S.at === 'bar') { const on = Math.sin(t * 7) > -.95; rr(c, 84, ROOF + FH - 60, 222, 46, 10, INK); label(c, 'THE WET SOCK', 195, ROOF + FH - 29, 25, on ? '#ff7fb0' : '#7d3a52'); c.save(); c.globalAlpha = .16; for (let i = 0; i < 3; i++) { const a = Math.sin(t * .9 + i * 2) * 50; c.fillStyle = ['#ff5f8a', '#5fe0d0', '#ffd23f'][i]; c.beginPath(); c.moveTo(252, ROOF + FH + 32); c.lineTo(252 + a - 22, floorY(1)); c.lineTo(252 + a + 22, floorY(1)); c.fill(); } c.restore(); c.fillStyle = '#e8e4ff'; c.beginPath(); c.arc(252, ROOF + FH + 34, 9, 0, 7); c.fill(); for (let i = 0; i < 6; i++) box(c, 245 + (i * 5 + Math.floor(t * 4)) % 13, ROOF + FH + 28 + i * 2, 2.4, 2.4, '#9a7bff'); }
  if (here(S) === 'motel') { c.fillStyle = Math.sin(t * 9) > -.93 ? '#ff5f8a' : '#7d3a52'; c.font = '900 19px ui-rounded, system-ui'; c.textAlign = 'center'; c.fillText('SLEEP EAZY', 195, ROOF + 26); c.textAlign = 'left'; }
  const at = Object.values(S.people).filter(p => p.alive && p.where === inside(S)); const on = id => at.some(p => p.act?.phase === 'do' && p.act.id === id);
  const tv = !S.at && HOMES[S.home].tv; if (tv && (on('tv') || on('rest') || on('gamble'))) { const y = floorY(tv.f); rr(c, tv.x - 20, y - 61, 40, 26, 2, ['#8fe0ff', '#ffd98f', '#ff9fb8'][Math.floor(t * 1.6) % 3]); }
  if (S.broken && !S.at) { const O = HOMES[S.home].objs, spot = S.broken === 'sink' ? O.counter : S.broken === 'front door lock' ? O.door : O.bed, y = floorY(spot.f); if (S.broken === 'sink') { c.fillStyle = 'rgba(80,170,230,.65)'; c.beginPath(); c.ellipse(spot.x + 16, y + 1, 26 + Math.sin(t * 2) * 2, 4, 0, 0, 7); c.fill(); } c.fillStyle = '#ffd23f'; c.beginPath(); const yy = y - (S.broken === 'heater' ? 74 : 112) + Math.sin(t * 3) * 2; c.moveTo(spot.x, yy - 9); c.lineTo(spot.x + 10, yy + 8); c.lineTo(spot.x - 10, yy + 8); c.fill(); box(c, spot.x - 1.2, yy - 3, 2.4, 6, INK); box(c, spot.x - 1.2, yy + 4.4, 2.4, 2, INK); }
  if (on('cook')) { const o = HOMES[S.home].objs.stove, y = floorY(o.f); c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 3; i++) { const k = (t * .7 + i / 3) % 1; c.beginPath(); c.arc(o.x + Math.sin(k * 6 + i) * 4, y - 52 - k * 34, 3 + k * 5, 0, 7); c.fill(); } }
  let cot = 0;
  for (const p of Object.values(S.people)) {
    if (p.where !== inside(S) || !p.alive) { smooth.delete(p.id); continue; }
    if (baby(S, p)) { const q = cribSpot(S), x = q.x + cot * 34, y = floorY(q.f); cot++; crib(c, x, y); const j = Math.sin(t * 2.4) * .8; c.save(); c.translate(x - 5, y - 13 + j); c.scale(.62, .62); c.translate(0, 61); head(c, p.look, { t, mood: p.care < 30 ? -1 : 1, seed: 3, age: 1, sleep: S.minute > 1230 || S.minute < 430 }); c.restore(); rr(c, x + 2, y - 17, 15, 9, 4, '#ffd23f'); for (let i = 0; i < 6; i++) box(c, x - 19 + i * 7.2, y - 30, 1.4, 24, 'rgba(255,255,255,.85)'); smooth.set(p.id, { x, y: y + 24 }); continue; }
    const ty = floorY(p.pos.f); let s = smooth.get(p.id); if (!s) smooth.set(p.id, s = { x: p.pos.x, y: ty });
    const v = 105 * Math.max(1, speed) * dt, dx = p.pos.x - s.x, dy = ty - s.y; let moving = false;
    if (Math.abs(dy) > .5) { const m = Math.min(Math.abs(dy), v * 2.4); s.y += Math.sign(dy) * m; moving = true; if (Math.abs(s.x - 360) > 4) s.x = 360; } else if (Math.abs(dx) > .5) { s.x += Math.sign(dx) * Math.min(Math.abs(dx), v * (Math.abs(dx) > 60 ? 3 : 1.15)); moving = true; }
    const act = p.act, d = act && (SOCIALS[act.id] || ACTIONS[act.id]), doing = act?.phase === 'do' && !moving; let pose = moving ? 'walk' : 'stand';
    if (doing) pose = d.pose || (act.soc || act.id === 'listen' ? 'talk' : 'use'); if (act?.id === 'scroll' && doing && !lives(S, p)) pose = 'sit';
    const mood = p.stress > 65 || p.needs.hunger < 15 || p.needs.energy < 12 || (minor(S, p) && p.livesWith === S.playerId && p.care < 30) ? -1 : p.stress < 35 && p.needs.fun > 45 ? 1 : 0; let seed = 0; for (const ch of p.id) seed += ch.charCodeAt(0);
    const hide = doing && act.id === 'shower'; if (hide) { c.save(); c.globalAlpha = .45; }
    const kid = minor(S, p), k = kid ? sizeOf(age(S, p)) : 1; const bunk = pose === 'lie' && kid && HOMES[S.home].objs.bed2 && at0.filter(q => !baby(S, q)).indexOf(p) === 1 ? 40 : 0; const sy = s.y - bunk;
    drawPerson(c, p.look, s.x, sy, { k, pose, face: pose === 'lie' ? 1 : p.face || 1, t, mood, seed, drunk: p.id === S.playerId ? level(S) : 0, sleep: act?.id === 'sleep' || (act?.id === 'nap' && doing), age: ageOf(p) });
    if (hide) { c.restore(); c.fillStyle = 'rgba(120,200,240,.8)'; for (let i = 0; i < 9; i++) box(c, s.x - 9 + i * 2.3, s.y - 88 + ((t * 130 + i * 31) % 84), 1.4, 7, 'rgba(120,200,240,.9)'); }
    if (pose === 'lie') { rr(c, s.x - 21, sy - 27, 64, 19, 6, kid ? (bunk ? '#ff9a5c' : '#5fc9a8') : p.id === S.roommateId ? '#f2c14e' : S.home === 'motel' ? '#a3654e' : '#3558b8'); rr(c, s.x - 21, sy - 27, 9, 19, 5, 'rgba(255,255,255,.35)'); if (d.icon === '💤' || act.id === 'sleep') { c.fillStyle = '#fff'; c.font = '800 13px ui-rounded, system-ui'; const k = (t * .5) % 1; c.globalAlpha = 1 - k; c.fillText('z', s.x - 26 + k * 10, sy - 46 - k * 20); c.globalAlpha = 1; } }
    if (p.id === S.playerId) { const yy = s.y - (pose === 'lie' ? 62 : pose === 'sit' ? 100 : 92) + Math.sin(t * 3) * 2.5; c.fillStyle = p.stress > 80 ? '#ff4b3a' : p.stress > 55 ? '#ffb02e' : '#5fe08a'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(s.x, yy - 8); c.lineTo(s.x + 6, yy - 1); c.lineTo(s.x, yy + 7); c.lineTo(s.x - 6, yy - 1); c.closePath(); c.fill(); c.stroke(); }
    if (doing && act.soc && Math.floor(t * 1.4 + seed) % 3) { rr(c, s.x + 10, s.y - 108, 27, 23, 9, '#fff'); c.beginPath(); c.moveTo(s.x + 15, s.y - 87); c.lineTo(s.x + 12, s.y - 79); c.lineTo(s.x + 22, s.y - 86); c.fill(); c.font = '14px system-ui'; c.textAlign = 'center'; c.fillStyle = INK; c.fillText(d.icon, s.x + 23.5, s.y - 91.5); c.textAlign = 'left'; }
  }
  if (night && !S.at) { // rooms nobody is awake in go dark
    const rooms = ROOMS[S.home]; for (const [f, x, w] of rooms) if (!at.some(p => p.pos.f === f && p.pos.x >= x && p.pos.x < x + w && !(p.act?.id === 'sleep' && p.act.phase === 'do'))) box(c, x, ROOF + FH * f + 8, w, FH - 12, 'rgba(18,14,48,.52)'); }
  bubbles = bubbles.filter(q => (q.t += dt) < 1.9); c.textAlign = 'center';
  for (const q of bubbles) { if (q.t < 0) continue; const s = smooth.get(q.id); if (!s) continue; const k = q.t / 1.9; c.globalAlpha = k > .7 ? (1 - k) / .3 : 1; const money = /\$/.test(q.text); c.font = money ? '900 17px ui-rounded, system-ui' : '21px system-ui'; const yy = s.y - 98 - k * 30; if (money) { c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText(q.text, s.x, yy); c.fillStyle = '#8df0a8'; } else c.fillStyle = INK; c.fillText(q.text, s.x, yy); } c.globalAlpha = 1; c.textAlign = 'left'; c.restore();
}
