// 2D stick-figure renderer (flat layered scenery, black round-head figures with a rim light).
import { moveInfo } from './moves.js';
import { pose, poseOf, MOVE_SPEED, paceAt, isStride, defaultFace, clamp, ease, withSpeaker } from './anim.js';
import { hasActs, motionOf, framesAt, trailAt, impactsAt, shakeAt } from './motion.js';
import { powerState, recoloured, resolvePower, powerFrame } from './powers.js';
import { rng } from './sets3d.js';
import { drawCustomScenery, shade2 } from './scenery2d.js';
import { placeScenery } from './places.js';
import { ambientScenery } from './ambient.js';
import { propParts2d } from './props.js';
import { cartoonBody } from './cartoon2d.js';
import { blockyBody, stickBody } from './bodies2d.js';

const FLAT = new Set(['fly', 'lie', 'fall']);
const PAL = {
  day: { top: '#8fb8e3', bot: '#e8f1f4', far: '#b6c6d8', mid: '#9db0c6', near: '#8497b0', ground: '#c8c3b6', road: '#6c7079', grass: '#86b872', ink: '#14141a', rim: 'rgba(255,236,200,0.55)', warm: '#f6d79a', glass: '#7fa6cf', wall: '#e9dcc4' },
  sunset: { top: '#d79a7b', bot: '#f8dfb8', far: '#c9a28f', mid: '#a98578', near: '#8d6f6c', ground: '#caa57d', road: '#7a6a68', grass: '#9fa86a', ink: '#17121a', rim: 'rgba(255,200,140,0.75)', warm: '#ffd27a', glass: '#b98d7c', wall: '#e8c9a3' },
  night: { top: '#0b1030', bot: '#2d386a', far: '#1e2650', mid: '#171d42', near: '#11163a', ground: '#252c52', road: '#1b2040', grass: '#1f3a4a', ink: '#05060c', rim: 'rgba(150,180,255,0.6)', warm: '#ffe08a', glass: '#223062', wall: '#2a3258' },
};
const PALC = {
  day: { top: '#5cb4f7', bot: '#dff3ff', far: '#a9bff0', mid: '#8ea8dc', near: '#7590c9', ground: '#e3d6b8', road: '#6d7280', grass: '#6cc15a', ink: '#1b1b26', rim: 'rgba(255,255,255,0.5)', warm: '#ffd36b', glass: '#8ec9ff', wall: '#f5e6c8' },
  sunset: { top: '#ee9460', bot: '#f9e28e', far: '#c0809e', mid: '#a86a92', near: '#8a5380', ground: '#e6cb9c', road: '#80697a', grass: '#5fa84a', ink: '#1b1420', rim: 'rgba(255,200,140,0.75)', warm: '#ffe08a', glass: '#e3a68e', wall: '#f3d3a8' },
  night: { top: '#141a46', bot: '#3c4b8c', far: '#2c3672', mid: '#242e62', near: '#1c2554', ground: '#2f3868', road: '#262c56', grass: '#2a6a50', ink: '#05060c', rim: 'rgba(150,180,255,0.6)', warm: '#ffe08a', glass: '#243468', wall: '#2c3560' },
};
// stick-figure worlds: pale paper, a dark neon night, warm marker paper (the scenery is also washed toward one colour, see wash())
const PALS = [
  { top: '#fbfaf4', bot: '#f1ede0', far: '#e3dfd1', mid: '#d7d3c4', near: '#c9c5b6', ground: '#ebe7da', road: '#d2cec0', grass: '#e0e4d1', ink: '#2a2a30', rim: 'rgba(0,0,0,0)', warm: '#f3ead0', glass: '#e2e7ea', wall: '#efebdf' },
  { top: '#04051a', bot: '#141a4a', far: '#1a2058', mid: '#141a48', near: '#0f143a', ground: '#12163c', road: '#0c1030', grass: '#101c40', ink: '#05060c', rim: 'rgba(0,0,0,0)', warm: '#8fa0ff', glass: '#1a2258', wall: '#161c4a' },
  { top: '#fff1c2', bot: '#ffe5a6', far: '#f0d9a2', mid: '#e6cc94', near: '#d9bd84', ground: '#f4e2b0', road: '#e0cc9a', grass: '#e8dc9c', ink: '#3a2e1a', rim: 'rgba(0,0,0,0)', warm: '#ffe08a', glass: '#f0e2b6', wall: '#f8eabc' },
];
const SLOT = { center: [0, 0, 1], left: [-1.25, 0, 1], right: [1.25, 0, 1], 'back-left': [-2.3, 1, 0.8], 'back-right': [2.3, 1, 0.8] };
const SHOT = { wide: { z: 0.8, gy: 0.76 }, medium: { z: 1.4, gy: 0.82 }, closeup: { z: 2.4, gy: 0.93 }, low: { z: 1.4, gy: 0.92 }, high: { z: 1.1, gy: 0.7 }, extreme: { z: 3.7, gy: 1.06 }, drone: { z: 0.66, gy: 0.62 } };
const SHOTC = { ...SHOT, closeup: { z: 1.7, gy: 0.9 }, extreme: { z: 2.45, gy: 1.0 }, medium: { z: 1.3, gy: 0.84 } };
const DEFAULT_CHAR = { id: 'x', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#2fa39a', pants: '#2a3350', accessory: 'none', shirtText: '' };
const DIRV = { toward: 0, away: 0, right: 1, left: -1 };

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function circle(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function poly2(ctx, pts, fill) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function cap(ctx, x1, y1, x2, y2, w, color) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.stroke(); }

export class Renderer2D {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.speaking = null; }   // speaking: who is heard right now (see withSpeaker)
  resize(w, h) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } }

  render(scene, cast, t, dur, style) {
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    const fixedLook = !!(style && style.look && style.look !== 'auto') && !(scene.scenery && scene.scenery.ground && scene.scenery.ground.kind === 'none');
    const sc = scene.scenery || placeScenery(scene.setting || 'street', fixedLook ? style.look : (scene.time || 'day'));   // ready-made places (beach, kitchen...) are scenery descriptions too
    const time = fixedLook ? style.look : (sc ? sc.light : (scene.time || 'day'));
    const kind = style && (style.char === 'cartoon' || style.char === 'blocky' || style.char === 'stick') ? style.char : null, skinI = style && style.skin | 0;
    const cartoon = kind === 'cartoon' || kind === 'blocky' || kind === 'stick';      // the brighter palette and framing the front-facing bodies share
    const pal = kind === 'stick' ? PALS[skinI] || PALS[0] : (cartoon ? PALC : PAL)[time] || PAL.day;
    const shot = (cartoon ? SHOTC : SHOT)[scene.shot] || (cartoon ? SHOTC : SHOT).medium;
    const u = clamp(t / Math.max(0.1, dur), 0, 1), e = ease(u);
    const pc = paceAt(scene.pace, t, dur), uf = pc.frac, ef = ease(uf);      // walking / running can speed up or slow down over the scene
    let zoom = shot.z, camX = 0, camY = 0;
    const list = (scene.chars || []).slice(0, 4);
    const n = list.length;
    const motion = hasActs(scene) ? motionOf(scene, dur) : null, frames = motion ? framesAt(motion, t) : null;   // scripted movement (acts): where everyone is, right now
    const placed = list.map((c, i) => {
      const ch = cast.get(c.id) || DEFAULT_CHAR;
      if (frames) {
        const S = frames[i], power = resolvePower(c.power, ch), tr = trailAt(motion, i, t, 0.6);
        return { ch, st: withSpeaker({ emote: S.emote, face: S.face, blend: S.blend }, c.id, this.speaking), x: S.x, tx: tr.x, dir: S.dir, scale: clamp(1 + S.z * 0.08, 0.6, 1.35), depth: -S.z / 2.4, alt: S.alt, z: S.z, clock: S.clock, ph: 0, mv: null, power, pk: power ? powerFrame(power) : 1, inside: c.inside || null };
      }
      const slot = SLOT[c.pos] || (n === 1 ? SLOT.center : [(i - (n - 1) / 2) * 2.4, 0, 1]);
      const emote = c.emote || 'idle';
      let x = slot[0];
      let dir = n > 1 ? (slot[0] <= 0 ? 1 : -1) : 1;
      const mv = (emote === 'walk' || emote === 'run') && c.move && c.move !== 'none' ? c.move : null;
      let scale = slot[2], depth = slot[1];
      if (mv) {
        const L = Math.min(MOVE_SPEED[emote] * dur * pc.mean, 4.5);
        if (mv === 'left' || mv === 'right') { dir = DIRV[mv]; x = slot[0] + DIRV[mv] * (uf - 1) * Math.min(L, 3.2); }
        else if (mv === 'toward') { scale *= 0.55 + 0.45 * ef; depth = 1 - ef; dir = 1; }
        else { scale *= 1.35 - 0.35 * ef; dir = 1; }
      }
      const power = resolvePower(c.power, ch);
      return { ch, st: withSpeaker({ emote, face: c.face || defaultFace(emote) }, c.id, this.speaking), x, dir, scale, depth, ph: i * 1.7, mv, power, pk: power ? powerFrame(power) : 1, inside: c.inside || null };
    });
    const cxOf = (p) => (p.tx !== undefined ? p.tx : p.x);        // scripted movement: the camera follows where they have been, so it glides
    let cx = placed.length ? placed.reduce((a, p) => a + cxOf(p), 0) / placed.length : 0;
    const focus = (this.speaking && placed.find((p) => p.ch.id === this.speaking)) || placed[0];      // a close-up is on whoever is speaking
    if ((scene.shot === 'closeup' || scene.shot === 'extreme') && focus) cx = cxOf(focus);
    const half = placed.reduce((m, p) => Math.max(m, Math.abs(p.x - cx) + (frames ? (p.scale || 1) * (FLAT.has(p.st.emote) ? 2.15 : moveInfo(p.st.emote) ? 1.6 : 1.1) - 1.0 : 0)), 0) + 1.0;   // flyers and bodies on the floor are wider than they are tall
    const unit = (W / 3.6);
    // AI-designed bodies can be tall, wide or big-headed: frame the biggest one like a normal-sized character
    const fit = !placed.length ? 0.65 : clamp(placed.reduce((m, p) => { const D = p.ch.design; return Math.max(m, (D ? Math.max(D.height, D.height * D.build, D.height * D.headSize * 0.9) : 1) * (p.pk || 1)); }, 0.01) || 1, 0.42, 4.2);
    zoom = Math.min(zoom / fit, (W / 2 / (half * fit * unit)) * 0.95);
    if (frames) {   // flyers: keep the highest one on the screen
      const top = placed.reduce((m, p) => Math.max(m, (p.alt + 1.9 * fit) * p.scale), 0);
      if (scene.shot !== 'closeup' && scene.shot !== 'extreme') zoom = Math.min(zoom, (H * shot.gy - H * 0.16) / (top * unit));
    }
    if (scene.camera === 'push') zoom *= 0.9 + 0.2 * e; else if (scene.camera === 'pull') zoom *= 1.1 - 0.2 * e;
    if (scene.camera === 'pan') cx += (e - 0.5) * 2.2;
    camX = cx;
    const ppu = unit * zoom * 1.0;
    let gy = H * shot.gy + (scene.shot === 'closeup' || scene.shot === 'extreme' ? ppu * 0.2 : 0);
    const shake = motion ? shakeAt(motion, t) : 0;                  // blows shake the camera
    if (shake > 0) { camX += (Math.sin(t * 97) + Math.sin(t * 61.3)) * 0.04 * shake; gy += (Math.sin(t * 83 + 1) + Math.sin(t * 47.7)) * ppu * 0.035 * shake; }
    const cam = { W, H, ppu, gy, x: camX, t, pal, time, cartoon, kind, skinI };

    if (sc) drawCustomScenery(ctx, cam, sc, fixedLook);
    else {
      this.sky(ctx, cam); const set0 = scene.setting || 'street';
      const am = ambientScenery(set0, time, '2d', 'sky'); if (am) drawCustomScenery(ctx, cam, am, false, true);
      this.scenery(ctx, cam, set0);
      const pe = ambientScenery(set0, time, '2d', 'people'); if (pe) drawCustomScenery(ctx, cam, pe, false, true);   // background people go on top of the ground
    }
    this.impacts = motion ? impactsAt(motion, t).map((im) => { const sc2 = clamp(1 + im.z * 0.08, 0.6, 1.35), gyy = gy - (-im.z / 2.4) * ppu * 0.1; return { sx: W / 2 + (im.x - camX) * ppu, sy: gyy - im.y * ppu * sc2, size: ppu * sc2, k: im.k, force: im.force, seed: im.seed }; }) : [];
    if (kind === 'stick') this.wash(ctx, W, H, skinI);
    if (scene.crowd) this.crowd(ctx, cam, scene.setting || 'street');
    // characters back-to-front
    placed.sort((a, b) => b.depth - a.depth);
    const props = scene.props || [];
    placed.forEach((p, i) => this.figure(ctx, cam, p, p.clock !== undefined ? p.clock : (isStride(p.st.emote) ? pc.phase : t) + p.ph, props[i] || null, scene, null, t));
    if (!sc && kind !== 'stick') this.foreground(ctx, cam, scene.setting || 'street');
    // soft vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, time === 'night' ? (cartoon ? 'rgba(0,0,10,0.28)' : 'rgba(0,0,10,0.35)') : (cartoon ? 'rgba(40,20,0,0.1)' : 'rgba(40,20,0,0.18)'));
    if (kind !== 'stick') { ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); }
    if (kind === 'blocky' && skinI === 1) this.pixelate(ctx, W, H, Math.max(3, Math.round(W / 190)));
  }

  /** washes the scenery toward one colour so stick figures stand out of a sketch-like world (the figures are drawn after this) */
  wash(ctx, W, H, skin) {
    ctx.save();
    ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = [0.9, 0.85, 0.8][skin] || 0.85; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = skin === 1 ? 'multiply' : 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = skin === 0 ? 'rgba(251,250,244,0.5)' : skin === 1 ? '#4350c0' : 'rgba(255,236,180,0.5)'; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /** the Voxel look: the whole picture is drawn again as big square pixels */
  pixelate(ctx, W, H, px) {
    const w = Math.ceil(W / px), h = Math.ceil(H / px);
    if (!this._px) this._px = document.createElement('canvas');
    const tmp = this._px; if (tmp.width !== w || tmp.height !== h) { tmp.width = w; tmp.height = h; }
    const tc = tmp.getContext('2d'); tc.imageSmoothingEnabled = true; tc.clearRect(0, 0, w, h); tc.drawImage(this.canvas, 0, 0, W, H, 0, 0, w, h);
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(tmp, 0, 0, w, h, 0, 0, W, H); ctx.restore();
  }

  sky(ctx, c) {
    const g = ctx.createLinearGradient(0, 0, 0, c.gy);
    g.addColorStop(0, c.pal.top); g.addColorStop(1, c.pal.bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, c.W, c.H);
    if (c.time === 'night') {
      const r = rng(5); ctx.fillStyle = 'rgba(255,255,240,0.8)';
      for (let i = 0; i < 70; i++) { const x = r() * c.W, y = r() * c.gy * 0.8, s = r() * 2.2 + 0.6; ctx.fillRect(x, y, s, s); }
      circle(ctx, c.W * 0.78, c.H * 0.14, c.W * 0.06, '#f3f0dc');
    } else if (c.time === 'sunset') {
      const sg = ctx.createRadialGradient(c.W * 0.7, c.gy - c.ppu * 0.3, 10, c.W * 0.7, c.gy - c.ppu * 0.3, c.W * 0.9);
      sg.addColorStop(0, 'rgba(255,230,160,0.9)'); sg.addColorStop(1, 'rgba(255,200,140,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, c.W, c.H);
    }
  }

  band(ctx, c, speed, tile, base, hMin, hMax, seed, color, windows) {
    const r = rng(seed), p = c.ppu;
    const off = -c.x * p * speed;
    const first = Math.floor((-off - c.W / 2) / (tile * p)) - 1, last = Math.ceil((-off + c.W / 2) / (tile * p)) + 1;
    for (let i = first; i <= last; i++) {
      const rg = rng(seed * 997 + i * 31); const h = (hMin + rg() * (hMax - hMin)) * p, w = tile * p * (0.9 + rg() * 0.2);
      const x = c.W / 2 + off + i * tile * p - w / 2;
      ctx.fillStyle = color; ctx.fillRect(x, base - h, w + 1, h + 2);
      if (windows) {
        const lit = c.time === 'night';
        const cols = Math.max(2, Math.floor(w / (p * 0.35))), rows = Math.max(2, Math.floor(h / (p * 0.5)));
        for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) {
          const on = lit && rg() > 0.5; ctx.fillStyle = on ? c.pal.warm : (lit ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.18)');
          ctx.fillRect(x + (a + 0.25) * (w / cols), base - h + (b + 0.3) * (h / rows), w / cols * 0.5, h / rows * 0.4);
        }
      }
    }
    return r;
  }

  scenery(ctx, c, setting) {
    const { W, H, ppu: p, gy, pal } = c;
    const px = (wx, sp = 1) => W / 2 + (wx - c.x) * p * sp;
    const groundBand = (color, y0 = gy) => { ctx.fillStyle = color; ctx.fillRect(0, y0, W, H - y0); };
    switch (setting) {
      case 'court': {
        this.band(ctx, c, 0.15, 1.6, gy - p * 0.5, 1.5, 3.5, 3, pal.far, true);
        ctx.fillStyle = pal.mid; ctx.fillRect(0, gy - p * 1.1, W, p * 1.1);
        for (let i = -12; i < 12; i++) { const x = px(i * 0.32, 0.5); ctx.fillStyle = c.time === 'night' ? '#2a3260' : '#a8794f'; ctx.fillRect(x, gy - p * 1.15, p * 0.2, p * 1.15); }
        groundBand(c.time === 'night' ? '#223a8a' : '#3f6fcf');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, gy + p * 0.04, W, Math.max(2, p * 0.03));
        const hx = px(2.6); cap(ctx, hx + p * 0.5, gy, hx + p * 0.5, gy - p * 3.6, p * 0.1, '#40434d');
        ctx.fillStyle = '#f4f4f4'; ctx.fillRect(hx - p * 0.45, gy - p * 3.9, p * 1.0, p * 0.75); ctx.strokeStyle = '#e04e43'; ctx.lineWidth = p * 0.04; ctx.strokeRect(hx - p * 0.2, gy - p * 3.55, p * 0.5, p * 0.35);
        ctx.strokeStyle = '#f06a2a'; ctx.lineWidth = p * 0.06; ctx.beginPath(); ctx.ellipse(hx - p * 0.05, gy - p * 3.12, p * 0.38, p * 0.1, 0, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 'cafe': {
        ctx.fillStyle = pal.wall; ctx.fillRect(0, 0, W, gy);
        const sh = (wx) => px(wx);
        for (const wx of [-2.6, 2.6]) { ctx.fillStyle = '#f4ecd8'; ctx.fillRect(sh(wx) - p * 0.95, gy - p * 3.0, p * 1.9, p * 2.3); ctx.fillStyle = pal.glass; ctx.fillRect(sh(wx) - p * 0.85, gy - p * 2.9, p * 1.7, p * 2.1); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(sh(wx) - p * 0.85, gy - p * 2.9, p * 0.5, p * 2.1); }
        const ax = sh(0) - p * 4.5;
        for (let i = 0; i < 18; i++) { ctx.fillStyle = i % 2 ? '#f4f1e8' : '#2f6b4c'; ctx.beginPath(); ctx.moveTo(ax + i * p * 0.5, gy - p * 3.4); ctx.lineTo(ax + (i + 1) * p * 0.5, gy - p * 3.4); ctx.lineTo(ax + (i + 1) * p * 0.5 + p * 0.1, gy - p * 3.0); ctx.lineTo(ax + i * p * 0.5 + p * 0.1, gy - p * 3.0); ctx.fill(); }
        ctx.fillStyle = '#244a3a'; rr(ctx, sh(0) - p * 1.2, gy - p * 4.4, p * 2.4, p * 0.8, p * 0.08); ctx.fill();
        ctx.fillStyle = '#f3e6c4'; ctx.font = `${Math.round(p * 0.55)}px "Archivo Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CAFÉ', sh(0), gy - p * 4.0);
        groundBand(pal.ground);
        ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 2;
        for (let i = -20; i < 20; i++) { const x = px(i * 0.9); ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + (x - W / 2) * 0.5, H); ctx.stroke(); }
        break;
      }
      case 'park': {
        for (const [wx, w, h, col] of [[-3, 7, 1.7, pal.far], [3.5, 8, 2.2, pal.mid], [-9, 9, 2.0, pal.mid], [10, 9, 1.6, pal.far]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(px(wx, 0.3), gy, w * p / 2, h * p, 0, Math.PI, 0); ctx.fill(); }
        const r = rng(4);
        for (let i = -8; i < 8; i++) { const x = px(i * 2.2 + r(), 0.7), s = 0.8 + r() * 0.8; ctx.fillStyle = '#6b4a2c'; ctx.fillRect(x - p * 0.1 * s, gy - p * 1.3 * s, p * 0.2 * s, p * 1.3 * s); circle(ctx, x, gy - p * 1.9 * s, p * 0.9 * s, i % 2 ? '#4f9a58' : '#5aa860'); }
        groundBand(pal.grass);
        ctx.fillStyle = 'rgba(235,220,170,0.9)'; ctx.beginPath(); ctx.moveTo(W * 0.3, gy + p * 0.1); ctx.lineTo(W * 0.7, gy + p * 0.1); ctx.lineTo(W * 0.95, H); ctx.lineTo(W * 0.05, H); ctx.fill();
        const bx = px(-3.4, 0.9); ctx.fillStyle = '#8a5a3c'; ctx.fillRect(bx, gy - p * 0.55, p * 1.6, p * 0.1); ctx.fillRect(bx, gy - p * 0.95, p * 1.6, p * 0.3); ctx.fillRect(bx + p * 0.1, gy - p * 0.45, p * 0.1, p * 0.45); ctx.fillRect(bx + p * 1.4, gy - p * 0.45, p * 0.1, p * 0.45);
        break;
      }
      case 'desert': {
        circle(ctx, px(4, 0.1), gy - p * 3.2, p * 0.9, c.time === 'night' ? '#e8e4d0' : '#fff2cc');
        for (const [wx, w, h, col, sp] of [[-6, 4, 2.4, pal.far, 0.2], [0, 6, 3.2, pal.mid, 0.25], [8, 5, 2.6, pal.far, 0.2], [-14, 6, 3, pal.mid, 0.25], [15, 6, 3.4, pal.mid, 0.25]]) {
          const x = px(wx, sp); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w * p / 2, gy - p * 0.2); ctx.lineTo(x - w * p * 0.34, gy - h * p); ctx.lineTo(x + w * p * 0.34, gy - h * p); ctx.lineTo(x + w * p / 2, gy - p * 0.2); ctx.fill();
        }
        groundBand(pal.ground);
        ctx.fillStyle = pal.near; ctx.fillRect(0, gy + p * 0.05, W, p * 0.06);
        for (let i = -30; i < 30; i++) { const x = px(i * 0.5); ctx.fillStyle = '#6b4a2c'; ctx.fillRect(x - p * 0.06, gy + p * 0.12, p * 0.12, p * 0.18); }
        cap(ctx, 0, gy + p * 0.16, W, gy + p * 0.16, p * 0.05, '#8a8f99');
        const r = rng(8);
        for (let i = -8; i < 8; i++) { const x = px(i * 2.5 + r(), 0.8), h = 0.8 + r() * 0.7; cap(ctx, x, gy - p * 0.2, x, gy - p * (0.2 + h), p * 0.16, '#4f8f4a'); cap(ctx, x - p * 0.25, gy - p * (0.2 + h * 0.5), x - p * 0.25, gy - p * (0.2 + h * 0.8), p * 0.1, '#4f8f4a'); cap(ctx, x - p * 0.25, gy - p * (0.2 + h * 0.5), x, gy - p * (0.2 + h * 0.5), p * 0.1, '#4f8f4a'); }
        break;
      }
      case 'room': {
        ctx.fillStyle = pal.wall; ctx.fillRect(0, 0, W, gy);
        ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.fillRect(0, gy - p * 0.6, W, p * 0.6);
        const wx = px(2.2); ctx.fillStyle = '#f4f1ea'; ctx.fillRect(wx - p * 1.0, gy - p * 3.6, p * 2.0, p * 2.2);
        const sg = ctx.createLinearGradient(0, gy - p * 3.5, 0, gy - p * 1.5); sg.addColorStop(0, pal.top); sg.addColorStop(1, pal.bot); ctx.fillStyle = sg; ctx.fillRect(wx - p * 0.9, gy - p * 3.5, p * 1.8, p * 2.0);
        ctx.fillStyle = '#f4f1ea'; ctx.fillRect(wx - p * 0.04, gy - p * 3.5, p * 0.08, p * 2.0);
        for (const [fx, fy, fw, fh, col] of [[-3.2, 3.2, 0.9, 1.2, '#e0786b'], [-2.0, 3.0, 0.7, 0.9, '#6b8fb8']]) { ctx.fillStyle = '#7a4b2e'; ctx.fillRect(px(fx) - p * fw / 2, gy - p * fy, p * fw, p * fh); ctx.fillStyle = col; ctx.fillRect(px(fx) - p * fw / 2 + p * 0.06, gy - p * fy + p * 0.06, p * fw - p * 0.12, p * fh - p * 0.12); }
        groundBand('#9a6a42');
        const sx = px(-3.4); ctx.fillStyle = '#4f7d9e'; rr(ctx, sx - p * 1.5, gy - p * 1.15, p * 3, p * 1.1, p * 0.15); ctx.fill(); ctx.fillStyle = '#43708f'; rr(ctx, sx - p * 1.5, gy - p * 1.7, p * 3, p * 0.7, p * 0.15); ctx.fill();
        break;
      }
      default: { // street / city
        const city = setting === 'city';
        this.band(ctx, c, 0.15, 1.3, gy - p * 0.55, 2, city ? 7 : 4, 11, pal.far, true);
        this.band(ctx, c, 0.4, city ? 2.6 : 2.2, gy - p * 0.3, 1.8, city ? 5.5 : 2.8, 17, pal.mid, true);
        const r = rng(5);
        if (!city) for (let i = -10; i < 10; i++) { const x = px(i * 2.4 + r(), 0.65), s = 0.7 + r() * 0.5; ctx.fillStyle = '#5b4630'; ctx.fillRect(x - p * 0.07 * s, gy - p * 1.0 * s - p * 0.3, p * 0.14 * s, p * 1.0 * s); circle(ctx, x, gy - p * 1.4 * s - p * 0.3, p * 0.55 * s, c.time === 'night' ? '#1d4a4a' : '#6aa66a'); }
        groundBand(pal.ground, gy - p * 0.3);
        ctx.fillStyle = pal.road; ctx.fillRect(0, gy + p * 0.05, W, H - gy);
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; const off = (-c.x * p) % (p * 1.6);
        for (let x = -p * 1.6 + off; x < W + p * 1.6; x += p * 1.6) ctx.fillRect(x, gy + (H - gy) * 0.55, p * 0.9, Math.max(3, p * 0.06));
        for (let i = -6; i < 7; i++) { const x = px(i * 3.6, 0.9); cap(ctx, x, gy + p * 0.05, x, gy - p * 2.6, p * 0.07, '#3b3d46'); circle(ctx, x, gy - p * 2.65, p * 0.14, c.time === 'night' ? pal.warm : '#e9e6dc'); }
      }
    }
  }

  crowd(ctx, c, setting) {
    const r = rng(13), p = c.ppu;
    for (let i = 0; i < 26; i++) {
      const x = c.W / 2 + ((r() * 12 - 6) - c.x * 0.6) * p, by = c.gy - p * 0.25 + (r() - 0.5) * p * 0.15, s = 0.5 + r() * 0.2;
      const bob = Math.abs(Math.sin(c.t * 6 + i)) * p * 0.12;
      ctx.fillStyle = c.pal.near; rr(ctx, x - p * 0.16 * s * 2, by - p * 0.7 * s * 2 - bob, p * 0.32 * s * 2, p * 0.7 * s * 2, p * 0.1); ctx.fill();
      circle(ctx, x, by - p * 0.85 * s * 2 - bob, p * 0.18 * s * 2, c.pal.ink);
      cap(ctx, x - p * 0.14, by - p * 0.6 * s * 2 - bob, x - p * 0.3, by - p * 1.0 * s * 2 - bob, p * 0.07, c.pal.near); cap(ctx, x + p * 0.14, by - p * 0.6 * s * 2 - bob, x + p * 0.3, by - p * 1.0 * s * 2 - bob, p * 0.07, c.pal.near);
    }
  }

  foreground(ctx, c, setting) {
    if (setting === 'park' || setting === 'street') {
      const g = ctx.createLinearGradient(0, c.H * 0.93, 0, c.H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = g; ctx.fillRect(0, c.H * 0.93, c.W, c.H * 0.07);
    }
  }

  // AI-designed extras (horns, wings, tails, swords...). Drawn in a frame whose origin is the anchor point.
  parts2d(ctx, D, anchor, ox, oy, u, dir, pass, k = 1, rot = 0) {
    for (const q of D.parts) {
      if (q.on !== anchor) continue;
      const fx = q.a !== undefined;                                    // a superpower piece (powers.js): see-through, no outline
      const ground = fx && (q.shape === 'flat' || q.shape === 'fring');
      const back = ground || q.pos[2] < -0.05;
      if ((pass === 'back') !== back) continue;
      const w = (ground || q.shape === 'ring' ? q.size[0] : Math.max(q.size[0], q.size[2] * 0.7)) * u * k, h = (ground ? q.size[2] * 0.22 : q.shape === 'ring' ? q.size[0] : q.size[1]) * u * k;
      let px = (q.pos[0] * 0.9 + dir * q.pos[2] * 0.6) * u * k, py = -q.pos[1] * u * k;
      if (fx && rot) { const cr = Math.cos(rot), sr = Math.sin(rot), nx = px * cr - py * sr; py = px * sr + py * cr; px = nx; }   // a power piece on a raised arm turns with the arm
      ctx.save(); ctx.translate(ox + px, oy + py);
      if (fx) ctx.globalAlpha = Math.max(0, Math.min(1, q.a));
      if (rot) ctx.rotate(rot);
      ctx.rotate(-q.rot[2] + dir * q.rot[0] * 0.8);
      if (q.glow) { ctx.shadowColor = q.color; ctx.shadowBlur = u * 0.35; }
      ctx.fillStyle = q.color; ctx.strokeStyle = fx ? q.color : 'rgba(0,0,0,0.3)'; ctx.lineWidth = Math.max(1, u * 0.02);
      ctx.beginPath();
      if (q.shape === 'ring' || q.shape === 'fring') { ctx.ellipse(0, 0, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2); ctx.lineWidth = Math.max(1.2, w * 0.035); ctx.stroke(); }
      else {
        if (q.shape === 'sph' || q.shape === 'flat') ctx.ellipse(0, 0, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2);
        else if (q.shape === 'cone' || q.shape === 'prism') { ctx.moveTo(-w / 2, h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(0, -h / 2); ctx.closePath(); }
        else if (q.shape === 'cyl') { if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.3); else ctx.rect(-w / 2, -h / 2, w, h); }
        else ctx.rect(-w / 2, -h / 2, w, h);
        ctx.fill(); ctx.shadowBlur = 0; if (!fx) ctx.stroke();
      }
      ctx.restore();
    }
  }

  // clothing on top of the torso (origin = hip, torso spans y -0.82u .. 0.04u)
  outfit2d(ctx, D, ch, u, dir, layer) {
    const sh = ch.shirt, ac = D.accent;
    if (layer === 'under') {
      if (D.outfit === 'dress') { ctx.beginPath(); ctx.moveTo(-0.3 * u, -0.12 * u); ctx.lineTo(0.3 * u, -0.12 * u); ctx.lineTo(0.55 * u, 0.44 * u); ctx.lineTo(-0.55 * u, 0.44 * u); ctx.closePath(); ctx.fillStyle = sh; ctx.fill(); }
      else if (D.outfit === 'robe') { ctx.beginPath(); ctx.moveTo(-0.32 * u, -0.1 * u); ctx.lineTo(0.32 * u, -0.1 * u); ctx.lineTo(0.58 * u, 0.74 * u); ctx.lineTo(-0.58 * u, 0.74 * u); ctx.closePath(); ctx.fillStyle = shade2(sh, 0.92); ctx.fill(); }
      return;
    }
    switch (D.outfit) {
      case 'hoodie': rr(ctx, -0.24 * u, -0.95 * u, 0.48 * u, 0.2 * u, 0.09 * u); ctx.fillStyle = shade2(sh, 0.8); ctx.fill(); rr(ctx, -0.22 * u, -0.34 * u, 0.44 * u, 0.2 * u, 0.04 * u); ctx.fillStyle = shade2(sh, 0.82); ctx.fill(); break;
      case 'dress': case 'robe': ctx.fillStyle = ac; ctx.fillRect(-0.3 * u, -0.3 * u, 0.6 * u, 0.09 * u); break;
      case 'suit': poly2(ctx, [[-0.11 * u, -0.82 * u], [0.11 * u, -0.82 * u], [0, -0.42 * u]], '#f4f4f4'); poly2(ctx, [[-0.035 * u, -0.78 * u], [0.035 * u, -0.78 * u], [0.05 * u, -0.42 * u], [0, -0.36 * u], [-0.05 * u, -0.42 * u]], ac); break;
      case 'armor': rr(ctx, -0.3 * u, -0.76 * u, 0.6 * u, 0.56 * u, 0.1 * u); ctx.fillStyle = '#9aa3b2'; ctx.fill(); circle(ctx, 0, -0.5 * u, 0.1 * u, ac); ctx.fillStyle = shade2('#9aa3b2', 0.85); ctx.fillRect(-0.3 * u, -0.2 * u, 0.6 * u, 0.1 * u); for (const sx of [-1, 1]) circle(ctx, sx * 0.3 * u, -0.78 * u, 0.15 * u, '#8892a3'); break;
      case 'overalls': rr(ctx, -0.2 * u, -0.52 * u, 0.4 * u, 0.5 * u, 0.04 * u); ctx.fillStyle = ch.pants; ctx.fill(); for (const sx of [-1, 1]) { ctx.fillStyle = ch.pants; ctx.fillRect(sx * 0.17 * u - 0.04 * u, -0.8 * u, 0.08 * u, 0.3 * u); circle(ctx, sx * 0.17 * u, -0.52 * u, 0.035 * u, ac); } break;
      default: break;
    }
  }

  /** ghost: { a, tint, dx, dz, dt } draws a see-through copy (afterimage, clone) with no power of its own;  rt: the real scene time (powers) */
  figure(ctx, c, p, t, prop, scene, ghost, rt) {
    const { st, dir } = p;
    const emote0 = st.emote;
    const PW = !ghost && p.power ? powerState(p.power, rt === undefined ? t : rt, emote0) : null, M = PW ? PW.mod : null;
    let ch = p.ch;
    if (ghost && ghost.tint) ch = recoloured(ch, { tint: ghost.tint }); else if (M && M.recolor) ch = recoloured(ch, M.recolor);
    const P = poseOf(st, t);
    if (M && M.pose) M.pose(P, PW.t, emote0);
    const D = ch.design || null;
    const u = c.ppu * p.scale;
    const gx = c.W / 2 + (p.x - c.x + (M ? M.dx : 0) + (ghost && !ghost.trail ? (ghost.dx || 0) : 0) + (ghost && ghost.dz ? ghost.dz * dir * 0.6 : 0)) * c.ppu, gyy = c.gy - p.depth * c.ppu * 0.1;
    const ink = c.pal.ink, rim = c.pal.rim, shirt = ch.shirt, pants = ch.pants;
    const a = (A, k) => (A.sw + A.sp * 0.95) * 1;           // planar arm/leg angle from straight down (forward positive)
    if (M && M.copies) for (const cp of M.copies) this.figure(ctx, c, p, t + (cp.dt || 0), prop, scene, cp, rt);
    const Y = (P.y + (M ? M.lift : 0) + (p.alt || 0)) * u;
    const kh = D ? D.height : 1, kw = D ? D.height * D.build : 1;
    const covered = !!D && (D.outfit === 'dress' || D.outfit === 'robe'), shorts = !!D && D.bottoms === 'shorts' && !covered;
    const shoeCol = (D && D.shoes) || '#f2f2f2';
    // ground shadow
    const msx = M ? M.sx : 1, msy = M ? M.sy : 1;
    if (!ghost) { const hi = 1 / (1 + (p.alt || 0) * 0.35); ctx.fillStyle = `rgba(0,0,0,${0.18 * hi})`; ctx.beginPath(); ctx.ellipse(gx, gyy + u * 0.02, u * 0.55 * kw * msx * (0.6 + 0.4 * hi), u * 0.09 * msx * (0.6 + 0.4 * hi), 0, 0, Math.PI * 2); ctx.fill(); }
    if (PW) this.parts2d(ctx, { parts: PW.parts }, 'root', gx, gyy, u, dir, 'back');
    ctx.save();
    if (ghost) ctx.globalAlpha = ghost.a; else if (M && M.alpha < 0.995) ctx.globalAlpha = Math.max(0.04, M.alpha);
    ctx.translate(gx + (P.fz || 0) * dir * u, gyy - Y);       // fz: a flip turns about the middle of the body, so the body is shifted along the way it faces
    if (P.pitch) ctx.rotate(P.pitch * dir);
    if (D || M) ctx.scale((D ? kw : 1) * msx, (D ? kh : 1) * msy);
    const hasParts = !!D && D.parts.length > 0, PD = PW ? { parts: PW.parts } : null;
    const body = (stroke, extra) => {
      const hipY = -u * 0.8, shY = -u * 1.6;
      // legs
      for (const [A, s] of [[P.lR, 1], [P.lL, -1]]) {
        if (M && M.hideLegs) break;
        const ang = A.sw * dir + s * A.sp * 0.4;
        const ex = Math.sin(ang) * u * 0.8, ey = Math.cos(ang) * u * 0.8;
        const w = u * (stroke ? 0.2 : 0.17), x0 = s * u * 0.08;
        if (stroke) cap(ctx, x0, hipY, x0 + ex, hipY + ey, w, rim);
        else if (covered) cap(ctx, x0, hipY, x0 + ex, hipY + ey, w, ch.skin);
        else if (shorts) { cap(ctx, x0, hipY, x0 + ex * 0.4, hipY + ey * 0.4, w, pants); cap(ctx, x0 + ex * 0.4, hipY + ey * 0.4, x0 + ex, hipY + ey, w * 0.88, ch.skin); }
        else cap(ctx, x0, hipY, x0 + ex, hipY + ey, w, pants);
        if (!stroke) { ctx.save(); ctx.translate(x0 + ex, hipY + ey); circle(ctx, dir * u * 0.07, -u * 0.02, u * 0.1, shoeCol); ctx.restore(); }
      }
      // torso
      ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.lean * dir + P.roll);
      if (!stroke && D) this.outfit2d(ctx, D, ch, u, dir, 'under');
      if (!stroke && hasParts) { this.parts2d(ctx, D, 'hips', 0, 0, u, dir, 'back'); this.parts2d(ctx, D, 'torso', 0, -0.39 * u, u, dir, 'back'); }
      if (!stroke && PD) { this.parts2d(ctx, PD, 'hips', 0, 0, u, dir, 'back'); this.parts2d(ctx, PD, 'torso', 0, -0.39 * u, u, dir, 'back'); }
      if (stroke) { rr(ctx, -u * 0.33, -u * 0.86, u * 0.66, u * 0.92, u * 0.18); ctx.lineWidth = u * 0.06; ctx.strokeStyle = rim; ctx.stroke(); }
      else {
        rr(ctx, -u * 0.3, -u * 0.82, u * 0.6, u * 0.86, u * 0.16); ctx.fillStyle = shirt; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-u * 0.3, -u * 0.46, u * 0.6, u * 0.07);
        if (D) this.outfit2d(ctx, D, ch, u, dir, 'over');
        if (ch.shirtText && !(D && (D.outfit === 'armor' || D.outfit === 'suit' || D.outfit === 'overalls'))) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = `${Math.round(u * 0.17)}px "Archivo Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(ch.shirtText).slice(0, 5).toUpperCase(), 0, -u * 0.64); }
        if (hasParts) { this.parts2d(ctx, D, 'hips', 0, 0, u, dir, 'front'); this.parts2d(ctx, D, 'torso', 0, -0.39 * u, u, dir, 'front'); }
        if (PD) { this.parts2d(ctx, PD, 'hips', 0, 0, u, dir, 'front'); this.parts2d(ctx, PD, 'torso', 0, -0.39 * u, u, dir, 'front'); }
      }
      // arms (from shoulders)
      for (const [A, s] of [[P.aR, 1], [P.aL, -1]]) {
        const ang = a(A) * dir;
        const sx = s * u * 0.02, sy = -u * 0.72;
        const ex = Math.sin(ang) * u * 0.78, ey = Math.cos(ang) * u * 0.78;
        cap(ctx, sx, sy, sx + ex, sy + ey, u * (stroke ? 0.19 : 0.16), stroke ? rim : shirt);
        if (!stroke) {
          circle(ctx, sx + ex, sy + ey, u * 0.09, ink);
          if (prop && s === 1) { const pp = propParts2d(prop); if (pp) { const PD = { parts: pp }; this.parts2d(ctx, PD, 'handR', sx + ex, sy + ey, u, dir, 'back', 1, -ang); this.parts2d(ctx, PD, 'handR', sx + ex, sy + ey, u, dir, 'front', 1, -ang); } else if (typeof prop === 'string') this.prop(ctx, prop, sx + ex, sy + ey, u, dir, st.emote, t); }
          if (hasParts) { const an = s > 0 ? 'handR' : 'handL'; this.parts2d(ctx, D, an, sx + ex, sy + ey, u, dir, 'back', 1, -ang); this.parts2d(ctx, D, an, sx + ex, sy + ey, u, dir, 'front', 1, -ang); }
          if (PD) { const an = s > 0 ? 'handR' : 'handL'; this.parts2d(ctx, PD, an, sx + ex, sy + ey, u, dir, 'back', 1, -ang); this.parts2d(ctx, PD, an, sx + ex, sy + ey, u, dir, 'front', 1, -ang); }
        }
      }
      // head
      ctx.save(); ctx.translate(0, -u * 0.98); ctx.rotate(P.hx * dir * 0.6);
      const hs = D ? D.headSize : 1, hr = u * 0.36 * hs;
      if (stroke) { ctx.beginPath(); ctx.arc(0, -hr, hr + u * 0.03, 0, Math.PI * 2); ctx.lineWidth = u * 0.05; ctx.strokeStyle = rim; ctx.stroke(); }
      else {
        if (hasParts) this.parts2d(ctx, D, 'head', 0, -hr, u, dir, 'back', hs);
        if (PD) this.parts2d(ctx, PD, 'head', 0, -hr, u, dir, 'back', hs);
        circle(ctx, 0, -hr, hr, ink);
        this.face(ctx, st.face, u, dir, hr, t, ch);
        this.hair(ctx, ch, u, dir, hr);
        if (hasParts) this.parts2d(ctx, D, 'head', 0, -hr, u, dir, 'front', hs);
        if (PD) this.parts2d(ctx, PD, 'head', 0, -hr, u, dir, 'front', hs);
      }
      ctx.restore(); ctx.restore();
    };
    // rim pass, then fill pass (gives the glowing outline look)
    if (c.kind) { if (!(M && M.hide)) (c.kind === 'blocky' ? blockyBody : c.kind === 'stick' ? stickBody : cartoonBody)(this, ctx, { ch, P, D, u, dir, t, PW, PD, prop, st, scene, inside: p.inside, talk: emote0 === 'talk', covered, shorts, shoeCol, hasParts, hideLegs: !!(M && M.hideLegs) }, c.skinI); }
    else if (!(M && M.hide)) { body(true); body(false); }
    ctx.restore();
    if (PW) this.parts2d(ctx, PD, 'root', gx, gyy, u, dir, 'front');
    if (st.emote === 'dribble' && prop === 'ball') {
      const d = t * 7, by = gyy - u * (0.16 + Math.abs(Math.sin(d + 0.6)) * 0.75);
      this.ball(ctx, gx + dir * u * 0.55, by, u * 0.17);
    }
    if (st.emote === 'sit') { ctx.fillStyle = '#8a5a3c'; ctx.fillRect(gx - u * 0.8, gyy - u * 0.36 + u * 0.0, u * 1.6, u * 0.07); ctx.fillRect(gx - u * 0.7, gyy - u * 0.3, u * 0.08, u * 0.3); ctx.fillRect(gx + u * 0.62, gyy - u * 0.3, u * 0.08, u * 0.3); }
  }

  face(ctx, f, u, dir, hr, t, ch) {
    const ex = dir * hr * 0.42, ey = -hr * 1.02, w = '#f4f0e6', blink = (t + (ch.id || 'a').charCodeAt(0) * 0.3) % 3.8 < 0.12;
    ctx.lineCap = 'round'; ctx.strokeStyle = w; ctx.fillStyle = w;
    const eye = (x, y, r) => { if (blink) cap(ctx, x - r, y, x + r, y, u * 0.03, w); else circle(ctx, x, y, r, w); };
    if (f === 'laugh') { for (const o of [-0.0, 0.34]) cap(ctx, ex - dir * hr * (0.1 - o) - hr * 0.1, ey, ex - dir * hr * (0.1 - o) + hr * 0.1, ey - hr * 0.1, u * 0.035, w); ctx.beginPath(); ctx.arc(ex + dir * hr * 0.1, ey + hr * 0.4, hr * 0.22, 0, Math.PI); ctx.fill(); return; }
    const r = f === 'shock' ? u * 0.065 : u * 0.045;
    eye(ex, ey, r); eye(ex + dir * hr * 0.5, ey, r);
    const mx = ex + dir * hr * 0.28, my = ey + hr * 0.5;
    if (f === 'shock') { ctx.beginPath(); ctx.arc(mx, my + hr * 0.05, hr * 0.12, 0, Math.PI * 2); ctx.lineWidth = u * 0.03; ctx.stroke(); }
    else if (f === 'smile') { ctx.beginPath(); ctx.arc(mx, my - hr * 0.08, hr * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = u * 0.03; ctx.stroke(); }
    else if (f === 'sad') { ctx.beginPath(); ctx.arc(mx, my + hr * 0.2, hr * 0.18, 1.15 * Math.PI, 1.85 * Math.PI); ctx.lineWidth = u * 0.03; ctx.stroke(); cap(ctx, ex - hr * 0.1, ey - hr * 0.18, ex + hr * 0.1, ey - hr * 0.1, u * 0.03, w); }
    else if (f === 'angry') { cap(ctx, ex - hr * 0.12, ey - hr * 0.1, ex + hr * 0.1, ey - hr * 0.2, u * 0.035, w); cap(ctx, ex + dir * hr * 0.5 - hr * 0.1, ey - hr * 0.2, ex + dir * hr * 0.5 + hr * 0.12, ey - hr * 0.1, u * 0.035, w); cap(ctx, mx - hr * 0.12, my, mx + hr * 0.12, my, u * 0.03, w); }
    else cap(ctx, mx - hr * 0.13, my, mx + hr * 0.13, my, u * 0.03, w);
  }

  hair(ctx, ch, u, dir, hr) {
    const hc = ch.hair || '#4a2f1b', acc = ch.accessory;
    if (acc === 'beanie') { ctx.fillStyle = ch.shirt; ctx.beginPath(); ctx.arc(0, -hr * 1.05, hr * 1.02, Math.PI, 0); ctx.fill(); ctx.fillRect(-hr * 1.04, -hr * 1.1, hr * 2.08, hr * 0.22); circle(ctx, 0, -hr * 2.05, hr * 0.17, '#f2f2f2'); }
    else if (acc === 'cap') { ctx.fillStyle = ch.shirt; ctx.beginPath(); ctx.arc(0, -hr * 1.05, hr * 1.02, Math.PI, 0); ctx.fill(); ctx.fillRect(dir > 0 ? 0 : -hr * 1.1, -hr * 1.12, hr * 1.1, hr * 0.14); }
    else if (ch.hairStyle !== 'bald') {
      ctx.fillStyle = hc;
      if (ch.hairStyle === 'spiky') { for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * hr * 0.3 - hr * 0.16, -hr * 1.75); ctx.lineTo(i * hr * 0.3, -hr * 2.35 + Math.abs(i) * hr * 0.1); ctx.lineTo(i * hr * 0.3 + hr * 0.16, -hr * 1.75); ctx.fill(); } }
      else if (ch.hairStyle === 'long') { rr(ctx, -dir * hr * 1.0 - hr * 0.35, -hr * 1.75, hr * 0.7, hr * 1.6, hr * 0.3); ctx.fill(); ctx.beginPath(); ctx.arc(0, -hr * 1.05, hr * 1.04, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(-hr * 0.3, -hr * 1.95); ctx.quadraticCurveTo(-dir * hr * 0.1, -hr * 2.45, dir * hr * 0.45, -hr * 1.95); ctx.fill(); }
    }
    if (acc === 'glasses') { ctx.strokeStyle = '#f4f0e6'; ctx.lineWidth = u * 0.025; const ex = dir * hr * 0.42; for (const o of [0, dir * hr * 0.5]) { ctx.beginPath(); ctx.arc(ex + o, -hr * 1.02, hr * 0.2, 0, Math.PI * 2); ctx.stroke(); } }
    if (acc === 'headphones') { ctx.strokeStyle = '#8fa0c8'; ctx.lineWidth = u * 0.06; ctx.beginPath(); ctx.arc(0, -hr, hr * 1.1, Math.PI, 0); ctx.stroke(); circle(ctx, -hr * 1.1, -hr, hr * 0.2, '#8fa0c8'); circle(ctx, hr * 1.1, -hr, hr * 0.2, '#8fa0c8'); }
  }

  ball(ctx, x, y, r) { circle(ctx, x, y, r, '#e8742a'); ctx.strokeStyle = '#3a1a08'; ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); }

  prop(ctx, kind, x, y, u, dir, emote, t) {
    ctx.save(); ctx.translate(x, y);
    if (kind === 'ball' && emote !== 'dribble') this.ball(ctx, dir * u * 0.1, u * 0.1, u * 0.17);
    else if (kind === 'book') { ctx.fillStyle = '#c0392b'; ctx.fillRect(-u * 0.14, -u * 0.04, u * 0.28, u * 0.34); ctx.fillStyle = '#f5efe0'; ctx.fillRect(-u * 0.1, -u * 0.02, u * 0.22, u * 0.3); }
    else if (kind === 'phone') { ctx.fillStyle = '#111'; rr(ctx, -u * 0.06, -u * 0.04, u * 0.13, u * 0.24, u * 0.02); ctx.fill(); ctx.fillStyle = '#8fd3ff'; ctx.fillRect(-u * 0.045, -u * 0.02, u * 0.1, u * 0.19); }
    else if (kind === 'box') { ctx.fillStyle = '#b98250'; ctx.fillRect(-u * 0.2, -u * 0.05, u * 0.4, u * 0.36); ctx.fillStyle = '#e7d3a6'; ctx.fillRect(-u * 0.04, -u * 0.05, u * 0.08, u * 0.36); }
    else if (kind === 'trophy') { ctx.fillStyle = '#f5c518'; ctx.beginPath(); ctx.moveTo(-u * 0.17, -u * 0.35); ctx.lineTo(u * 0.17, -u * 0.35); ctx.lineTo(u * 0.08, -u * 0.12); ctx.lineTo(-u * 0.08, -u * 0.12); ctx.fill(); ctx.fillRect(-u * 0.03, -u * 0.12, u * 0.06, u * 0.12); ctx.fillStyle = '#b8860b'; ctx.fillRect(-u * 0.1, -u * 0.02, u * 0.2, u * 0.05); }
    else if (kind === 'bag') { ctx.fillStyle = '#2f9e6e'; rr(ctx, -u * 0.15, 0, u * 0.3, u * 0.34, u * 0.04); ctx.fill(); }
    ctx.restore();
  }
}
