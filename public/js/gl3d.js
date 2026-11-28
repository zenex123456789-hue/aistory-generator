// Minimal flat-shaded low-poly WebGL renderer (no dependencies).
// Features: box/cylinder/cone/sphere/prism/torus primitives, hemisphere + sun lighting, fog,
// sky gradient, textured quads (signs, tiles, shirt decals) and planar projected shadows
// (onto the ground and onto a wall) so shadows can fall on walls like in the café reference video.

export function hex(c) {
  if (Array.isArray(c) || c instanceof Float32Array) return c;
  let h = String(c).replace('#', '');
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// ---------- matrix helpers (column-major) ----------
export function mat4() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
export function mul(a, b, o = new Float32Array(16)) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
export function perspective(fovy, aspect, n, f) {
  const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
  o[0] = t / aspect; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f);
  return o;
}
export function lookAt(e, t, up = [0, 1, 0]) {
  let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  const o = mat4();
  o[0] = xx; o[1] = yx; o[2] = zx; o[4] = xy; o[5] = yy; o[6] = zy; o[8] = xz; o[9] = yz; o[10] = zz;
  o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
  o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
  o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
  return o;
}

/** Transform stack with in-place post-multiplication, used for hierarchical characters. */
export class Stack {
  constructor() { this.s = [mat4()]; this.i = 0; }
  get m() { return this.s[this.i]; }
  reset() { this.i = 0; const m = this.s[0]; m.fill(0); m[0] = m[5] = m[10] = m[15] = 1; return this; }
  push() { const a = this.s[this.i]; this.i++; if (!this.s[this.i]) this.s[this.i] = mat4(); this.s[this.i].set(a); return this; }
  pop() { this.i--; return this; }
  translate(x, y, z) {
    const m = this.m;
    m[12] += m[0] * x + m[4] * y + m[8] * z; m[13] += m[1] * x + m[5] * y + m[9] * z; m[14] += m[2] * x + m[6] * y + m[10] * z;
    return this;
  }
  scale(x, y, z) {
    const m = this.m;
    for (let r = 0; r < 3; r++) { m[r] *= x; m[4 + r] *= y; m[8 + r] *= z; }
    return this;
  }
  rotX(a) {
    if (!a) return this;
    const m = this.m, c = Math.cos(a), s = Math.sin(a);
    for (let r = 0; r < 3; r++) { const y = m[4 + r], z = m[8 + r]; m[4 + r] = y * c + z * s; m[8 + r] = z * c - y * s; }
    return this;
  }
  rotY(a) {
    if (!a) return this;
    const m = this.m, c = Math.cos(a), s = Math.sin(a);
    for (let r = 0; r < 3; r++) { const x = m[r], z = m[8 + r]; m[r] = x * c - z * s; m[8 + r] = x * s + z * c; }
    return this;
  }
  rotZ(a) {
    if (!a) return this;
    const m = this.m, c = Math.cos(a), s = Math.sin(a);
    for (let r = 0; r < 3; r++) { const x = m[r], y = m[4 + r]; m[r] = x * c + y * s; m[4 + r] = y * c - x * s; }
    return this;
  }
}

// ---------- geometry (non-indexed, flat normals) ----------
function makeBuilder() {
  const v = [];
  return {
    v,
    tri(a, b, c) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      v.push(a[0], a[1], a[2], nx, ny, nz, b[0], b[1], b[2], nx, ny, nz, c[0], c[1], c[2], nx, ny, nz);
    },
    quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); },
  };
}

function buildBox() {
  const B = makeBuilder(), h = 0.5;
  const p = (x, y, z) => [x * h, y * h, z * h];
  B.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1));       // +z
  B.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1));   // -z
  B.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1));       // +x
  B.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1));   // -x
  B.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1));       // +y
  B.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1));   // -y
  return B.v;
}
function buildCyl(n = 8) {
  const B = makeBuilder();
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const x0 = Math.cos(a0) * 0.5, z0 = Math.sin(a0) * 0.5, x1 = Math.cos(a1) * 0.5, z1 = Math.sin(a1) * 0.5;
    B.quad([x0, -0.5, z0], [x0, 0.5, z0], [x1, 0.5, z1], [x1, -0.5, z1]);
    B.tri([0, 0.5, 0], [x1, 0.5, z1], [x0, 0.5, z0]);
    B.tri([0, -0.5, 0], [x0, -0.5, z0], [x1, -0.5, z1]);
  }
  return B.v;
}
function buildCone(n = 8) {
  const B = makeBuilder();
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const x0 = Math.cos(a0) * 0.5, z0 = Math.sin(a0) * 0.5, x1 = Math.cos(a1) * 0.5, z1 = Math.sin(a1) * 0.5;
    B.tri([0, 0.5, 0], [x1, -0.5, z1], [x0, -0.5, z0]);
    B.tri([0, -0.5, 0], [x0, -0.5, z0], [x1, -0.5, z1]);
  }
  return B.v;
}
function buildSphere() {
  const t = (1 + Math.sqrt(5)) / 2;
  let verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const norm = p => { const l = Math.hypot(...p); return [p[0] / l * 0.5, p[1] / l * 0.5, p[2] / l * 0.5]; };
  verts = verts.map(norm);
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const B = makeBuilder();
  const mid = (a, b) => norm([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  for (const f of faces) {
    const a = verts[f[0]], b = verts[f[1]], c = verts[f[2]];
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    B.tri(a, ab, ca); B.tri(b, bc, ab); B.tri(c, ca, bc); B.tri(ab, bc, ca);
  }
  return B.v;
}
function buildPrism() { // triangle in XY (apex up) extruded along Z
  const B = makeBuilder();
  const a = [-0.5, -0.5, 0.5], b = [0.5, -0.5, 0.5], c = [0, 0.5, 0.5], a2 = [-0.5, -0.5, -0.5], b2 = [0.5, -0.5, -0.5], c2 = [0, 0.5, -0.5];
  B.tri(a, b, c); B.tri(b2, a2, c2);
  B.quad(a, c, c2, a2); B.quad(b, b2, c2, c); B.quad(a2, b2, b, a);
  return B.v;
}
function buildTorus(seg = 18, tube = 6, r = 0.5, t = 0.045) {
  const B = makeBuilder();
  const P = (i, j) => {
    const u = (i / seg) * Math.PI * 2, w = (j / tube) * Math.PI * 2;
    const rr = r + t * Math.cos(w);
    return [rr * Math.cos(u), t * Math.sin(w), rr * Math.sin(u)];
  };
  for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) B.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1));
  return B.v;
}

// ---------- shaders ----------
const HP = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
const LIGHT_FN = `
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyAmb; uniform vec3 uGndAmb;
uniform vec3 uFogCol; uniform float uFogDen; uniform vec3 uCam;
vec3 lighten(vec3 albedo, vec3 n, vec3 w, float emis) {
  float hemi = n.y * 0.5 + 0.5;
  vec3 amb = mix(uGndAmb, uSkyAmb, hemi);
  float d = max(dot(n, -uSunDir), 0.0);
  vec3 c = albedo * (amb + uSunCol * d);
  c *= mix(0.8, 1.0, smoothstep(0.0, 0.8, w.y));
  c = mix(c, albedo, emis);
  float dist = length(w - uCam);
  float f = 1.0 - exp(-pow(dist * uFogDen, 2.0));
  return mix(c, uFogCol, clamp(f, 0.0, 1.0));
}`;
const VS_LIT = `
attribute vec3 aPos; attribute vec3 aNorm;
uniform mat4 uVP; uniform mat4 uModel; uniform mat4 uShadow; uniform vec3 uSize; uniform float uUseShadow;
varying vec3 vN; varying vec3 vW;
void main(){
  vec4 w = uModel * vec4(aPos * uSize, 1.0);
  vN = mat3(uModel) * aNorm;
  if (uUseShadow > 0.5) w = uShadow * w;
  vW = w.xyz;
  gl_Position = uVP * w;
}`;
const FS_LIT = HP + `
varying vec3 vN; varying vec3 vW;
uniform vec3 uColor; uniform float uAlpha; uniform float uEmis; uniform float uUseShadow;
${LIGHT_FN}
void main(){
  if (uUseShadow > 0.5) { gl_FragColor = vec4(uColor, uAlpha); return; }
  gl_FragColor = vec4(lighten(uColor, normalize(vN), vW, uEmis), uAlpha);
}`;
const VS_TEX = `
attribute vec2 aPos; attribute vec2 aUV;
uniform mat4 uVP; uniform mat4 uModel; uniform vec2 uSize; uniform vec2 uUVScale;
varying vec2 vUV; varying vec3 vW; varying vec3 vN;
void main(){
  vec4 w = uModel * vec4(aPos * uSize, 0.0, 1.0);
  vW = w.xyz; vN = mat3(uModel) * vec3(0.0, 0.0, 1.0); vUV = aUV * uUVScale;
  gl_Position = uVP * w;
}`;
const FS_TEX = HP + `
varying vec2 vUV; varying vec3 vW; varying vec3 vN;
uniform sampler2D uTex; uniform vec3 uTint; uniform float uAlpha; uniform float uEmis;
${LIGHT_FN}
void main(){
  vec4 t = texture2D(uTex, vUV);
  if (t.a < 0.02) discard;
  gl_FragColor = vec4(lighten(t.rgb * uTint, normalize(vN), vW, uEmis), t.a * uAlpha);
}`;
const VS_SKY = `
attribute vec2 aPos; varying vec2 vUV;
void main(){ vUV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.9999, 1.0); }`;
const FS_SKY = HP + `
varying vec2 vUV; uniform vec3 uTop; uniform vec3 uBot; uniform vec3 uGlowCol; uniform vec2 uGlowPos; uniform float uHorizon;
void main(){
  float k = clamp((vUV.y - uHorizon) / (1.0 - uHorizon), 0.0, 1.0);
  vec3 c = mix(uBot, uTop, pow(k, 0.75));
  vec2 d = (vUV - uGlowPos) * vec2(0.55, 1.5);
  c += uGlowCol * exp(-dot(d, d) * 5.0);
  gl_FragColor = vec4(c, 1.0);
}`;

export class GL3D {
  constructor(canvas) {
    this.canvas = canvas;
    const opts = { antialias: true, stencil: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' };
    const gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) throw new Error('WebGL is not supported on this device');
    this.gl = gl;
    this.stack = new Stack();
    this.progs = {
      lit: this._prog(VS_LIT, FS_LIT),
      tex: this._prog(VS_TEX, FS_TEX),
      sky: this._prog(VS_SKY, FS_SKY),
    };
    this.meshes = {};
    for (const [name, data] of Object.entries({ box: buildBox(), cyl: buildCyl(8), cyl12: buildCyl(14), cone: buildCone(8), sph: buildSphere(), prism: buildPrism(), torus: buildTorus() })) {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      this.meshes[name] = { buf, n: data.length / 6 };
    }
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0, 0, 0.5, -0.5, 1, 0, 0.5, 0.5, 1, 1, -0.5, -0.5, 0, 0, 0.5, 0.5, 1, 1, -0.5, 0.5, 0, 1]), gl.STATIC_DRAW);
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    this.textures = new Map();
    this.casters = { main: [], twin: [] };
    this.pool = []; this.poolN = 0;
    this.mode = { shadow: false, visible: true, list: 'main' };
    this.L = null; this.VP = mat4();
    this.size = [canvas.width, canvas.height];
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  }

  _prog(vs, fs) {
    const gl = this.gl;
    const mk = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader error: ' + gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link error: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
    return { p, u, a: { aPos: gl.getAttribLocation(p, 'aPos'), aNorm: gl.getAttribLocation(p, 'aNorm'), aUV: gl.getAttribLocation(p, 'aUV') } };
  }

  resize(w, h) {
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.size = [w, h];
    this.gl.viewport(0, 0, w, h);
  }

  /** look: lighting/sky description. cam: {eye,target,fov,near,far}. */
  begin(look, cam) {
    const gl = this.gl, [w, h] = this.size;
    this.L = look; this.cam = cam;
    this.VP = mul(perspective(cam.fov, w / h, cam.near || 0.1, cam.far || 400), lookAt(cam.eye, cam.target));
    this.casters.main.length = 0; this.casters.twin.length = 0; this.poolN = 0;
    this.mode = { shadow: false, visible: true, list: 'main' };
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.clearColor(...hex(look.skyBot), 1); gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this._sky(look, cam);
    this._lightUniforms('lit'); this._lightUniforms('tex');
    this._cur = null; // force the next draw to select its program
  }

  _sky(look, cam) {
    const gl = this.gl, P = this.progs.sky;
    gl.useProgram(P.p);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    this._resetAttribs();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.enableVertexAttribArray(P.a.aPos); gl.vertexAttribPointer(P.a.aPos, 2, gl.FLOAT, false, 8, 0);
    gl.uniform3fv(P.u.uTop, hex(look.skyTop)); gl.uniform3fv(P.u.uBot, hex(look.skyBot));
    gl.uniform3fv(P.u.uGlowCol, hex(look.glow || '#000000'));
    gl.uniform2f(P.u.uGlowPos, look.glowX ?? 0.65, look.glowY ?? 0.32);
    // horizon height on screen follows the camera pitch so the sky meets the world naturally
    const dy = cam.target[1] - cam.eye[1], dz = Math.hypot(cam.target[0] - cam.eye[0], cam.target[2] - cam.eye[2]) || 1;
    const pitch = Math.atan2(dy, dz);
    const hor = 0.5 + Math.tan(-pitch) / (2 * Math.tan(cam.fov / 2));
    gl.uniform1f(P.u.uHorizon, Math.max(-0.2, Math.min(0.9, hor)) - 0.35);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  }

  _lightUniforms(name) {
    const gl = this.gl, P = this.progs[name], L = this.L;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, this.VP);
    gl.uniform3fv(P.u.uSunDir, L.sunDir); gl.uniform3fv(P.u.uSunCol, hex(L.sunCol));
    gl.uniform3fv(P.u.uSkyAmb, hex(L.skyAmb)); gl.uniform3fv(P.u.uGndAmb, hex(L.gndAmb));
    gl.uniform3fv(P.u.uFogCol, hex(L.fogCol)); gl.uniform1f(P.u.uFogDen, L.fogDen);
    gl.uniform3fv(P.u.uCam, this.cam.eye);
  }

  _resetAttribs() { const gl = this.gl; for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i); }

  _bindMesh(name) {
    const gl = this.gl, P = this.progs.lit, m = this.meshes[name];
    this._resetAttribs();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
    gl.enableVertexAttribArray(P.a.aPos); gl.vertexAttribPointer(P.a.aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(P.a.aNorm); gl.vertexAttribPointer(P.a.aNorm, 3, gl.FLOAT, false, 24, 12);
    return m;
  }

  /** Draw a primitive with the current model matrix. kind: box|cyl|cyl12|cone|sph|prism|torus */
  prim(kind, m, sx, sy, sz, color, o) {
    const mode = this.mode;
    if (mode.shadow && !(o && o.noShadow)) {
      let c = this.pool[this.poolN]; if (!c) c = this.pool[this.poolN] = new Float32Array(16);
      this.poolN++; c.set(m);
      this.casters[mode.list].push({ kind, m: c, s: [sx, sy, sz] });
    }
    if (!mode.visible) return;
    const gl = this.gl, P = this.progs.lit, mesh = this._bindMesh(kind);
    if (this._cur !== 'lit') { gl.useProgram(P.p); this._cur = 'lit'; }
    gl.uniformMatrix4fv(P.u.uModel, false, m);
    gl.uniform3f(P.u.uSize, sx, sy, sz);
    gl.uniform3fv(P.u.uColor, hex(color));
    gl.uniform1f(P.u.uAlpha, (o && o.alpha) ?? 1);
    gl.uniform1f(P.u.uEmis, (o && o.em) || 0);
    gl.uniform1f(P.u.uUseShadow, 0);
    if (o && o.alpha !== undefined && o.alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
    gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
    if (o && o.alpha !== undefined && o.alpha < 1) gl.disable(gl.BLEND);
  }

  box(m, sx, sy, sz, color, o) { this.prim('box', m, sx, sy, sz, color, o); }

  // ---------- textures ----------
  texture(key, w, h, draw, repeat = false) {
    let t = this.textures.get(key);
    if (t) return t;
    const gl = this.gl;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'); draw(ctx, w, h);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    const pot = (w & (w - 1)) === 0 && (h & (h - 1)) === 0;
    if (pot) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = repeat && pot ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    t = { tex, w, h };
    this.textures.set(key, t);
    return t;
  }

  /** Textured quad in the local XY plane (front = +Z). */
  quad(m, w, h, tex, o = {}) {
    if (!this.mode.visible) return;
    const gl = this.gl, P = this.progs.tex;
    gl.useProgram(P.p); this._cur = 'tex';
    this._resetAttribs();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(P.a.aPos); gl.vertexAttribPointer(P.a.aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(P.a.aUV); gl.vertexAttribPointer(P.a.aUV, 2, gl.FLOAT, false, 16, 8);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.tex); gl.uniform1i(P.u.uTex, 0);
    gl.uniformMatrix4fv(P.u.uModel, false, m);
    gl.uniform2f(P.u.uSize, w, h);
    gl.uniform2f(P.u.uUVScale, o.u ?? 1, o.v ?? 1);
    gl.uniform3fv(P.u.uTint, hex(o.tint || '#ffffff'));
    gl.uniform1f(P.u.uAlpha, o.alpha ?? 1);
    gl.uniform1f(P.u.uEmis, o.em || 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1);
    gl.disable(gl.CULL_FACE);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND);
  }

  // ---------- planar shadows ----------
  /** plane: {type:'ground',h} or {type:'wallZ',z} or {type:'wallX',x}. */
  _shadowMatrix(L, plane) {
    const [lx, ly, lz] = L, o = new Float32Array(16);
    if (plane.type === 'ground') {
      // x' = x - (lx/ly) y + h lx/ly ; y' = h ; z' = z - (lz/ly) y + h lz/ly
      const h = plane.h;
      o[0] = 1; o[4] = -lx / ly; o[12] = h * lx / ly;
      o[13] = h;
      o[6] = -lz / ly; o[10] = 1; o[14] = h * lz / ly;
      o[15] = 1;
    } else if (plane.type === 'wallZ') {
      const z0 = plane.z;
      o.fill(0);
      o[0] = 1; o[8] = -lx / lz; o[12] = z0 * lx / lz;
      o[5] = 1; o[9] = -ly / lz; o[13] = z0 * ly / lz;
      o[14] = z0; o[15] = 1;
    } else { // wallX
      const x0 = plane.x;
      o.fill(0);
      o[12] = x0;
      o[1] = -ly / lx; o[5] = 1; o[13] = x0 * ly / lx;
      o[2] = -lz / lx; o[10] = 1; o[14] = x0 * lz / lx;
      o[15] = 1;
    }
    return o;
  }

  /** Draw all recorded casters projected onto the given planes. */
  shadows(planes, list = 'main') {
    const L = this.L; if (!planes.length) return;
    const gl = this.gl, P = this.progs.lit;
    gl.useProgram(P.p); this._cur = 'lit';
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.NOTEQUAL, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2);
    gl.disable(gl.CULL_FACE);
    gl.uniform3fv(P.u.uColor, hex(L.shadowCol));
    gl.uniform1f(P.u.uUseShadow, 1);
    for (const plane of planes) {
      gl.uniform1f(P.u.uAlpha, plane.type === 'wallZ' || plane.type === 'wallX' ? Math.min(0.62, L.shadowAlpha + 0.2) : L.shadowAlpha);
      gl.uniformMatrix4fv(P.u.uShadow, false, this._shadowMatrix(L.sunDir, plane));
      for (const c of this.casters[plane.list || list]) {
        const mesh = this._bindMesh(c.kind);
        gl.uniformMatrix4fv(P.u.uModel, false, c.m);
        gl.uniform3f(P.u.uSize, c.s[0], c.s[1], c.s[2]);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
      }
    }
    gl.uniform1f(P.u.uUseShadow, 0);
    gl.enable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST);
  }
}
