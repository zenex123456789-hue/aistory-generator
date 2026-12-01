// Low-poly 3D environments. Camera looks down -Z; characters stand near the origin.
import { Stack } from './gl3d.js';
import { drawExtra } from './chars3d.js';
import { punch, INK } from './bodies3d.js';
import { drawCosmicTexture } from './cosmic.js';
import { paintFloorTexture } from './floors.js';

const S = new Stack();

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const PASTEL = ['#ffd9a0', '#9fd3a8', '#f4a6a0', '#a7c7f2', '#f7e08a', '#d7b6f2', '#f5c6a5'];
const ROOF = ['#c0503a', '#6b4a3a', '#4a5d8a', '#8a3b3b', '#3f7a5a'];
const SHIRTS = ['#e8453c', '#3d5bd9', '#f2b632', '#2f9e6e', '#e86fa4', '#7a5cd6', '#f08a3c', '#37b6c9'];
const SKINS = ['#f2c9a0', '#d9a073', '#8a5a3c', '#f6d7b8', '#b9784f', '#5e3b26'];
const HAIRS = ['#2b1a12', '#4a2f1b', '#1a1a1a', '#b9892b', '#7a3b1b', '#d9d2c0'];

// ---------- procedural textures ----------
const TEX = {
  tiles: g => g.texture('tiles', 256, 256, (c, w, h) => {
    const r = rng(7); c.fillStyle = '#9d8e7a'; c.fillRect(0, 0, w, h);
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 190 + Math.floor(r() * 28); c.fillStyle = `rgb(${v},${v - 12},${v - 34})`;
      c.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
    }
  }, true),
  floor: (g, pat, c1, c2) => g.texture(`floor:${pat}:${c1}:${c2}`, 256, 256, (c, w, h) => paintFloorTexture(c, w, h, pat, c1, c2 || c1), true),
  windowsDay: g => g.texture('windowsDay', 256, 256, (c, w, h) => winTex(c, w, h, false)),
  windowsLit: g => g.texture('windowsLit', 256, 256, (c, w, h) => winTex(c, w, h, true)),
  checker: (g, c1, c2) => g.texture(`checker:${c1}:${c2}`, 128, 128, (c, w, h) => {
    c.fillStyle = c1; c.fillRect(0, 0, w, h); c.fillStyle = c2; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2);
  }, true),
  // space art (see cosmic.js): the starfield is a wide 2:1 texture, everything else is square
  cosmic: (g, kind, c1, c2, seed) => (kind === 'stars'
    ? g.texture(`cosmic:stars:${seed}`, 2048, 1024, (c, w, h) => drawCosmicTexture(c, w, h, kind, c1, c2, seed))
    : g.texture(`cosmic:${kind}:${c1}:${c2}:${seed}`, kind === 'planet' ? 1024 : 512, kind === 'planet' ? 1024 : 512, (c, w, h) => drawCosmicTexture(c, w, h, kind, c1, c2, seed))),
  // sky art for the extra scenery: a rainbow arc (its bottom edge is the ground line) and curtains of aurora light
  rainbow: (g) => g.texture('rainbow', 1024, 512, (c, w, h) => {
    const cs = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#32ade6', '#5e5ce6', '#af52de'];
    cs.forEach((col, i) => { c.beginPath(); c.arc(w / 2, h, h * (0.97 - i * 0.052), Math.PI, 0); c.lineWidth = h * 0.056; c.strokeStyle = col; c.stroke(); });
  }),
  aurora: (g, c1, c2, seed) => g.texture(`aurora:${c1}:${c2}:${seed}`, 512, 256, (c, w, h) => {
    for (let x = 0; x < w; x += 3) {
      const top = h * (0.16 + 0.1 * Math.sin(x * 0.021 + seed * 2.3) + 0.06 * Math.sin(x * 0.067 + seed)), bot = h * (0.8 + 0.06 * Math.sin(x * 0.03 + seed));
      const gr = c.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.35, seed % 2 ? c2 : c1); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.55 + 0.35 * Math.sin(x * 0.045 + seed * 1.7); c.fillStyle = gr; c.fillRect(x, top, 3, bot - top);
    }
  }),
  sign: (g, text, bg, fg) => g.texture(`sign:${text}:${bg}:${fg}`, 512, 128, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    let size = 84; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg;
    c.font = `900 ${size}px "Archivo Black", Impact, sans-serif`;
    while (c.measureText(text).width > w - 60 && size > 20) { size -= 4; c.font = `900 ${size}px "Archivo Black", Impact, sans-serif`; }
    c.fillText(text, w / 2, h / 2 + 4);
  }),
};
function winTex(c, w, h, lit) {
  const r = rng(11); c.clearRect(0, 0, w, h);
  const cols = 4, rows = 8, cw = w / cols, rh = h / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const on = lit && r() > 0.45;
    c.fillStyle = on ? '#ffe08a' : (lit ? '#1b2748' : '#6f94bd');
    c.fillRect(i * cw + cw * 0.18, j * rh + rh * 0.2, cw * 0.64, rh * 0.6);
  }
}

// ---------- builder helpers ----------
export function mk() {
  const items = [];
  const add = (k, x, y, z, sx, sy, sz, c, o = {}) => { items.push({ k, x, y, z, sx, sy, sz, c, ...o }); return items[items.length - 1]; };
  const box = (x, y, z, sx, sy, sz, c, o) => add('box', x, y, z, sx, sy, sz, c, o);
  const cyl = (x, y, z, sx, sy, sz, c, o) => add('cyl', x, y, z, sx, sy, sz, c, o);
  const sph = (x, y, z, sx, sy, sz, c, o) => add('sph', x, y, z, sx, sy, sz, c, o);
  const cone = (x, y, z, sx, sy, sz, c, o) => add('cone', x, y, z, sx, sy, sz, c, o);
  const prism = (x, y, z, sx, sy, sz, c, o) => add('prism', x, y, z, sx, sy, sz, c, o);
  const quad = (x, y, z, w, h, tex, o = {}) => items.push({ k: 'quad', x, y, z, w, h, tex, ...o });
  return { items, add, box, cyl, sph, cone, prism, quad };
}

export function tree(b, x, z, s = 1, col = '#4aa84a', shadow = false) {
  b.cyl(x, 0.6 * s, z, 0.28 * s, 1.2 * s, 0.28 * s, '#7a5230', { shadow });
  b.sph(x, 1.9 * s, z, 1.7 * s, 1.5 * s, 1.7 * s, col, { shadow });
  b.sph(x + 0.15 * s, 2.7 * s, z - 0.1 * s, 1.1 * s, 1.0 * s, 1.1 * s, col, { shadow });
}
export function pineTree(b, x, z, s = 1, col = '#2f7a4a') {
  b.cyl(x, 0.4 * s, z, 0.22 * s, 0.8 * s, 0.22 * s, '#6b4a2c');
  b.cone(x, 1.5 * s, z, 1.6 * s, 1.6 * s, 1.6 * s, col);
  b.cone(x, 2.4 * s, z, 1.2 * s, 1.4 * s, 1.2 * s, col);
}
export function lamp(b, x, z, h = 4.2, night = false) {
  b.cyl(x, h / 2, z, 0.12, h, 0.12, '#3b3d46', { shadow: true });
  b.box(x, h + 0.1, z, 0.5, 0.14, 0.5, '#3b3d46');
  b.box(x, h - 0.05, z, 0.34, 0.1, 0.34, night ? '#ffe9a8' : '#e9e6dc', { em: night ? 1 : 0 });
}
export function cloud(b, x, y, z, s, drift = 0.5) {
  const parts = [[0, 0, 1.6, 1], [1.4, -0.1, 1.2, 0.85], [-1.4, -0.15, 1.3, 0.8], [0.6, 0.5, 1.1, 0.8], [-0.5, 0.45, 1.0, 0.75]];
  for (const [dx, dy, r, sy] of parts) b.sph(x + dx * s, y + dy * s, z, r * 2 * s, r * 1.4 * s * sy, r * 1.5 * s, '#ffffff', { drift, em: 0.35, ox: x + dx * s });
}
export function house(b, x, z, facing, w, d, h, wall, roof, night) {
  b.box(x, h / 2, z, w, h, d, wall);
  b.prism(x, h + 0.9, z, w + 0.5, 1.8, d + 0.5, roof);
  const dx = facing * (w / 2 + 0.02);
  b.box(x + dx, 0.95, z, 0.06, 1.9, 1.0, '#7a4b2e');
  for (const wz of [-d * 0.3, d * 0.3]) b.box(x + dx, h * 0.62, z + wz, 0.06, 1.0, 0.9, night ? '#ffd57a' : '#8ec5ea', { em: night ? 1 : 0 });
  b.box(x + dx * 1.12, 0.12, z, 0.5, 0.24, 1.6, '#cfcfd6');
}
export function fenceRow(b, x0, x1, z, h = 1.0, col = '#a1744b') {
  const n = Math.round(Math.abs(x1 - x0) / 0.55);
  for (let i = 0; i <= n; i++) b.box(x0 + (x1 - x0) * i / n, h / 2, z, 0.22, h, 0.08, col);
  b.box((x0 + x1) / 2, h * 0.75, z - 0.06, Math.abs(x1 - x0), 0.1, 0.05, col);
  b.box((x0 + x1) / 2, h * 0.3, z - 0.06, Math.abs(x1 - x0), 0.1, 0.05, col);
}
function skyline(b, z, n, spread, seed, hMin = 10, hMax = 34) {
  const r = rng(seed), cols = ['#f3b6a8', '#a9c9ec', '#f4de9a', '#b8e0c0', '#d9c1ef', '#ffd2a6'];
  for (let i = 0; i < n; i++) {
    const x = -spread + (i / (n - 1)) * spread * 2 + (r() - 0.5) * 4, h = hMin + r() * (hMax - hMin), w = 5 + r() * 5;
    b.box(x, h / 2, z - r() * 20, w, h, w * (0.8 + r() * 0.5), cols[Math.floor(r() * cols.length)]);
  }
}

// ---------- the sets ----------
const BUILD = {
  street(night, time) {
    const b = mk(); const r = rng(3);
    b.box(0, -0.1, -40, 220, 0.2, 260, time === 'night' ? '#3d7a44' : '#7ec850');
    b.box(0, 0.02, -50, 7, 0.04, 220, '#54575f');
    for (let z = 14; z > -100; z -= 2.6) b.box(0, 0.045, z, 0.16, 0.02, 1.3, '#f4f4f4');
    for (const sx of [-1, 1]) { b.box(sx * 3.2, 0.045, -50, 0.12, 0.02, 220, '#f4f4f4'); b.box(sx * 4.8, 0.07, -50, 2.3, 0.14, 220, '#dcd8cf'); b.box(sx * 3.7, 0.08, -50, 0.2, 0.16, 220, '#bdb9b0'); }
    for (let i = 0; i < 14; i++) {
      const z = 7 - i * 8;
      house(b, -10.5, z, 1, 6, 6.2, 3.4 + r() * 1.6, PASTEL[Math.floor(r() * PASTEL.length)], ROOF[Math.floor(r() * ROOF.length)], night);
      house(b, 10.5, z - 3, -1, 6, 6.2, 3.4 + r() * 1.6, PASTEL[Math.floor(r() * PASTEL.length)], ROOF[Math.floor(r() * ROOF.length)], night);
      tree(b, -6.9, z + 4.2, 0.8 + r() * 0.4, '#4aa84a', true); tree(b, 6.9, z - 1, 0.8 + r() * 0.4, '#58b552', true);
      if (i % 2 === 0) { lamp(b, -5.7, z + 1, 4.2, night); lamp(b, 5.7, z - 3, 4.2, night); }
    }
    skyline(b, -120, 14, 70, 5);
    for (const [x, y, z, s] of [[-30, 26, -90, 3], [10, 32, -110, 4], [40, 24, -80, 3], [-5, 20, -60, 2]]) cloud(b, x, y, z, s);
    return { items: b.items, planes: [{ type: 'ground', h: 0.03 }], crowd: { n: 40, area: (rr) => (rr() < 0.5 ? [-4.8 + rr() * 0.8, -1 - rr() * 22] : [4.8 - rr() * 0.8, -1 - rr() * 22]), face: (x) => (x < 0 ? 1.5 : -1.5) } };
  },

  court(night, time) {
    const b = mk(); const r = rng(9);
    b.box(0, -0.1, -20, 200, 0.2, 200, time === 'night' ? '#3d7a44' : '#7ec850');
    b.box(0, 0.04, -3, 28, 0.08, 20, '#4a82e0');
    b.box(0, 0.085, -3, 25.4, 0.01, 17.4, '#3d73cf');
    const line = (x, z, sx, sz) => b.box(x, 0.095, z, sx, 0.012, sz, '#ffffff');
    line(0, -11.7, 25.4, 0.12); line(0, 5.7, 25.4, 0.12); line(-12.7, -3, 0.12, 17.4); line(12.7, -3, 0.12, 17.4); line(0, -3, 0.12, 17.4);
    b.box(0, 0.09, -9, 5.4, 0.01, 5.4, '#f2a24c'); b.box(0, 0.093, -9, 4.6, 0.01, 4.6, '#4a82e0');
    for (let i = 0; i < 40; i++) { const a = Math.PI + (i / 39) * Math.PI; line(Math.cos(a) * 2.3, -9 + 2.3 + Math.sin(a) * 2.3, 0.2, 0.2); }
    for (let i = 0; i < 40; i++) { const a = Math.PI + (i / 39) * Math.PI; line(Math.cos(a) * 6.5, -11.6 - Math.sin(a) * 6.5 + 0.0, 0.18, 0.18); }
    // hoop
    b.cyl(0, 2.4, -12.7, 0.22, 4.8, 0.22, '#40434d', { shadow: true });
    b.box(0, 4.35, -12.2, 3.1, 1.9, 0.12, '#ffffff', { shadow: true });
    b.box(0, 4.0, -12.1, 1.15, 0.85, 0.05, '#e04e43');
    b.box(0, 4.0, -12.09, 0.95, 0.65, 0.05, '#ffffff');
    b.add('torus', 0, 3.4, -11.5, 0.95, 0.95, 0.95, '#f06a2a', { shadow: true });
    b.cone(0, 3.0, -11.5, 0.78, 0.7, 0.78, '#f2f2f2', { rx: Math.PI, alpha: 0.7 });
    // fence + bunting
    fenceRow(b, -16, 16, -15.5, 1.8);
    for (const sx of [-1, 1]) { b.box(sx * 16, 0.9, -5, 0.2, 1.8, 22, '#a1744b'); }
    const flag = ['#e8453c', '#f2b632', '#2f9e6e', '#3d5bd9', '#e86fa4'];
    for (let i = 0; i < 30; i++) { const x = -15 + i, sag = Math.sin((i % 10) / 10 * Math.PI) * 0.4; b.prism(x, 3.2 - sag, -15.2, 0.6, 0.7, 0.04, flag[i % 5], { rz: Math.PI }); }
    b.box(0, 3.5, -15.2, 32, 0.04, 0.04, '#e9e9e9');
    for (const [x, z] of [[-14.5, -14.2], [14.5, -14.2], [-14.5, 8], [14.5, 8]]) lamp(b, x, z, 7, night);
    // houses and trees behind the fence
    for (let i = 0; i < 9; i++) house(b, -26 + i * 6.8, -34 - (i % 2) * 4, 0.001, 5.6, 5.6, 3.6 + r() * 1.4, PASTEL[(i * 3) % PASTEL.length], ROOF[i % ROOF.length], night);
    for (let i = 0; i < 12; i++) tree(b, -30 + i * 5.5 + r() * 2, -29.5 - r() * 2, 1 + r() * 0.6, '#4aa84a');
    skyline(b, -90, 14, 60, 8, 12, 30);
    for (const [x, y, z, s] of [[-25, 24, -70, 3], [20, 28, -90, 4], [45, 22, -60, 2.5]]) cloud(b, x, y, z, s);
    // bleachers behind the far hoop (people stand on them when crowd is on)
    for (let i = 0; i < 5; i++) { const T = 0.7 * (i + 1); b.box(0, T / 2, -17.6 - i * 1.4, 30, T, 1.4, ['#f2b632', '#e8453c', '#3d5bd9', '#2f9e6e', '#f08a3c'][i % 5]); }
    return {
      items: b.items, planes: [{ type: 'ground', h: 0.1 }],
      crowd: { n: 64, area: (rr) => { const i = Math.floor(rr() * 5); return [-13 + rr() * 26, -17.6 - i * 1.4, 0.7 * (i + 1)]; }, face: () => 0, cheerAlways: true },
    };
  },

  cafe(night, time) {
    const b = mk(); const r = rng(21);
    b.box(0, -0.1, 0, 200, 0.2, 80, '#bda98c');
    b.quad(0, 0.012, 3, 60, 28, 'tiles', { rx: -Math.PI / 2, u: 24, v: 11 });
    b.box(0, 0.03, 15, 140, 0.06, 12, '#4a4d56'); b.box(0, 0.08, 9.4, 140, 0.16, 0.5, '#cfc8bb');
    for (let x = -30; x < 30; x += 4) b.box(x, 0.07, 15, 1.4, 0.02, 0.2, '#e9e6dc');
    // facade
    const wz = -3.5, front = wz + 0.3;
    b.box(0, 5, wz, 34, 10, 0.6, '#ecd29c');
    b.box(-24, 6, wz - 0.2, 14, 12, 0.6, '#e3a58c'); b.box(24, 5.5, wz - 0.2, 14, 11, 0.6, '#d8bd92');
    b.box(0, 0.45, front + 0.05, 34, 0.9, 0.1, '#c7b08c');
    for (const [x, w] of [[-9.5, 2.6], [-5.5, 2.6], [8.5, 2.6], [12.5, 2.6]]) {
      b.box(x, 2.35, front + 0.04, w + 0.3, 2.6, 0.06, '#f4ecd8');
      b.box(x, 2.35, front + 0.08, w, 2.35, 0.05, night ? '#ffcf70' : '#3b4a5a', { em: night ? 0.9 : 0 });
    }
    b.box(3.5, 1.35, front + 0.06, 1.5, 2.7, 0.08, '#6b3f26'); b.box(3.5, 1.5, front + 0.12, 1.0, 1.9, 0.04, night ? '#ffcf70' : '#9ec7e8', { em: night ? 0.9 : 0 });
    // sign
    b.box(-3.5, 4.6, front + 0.12, 5.2, 1.3, 0.2, '#244a3a');
    b.quad(-3.5, 4.6, front + 0.24, 4.8, 1.2, 'sign', { text: 'CAFÉ', bg: '#244a3a', fg: '#f3e6c4' });
    // awning
    for (let i = 0; i < 14; i++) { const x = -10.5 + i * 0.8; b.box(x, 3.45 - 0.0, front + 0.95, 0.8, 0.07, 1.9, i % 2 ? '#f4f1e8' : '#2f6b4c', { rx: 0.32, shadow: true }); }
    // upper windows
    for (const x of [-12, -7, -2, 3, 8, 13]) {
      b.box(x, 7.4, front + 0.04, 1.9, 2.4, 0.08, '#f4ecd8'); b.box(x, 7.4, front + 0.09, 1.5, 2.0, 0.06, night ? '#ffcf70' : '#35495f', { em: night ? 0.9 : 0 });
      b.box(x - 1.15, 7.4, front + 0.1, 0.5, 2.4, 0.06, '#5d7d6a'); b.box(x + 1.15, 7.4, front + 0.1, 0.5, 2.4, 0.06, '#5d7d6a');
      b.box(x, 6.1, front + 0.5, 2.1, 0.12, 0.7, '#cdbb98');
    }
    b.box(0, 10.1, wz + 0.1, 34.6, 0.5, 1.2, '#cbb68e');
    // buildings behind (visible above the wall in wide shots)
    b.box(-8, 12, -16, 12, 24, 10, '#c4d3e8'); b.box(10, 14, -20, 14, 28, 10, '#e8c9bd'); b.box(-26, 16, -22, 12, 32, 10, '#d8e3c8');
    // street furniture
    lamp(b, -13.5, 0.6, 4.6, night); lamp(b, 15, 0.6, 4.6, night);
    for (const sx of [-1, 1]) tree(b, sx * 7.4 + (sx > 0 ? 3 : -2), 6.5, 1.1, '#5faa4d', true);
    for (const x of [-6.5, -1.5]) { b.cyl(x, 0.2, -2.7, 0.55, 0.4, 0.55, '#a56b48'); b.sph(x, 0.65, -2.7, 0.8, 0.7, 0.8, '#4aa84a'); }
    // cafe table set (left, behind characters)
    b.cyl(-6.2, 0.75, -1.4, 1.0, 0.07, 1.0, '#f3e7cf', { shadow: true }); b.cyl(-6.2, 0.37, -1.4, 0.1, 0.75, 0.1, '#3b3d46', { shadow: true });
    for (const [dx, dz] of [[-0.9, 0], [0.9, 0.1]]) { b.box(-6.2 + dx, 0.45, -1.4 + dz, 0.5, 0.06, 0.5, '#2f6b4c', { shadow: true }); b.box(-6.2 + dx, 0.22, -1.4 + dz, 0.06, 0.44, 0.06, '#3b3d46', { shadow: true }); b.box(-6.2 + dx + Math.sign(dx) * 0.22, 0.78, -1.4 + dz, 0.06, 0.6, 0.5, '#2f6b4c', { shadow: true }); }
    for (const [x, y, z, s] of [[-30, 36, -90, 3], [25, 40, -100, 4]]) cloud(b, x, y, z, s);
    return { items: b.items, planes: [{ type: 'ground', h: 0.025 }, { type: 'wallZ', z: front + 0.09, list: 'main', max: 1 }, { type: 'wallZ', z: front + 0.09, list: 'twin', twin: true }], wallZ: front + 0.09, crowd: { n: 18, area: (rr) => [-16 + rr() * 32, -1.6 - rr() * 0.6], face: () => 0 } };
  },

  park(night, time) {
    const b = mk(); const r = rng(33);
    b.box(0, -0.1, -40, 260, 0.2, 260, time === 'night' ? '#2f6a3a' : '#79c456');
    b.box(0, 0.03, -30, 3.4, 0.06, 140, '#e6d6a8');
    b.box(-14, 0.04, -12, 12, 0.08, 7, '#58aee0'); b.box(-14, 0.07, -12, 11, 0.02, 6, '#7cc6ee');
    for (const [x, z] of [[-13, -10], [-16, -13], [-11, -14]]) b.cyl(x, 0.1, z, 1.2, 0.05, 1.2, '#4fa84a');
    for (const [x, y, z, sx, sy, sz, c] of [[-40, -6, -60, 70, 24, 40, '#6cbf5a'], [30, -8, -70, 80, 28, 40, '#5fb352'], [0, -10, -95, 120, 30, 40, '#78c862']]) b.sph(x, y, z, sx, sy, sz, c);
    for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1; tree(b, side * (6 + r() * 14), 2 - i * 4.5 - r() * 3, 1 + r() * 0.8, ['#4aa84a', '#5faa4d', '#3f9a58'][i % 3], true); }
    for (let i = 0; i < 6; i++) pineTree(b, -22 + i * 3 + r() * 2, -40 - r() * 8, 1.6);
    for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 40, z = 4 - r() * 40; if (Math.abs(x) < 2.4) continue; b.box(x, 0.12, z, 0.14, 0.24, 0.14, ['#ff6b8b', '#ffd23f', '#ffffff', '#b78cf2'][i % 4]); }
    for (const [x, z] of [[-4.2, -4], [4.2, -12]]) lamp(b, x, z, 3.8, night);
    b.box(-6.5, 0.45, -3.2, 1.7, 0.1, 0.6, '#8a5a3c', { shadow: true }); b.box(-6.5, 0.8, -3.5, 1.7, 0.4, 0.07, '#8a5a3c', { shadow: true });
    for (const sx of [-0.75, 0.75]) b.box(-6.5 + sx, 0.22, -3.2, 0.1, 0.44, 0.5, '#3b3d46', { shadow: true });
    for (const [x, y, z, s] of [[-30, 26, -90, 3.5], [20, 30, -100, 4], [50, 24, -80, 3]]) cloud(b, x, y, z, s);
    return { items: b.items, planes: [{ type: 'ground', h: 0.07 }], crowd: { n: 26, area: (rr) => [(rr() - 0.5) * 30, -3 - rr() * 20], face: () => 0 } };
  },

  desert(night, time) {
    const b = mk(); const r = rng(44);
    b.box(0, -0.1, -40, 300, 0.2, 260, '#dcae72');
    b.box(0, 0.06, -3.2, 300, 0.1, 3.4, '#b7a58a');
    for (let x = -60; x < 60; x += 0.9) b.box(x, 0.13, -3.2, 0.22, 0.1, 2.5, '#6b4a2c');
    for (const dz of [-0.55, 0.55]) b.box(0, 0.22, -3.2 + dz, 300, 0.1, 0.1, '#8a8f99', { shadow: true });
    for (const [x, z, w, h, c] of [[-46, -62, 14, 7, '#c9744a'], [-22, -80, 18, 9, '#b5603b'], [30, -70, 16, 8, '#c9744a'], [58, -90, 22, 11, '#a9532f'], [-70, -95, 20, 10, '#b5603b'], [6, -120, 24, 10, '#c0693f']]) {
      b.box(x, h / 2, z, w, h, w * 0.7, c); b.box(x, h + 1.2, z, w * 0.72, 2.4, w * 0.5, c); b.box(x, h + 3, z, w * 0.4, 2.2, w * 0.3, '#d98a5a');
    }
    for (let i = 0; i < 6; i++) b.cone(-80 + i * 32, 13, -140, 38, 26, 38, '#9a8cc4');
    for (let i = 0; i < 14; i++) { const x = (r() - 0.5) * 60, z = 3 - r() * 30; if (Math.abs(z + 3.2) < 2.5) continue; const h = 1 + r() * 1.5; b.cyl(x, h / 2, z, 0.35, h, 0.35, '#4f8f4a'); b.cyl(x + 0.4, h * 0.6, z, 0.2, 0.2, 0.2, '#4f8f4a'); b.cyl(x + 0.5, h * 0.75, z, 0.18, h * 0.4, 0.18, '#4f8f4a'); }
    for (let i = 0; i < 18; i++) { const x = (r() - 0.5) * 70, z = 4 - r() * 36; if (Math.abs(z + 3.2) < 2.5) continue; b.sph(x, 0.25, z, 0.9 + r(), 0.5 + r() * 0.4, 0.8 + r(), '#a89580'); }
    for (let i = 0; i < 6; i++) { const x = -30 + i * 14; b.cyl(x, 3, -7, 0.14, 6, 0.14, '#6b4a2c'); b.box(x, 5.8, -7, 1.6, 0.12, 0.12, '#6b4a2c'); }
    for (const [x, y, z, s] of [[-30, 24, -90, 3], [30, 30, -100, 3.5]]) cloud(b, x, y, z, s, 0.2);
    return { items: b.items, planes: [{ type: 'ground', h: 0.01 }, { type: 'ground', h: 0.12 }], crowd: { n: 10, area: (rr) => [(rr() - 0.5) * 20, -6 - rr() * 8], face: () => 0 } };
  },

  city(night, time) {
    const b = mk(); const r = rng(55);
    b.box(0, -0.1, -40, 260, 0.2, 260, '#6b6e75');
    b.box(0, 0.02, -50, 9, 0.04, 220, '#45484f');
    for (let z = 14; z > -100; z -= 2.8) b.box(0, 0.045, z, 0.18, 0.02, 1.4, '#f2c230');
    for (let i = 0; i < 8; i++) b.box(-3.6 + i * 1.03, 0.048, 4, 0.55, 0.02, 3, '#f4f4f4');
    for (const sx of [-1, 1]) b.box(sx * 6.2, 0.08, -50, 3, 0.16, 220, '#a3a6ad');
    const winTexName = night ? 'windowsLit' : 'windowsDay';
    for (let i = 0; i < 12; i++) {
      for (const sx of [-1, 1]) {
        const h = 14 + r() * 30, w = 9, z = 6 - i * 10 - (sx > 0 ? 4 : 0), x = sx * (11.5 + 4.5), col = ['#d9d4c8', '#c4cfdc', '#e0c9b8', '#b9c6c0', '#cfc2d6'][Math.floor(r() * 5)];
        b.box(x, h / 2, z, w, h, 9, col);
        b.quad(x - sx * (w / 2 + 0.02), h / 2, z, 9, h, winTexName, { ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2, v: Math.max(1, Math.round(h / 12)), u: 1.5, em: night ? 1 : 0 });
        b.quad(x, h / 2, z + 4.52, w, h, winTexName, { v: Math.max(1, Math.round(h / 12)), u: 1.5, em: night ? 1 : 0 });
      }
    }
    skyline(b, -130, 12, 70, 12, 20, 50);
    for (const [x, z, c] of [[-8, -8, '#e8453c'], [9, -14, '#3d5bd9'], [-9, -22, '#f2b632'], [8, -30, '#2f9e6e']]) {
      b.box(x, 0.55, z, 2.0, 0.7, 4.2, c, { shadow: true }); b.box(x, 1.1, z + 0.2, 1.8, 0.5, 2.2, '#8fb8d9', { shadow: true });
      b.cyl(x - 0.8, 0.28, z + 1.4, 0.55, 0.3, 0.55, '#1b1b1f'); b.cyl(x + 0.8, 0.28, z + 1.4, 0.55, 0.3, 0.55, '#1b1b1f'); b.cyl(x - 0.8, 0.28, z - 1.4, 0.55, 0.3, 0.55, '#1b1b1f'); b.cyl(x + 0.8, 0.28, z - 1.4, 0.55, 0.3, 0.55, '#1b1b1f');
    }
    for (let i = 0; i < 5; i++) lamp(b, -6.2, 2 - i * 12, 5, night), lamp(b, 6.2, -4 - i * 12, 5, night);
    b.cyl(6.2, 2.6, 6, 0.16, 5.2, 0.16, '#3b3d46'); b.box(6.2, 5.0, 6, 0.4, 1.1, 0.35, '#1b1b1f'); b.sph(6.2, 5.3, 6.2, 0.26, 0.26, 0.26, '#e8453c', { em: 1 }); b.sph(6.2, 5.0, 6.2, 0.26, 0.26, 0.26, '#5a4a1a'); b.sph(6.2, 4.7, 6.2, 0.26, 0.26, 0.26, '#1f5a2f');
    for (const [x, y, z, s] of [[-30, 50, -110, 4], [30, 56, -120, 5]]) cloud(b, x, y, z, s, 0.2);
    return { items: b.items, planes: [{ type: 'ground', h: 0.03 }], crowd: { n: 30, area: (rr) => (rr() < 0.5 ? [-6.6 + rr() * 0.8, 2 - rr() * 25] : [6.6 - rr() * 0.8, 2 - rr() * 25]), face: (x) => (x < 0 ? 1.5 : -1.5) } };
  },

  room(night, time) {
    const b = mk();
    const floor = '#b07a4e';
    b.box(0, -0.06, 0, 20, 0.12, 14, floor);
    for (let i = -9; i <= 9; i++) b.box(i, 0.005, 0, 0.04, 0.01, 14, '#9a6a42');
    const wz = -5, wallC = '#ecdfc9';
    b.box(0, 3, wz, 20, 6, 0.3, wallC); b.box(-9.9, 3, 0, 0.3, 6, 14, '#e4d5bd'); b.box(9.9, 3, 0, 0.3, 6, 14, '#e4d5bd');
    b.box(0, 0.25, wz + 0.17, 20, 0.5, 0.06, '#d3c3a8');
    const sky = night ? '#2c3d7a' : (time === 'sunset' ? '#ffb27a' : '#bfe3ff');
    b.box(4, 3.2, wz + 0.16, 3.4, 2.8, 0.1, '#f4f1ea'); b.box(4, 3.2, wz + 0.22, 3.0, 2.4, 0.06, sky, { em: 1 });
    b.box(4, 3.2, wz + 0.26, 0.08, 2.4, 0.05, '#f4f1ea'); b.box(4, 3.2, wz + 0.26, 3.0, 0.08, 0.05, '#f4f1ea');
    b.box(0, 0.015, 0.5, 8, 0.03, 5.5, '#c8554b'); b.box(0, 0.02, 0.5, 7.2, 0.03, 4.7, '#e0786b');
    // sofa
    b.box(-4.8, 0.4, wz + 1.5, 4.0, 0.8, 1.5, '#4f7d9e', { shadow: true }); b.box(-4.8, 1.0, wz + 0.95, 4.0, 1.0, 0.4, '#43708f', { shadow: true });
    for (const sx of [-1, 1]) b.box(-4.8 + sx * 1.95, 0.7, wz + 1.5, 0.25, 0.7, 1.5, '#3d6786', { shadow: true });
    b.box(-6.1, 0.95, wz + 1.7, 0.7, 0.6, 0.18, '#f2b632'); b.box(-3.7, 0.95, wz + 1.7, 0.7, 0.6, 0.18, '#e86fa4');
    // table + lamp
    b.box(0, 0.45, -1.6, 2.2, 0.1, 1.2, '#7a4b2e', { shadow: true }); for (const [x, z] of [[-0.95, -0.45], [0.95, -0.45], [-0.95, 0.45], [0.95, 0.45]]) b.box(x, 0.2, -1.6 + z, 0.1, 0.4, 0.1, '#5e3a24', { shadow: true });
    b.cyl(0.4, 0.58, -1.6, 0.3, 0.16, 0.3, '#f2f2f2'); b.cone(8, 1.6, wz + 1.2, 0.9, 0.8, 0.9, night || time === 'sunset' ? '#ffe9a8' : '#f2f2f2', { em: night ? 1 : 0.2 });
    b.cyl(8, 0.8, wz + 1.2, 0.08, 1.6, 0.08, '#3b3d46', { shadow: true });
    // bookshelf
    b.box(-0.2, 2.2, wz + 0.5, 3.6, 4.2, 0.6, '#7a4b2e', { shadow: true });
    const bk = ['#e8453c', '#3d5bd9', '#f2b632', '#2f9e6e', '#e86fa4', '#7a5cd6'];
    for (let row = 0; row < 4; row++) { b.box(-0.2, 0.55 + row * 1.0, wz + 0.82, 3.3, 0.06, 0.1, '#5e3a24'); for (let i = 0; i < 9; i++) b.box(-1.7 + i * 0.37, 0.95 + row * 1.0 - 0.15, wz + 0.8, 0.28, 0.6 + (i % 3) * 0.08, 0.3, bk[(i + row) % 6]); }
    for (const x of [-8.8]) { b.cyl(x, 0.35, -3, 0.7, 0.7, 0.7, '#a56b48'); b.sph(x, 1.2, -3, 1.2, 1.3, 1.2, '#4aa84a'); }
    b.box(7.8, 3.6, wz + 0.2, 1.2, 1.6, 0.06, '#7a4b2e'); b.box(7.8, 3.6, wz + 0.24, 1.0, 1.4, 0.04, '#f2b632');
    return { items: b.items, planes: [{ type: 'ground', h: 0.01 }, { type: 'wallZ', z: wz + 0.2, list: 'main' }, { type: 'wallZ', z: wz + 0.2, list: 'twin', twin: true }], wallZ: wz + 0.2, crowd: { n: 0, area: () => [0, 0], face: () => 0 }, indoor: true };
  },
};

const CACHE = new Map();
export function getSet(name, time) {
  const key = name + '|' + time;
  if (!CACHE.has(key)) {
    const night = time === 'night';
    const built = (BUILD[name] || BUILD.street)(night, time);
    built.name = name; built.time = time;
    CACHE.set(key, built);
  }
  return CACHE.get(key);
}

function drawItem(g, it, t) {
  S.reset();
  if (it.k === 'quad') {
    S.translate(it.x, it.y, it.z); S.rotY(it.ry || 0); S.rotX(it.rx || 0);
    let tex;
    if (it.tex === 'sign') tex = TEX.sign(g, it.text, it.bg, it.fg);
    else if (it.tex === 'checker') tex = TEX.checker(g, it.c1, it.c2);
    else if (it.tex === 'floor') tex = TEX.floor(g, it.pat, it.c1, it.c2);
    else if (it.tex === 'cosmic') tex = TEX.cosmic(g, it.kind, it.c1, it.c2, it.seed || 0);
    else if (it.tex === 'aurora') tex = TEX.aurora(g, it.c1, it.c2, it.seed || 0);
    else tex = TEX[it.tex](g);
    const grow = it.grow ? 1 + it.grow * t : 1;   // objects the viewer is "falling towards" swell over the scene
    g.quad(S.m, it.w * grow, it.h * grow, tex, { u: it.u, v: it.v, em: it.em, tint: it.tint, alpha: it.alpha });
    return;
  }
  const drift = it.drift ? (((t * it.drift + 200) % 400) - 200) * 0.2 : 0;
  S.translate(it.x + drift, it.y, it.z); S.rotY(it.ry || 0); S.rotX(it.rx || 0); S.rotZ(it.rz || 0);
  g.mode.shadow = !!it.shadow;
  if (it.pk && g.body && g.body.kind !== 'blocky') {            // a background person: made of round parts when the cast is round / sticks
    const r = npcPart(g.body, it);
    if (!r) return;
    if (r.dy) S.translate(0, r.dy, 0);
    g.prim(r.k, S.m, r.sx, r.sy, r.sz, r.c || it.c, { em: it.em, alpha: it.alpha, ...r.o });
    return;
  }
  g.prim(it.k, S.m, it.sx, it.sy, it.sz, it.c, { em: it.em, alpha: it.alpha });
}

/** one part (it.pk: leg arm torso head hair blob) of a background person drawn for the round or the stick body */
function npcPart(body, it) {
  const sk = body.skin | 0;
  if (body.kind === 'smooth') {
    const o = { gloss: sk === 0 ? 0.3 : 0, outline: sk === 2 ? { c: INK, w: 0.012 } : undefined };
    switch (it.pk) {
      case 'leg': case 'arm': return { k: 'scyl', sx: it.sx, sy: it.sy, sz: it.sz, o };
      case 'torso': return { k: 'ssph', sx: it.sx * 1.05, sy: it.sy * 1.08, sz: it.sz * 1.1, o };
      case 'head': return { k: 'ssph', sx: it.sx * 1.15, sy: it.sy * 1.1, sz: it.sz * 1.12, o };
      case 'hair': return { k: 'ssph', sx: it.sx * 1.04, sy: it.sy * 2.6, sz: it.sz * 1.04, dy: -0.07, o };
      default: return { k: 'ssph', sx: it.sx, sy: it.sy, sz: it.sz, o };
    }
  }
  const col = sk === 0 ? INK : sk === 1 ? punch(it.c, 1.5, 70) : punch(it.c, 1.15, 0), T = [0.05, 0.04, 0.07][sk], em = sk === 1 ? 1 : 0;
  switch (it.pk) {
    case 'leg': case 'arm': case 'torso': return { k: 'scyl', sx: T, sy: it.sy, sz: T, c: col, o: { em } };
    case 'head': return { k: 'ssph', sx: it.sx * 1.05, sy: it.sy * 1.05, sz: it.sz * 1.05, c: sk === 0 ? '#fbfaf4' : sk === 1 ? '#0b0b1c' : col, o: { outline: sk === 0 ? { c: INK, w: 0.02 } : sk === 1 ? { c: col, w: 0.018 } : undefined } };
    case 'hair': return null;
    default: return { k: 'ssph', sx: it.sx > 0.4 ? it.sx : T * 1.3, sy: it.sy > 0.4 ? it.sy : T * 1.3, sz: it.sz > 0.4 ? it.sz : T * 1.3, c: col, o: { em } };
  }
}

export function drawSet(g, set, t) {
  // moving objects (set.dyn) are rebuilt every frame; everything see-through is drawn last, farthest first,
  // so glass, smoke and glows blend over what is behind them instead of cutting holes in it
  const items = set.dyn ? set.items.concat(set.dyn(t)) : set.items, late = [];
  g.mode.shadow = false;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.late || (it.alpha !== undefined && it.alpha < 1)) { late.push(it); continue; }
    drawItem(g, it, t);
  }
  if (late.length) { late.sort((a, b) => a.z - b.z); for (const it of late) drawItem(g, it, t); }
  g.mode.shadow = false;
}

// ---------- crowd ----------
const crowdCache = new Map();
export function drawCrowd(g, set, t, enabled, count) {
  if (!enabled || !set.crowd || !set.crowd.n) return;
  const key = set.name;
  let people = crowdCache.get(key);
  if (!people) {
    const r = rng(77); people = [];
    const n = set.crowd.n;
    for (let i = 0; i < n; i++) {
      const p = set.crowd.area(r); const x = p[0], z = p[1];
      let y = p[2] !== undefined ? p[2] : 0.05;
      people.push({ x, y, z, yaw: set.crowd.face(x), c: { shirt: SHIRTS[Math.floor(r() * SHIRTS.length)], pants: ['#2b3350', '#3b3b44', '#51493e', '#2f4a6b'][Math.floor(r() * 4)], skin: SKINS[Math.floor(r() * SKINS.length)], hair: HAIRS[Math.floor(r() * HAIRS.length)], ph: r() * 6.28 } });
    }
    crowdCache.set(key, people);
  }
  g.mode.shadow = false;
  const cheer = set.name === 'court' || set.crowd.cheerAlways;
  for (const p of people) drawExtra(g, p.x, p.y, p.z, p.yaw, p.c, t, cheer && enabled);
}
