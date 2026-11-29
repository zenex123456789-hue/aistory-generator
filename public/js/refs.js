// Reference pictures and videos, part 1 (browser side).
// The person can attach pictures or videos that the AI should study for style, look, camera and structure.
// Pictures are shrunk to small JPEG stills; a video is NOT uploaded: a few stills are taken from it right here in the browser.
// Only those small stills are sent to the server (see /api/script and /api/revise), and nothing is stored.

export const REF_MAX = 6;               // most stills per request (the server enforces the same limit)
export const REF_MAX_SIDE = 896;        // longest side of a still, in pixels
export const REF_TARGET_CHARS = 280000; // each still's data URL stays under this (the server allows 450000)
export const VIDEO_FRAMES = 4;          // stills taken from one video (fewer if there is not enough room left)
export const MAX_IMAGE_BYTES = 40 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 800 * 1024 * 1024;

// ------------------------------------------------------------------------------------------------ pure helpers (unit-tested in Node)
export const fitSize = (w, h, max = REF_MAX_SIDE) => { const k = Math.min(1, max / Math.max(1, w, h)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; };

/** Where in a video to look: n moments spread from near the start to near the end (one frame = the middle). */
export function frameTimes(duration, n) {
  const d = isFinite(duration) && duration > 0 ? duration : 0, last = Math.max(0, d - 0.05);
  if (n <= 1) return [Math.min(last, d * 0.5)];
  return Array.from({ length: n }, (_, i) => Math.min(last, d * (0.04 + 0.92 * i / (n - 1))));
}

export function fmtTime(s) { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

/** How many stills a video may use when `room` places are free and `others` more files still need at least one each. */
export const framesFor = (room, others) => Math.max(0, Math.min(VIDEO_FRAMES, room - others));

/** What kind of file is this?  'image' | 'video' | '' (judged by type, then by extension for files that arrive without one). */
export function kindOf(file) {
  const t = String(file && file.type || '').toLowerCase(), n = String(file && file.name || '').toLowerCase();
  if (t.startsWith('image/')) return 'image';
  if (t.startsWith('video/')) return 'video';
  if (/\.(jpe?g|png|webp|gif|bmp|avif)$/.test(n)) return 'image';
  if (/\.(mp4|m4v|mov|webm|mkv|ogv|avi)$/.test(n)) return 'video';
  return '';
}

// ------------------------------------------------------------------------------------------------ browser work
function encode(source, sw, sh) {
  let [w, h] = fitSize(sw, sh);
  for (let tries = 0; tries < 6; tries++) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(source, 0, 0, w, h);   // white behind transparent PNGs
    for (const q of [0.8, 0.68, 0.56]) { const url = cv.toDataURL('image/jpeg', q); if (url.length <= REF_TARGET_CHARS) return url; }
    w = Math.max(160, Math.round(w * 0.8)); h = Math.max(160, Math.round(h * 0.8));
  }
  throw new Error('That picture is too detailed to shrink.');
}

async function stillFromImage(file) {
  if (file.size > MAX_IMAGE_BYTES) throw new Error('That picture is too big (over 40 MB).');
  let bmp = null, img = null, url = '';
  try {
    if (typeof createImageBitmap === 'function') bmp = await createImageBitmap(file);
    else { url = URL.createObjectURL(file); img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('decode')); i.src = url; }); }
  } catch { throw new Error('This browser cannot open that picture (iPhone HEIC photos may need to be saved as JPEG first).'); }
  try { const src = bmp || img; return encode(src, src.width, src.height); }
  finally { if (bmp && bmp.close) bmp.close(); if (url) URL.revokeObjectURL(url); }
}

const once = (el, ev, ms, what) => new Promise((ok, no) => {
  const done = (f, v) => { clearTimeout(t); el.removeEventListener(ev, onEv); el.removeEventListener('error', onErr); f(v); };
  const onEv = () => done(ok), onErr = () => done(no, new Error(what || 'This browser cannot play that video (try an MP4 or WebM).'));
  const t = setTimeout(() => done(no, new Error('That video took too long to open.')), ms);
  el.addEventListener(ev, onEv); el.addEventListener('error', onErr);
});

/** n stills from a video, with a label each: [{ url, note }]. The video never leaves the device. */
async function stillsFromVideo(file, n) {
  if (file.size > MAX_VIDEO_BYTES) throw new Error('That video is too big (over 800 MB). Trim it or pick a shorter one.');
  const url = URL.createObjectURL(file), v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
  try {
    v.src = url;
    await once(v, 'loadeddata', 20000);
    const dur = v.duration, times = isFinite(dur) && dur > 0 ? frameTimes(dur, n) : [0];
    const out = [];
    for (let i = 0; i < times.length; i++) {
      if (Math.abs(v.currentTime - times[i]) > 0.01) { const seeked = once(v, 'seeked', 12000, 'Could not jump to a moment in that video.'); v.currentTime = times[i]; await seeked; }
      if (!v.videoWidth) throw new Error('That video has no picture this browser can read.');
      out.push({ url: encode(v, v.videoWidth, v.videoHeight), note: times.length > 1 || (isFinite(dur) && dur > 0) ? `video frame ${i + 1} of ${times.length}, ${fmtTime(times[i])}` : 'video frame' });
    }
    return out;
  } finally { v.removeAttribute('src'); try { v.load(); } catch { /* ignore */ } URL.revokeObjectURL(url); }
}

/** Turn picked files into stills.  room = free places.  Throws only when nothing at all could be read. */
export async function stillsFromFiles(files, room, onStatus = () => {}) {
  const list = [...files].map((f) => ({ f, k: kindOf(f) }));
  const usable = list.filter((e) => e.k), out = [], problems = [];
  if (!usable.length) throw new Error('Pick pictures or videos.');
  for (let i = 0; i < usable.length; i++) {
    const left = room - out.length, others = usable.length - i - 1;
    if (left <= 0) { problems.push(`Only ${REF_MAX} stills fit, so the rest were skipped.`); break; }
    const { f, k } = usable[i];
    try {
      if (k === 'image') { onStatus('Reading picture…'); out.push({ url: await stillFromImage(f), note: 'picture', kind: 'image' }); }
      else { onStatus('Taking stills from the video…'); const n = Math.max(1, framesFor(left, others) || 1); for (const s of await stillsFromVideo(f, Math.min(n, left))) out.push({ ...s, kind: 'video' }); }
    } catch (e) { problems.push(e && e.message || 'Could not read that file.'); }
  }
  if (list.length > usable.length) problems.push('Some files were not pictures or videos.');
  if (!out.length) throw new Error(problems[0] || 'Could not read that file.');
  return { stills: out, problems };
}

// ------------------------------------------------------------------------------------------------ the little tray under an input
export class RefTray {
  constructor({ host, button, input, max = REF_MAX, toast = () => {}, onChange = () => {} }) {
    Object.assign(this, { host, button, input, max, toast, onChange, items: [], busy: false, status: '' });
    if (button && input) button.addEventListener('click', () => { if (!this.busy) input.click(); });
    if (input) input.addEventListener('change', async () => { const files = [...input.files]; input.value = ''; await this.addFiles(files); });
    this.render();
  }
  get count() { return this.items.length; }
  payload() { return { images: this.items.map((i) => i.url), imageNotes: this.items.map((i) => i.note) }; }
  clear() { this.items = []; this.render(); this.onChange(this); }
  remove(i) { this.items.splice(i, 1); this.render(); this.onChange(this); }

  async addFiles(files) {
    if (this.busy) return;
    files = [...files || []];
    if (!files.length) return;
    const room = this.max - this.items.length;
    if (room <= 0) { this.toast(`That is the most (${this.max} stills). Remove one to add another.`, 'err'); return; }
    this.busy = true; this.status = 'Reading…'; this.render();
    try {
      const { stills, problems } = await stillsFromFiles(files, room, (s) => { this.status = s; this.render(); });
      this.items.push(...stills.slice(0, room));
      if (problems.length) this.toast(problems[0], 'err');
    } catch (e) { this.toast(e && e.message || 'Could not read that file.', 'err'); }
    this.busy = false; this.status = ''; this.render(); this.onChange(this);
  }

  /** Let pictures be pasted or dropped onto an element (a textarea, say). */
  bindDrop(el) {
    if (!el) return;
    el.addEventListener('paste', (e) => { const fs = [...(e.clipboardData && e.clipboardData.files || [])].filter((f) => kindOf(f)); if (fs.length) { e.preventDefault(); this.addFiles(fs); } });
    el.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
    el.addEventListener('drop', (e) => { const fs = [...(e.dataTransfer && e.dataTransfer.files || [])].filter((f) => kindOf(f)); if (fs.length) { e.preventDefault(); this.addFiles(fs); } });
  }

  render() {
    const host = this.host; if (!host) return;
    host.textContent = ''; host.hidden = !this.items.length && !this.busy;
    this.items.forEach((it, i) => {
      const d = document.createElement('div'); d.className = 'ref'; d.dataset.i = String(i);
      const img = document.createElement('img'); img.src = it.url; img.alt = `Reference ${i + 1}`; d.appendChild(img);
      if (it.kind === 'video') { const s = document.createElement('small'); s.textContent = (/, (\d+:\d\d)$/.exec(it.note) || [])[1] || '▶'; d.appendChild(s); }
      const b = document.createElement('button'); b.type = 'button'; b.dataset.act = 'refdel'; b.setAttribute('aria-label', `Remove reference ${i + 1}`); b.textContent = '✕';
      b.addEventListener('click', () => this.remove(i)); d.appendChild(b); host.appendChild(d);
    });
    if (this.busy) { const s = document.createElement('div'); s.className = 'ref busy'; s.innerHTML = '<span class="spin"></span>'; s.title = this.status; host.appendChild(s); }
    if (this.button) this.button.disabled = this.busy;
  }
}
