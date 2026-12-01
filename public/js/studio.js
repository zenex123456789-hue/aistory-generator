// The video studio: timeline, playback and real-time video export (canvas + audio -> MP4/WebM).
import { hasActs, motionOf } from './motion.js';
import { setMoves } from './moves.js';
import { drawImpacts } from './impact.js';
import { Renderer2D } from './render2d.js';
import { drawCaptions, drawHud, drawDip, timeWords, estimateDuration } from './overlay.js';
import { GfxRunner, drawBanner } from './gfx.js';
import { emphasisIndex } from './gfx-schema.js';
import { FxRunner } from './fx.js';
import { fetchTts } from './ai.js';
import { segmentsOf, profileOf } from './speech.js';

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
    this.voiceProfiles = [];      // the library's castVoices (set by the app): which Gemini / ElevenLabs / device voice each kind of character voice is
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

  /** Recompute scene timings. Call after any script, voice or speed change.
   *  A scene is a list of spoken segments: the narration (unless the narrator is off), then each character's line.  */
  load(project, settings) {
    this.project = project; this.settings = settings;
    setMoves(project.moves);      // the script's own keyframe animations, so the renderers can draw them by name
    this.cast = new Map(project.cast.map(c => [c.id, c]));
    const narrator = project.narrator !== false, rate = settings.rate || 1;
    let at = 0;
    this.scenes = project.scenes.map((s) => {
      const segs = [], words = []; let talk = 0;
      segmentsOf(s, narrator).forEach((p, k) => {
        const line = !!p.who, buf = this.voiceFor(p.text, p.who), tail = buf ? (line ? 0.25 : 0.4) : (line ? 0.2 : 0.3);
        const dur = buf ? buf.duration + (line ? 0.3 : 0.45) : estimateDuration(p.text, rate, line ? 1.0 : 2.2, line ? 0.3 : 0.55);
        const sp = line ? this.speakerTag(p.who) : null;
        for (const w of timeWords(p.text, dur, buf ? 0.05 : 0.08, tail)) {
          w.start += talk; w.end += talk; w.seg = k; if (sp) w.sp = sp;
          if (s.emphasis && s.emphasis.length) { const em = emphasisIndex(w.w, s.emphasis); if (em >= 0) w.em = em; }   // spoken words the script wants coloured
          words.push(w);
        }
        segs.push({ who: p.who || null, text: p.text, buf, start: talk, dur, mouthEnd: talk + dur - tail * 0.6 });
        talk += dur;
      });
      const dialogue = segs.some((g) => g.who);
      const dur = Math.max(talk, Number(s.hold) || 0, segs.length ? 0 : 2.5);   // "hold": an action scene can run longer than its speech; a scene nobody speaks in (narrator off, no lines) is a short silent beat
      const sc = { scene: s, start: at, dur, words, segs, dialogue };
      at += dur; return sc;
    });
    this.total = at;
    this.time = Math.min(this.time, Math.max(0, this.total - 0.001));
  }

  // Cloud voices (Gemini 'ai' or 'eleven') are cached per provider + voice + text.
  // who: a cast id (that character's voice) or null (the narrator, the voice chosen in the settings).
  voiceIdFor(who, mode) {
    const m = mode || (this.settings && this.settings.voiceMode), own = (this.settings && this.settings.voiceId) || '';
    if (!who) return own;
    const c = this.cast.get(who), pr = c && profileOf(this.voiceProfiles, c.voice);
    return pr ? (m === 'eleven' ? pr.eleven : pr.ai) || own : own;
  }
  voiceKey(text, voice) { const s = this.settings || {}; return `${s.voiceMode}|${voice === undefined ? s.voiceId || '' : voice}|${text}`; }
  voiceFor(text, who) { const m = this.settings && this.settings.voiceMode; return m === 'ai' || m === 'eleven' ? this.voiceBuffers.get(this.voiceKey(text, this.voiceIdFor(who || null))) || null : null; }
  /** The name tag shown over the captions while this character speaks. */
  speakerTag(id) {
    const c = this.cast.get(id); if (!c) return null;
    const col = /^#[0-9a-f]{6}$/i.test(c.shirt || '') ? c.shirt : '#ffd23f', n = parseInt(col.slice(1), 16), lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    return { name: c.name || c.id, color: col, ink: lum > 150 ? '#000' : '#fff' };
  }
  /** The voice lines that still have to be generated for the cloud voice: [{ text, voice, key }] (empty for the device voice and "no voice"). */
  voiceJobs() {
    const m = this.settings && this.settings.voiceMode, jobs = new Map();
    if ((m !== 'ai' && m !== 'eleven') || !this.project) return [];
    const narrator = this.project.narrator !== false;
    for (const s of this.project.scenes) for (const p of segmentsOf(s, narrator)) {
      const voice = this.voiceIdFor(p.who || null), key = this.voiceKey(p.text, voice);
      if (!this.voiceBuffers.has(key) && !jobs.has(key)) jobs.set(key, { text: p.text, voice, key });
    }
    return [...jobs.values()];
  }
  /** Device voice (preview only) for a speaker: the narrator's chosen voice, or another voice of the same language with the character's pitch. */
  deviceVoiceFor(who) {
    const st = this.settings, base = { voice: st.deviceVoice, rate: st.rate || 1 };
    const c = who && this.cast.get(who), pr = c && profileOf(this.voiceProfiles, c.voice); if (!pr) return base;
    const vs = this.audio.voices(), mine = vs.find((v) => v.name === st.deviceVoice), lang = mine && mine.lang ? mine.lang.slice(0, 2) : 'en';
    const pool = vs.filter((v) => v.lang && v.lang.slice(0, 2) === lang).sort((a, b) => a.name.localeCompare(b.name)), v = pool.length > 1 ? pool[this.voiceProfiles.indexOf(pr) % pool.length] : mine;
    return { voice: v ? v.name : base.voice, rate: base.rate, pitch: pr.pitch || 1 };
  }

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
    const need = this.voiceJobs();
    let done = 0; const total = need.length;
    onProgress && onProgress(0, total);
    const queue = need.slice();
    const eleven = this.settings.voiceMode === 'eleven';
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let waited = 0; // total seconds spent waiting for a rate limit during this run
    // A rate-limited Gemini voice (free Google keys allow only a few requests a minute) is waited out and retried
    // instead of failing straight away. Scenes that are already done stay saved if it finally gives up.
    const speak = async (job) => {
      for (let attempt = 0; ; attempt++) {
        try { return await fetchTts(job.text, job.voice, eleven ? 'eleven' : 'gemini'); }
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
        const job = queue.shift();
        const r = await speak(job);
        this.audio.ensure();
        this.voiceBuffers.set(job.key, this.audio.decodePcm(r.pcm, r.sampleRate));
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
    const speaking = this.speakerAt(sc, t);      // dialogue: the one speaking talks, the others listen (null = a scene without dialogue, nothing changes)
    this.r2d.speaking = speaking; if (this.r3d) this.r3d.speaking = speaking;
    if (style.mode === '3d' && this.has3d) {
      this.r3d.resize(W, H);
      this.r3d.render(sc.scene, this.cast, t, sc.dur, style);
      this.octx.drawImage(this.glCanvas, 0, 0, W, H);
      drawImpacts(this.octx, W, H, this.r3d.impacts);
    } else {
      this.r2d.render(sc.scene, this.cast, t, sc.dur, style);
      drawImpacts(this.octx, W, H, this.r2d.impacts);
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
  /** which spoken segment of a scene is playing at t (seconds into the scene), or -1 */
  _segIndex(sc, t) { for (let k = 0; k < sc.segs.length; k++) if (t >= sc.segs[k].start && t < sc.segs[k].start + sc.segs[k].dur) return k; return -1; }

  /** Who is heard right now: a cast id, '' when nobody on screen is talking, or null in a scene without dialogue (the author's own "talk" poses are left alone). */
  speakerAt(sc, t) {
    if (!sc.dialogue) return null;
    const k = this._segIndex(sc, t), g = k >= 0 ? sc.segs[k] : null;
    return g && g.who && t < g.mouthEnd && (sc.scene.chars || []).some((c) => c.id === g.who) ? g.who : '';
  }

  _enter(i, fresh) {
    const sc = this.scenes[i]; this.lastScene = i; this.lastSeg = -1;
    this.hooks.onScene && this.hooks.onScene(i);
    if (!fresh) return;
    if (this.settings.sfx) this.audio.sfx(sc.scene.sfx);
  }
  /** a new segment (the narration, or one character's line) starts: its voice plays */
  _say(i, k, fresh) {
    this.lastSeg = k;
    if (!fresh || k < 0) return;
    const g = this.scenes[i].segs[k], a = this.audio, st = this.settings;
    if ((st.voiceMode === 'ai' || st.voiceMode === 'eleven') && g.buf) a.playVoice(g.buf);
    else if (st.voiceMode === 'device' && !this.exporting) a.speak(g.text, this.deviceVoiceFor(g.who));
  }
  /** called every frame while playing: starts the scene's sound and each voice line when its moment comes (always: recording; only near their start: playing from a seek) */
  _follow(i, time, always) {
    const sc = this.scenes[i];
    if (i !== this.lastScene) this._enter(i, always || time - sc.start < 0.35);
    const rel = time - sc.start, k = this._segIndex(sc, rel);
    if (k !== this.lastSeg) this._say(i, k, always || (k >= 0 && rel - sc.segs[k].start < 0.35));
  }

  /** blows that landed since the last frame make their own sound (only in scenes with choreography, and only while playing straight through) */
  _blows(i, from, to) {
    if (!this.settings.sfx || from === undefined || from === null || to <= from || to - from > 0.3) return;
    const sc = this.scenes[i]; if (!sc || !hasActs(sc.scene)) return;
    const M = motionOf(sc.scene, sc.dur), a = from - sc.start, b = to - sc.start; let heavy = false, any = false;
    for (const im of M.impacts) if (im.t > a && im.t <= b) { any = true; if (im.force === 'heavy') heavy = true; }
    if (any) this.audio.sfx(heavy ? 'impact' : 'punch');
  }

  play() {
    if (this.playing || !this.scenes.length) return;
    this._lastT = null;
    if (this.time >= this.total - 0.05) this.time = 0;
    const a = this.audio; a.ensure();
    this.playing = true; this.t0 = performance.now() - this.time * 1000; this.lastScene = -1;
    if (this.settings.music) a.startMusic(this._look());
    this.raf = requestAnimationFrame(this._loop);
  }
  _look() { const s = this.settings.style; return s.look !== 'auto' ? s.look : ((this.scenes[this.sceneAt(this.time)] || {}).scene || {}).time || 'day'; }

  pause() {
    this.playing = false; cancelAnimationFrame(this.raf); this._lastT = null;
    this.audio.stopAll(); this.lastScene = -1;
  }

  seek(time) {
    this.time = Math.max(0, Math.min(time, this.total - 0.001));
    this._lastT = null;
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
    this._follow(i, this.time, false);
    this._blows(i, this._lastT, this.time);
    this._lastT = this.time;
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
    let lastT = null;
    try {
      await new Promise((resolve, reject) => {
        const tick = (now) => {
          if (!this.exporting) return reject(new Error('Export cancelled'));
          if (hiddenAt) return requestAnimationFrame(tick);
          const t = (now - this.t0) / 1000; this.time = Math.min(t, this.total);
          const i = this.renderAt(Math.min(t, this.total - 0.001));
          this._follow(i, t, true);
          this._blows(i, lastT, this.time); lastT = this.time;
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
