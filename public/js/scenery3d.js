// Turns an AI-authored scenery description (see design.js) into a low-poly 3D set.
// Every object type is a small recipe built at its own origin, then scaled / rotated / moved into place.
import { mk, tree, pineTree, lamp, cloud, house, fenceRow } from './sets3d.js';
import { DEFAULT_Y, expandScenery } from './design.js';
import { COSMIC_SIZE, COSMIC_DEFAULTS } from './cosmic.js';
import { R3 } from './assets3d.js';
import { lifeAt, isLive, TIMED, FLOATERS, SKYLIFE } from './life.js';
import { floorPlan, addFloor3d } from './floors.js';

const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const COSMIC = new Set(['blackhole', 'planet', 'nebula']);
const SKY = new Set(['cloud', 'moon', 'sun', 'star', ...COSMIC]);
const NO_SHADOW_TYPES = new Set(['rug', 'pool', 'wallclock', 'painting', 'cloud', 'moon', 'sun', 'star', 'mountain', 'water', 'pond', 'rainbow', 'aurora', 'smoke', 'bubble', 'snow', 'ember', 'firefly', 'butterfly', 'leaf', ...COSMIC, ...SKYLIFE, ...FLOATERS]);

function shadeHex(c, k) {
  const n = parseInt(c.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}

// ---- recipes: local space, base centre at (0,0,0), nominal size at s = 1 ----
const R = {
  tree: (b, o) => { tree(b, 0, 0, 1, o.c || '#4aa84a'); if (o.c2) b.items[0].c = o.c2; },
  pine: (b, o) => { pineTree(b, 0, 0, 1, o.c || '#2f7a4a'); if (o.c2) b.items[0].c = o.c2; },
  palm: (b, o) => {
    const trunk = o.c2 || '#9a6b3a', leaf = o.c || '#3fa046';
    for (let i = 0; i < 5; i++) b.box(i * i * 0.07, 0.55 + i * 0.95, 0, 0.34 - i * 0.02, 1.0, 0.34 - i * 0.02, trunk, { rz: -i * 0.06 });
    const tx = 16 * 0.07, ty = 5.2;
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; b.box(tx + Math.cos(a) * 0.95, ty + 0.15, Math.sin(a) * 0.95, 2.0, 0.08, 0.55, leaf, { ry: -a, rz: -0.38 }); }
    b.sph(tx, ty - 0.1, 0.1, 0.35, 0.35, 0.35, '#7a5230'); b.sph(tx + 0.25, ty - 0.2, -0.15, 0.3, 0.3, 0.3, '#7a5230');
  },
  bush: (b, o) => { const c = o.c || '#4aa84a'; b.sph(0, 0.45, 0, 1.3, 0.9, 1.2, c); b.sph(0.5, 0.35, 0.2, 0.9, 0.7, 0.9, shadeHex(c, 1.1)); },
  rock: (b, o) => { const c = o.c || '#8e9099'; b.sph(0, 0.35, 0, 1.4, 0.8, 1.1, c); b.sph(0.6, 0.2, 0.3, 0.8, 0.5, 0.7, shadeHex(c, 0.9)); },
  mountain: (b, o) => {
    const c = o.c || '#8a93a8', snow = o.c2 || '#ffffff';
    b.cone(0, 3.5, 0, 10, 7, 10, c); b.cone(0, 5.7, 0, 3.7, 2.6, 3.7, snow);
    b.cone(4.6, 2.2, 1.2, 7, 4.4, 7, shadeHex(c, 0.88));
  },
  cloud: (b, o) => { cloud(b, 0, 0, 0, 1, 0.4); if (o.c) for (const it of b.items) it.c = o.c; },
  house: (b, o, night) => { house(b, 0, 0, 0.001, 5, 5, 3.4, o.c || '#ffd9a0', o.c2 || '#c0503a', night); },
  building: (b, o, night) => {
    const h = 14, w = 6, d = 6, c = o.c || '#c4cfdc';
    b.box(0, h / 2, 0, w, h, d, c); b.box(0, h + 0.3, 0, w + 0.4, 0.6, d + 0.4, o.c2 || shadeHex(c, 0.85));
    const tex = night ? 'windowsLit' : 'windowsDay';
    b.quad(0, h / 2, d / 2 + 0.03, w, h, tex, { u: 1.5, v: 1, em: night ? 1 : 0 });
    b.quad(w / 2 + 0.03, h / 2, 0, d, h, tex, { ry: Math.PI / 2, u: 1.5, v: 1, em: night ? 1 : 0 });
  },
  tower: (b, o) => {
    const c = o.c || '#b9b4a8';
    b.cyl(0, 6, 0, 3, 12, 3, c); b.cyl(0, 12.2, 0, 3.6, 0.5, 3.6, shadeHex(c, 0.85)); b.cone(0, 14.2, 0, 3.8, 3.6, 3.8, o.c2 || '#b33a3a');
    for (const y of [4.5, 8.5]) b.box(0, y, 1.5, 0.5, 1.0, 0.1, '#2a2f3a');
  },
  castle: (b, o) => {
    const c = o.c || '#b8b3a6', roof = o.c2 || '#a8402f';
    b.box(0, 2.5, 0, 10, 5, 7, c); b.box(0, 5.5, -0.8, 5, 6, 4, shadeHex(c, 1.06)); b.cone(0, 10.2, -0.8, 5.2, 3.2, 5.2, roof);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cyl(sx * 5, 4.2, sz * 3.5, 2.3, 8.4, 2.3, shadeHex(c, 0.94)); b.cone(sx * 5, 9.6, sz * 3.5, 2.8, 2.4, 2.8, roof);
    }
    for (let i = -4; i <= 4; i += 2) b.box(i, 5.45, 3.35, 0.9, 0.9, 0.9, c);
    b.box(0, 1.5, 3.55, 2.2, 3.0, 0.2, '#4b3524');
    b.box(0, 8.7, 1.28, 0.1, 1.0, 0.5, '#2a2f3a');
  },
  tent: (b, o) => {
    b.prism(0, 1.2, 0, 4, 2.4, 4, o.c || '#e8453c'); b.prism(0, 1.2, 0, 4.02, 2.42, 0.6, o.c2 || '#ffffff');
    b.box(0, 0.7, 2.02, 1.0, 1.4, 0.05, '#3a2a2a');
  },
  fence: (b, o) => { fenceRow(b, -2.5, 2.5, 0, 1.0, o.c || '#a1744b'); },
  lamp: (b, o, night) => { lamp(b, 0, 0, 4.2, night); if (o.c) { b.items[0].c = o.c; b.items[1].c = o.c; } },
  crate: (b, o) => { const c = o.c || '#b98250'; b.box(0, 0.6, 0, 1.2, 1.2, 1.2, c); for (const y of [0.1, 1.1]) b.box(0, y, 0, 1.25, 0.14, 1.25, o.c2 || '#8a5a3c'); b.box(0, 0.6, 0, 1.25, 0.14, 1.25, o.c2 || '#8a5a3c'); },
  column: (b, o) => { const c = o.c || '#e8e2d4'; b.box(0, 0.2, 0, 1.7, 0.4, 1.7, c); b.cyl(0, 3.1, 0, 1.0, 5.4, 1.0, c); b.box(0, 5.9, 0, 1.7, 0.4, 1.7, c); },
  arch: (b, o) => {
    const c = o.c || '#e8e2d4';
    for (const sx of [-1, 1]) b.box(sx * 2.2, 2.6, 0, 1.0, 5.2, 1.0, c);
    b.box(0, 5.4, 0, 6.2, 0.8, 1.3, c); b.box(0, 6.0, 0, 6.8, 0.4, 1.5, o.c2 || '#c0503a');
  },
  flag: (b, o) => {
    b.cyl(0, 2.1, 0, 0.1, 4.2, 0.1, '#cfcfd6'); b.box(0.85, 3.5, 0, 1.6, 0.95, 0.05, o.c || '#e8453c');
    b.box(0.85, 3.5, 0.0, 1.6, 0.3, 0.06, o.c2 || '#ffffff');
  },
  car: (b, o) => {
    b.box(0, 0.62, 0, 2.0, 0.7, 4.2, o.c || '#e8453c', { shadow: true }); b.box(0, 1.2, 0.2, 1.8, 0.55, 2.2, o.c2 || '#8fb8d9', { shadow: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(sx * 1.0, 0.35, sz * 1.4, 0.7, 0.28, 0.7, '#1b1b1f', { rz: Math.PI / 2 });
    for (const sx of [-0.65, 0.65]) b.box(sx, 0.7, 2.12, 0.4, 0.2, 0.05, '#fff2b0', { em: 0.8 });
  },
  boat: (b, o) => {
    b.box(0, 0.4, 0, 2.4, 0.8, 6, o.c || '#8a5a3c', { shadow: true }); b.prism(0, 0.4, 3.3, 2.4, 0.8, 1.4, o.c || '#8a5a3c', { rx: 0 });
    b.box(0, 1.2, -0.8, 1.6, 0.9, 1.8, o.c2 || '#f4f1e8'); b.cyl(0, 2.6, 1.0, 0.12, 4.2, 0.12, '#6b4a2c'); b.box(0, 2.9, 0.4, 0.05, 2.6, 1.6, '#f4f1e8');
  },
  crystal: (b, o) => {
    const c = o.c || '#7ad7ff';
    b.cone(0, 1.7, 0, 1.0, 3.4, 1.0, c, { em: 0.75 }); b.cone(0.7, 1.0, 0.1, 0.7, 2.0, 0.7, shadeHex(c, 1.08), { rz: -0.3, em: 0.75 }); b.cone(-0.6, 0.8, -0.1, 0.6, 1.6, 0.6, shadeHex(c, 0.92), { rz: 0.35, em: 0.75 });
  },
  sign: (b, o) => {
    const bg = o.c || '#244a3a', fg = o.c2 || '#f3e6c4';
    b.cyl(0, 1.2, 0, 0.15, 2.4, 0.15, '#6b4a2c'); b.box(0, 2.9, 0, 3.4, 1.0, 0.15, bg);
    b.quad(0, 2.9, 0.09, 3.1, 0.8, 'sign', { text: o.text || 'HELLO', bg, fg });
  },
  moon: (b, o) => { b.sph(0, 0, 0, 6, 6, 6, o.c || '#f4f1d8', { em: 1 }); b.sph(1.2, 0.8, 0.5, 1.4, 1.4, 1.4, shadeHex(o.c || '#f4f1d8', 0.88), { em: 1 }); },
  sun: (b, o) => { const c = o.c || '#ffd23f'; b.sph(0, 0, 0, 8, 8, 8, c, { em: 1 }); b.sph(0, 0, 0, 12.5, 12.5, 12.5, c, { em: 1, alpha: 0.25 }); },
  star: (b, o) => { b.sph(0, 0, 0, 0.55, 0.55, 0.55, o.c || '#fffbe0', { em: 1 }); },
  // glowing billboards painted by cosmic.js (the same pictures the 2D renderer uses)
  blackhole: (b, o) => b.quad(0, 0, 0, COSMIC_SIZE.blackhole, COSMIC_SIZE.blackhole, 'cosmic', { kind: 'blackhole', c1: o.c || COSMIC_DEFAULTS.blackhole[0], c2: o.c2 || COSMIC_DEFAULTS.blackhole[1], seed: o.seed, em: 1, grow: o.grow }),
  planet: (b, o) => b.quad(0, 0, 0, COSMIC_SIZE.planet, COSMIC_SIZE.planet, 'cosmic', { kind: 'planet', c1: o.c || COSMIC_DEFAULTS.planet[0], c2: o.c2 || COSMIC_DEFAULTS.planet[1], seed: o.seed, em: 1, grow: o.grow }),
  nebula: (b, o) => b.quad(0, 0, 0, COSMIC_SIZE.nebula, COSMIC_SIZE.nebula, 'cosmic', { kind: 'nebula', c1: o.c || COSMIC_DEFAULTS.nebula[0], c2: o.c2 || COSMIC_DEFAULTS.nebula[1], seed: o.seed, em: 1, grow: o.grow }),
  block: (b, o) => {
    const k = o.shape || 'box', sz = o.size || [1, 1, 1];
    b.add(k, 0, 0, 0, sz[0], sz[1], sz[2], o.c || '#c9c9d4', { em: o.glow ? 0.9 : 0, shadow: true });
  },
};

Object.assign(R, R3);

/** Copy a locally-built item list into the set, applying scale, yaw and position. */
function emit(into, local, o) {
  const s = o.s, cy = Math.cos(o.ry), sy = Math.sin(o.ry);
  for (const it of local) {
    const x = it.x * s, z = it.z * s;
    const copy = { ...it, x: o.x + x * cy + z * sy, y: o.y + it.y * s, z: o.z - x * sy + z * cy };
    if (it.k === 'quad') { copy.w = it.w * s; copy.h = it.h * s; } else { copy.sx = it.sx * s; copy.sy = it.sy * s; copy.sz = it.sz * s; }
    if (o.ry) copy.ry = (it.ry || 0) + o.ry;
    if (it.k !== 'quad') {
      const far = o.z < -26 || Math.abs(o.x) > 28 || NO_SHADOW_TYPES.has(o.type) || copy.y > 14;
      copy.shadow = !far && !!(it.shadow || o.shadowAll);
    }
    into.push(copy);
  }
}

// Like emit, but for an object that moves: life (from life.js) shifts, tilts, grows or turns it for this instant.
function emitLife(into, local, o, L, baseY, budget) {
  const s = o.s * L.grow, yaw = L.face ? (L.face > 0 ? Math.PI / 2 : -Math.PI / 2) : L.faceZ ? (L.faceZ > 0 ? 0 : Math.PI) : o.ry, cy = Math.cos(yaw), sy = Math.sin(yaw);
  const tilt = L.rot + L.roll, ct = Math.cos(tilt), st = Math.sin(tilt);
  const far = o.z < -26 || Math.abs(o.x) > 28 || NO_SHADOW_TYPES.has(o.type);
  for (const it of local) {
    let X = it.x * s * cy + it.z * s * sy, Y = it.y * s;
    if (tilt) { const nx = X * ct - Y * st; Y = X * st + Y * ct; X = nx; }   // lean about the base (sway, rocking)
    const copy = { ...it, x: o.x + L.dx + X, y: baseY + L.dy + Y, z: o.z + L.dz - it.x * s * sy + it.z * s * cy };
    if (it.k === 'quad') { copy.w = it.w * s; copy.h = it.h * s; copy.late = true; } else { copy.sx = it.sx * s; copy.sy = it.sy * s; copy.sz = it.sz * s; }
    if (yaw) copy.ry = (it.ry || 0) + yaw;
    if (L.alpha < 1) copy.alpha = (it.alpha ?? 1) * L.alpha;
    if (it.k !== 'quad') copy.shadow = !far && !!(it.shadow || o.shadowAll) && budget.n-- > 0 && !(copy.alpha < 1) && copy.y < 14;
    into.push(copy);
  }
}

function build(sc, time, only) {
  const night = time === 'night';
  const items = [];
  const planes = [];
  const room = sc.room;
  const gc = sc.ground.color, g2 = sc.ground.color2;
  let wallZ, groundH, charZ = 0;
  const b = mk();
  if (only) {
    groundH = 0.03;                                  // objects only: the place underneath supplies the floor and the sky
  } else if (room) {
    const plan = floorPlan(sc.ground.kind, gc, g2, { room: true, light: sc.light, verge: sc.ground.verge });
    b.box(0, -0.06, -1, 28, 0.12, 16, plan ? plan.base : gc);
    if (plan) addFloor3d(b, plan);
    else if (sc.ground.kind === 'checker') b.quad(0, 0.012, -1, 28, 16, 'checker', { rx: -Math.PI / 2, u: 14, v: 8, c1: gc, c2: g2 || shadeHex(gc, 0.78) });
    const wz = -5.5, wc = room.wall;
    b.box(0, 3.5, wz, 28, 7, 0.3, wc); b.box(-14, 3.5, -1, 0.3, 7, 16, shadeHex(wc, 0.94)); b.box(14, 3.5, -1, 0.3, 7, 16, shadeHex(wc, 0.94));
    b.box(0, 0.25, wz + 0.17, 28, 0.5, 0.06, shadeHex(wc, 0.85)); b.box(0, 6.95, wz + 0.17, 28, 0.2, 0.06, shadeHex(wc, 0.88));
    wallZ = wz + 0.2; groundH = plan ? plan.standH : 0.02; charZ = -0.8;
    planes.push({ type: 'ground', h: groundH }, { type: 'wallZ', z: wallZ, list: 'main' }, { type: 'wallZ', z: wallZ, list: 'twin', twin: true });
  } else if (sc.ground.kind === 'none') {
    // open space: no floor, no shadows; a dense starfield sits far behind everything
    b.quad(0, 28, -140, 300, 150, 'cosmic', { kind: 'stars', seed: 11, em: 1 });
    groundH = 0.03;
  } else {
    const plan = floorPlan(sc.ground.kind, gc, g2, { light: sc.light, verge: sc.ground.verge });
    b.box(0, -0.1, -60, 420, 0.2, 420, plan ? plan.base : gc);
    if (plan) addFloor3d(b, plan);
    else if (sc.ground.kind === 'checker') b.quad(0, 0.012, -60, 360, 360, 'checker', { rx: -Math.PI / 2, u: 120, v: 120, c1: gc, c2: g2 || shadeHex(gc, 0.8) });
    groundH = plan ? plan.standH : 0.03;
    planes.push({ type: 'ground', h: groundH });
  }
  items.push(...b.items);

  // translucent glows only blend correctly over what is already drawn, so far sky objects go first, farthest first
  const far = (o) => SKY.has(o.type);
  const objs = expandScenery(sc).sort((a, c) => (far(a) && far(c) ? a.z - c.z : far(a) ? -1 : far(c) ? 1 : 0));
  const dyn = [];
  for (const o of objs) {
    const recipe = R[o.type]; if (!recipe) continue;
    const baseY = o.y !== undefined ? o.y : (DEFAULT_Y[o.type] ?? 0);
    if (isLive(o)) { dyn.push({ o, baseY, timed: TIMED.has(o.type), local: null }); continue; }   // moves: drawn every frame (see set.dyn below)
    const lb = mk(); recipe(lb, { ...o, t: 0 }, night);
    emit(items, lb.items, { type: o.type, s: o.s, ry: o.ry, x: o.x, y: baseY, z: o.z, shadowAll: true });
  }

  // Large scatter groups are expensive when every piece casts a shadow: keep the nearest ~70.
  let shadows = 0;
  for (const it of items) if (it.shadow) { if (++shadows > 70) it.shadow = false; }

  const set = {
    items, planes, groundY: groundH + 0.01, charZ,
    crowd: { n: 0, area: () => [0, 0], face: () => 0 }, name: 'custom', time,
  };
  if (dyn.length) {
    set.dyn = (t) => {
      const out = [], budget = { n: 36 };
      for (const d of dyn) {
        const o = d.o;
        let local = d.local;
        if (!local) { const lb = mk(); R[o.type](lb, { ...o, t }, night); local = lb.items; if (!d.timed) d.local = local; }
        emitLife(out, local, o, lifeAt(o, t), d.baseY, budget);
      }
      return out;
    };
  }
  if (room) { set.wallZ = wallZ; set.indoor = true; }
  else set.crowd = { n: 24, area: (rr) => [(rr() - 0.5) * 26, -3 - rr() * 14], face: () => 0 };
  return set;
}

const CACHE = new Map();
/** Build (and cache) the 3D set for a sanitized scenery. `time` = day|sunset|night. */
export function getCustomSet(sc, time, only) {
  const key = hash(JSON.stringify(sc)) + '|' + time + (only ? '|o' : '');
  let set = CACHE.get(key);
  if (!set) {
    if (CACHE.size > 12) CACHE.delete(CACHE.keys().next().value);
    set = build(sc, time, only); set.name = 'custom:' + key; CACHE.set(key, set);
  }
  return set;
}
export { SKY };
