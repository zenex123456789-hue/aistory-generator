// WebAudio: generated background music, sound effects and narration playback.
// Everything routes through one graph so it can be recorded into the exported video.
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

const MOODS = {
  day: { bpm: 104, root: 60, chords: [[0, 4, 7], [9, 0, 4], [5, 9, 0], [7, 11, 2]], lead: 'triangle', bass: 0.5, swing: 0 },
  sunset: { bpm: 84, root: 57, chords: [[0, 3, 7], [8, 0, 3], [3, 7, 10], [10, 2, 5]], lead: 'sine', bass: 0.55, swing: 0.08 },
  night: { bpm: 70, root: 55, chords: [[0, 3, 7], [5, 8, 0], [8, 0, 3], [7, 10, 2]], lead: 'sine', bass: 0.5, swing: 0 },
};

export class AudioEngine {
  constructor() { this.ctx = null; this.musicOn = false; this.voiceSrc = null; this.noiseBuf = null; this.musicVol = 0.16; this.sfxVol = 0.5; this.voiceVol = 1; }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 1;
    this.music = this.ctx.createGain(); this.music.gain.value = this.musicVol;
    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = this.sfxVol;
    this.voice = this.ctx.createGain(); this.voice.gain.value = this.voiceVol;
    this.music.connect(this.master); this.sfxBus.connect(this.master); this.voice.connect(this.master);
    this.master.connect(this.ctx.destination);
    try { this.dest = this.ctx.createMediaStreamDestination(); this.master.connect(this.dest); } catch { this.dest = null; }
    const len = this.ctx.sampleRate * 1.5, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = b;
    return this.ctx;
  }

  setVolumes({ music, sfx }) {
    if (music !== undefined) this.musicVol = music;
    if (sfx !== undefined) this.sfxVol = sfx;
    if (this.ctx) { this.music.gain.value = this.musicVol; this.sfxBus.gain.value = this.sfxVol; }
  }

  // ---------- music ----------
  startMusic(look = 'day') {
    const ctx = this.ensure(); if (!ctx) return;
    this.stopMusic();
    this.mood = MOODS[look] || MOODS.day;
    this.step = 0; this.nextTime = ctx.currentTime + 0.12; this.musicOn = true;
    this.music.gain.cancelScheduledValues(ctx.currentTime);
    this.music.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.music.gain.linearRampToValueAtTime(this.musicVol, ctx.currentTime + 1.2);
    this.timer = setInterval(() => this._schedule(), 90);
  }
  stopMusic() {
    this.musicOn = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  _schedule() {
    if (!this.musicOn || !this.ctx) return;
    const m = this.mood, stepDur = 60 / m.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.35) {
      this._step(this.step, this.nextTime + (this.step % 2 ? stepDur * m.swing : 0), stepDur);
      this.nextTime += stepDur; this.step++;
    }
  }
  _tone(freq, t, dur, type, vol, dest) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.music); o.start(t); o.stop(t + dur + 0.05);
  }
  _noise(t, dur, vol, type, freq, dest) {
    const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.music); s.start(t); s.stop(t + dur + 0.05);
  }
  _step(n, t, d) {
    const m = this.mood, bar = Math.floor(n / 8) % m.chords.length, chord = m.chords[bar], k = n % 8;
    const root = m.root;
    if (k === 0 || k === 4) this._tone(mtof(root - 12 + chord[0]), t, d * 3.6, 'sine', m.bass, this.music);
    const arp = [0, 1, 2, 1, 2, 1, 0, 1][k];
    if (k % 2 === 0 || m.bpm > 90) this._tone(mtof(root + 12 + chord[arp] + (k === 6 ? 12 : 0)), t, d * 1.6, m.lead, 0.16, this.music);
    if (k === 0) for (const c of chord) this._tone(mtof(root + c), t, d * 7.5, 'sine', 0.07, this.music);
    if (k === 0 || k === 4) { // soft kick
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.14);
      g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.2);
    }
    if (k % 2 === 1) this._noise(t, 0.05, 0.06, 'highpass', 7000, this.music);
  }

  // ---------- sound effects ----------
  sfx(name) {
    const ctx = this.ensure(); if (!ctx || !name || name === 'none') return;
    const t = ctx.currentTime + 0.02, out = this.sfxBus;
    switch (name) {
      case 'whoosh': {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = this.noiseBuf; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.45);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.7, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.6); break;
      }
      case 'pop': { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.12); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2); break; }
      case 'boom': {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.7);
        g.gain.setValueAtTime(1.0, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1);
        this._noise(t, 0.5, 0.5, 'lowpass', 600, out); break;
      }
      case 'ding': this._tone(1318, t, 1.1, 'sine', 0.35, out); this._tone(1976, t + 0.04, 0.9, 'sine', 0.2, out); break;
      case 'crowd': {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.45, t + 0.5); g.gain.linearRampToValueAtTime(0.0001, t + 2.0);
        s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 2.1); break;
      }
      case 'sad': [392, 349, 311, 262].forEach((f, i) => this._tone(f, t + i * 0.22, 0.5, 'triangle', 0.3, out)); break;
      case 'riser': {      // power building up
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(900, t + 1.6);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 1.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.75); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1.8);
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g2 = ctx.createGain(); s.buffer = this.noiseBuf; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + 1.6);
        g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(0.45, t + 1.5); g2.gain.exponentialRampToValueAtTime(0.0001, t + 1.75); s.connect(f); f.connect(g2); g2.connect(out); s.start(t); s.stop(t + 1.8); break;
      }
      case 'zap': {        // electric crack
        this._noise(t, 0.22, 0.7, 'highpass', 2500, out);
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.25);
        g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35); break;
      }
      case 'glitch': for (let i = 0; i < 6; i++) this._tone(200 + ((i * 937) % 1500), t + i * 0.045, 0.05, i % 2 ? 'square' : 'sawtooth', 0.16, out); this._noise(t, 0.3, 0.22, 'highpass', 4000, out); break;
      case 'impact': {     // heavy hit
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.5);
        g.gain.setValueAtTime(1.0, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.8);
        this._noise(t, 0.28, 0.8, 'lowpass', 3000, out); break;
      }
      case 'punch': {      // a blow landing (blows in a choreographed fight play this by themselves)
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.16);
        g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
        this._noise(t, 0.09, 0.6, 'lowpass', 2200, out); break;
      }
      case 'shimmer': [1568, 1976, 2349, 2637].forEach((f, i) => this._tone(f, t + i * 0.07, 1.1, 'sine', 0.13, out)); break;
      case 'rumble': {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 140;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 2.2); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 2.3); break;
      }
      case 'laser': {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.5);
        g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.6); break;
      }
      default: break;
    }
  }

  // ---------- narration ----------
  decodePcm(b64, sampleRate = 24000) {
    const ctx = this.ensure();
    const bin = atob(b64), n = Math.floor(bin.length / 2);
    const buf = ctx.createBuffer(1, n, sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) { let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); if (v & 0x8000) v -= 0x10000; ch[i] = v / 32768; }
    return buf;
  }
  playVoice(buffer, delay = 0.05) {
    const ctx = this.ensure(); if (!ctx || !buffer) return;
    this.stopVoice();
    const s = ctx.createBufferSource(); s.buffer = buffer; s.connect(this.voice); s.start(ctx.currentTime + delay);
    this.voiceSrc = s;
  }
  stopVoice() { try { this.voiceSrc && this.voiceSrc.stop(); } catch { /* already stopped */ } this.voiceSrc = null; }

  // Device voice (preview only: browsers can't capture it into a recording)
  voices() { return ('speechSynthesis' in window) ? speechSynthesis.getVoices() : []; }
  speak(text, { voice, rate = 1, lang, pitch = 1 } = {}) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = Math.max(0.6, Math.min(1.6, rate)); u.pitch = Math.max(0.5, Math.min(1.6, pitch));
    const vs = this.voices();
    const v = vs.find(x => x.name === voice) || (lang && vs.find(x => x.lang && x.lang.startsWith(lang)));
    if (v) { u.voice = v; u.lang = v.lang; }
    speechSynthesis.speak(u);
  }
  stopSpeech() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  stopAll() { this.stopMusic(); this.stopVoice(); this.stopSpeech(); }
}
