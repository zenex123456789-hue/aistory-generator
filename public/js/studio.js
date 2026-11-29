// The video studio: timeline, playback and real-time video export (canvas + audio -> MP4/WebM).
import { Renderer2D } from './render2d.js';
import { drawCaptions, drawHud, drawDip, timeWords, estimateDuration } from './overlay.js';
import { GfxRunner, drawBanner } from './gfx.js';
import { emphasisIndex } from './gfx-schema.js';
import { FxRunner } from './fx.js';
import { fetchTts } from './ai.js';

export class Studio {
  /**
   * out: the visible 2D canvas (also what gets recorded).  gl: a separate canvas used for WebGL.
   * audio: AudioEngine.  hooks: {onFrame(time,total,sceneIndex), onEnd(), onScene(i)}
   */
  constructor({ out, gl, audio, hooks = {} }) {
    this.out = out; this.glCanvas = gl; this.audio = audio; this.hooks = hooks;
    this.octx = out.getContext('2d');
    this.r2d = new Renderer2D(out);
    this.r3d = null; this.has3d = false; this.glError = '';
    this.project = null; this.settings = null; this.scenes = []; this.total = 0;
    this.time = 0; this.playing = false; this.exporting = false; this.lastScene = -1;
    this.voiceBuffers = new Map();
    this.cast = new Map();
    this.fx = new FxRunner(); this.fxSchema = null;   // visual effects: schema = /data/effects.json, set by the app once loaded
    this.gfx = new GfxRunner(); this.gfxSchema = null;   // on-screen graphics: schema = /data/graphics.json, set by the app once loaded
    this._loop = this._loop.bind(this);
  }

  async init3d() {
    if (this.r3d) return this.has3d;
    try {
      const { Renderer3D } = await import('./render3d.js');
      this.r3d = new Renderer3D(this.glCanvas); this.has3d = true;
      this.glCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.has3d = false; this.glError = 'The 3D view was interrupted by the device. Switch style or reload.'; this.renderAt(this.time); });
    } catch (e) { this.has3d = false; this.glError = String(e && e.message || e); }
    return this.has3d;
  }

  setSize(w, h) {
    if (this.out.width !== w || this.out.height !== h) { this.out.width = w; this.out.height = h; }
    this.W = w; this.H = h;
    if (this.r3d && this.has3d) this.r3d.resize(w, h);
  }

  /** Recompute scene timings. Call after any script, voice or speed change. */
  load(project, settings) {
    this.project = project; this.settings = settings;
    this.cast = new Map(project.cast.map(c => [c.id, c]));
    let at = 0;
    this.scenes = project.scenes.map((s) => {
      const buf = this.voiceFor(s.text);
      const dur = buf ? buf.duration + 0.45 : estimateDuration(s.text, settings.rate || 1);
      const words = timeWords(s.text, dur, buf ? 0.05 : 0.08, buf ? 0.4 : 0.3);
      if (s.emphasis && s.emphasis.length) for (const w of words) { const em = emphasisIndex(w.w, s.emphasis); if (em >= 0) w.em = em; }   // narration words the script wants coloured
      const sc = { scene: s, start: at, dur, words, buf };
      at += dur; return sc;
    });
    this.total = at;
    this.time = Math.min(this.time, Math.max(0, this.total - 0.001));
  }

  // Cloud voices (Gemini 'ai' or 'eleven') are cached per provider + voice + text.
  voiceKey(text) { const s = this.settings || {}; return `${s.voiceMode}|${s.voiceId || ''}|${text}`; }
  voiceFor(text) { const m = this.settings && this.settings.voiceMode; return m === 'ai' || m === 'eleven' ? this.voiceBuffers.get(this.voiceKey(text)) || null : null; }

  /** Generate AI narration for every scene (cached). Throws if the AI voice is unavailable.
   *  Only one run exists at a time: asking again while one is running joins it (shares its progress and its result)
   *  instead of starting a second run that would fight the first one over the voice's rate limit. */
  prepareVoices(onProgress) {
    const key = `${this.settings.voiceMode}|${this.settings.voiceId || ''}`;
    const cur = this._voiceRun;
    if (cur && cur.key === key) {
      if (onProgress) { cur.listeners.add(onProgress); if (cur.last) onProgress(...cur.last); }
      return cur.promise;
    }
    const run = { key, listeners: new Set(onProgress ? [onProgress] : []), last: null, promise: null };
    const emit = (...a) => { run.last = a; run.listeners.forEach((f) => f(...a)); };
    const after = cur ? cur.promise.catch(() => {}) : Promise.resolve();       // another voice is still running: wait for it
    run.promise = after.then(() => this._prepareVoices(emit)).finally(() => { if (this._voiceRun === run) this._voiceRun = null; });
    this._voiceRun = run;
    return run.promise;
  }
  get preparingVoices() { return !!this._voiceRun; }
  async _prepareVoices(onProgress) {
    const need = [...new Set(this.project.scenes.map(s => s.text).filter(t => !this.voiceBuffers.has(this.voiceKey(t))))];
    let done = 0; const total = need.length;
    onProgress && onProgress(0, total);
    const queue = need.slice();
    const eleven = this.settings.voiceMode === 'eleven';
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let waited = 0; // total seconds spent waiting for a rate limit during this run
    // A rate-limited Gemini voice (free Google keys allow only a few requests a minute) is waited out and retried
    // instead of failing straight away. Scenes that are already done stay saved if it finally gives up.
    const speak = async (text) => {
      for (let attempt = 0; ; attempt++) {
        try { return await fetchTts(text, this.settings.voiceId, eleven ? 'eleven' : 'gemini'); }
        catch (e) {
          if (e.code !== 'tts_rate' || attempt >= 4 || waited + (e.retryAfter || 20) > 150) throw e;
          const wait = e.retryAfter || 20;
          for (let left = wait; left > 0; left--) { onProgress && onProgress(done, total, `The Gemini voice is rate-limited. Waiting ${left}s…`); await sleep(1000); }
          waited += wait;
        }
      }
    };
    const worker = async () => {
      while (queue.length) {
        const text = queue.shift();
        const r = await speak(text);
        this.audio.ensure();
        this.voiceBuffers.set(this.voiceKey(text), this.audio.decodePcm(r.pcm, r.sampleRate));
        done++; onProgress && onProgress(done, total);
      }
    };
    await Promise.all(eleven ? [worker(), worker()] : [worker()]); // Gemini one at a time: gentler on its limit
    this.load(this.project, this.settings);
  }

  sceneAt(time) {
    for (let i = 0; i < this.scenes.length; i++) if (time < this.scenes[i].start + this.scenes[i].dur) return i;
    return this.scenes.length - 1;
  }

  renderAt(time) {
    if (!this.scenes.length) { this.octx.fillStyle = '#000'; this.octx.fillRect(0, 0, this.out.width, this.out.height); return; }
    time = Math.max(0, Math.min(time, this.total));
    const i = this.sceneAt(time), sc = this.scenes[i], t = Math.max(0, time - sc.start);
    const style = this.settings.style, W = this.out.width, H = this.out.height;
    if (style.mode === '3d' && this.has3d) {
      this.r3d.resize(W, H);
      this.r3d.render(sc.scene, this.cast, t, sc.dur, style);
      this.octx.drawImage(this.glCanvas, 0, 0, W, H);
    } else {
      this.r2d.render(sc.scene, this.cast, t, sc.dur, style);
      if (style.mode === '3d' && !this.has3d) { this.octx.fillStyle = 'rgba(0,0,0,0.6)'; this.octx.fillRect(0, H * 0.45, W, H * 0.1); this.octx.fillStyle = '#fff'; this.octx.font = `${W * 0.035}px Poppins, sans-serif`; this.octx.textAlign = 'center'; this.octx.fillText('3D is not available on this device - showing 2D', W / 2, H * 0.505); }
    }
    this.fx.render(this.octx, W, H, this.fx.layersFor(sc.scene.fx, this.project.effects, this.fxSchema), t, sc.dur);
    const banner = this.project.banner || null;
    if (sc.scene.graphics && sc.scene.graphics.length) this.gfx.render(this.octx, W, H, this.gfx.elementsFor(sc.scene.graphics, this.gfxSchema), t, sc.dur, !!banner);
    if (banner) drawBanner(this.octx, W, H, banner, i === 0 ? t : 99);
    drawHud(this.octx, W, H, sc.scene.hud, undefined, !!banner);
    // a script can ask for documentary subtitles; "Off" in the settings still switches captions off
    const capOpts = { ...this.settings, bannerOn: !!banner, ...(this.project.captions === 'cinema' && this.settings.captionStyle !== 'off' ? { captionStyle: 'cinema' } : {}) };
    drawCaptions(this.octx, W, H, sc.words, t, capOpts);
    if (i > 0) drawDip(this.octx, W, H, t); // the first scene opens clean, so a paused frame 0 isn't dimmed
    this.hooks.onFrame && this.hooks.onFrame(time, this.total, i);
    return i;
  }

  // ---------- playback ----------
  _enter(i, fresh) {
    const sc = this.scenes[i]; this.lastScene = i;
    this.hooks.onScene && this.hooks.onScene(i);
    if (!fresh) return;
    const a = this.audio, st = this.settings;
    if (st.sfx) a.sfx(sc.scene.sfx);
    if ((st.voiceMode === 'ai' || st.voiceMode === 'eleven') && sc.buf) a.playVoice(sc.buf);
    else if (st.voiceMode === 'device' && !this.exporting) a.speak(sc.scene.text, { voice: st.deviceVoice, rate: st.rate || 1 });
  }

  play() {
    if (this.playing || !this.scenes.length) return;
    if (this.time >= this.total - 0.05) this.time = 0;
    const a = this.audio; a.ensure();
    this.playing = true; this.t0 = performance.now() - this.time * 1000; this.lastScene = -1;
    if (this.settings.music) a.startMusic(this._look());
    this.raf = requestAnimationFrame(this._loop);
  }
  _look() { const s = this.settings.style; return s.look !== 'auto' ? s.look : ((this.scenes[this.sceneAt(this.time)] || {}).scene || {}).time || 'day'; }

  pause() {
    this.playing = false; cancelAnimationFrame(this.raf);
    this.audio.stopAll(); this.lastScene = -1;
  }

  seek(time) {
    this.time = Math.max(0, Math.min(time, this.total - 0.001));
    if (this.playing) { this.t0 = performance.now() - this.time * 1000; this.audio.stopVoice(); this.audio.stopSpeech(); this.lastScene = -1; }
    this.renderAt(this.time);
  }

  _loop(now) {
    if (!this.playing) return;
    this.time = (now - this.t0) / 1000;
    if (this.time >= this.total) {
      this.time = this.total; this.renderAt(this.total - 0.001);
      this.playing = false; this.audio.stopAll(); this.lastScene = -1;
      this.hooks.onEnd && this.hooks.onEnd();
      return;
    }
    const i = this.renderAt(this.time);
    if (i !== this.lastScene) this._enter(i, this.time - this.scenes[i].start < 0.35);
    this.raf = requestAnimationFrame(this._loop);
  }

  // ---------- export ----------
  static pickMime() {
    const list = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    if (typeof MediaRecorder === 'undefined') return null;
    return list.find(m => MediaRecorder.isTypeSupported(m)) || null;
  }

  /** Records the whole video in real time. Returns {blob, mime, ext}. */
  async exportVideo({ w, h, fps = 30, onProgress }) {
    const mime = Studio.pickMime();
    if (!mime || !this.out.captureStream) throw new Error('This browser cannot record video. Try Chrome, Edge, Firefox or Safari 14.5+.');
    this.pause();
    const prev = [this.out.width, this.out.height];
    this.setSize(w, h);
    const a = this.audio; a.ensure();
    const stream = this.out.captureStream(fps);
    if (a.dest) a.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: w >= 1000 ? 9e6 : 5e6, audioBitsPerSecond: 128000 });
    const chunks = []; rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
    const stopped = new Promise(res => { rec.onstop = res; });
    let lock = null; try { lock = navigator.wakeLock && await navigator.wakeLock.request('screen'); } catch { /* optional */ }
    this.exporting = true; this.time = 0; this.lastScene = -1;
    this.renderAt(0);
    rec.start(250);
    const t0 = performance.now(); this.playing = true; this.t0 = t0;
    if (this.settings.music) a.startMusic(this._look());
    const tail = 0.5, endAt = this.total + tail;
    // A phone stops drawing (and may stop recording) when the person switches to another app. Instead of recording a frozen gap,
    // the export pauses with the app (recorder, sound and clock) and carries on from the same moment when it comes back.
    let hiddenAt = 0;
    const onVis = () => {
      if (document.hidden) {
        if (hiddenAt) return;
        hiddenAt = performance.now();
        try { if (rec.state === 'recording') rec.pause(); } catch { /* ignore */ }
        try { a.ctx && a.ctx.state === 'running' && a.ctx.suspend(); } catch { /* ignore */ }
      } else if (hiddenAt) {
        this.t0 += performance.now() - hiddenAt; hiddenAt = 0;
        try { if (rec.state === 'paused') rec.resume(); } catch { /* ignore */ }
        try { a.ctx && a.ctx.resume(); } catch { /* ignore */ }
        try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {}); } catch { /* optional */ }
        if (this.onExportResume) this.onExportResume();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    try {
      await new Promise((resolve, reject) => {
        const tick = (now) => {
          if (!this.exporting) return reject(new Error('Export cancelled'));
          if (hiddenAt) return requestAnimationFrame(tick);
          const t = (now - this.t0) / 1000; this.time = Math.min(t, this.total);
          const i = this.renderAt(Math.min(t, this.total - 0.001));
          if (i !== this.lastScene) this._enter(i, true);
          onProgress && onProgress(Math.min(1, t / endAt));
          if (t >= endAt) return resolve();
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    } finally {
      document.removeEventListener('visibilitychange', onVis);
      this.playing = false; this.exporting = false; a.stopAll();
      try { rec.state !== 'inactive' && rec.stop(); } catch { /* already stopped */ }
      await stopped.catch(() => {});
      stream.getTracks().forEach(t => { try { t.stop(); } catch { /* ignore */ } });
      try { lock && lock.release(); } catch { /* ignore */ }
      this.setSize(prev[0], prev[1]); this.renderAt(0); this.time = 0;
    }
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    return { blob, mime: mime.split(';')[0], ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' };
  }
  cancelExport() { this.exporting = false; }
}
