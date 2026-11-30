// Composes a 3D low-poly scene frame: lighting look, camera, set, characters, crowd, shadows.
import { GL3D } from './gl3d.js';
import { drawCharacter, drawBench } from './chars3d.js';
import { resolvePower, powerFrame } from './powers.js';
import { getSet, drawSet, drawCrowd } from './sets3d.js';
import { getCustomSet } from './scenery3d.js';
import { placeScenery } from './places.js';
import { ambientScenery } from './ambient.js';
import { MOVE_SPEED, paceAt, isStride, defaultFace, clamp, ease } from './anim.js';

const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };

export const LOOKS = {
  day: { skyTop: '#2f86e6', skyBot: '#bfe4ff', glow: '#000000', sunDir: norm([0.3, -0.9, -0.32]), sunCol: [0.6, 0.56, 0.48], skyAmb: [0.64, 0.7, 0.84], gndAmb: [0.52, 0.47, 0.42], fogCol: '#cfe9ff', fogDen: 0.0045, shadowCol: '#1d2b45', shadowAlpha: 0.28 },
  sunset: { skyTop: '#5d6db8', skyBot: '#ffb078', glow: '#7a5a30', glowX: 0.72, glowY: 0.3, sunDir: norm([0.55, -0.33, -0.77]), sunCol: [0.95, 0.58, 0.3], skyAmb: [0.58, 0.5, 0.66], gndAmb: [0.54, 0.38, 0.32], fogCol: '#f5b58a', fogDen: 0.0042, shadowCol: '#3a1a36', shadowAlpha: 0.42 },
  night: { skyTop: '#050922', skyBot: '#1d2c64', glow: '#101c44', glowX: 0.3, glowY: 0.35, sunDir: norm([-0.3, -0.8, -0.5]), sunCol: [0.3, 0.38, 0.68], skyAmb: [0.32, 0.38, 0.6], gndAmb: [0.18, 0.2, 0.34], fogCol: '#141f48', fogDen: 0.005, shadowCol: '#05081a', shadowAlpha: 0.38 },
};
// sets that benefit from a different light angle so shadows land on their wall
const SUN_OVERRIDE = {
  cafe: { day: norm([0.7, -0.5, -0.6]), sunset: norm([0.8, -0.24, -0.55]), night: norm([-0.5, -0.5, -0.7]) },
  room: { day: norm([-0.55, -0.5, -0.7]), sunset: norm([-0.7, -0.35, -0.65]), night: norm([-0.4, -0.5, -0.75]) },
};
const designOf = (p) => p.ch.design || null;
// overall size factor of the cast on screen (AI-designed characters can be tiny or huge)
const heightK = (placed) => clamp(placed.reduce((m, p) => Math.max(m, (designOf(p)?.height || 1) * (1 + ((designOf(p)?.headSize || 1) - 1) * 0.12) * (p.pk || 1)), 0.01) || 1, 0.6, 2.0);
const widthK = (placed) => clamp(placed.reduce((m, p) => Math.max(m, designOf(p)?.build || 1), 1), 1, 1.5);
const GROUND_Y = { court: 0.09, park: 0.06, street: 0.04, city: 0.04, cafe: 0.02, desert: 0.0, room: 0.0 };
const CHAR_Z = { cafe: -1.7, room: -0.8 };
const SLOT = { center: [0, 0], left: [-1.2, 0.15], right: [1.2, 0.15], 'back-left': [-2.3, -2.4], 'back-right': [2.3, -2.4] };
const SHOT = {
  wide: { dist: 12.5, h: 2.9, ty: 1.0 },
  medium: { dist: 5.6, h: 1.6, ty: 1.15 },
  closeup: { dist: 3.1, h: 1.78, ty: 1.78 },
  low: { dist: 6.2, h: 0.5, ty: 1.7 },
  high: { dist: 8.5, h: 6.4, ty: 0.9 },
  extreme: { dist: 1.9, h: 1.74, ty: 1.74 },     // eyes and face fill the screen
  drone: { dist: 17, h: 12.5, ty: 0.5 },         // looking down from far above
};
const FOV = 0.92;
const DEFAULT_CHAR = { id: 'x', name: 'Guest', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'none', shirtText: '' };
const YAW = { toward: 0, away: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };
const DIRV = { toward: [0, 1], away: [0, -1], right: [1, 0], left: [-1, 0] };

export class Renderer3D {
  constructor(canvas) { this.g = new GL3D(canvas); this.canvas = canvas; }
  resize(w, h) { this.g.resize(w, h); }

  layout(scene, cast, t, dur, set) {
    const gy = set.groundY !== undefined ? set.groundY : (GROUND_Y[set.name] || 0), cz = set.charZ !== undefined ? set.charZ : (CHAR_Z[set.name] || 0);
    const list = (scene.chars || []).slice(0, 4);
    const ws = widthK(list.map(c => ({ ch: cast.get(c.id) || DEFAULT_CHAR })));
    const pc = paceAt(scene.pace, t, dur), u = pc.frac;      // walking / running can speed up or slow down over the scene
    const n = list.length;
    return list.map((c, i) => {
      const ch = cast.get(c.id) || DEFAULT_CHAR;
      const base = SLOT[c.pos] || (n === 1 ? SLOT.center : [(i - (n - 1) / 2) * 2.2, 0]);
      const slot = [base[0] * ws, base[1]];
      const emote = c.emote || 'idle';
      let x = slot[0], z = slot[1] + cz, yaw = 0;
      const mv = (emote === 'walk' || emote === 'run') ? (c.move && c.move !== 'none' ? c.move : null) : null;
      if (mv) {
        const L = Math.min(MOVE_SPEED[emote] * dur * pc.mean, mv === 'toward' ? 11 : mv === 'away' ? 6 : 3.4);
        const d = DIRV[mv];
        x += d[0] * (u - 1) * L; z += d[1] * (u - 1) * L; yaw = YAW[mv];
      } else if (n > 1) yaw = (slot[0] < 0 ? 1 : slot[0] > 0 ? -1 : 0) * 0.38;
      const power = resolvePower(c.power, ch);
      return { ch, st: { emote, face: c.face || defaultFace(emote) }, at: { x, y: gy, z, yaw }, slot: [slot[0], slot[1] + cz], ph: i * 1.7, power, pk: power ? powerFrame(power) : 1 };
    });
  }

  camera(scene, placed, t, dur, set, aspect) {
    const S0 = SHOT[scene.shot] || SHOT.medium, hk = heightK(placed);
    const S = { dist: S0.dist * hk, h: S0.h * (0.5 + 0.5 * hk), ty: S0.ty * hk };
    const u = clamp(t / Math.max(0.1, dur), 0, 1), e = ease(u);
    let cx = 0, cz = set.charZ !== undefined ? set.charZ : (CHAR_Z[set.name] || 0);
    if (placed.length) { cx = placed.reduce((a, p) => a + p.slot[0], 0) / placed.length; cz = placed.reduce((a, p) => a + p.slot[1], 0) / placed.length; }
    let dist = S.dist, az = 0, tx = cx, ty = S.ty, camH = S.h;
    if ((scene.shot === 'closeup' || scene.shot === 'extreme') && placed[0]) { tx = placed[0].slot[0]; cz = placed[0].slot[1]; }
    // auto-fit so groups of characters stay in frame
    const half = placed.reduce((m, p) => Math.max(m, Math.abs(p.slot[0] - tx)), 0) + 1.15 * hk * widthK(placed);
    const fitDist = half / (Math.tan(FOV / 2) * aspect);
    if (scene.shot !== 'closeup' && scene.shot !== 'extreme') dist = Math.max(dist, fitDist * 1.05);
    switch (scene.camera) {
      case 'push': dist *= 1.22 - 0.36 * e; break;
      case 'pull': dist *= 0.82 + 0.38 * e; break;
      case 'pan': tx += (e - 0.5) * 2.4; az = (e - 0.5) * 0.12; break;
      case 'orbit': az = (e - 0.5) * 0.95; break;
      default: az = Math.sin(t * 0.5) * 0.018;
    }
    if (set.indoor) { dist = Math.min(dist, 9.5); az = clamp(az, -0.5, 0.5); }
    if (set.name === 'cafe') { dist = Math.min(dist, 12); }
    const eye = [tx + Math.sin(az) * dist, camH + (scene.shot === 'wide' ? 0 : 0), cz + Math.cos(az) * dist];
    return { eye, target: [tx, ty, cz], fov: FOV, near: 0.1, far: 400 };
  }

  render(scene, cast, t, dur, style) {
    const g = this.g, [w, h] = g.size;
    const setName = scene.setting || 'street';
    const own = scene.scenery || null, wantLook = style && style.look && style.look !== 'auto' && !(own && own.ground && own.ground.kind === 'none');
    const sc = own || placeScenery(setName, wantLook ? style.look : (scene.time || 'day'));   // ready-made places (beach, kitchen...) are scenery descriptions too
    const space = !!(sc && sc.ground && sc.ground.kind === 'none');   // open space keeps its own black sky whatever light the style forces
    const fixedLook = !space && style && style.look && style.look !== 'auto';
    const time = fixedLook ? style.look : (sc ? sc.light : (scene.time || 'day'));
    const set = sc ? getCustomSet(sc, time) : getSet(setName, time);
    const look = { ...(LOOKS[time] || LOOKS.day) };
    if (sc && !fixedLook) {
      look.skyTop = sc.sky[0]; look.skyBot = sc.sky[1]; look.fogCol = sc.fog || sc.sky[1];
      look.glow = sc.glow || '#000000';
    }
    if (space) look.fogDen = 0.0006;
    const ov = sc ? (set.indoor ? SUN_OVERRIDE.room : null) : SUN_OVERRIDE[setName]; if (ov) look.sunDir = ov[time] || ov.day;
    const placed = this.layout(scene, cast, t, dur, set);
    const cam = this.camera(scene, placed, t, dur, set, w / h);
    g.begin(look, cam);
    drawSet(g, set, t);
    if (!sc) { const am = ambientScenery(setName, time); if (am) drawSet(g, getCustomSet(am, time, true), t); }   // the place's own ambient life (clouds, birds...)

    // characters (record shadows)
    g.mode = { shadow: true, visible: true, list: 'main' };
    const props = scene.props || [], pace = paceAt(scene.pace, t, dur);
    placed.forEach((p, i) => {
      if (p.st.emote === 'sit') drawBench(g, p.at.x, p.at.y, p.at.z - 0.02, p.at.yaw);
      drawCharacter(g, p.ch, p.st, p.at, (isStride(p.st.emote) ? pace.phase : t) + p.ph, props[i] || null, p.power ? { id: p.power, t } : null);
    });
    g.mode = { shadow: false, visible: true, list: 'main' };
    drawCrowd(g, set, t, !!scene.crowd);

    // dancing wall shadow (a "twin" of the first character, invisible, only casts a shadow)
    const twin = !!scene.shadowTwin && placed[0] && set.wallZ !== undefined;
    if (twin) {
      const p = placed[0], L = look.sunDir;
      const shift = -(L[0] / L[2]) * (p.at.z - set.wallZ);            // how far the wall shadow slides sideways
      const want = p.at.x + (p.at.x > 0.6 ? -1.25 : 1.25);             // land it beside the character, inside the frame
      g.mode = { shadow: true, visible: false, list: 'twin' };
      drawCharacter(g, p.ch, { emote: 'dance', face: 'laugh' }, { x: want - shift, y: p.at.y, z: p.at.z, yaw: 0 }, t * 1.1 + 0.5, null);
      g.mode = { shadow: false, visible: true, list: 'main' };
    }
    const planes = set.planes.filter(pl => {
      if (pl.twin) return twin;
      if (pl.type === 'wallZ' && twin) return false;
      return true;
    });
    g.shadows(planes);
  }
}
