export class GameAudio {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.intensity = 0;
    this.step = 0;
    this.nextBeat = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = (this.ctx = new AC());
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -16;
      this.comp.ratio.value = 5;
      this.master = c.createGain();
      this.master.gain.value = 0.75;
      this.master.connect(this.comp).connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ir = c.createBuffer(2, c.sampleRate * 1.9, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const b = ir.getChannelData(ch);
        for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3.2);
      }
      this.verb = c.createConvolver();
      this.verb.buffer = ir;
      const wet = c.createGain();
      wet.gain.value = 0.32;
      this.verb.connect(wet).connect(this.master);
      this.music = c.createGain();
      this.music.gain.value = this.musicOn ? 0.5 : 0;
      this.music.connect(this.master);
      this.music.connect(this.verb);
      this.startAmbience();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  startAmbience() {
    const c = this.ctx;
    [[900, 0.05, 'highpass'], [320, 0.09, 'lowpass']].forEach(([f, v, type]) => {
      const s = c.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const q = c.createBiquadFilter();
      q.type = type;
      q.frequency.value = f;
      const g = c.createGain();
      g.gain.value = v;
      s.connect(q).connect(g).connect(this.master);
      s.start();
    });
  }

  out(vol, pan, verb) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = vol;
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan || 0));
    g.connect(p);
    p.connect(this.master);
    if (verb) p.connect(this.verb);
    return g;
  }

  burst(dest, { t = 0, dur = 0.1, freq = 1000, end = freq, type = 'lowpass', vol = 1, q = 0.7, attack = 0.001 }) {
    const c = this.ctx;
    const n = c.currentTime + t;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, n);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, end), n + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, n);
    g.gain.exponentialRampToValueAtTime(vol, n + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
    s.connect(f).connect(g).connect(dest);
    s.start(n, Math.random() * 1.5, dur + 0.05);
  }

  tone(dest, { t = 0, dur = 0.1, freq = 200, end = freq, type = 'sine', vol = 1, attack = 0.002 }) {
    const c = this.ctx;
    const n = c.currentTime + t;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, n);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, end), n + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, n);
    g.gain.exponentialRampToValueAtTime(vol, n + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
    o.connect(g).connect(dest);
    o.start(n);
    o.stop(n + dur + 0.05);
  }

  play(name, vol = 1, pan = 0) {
    if (!this.ctx || this.ctx.state !== 'running' || vol < 0.01) return;
    const j = 0.94 + Math.random() * 0.12;
    const verb = /rifle|shotgun|boom|thunder|howl|enemyShot|gate|bark/.test(name);
    const o = this.out(vol, pan, verb);
    const B = (p) => this.burst(o, p);
    const T = (p) => this.tone(o, p);
    switch (name) {
      case 'rifle':
        B({ dur: 0.05, freq: 7000 * j, end: 1800, vol: 0.55 });
        B({ dur: 0.17, freq: 1700 * j, end: 160, vol: 0.75 });
        T({ dur: 0.11, freq: 165 * j, end: 46, vol: 0.75 });
        B({ t: 0.03, dur: 0.05, freq: 3600, type: 'bandpass', q: 5, vol: 0.16 });
        break;
      case 'shotgun':
        B({ dur: 0.07, freq: 6000, end: 900, vol: 0.9 });
        B({ dur: 0.42, freq: 1200 * j, end: 90, vol: 1.2 });
        T({ dur: 0.26, freq: 120 * j, end: 32, vol: 1.2 });
        break;
      case 'enemyShot':
        T({ dur: 0.14, freq: 1300 * j, end: 190, type: 'sawtooth', vol: 0.22 });
        B({ dur: 0.1, freq: 2600, end: 400, vol: 0.3 });
        break;
      case 'boom':
        B({ dur: 1.3, freq: 1500 * j, end: 50, vol: 1.5 });
        T({ dur: 0.8, freq: 95 * j, end: 24, vol: 1.5 });
        B({ dur: 0.09, freq: 8000, end: 2000, vol: 0.6 });
        break;
      case 'hit':
        T({ dur: 0.05, freq: 1500, end: 1050, type: 'triangle', vol: 0.32 });
        break;
      case 'crit':
        T({ dur: 0.09, freq: 2300, end: 1500, type: 'triangle', vol: 0.42 });
        T({ t: 0.02, dur: 0.1, freq: 3100, vol: 0.16 });
        break;
      case 'kill':
        T({ dur: 0.07, freq: 900, type: 'triangle', vol: 0.35 });
        T({ t: 0.06, dur: 0.16, freq: 1350, type: 'triangle', vol: 0.35 });
        break;
      case 'metal':
        B({ dur: 0.06, freq: 4200 * j, type: 'bandpass', q: 7, vol: 0.5 });
        break;
      case 'magOut':
        B({ dur: 0.05, freq: 2300, type: 'bandpass', q: 3, vol: 0.55 });
        T({ dur: 0.05, freq: 300, end: 150, vol: 0.2 });
        break;
      case 'magIn':
        B({ dur: 0.06, freq: 1500, type: 'bandpass', q: 2.5, vol: 0.8 });
        T({ dur: 0.07, freq: 240, end: 110, vol: 0.4 });
        break;
      case 'bolt':
        B({ dur: 0.05, freq: 3000, type: 'bandpass', q: 4, vol: 0.55 });
        B({ t: 0.08, dur: 0.05, freq: 2100, type: 'bandpass', q: 4, vol: 0.65 });
        break;
      case 'empty':
        B({ dur: 0.03, freq: 3500, type: 'bandpass', q: 6, vol: 0.4 });
        break;
      case 'step':
        B({ dur: 0.08, freq: 620 * j, end: 200, vol: 0.2 });
        B({ t: 0.01, dur: 0.06, freq: 4200 * j, type: 'bandpass', q: 1, vol: 0.05 });
        break;
      case 'hurt':
        B({ dur: 0.18, freq: 750, end: 120, vol: 0.8 });
        T({ dur: 0.2, freq: 620, end: 360, type: 'triangle', vol: 0.22 });
        break;
      case 'bark':
        for (let i = 0; i < 2; i++) {
          T({ t: i * 0.17, dur: 0.13, freq: 330 * j, end: 165, type: 'sawtooth', vol: 0.42, attack: 0.01 });
          B({ t: i * 0.17, dur: 0.12, freq: 950, type: 'bandpass', q: 1.6, vol: 0.6, attack: 0.008 });
        }
        break;
      case 'howl':
        T({ dur: 0.55, freq: 290, end: 620, type: 'triangle', vol: 0.34, attack: 0.12 });
        T({ t: 0.45, dur: 1.3, freq: 620, end: 410, type: 'triangle', vol: 0.32, attack: 0.1 });
        break;
      case 'sniff':
        for (let i = 0; i < 3; i++) B({ t: i * 0.13, dur: 0.1, freq: 2300, type: 'bandpass', q: 1.4, vol: 0.34, attack: 0.045 });
        T({ t: 0.1, dur: 0.9, freq: 130, end: 420, vol: 0.18, attack: 0.3 });
        break;
      case 'pant':
        B({ dur: 0.22, freq: 1300, type: 'bandpass', q: 1.1, vol: 0.2, attack: 0.08 });
        break;
      case 'beep':
        T({ dur: 0.06, freq: 1900, type: 'square', vol: 0.12 });
        break;
      case 'pickup':
        T({ dur: 0.08, freq: 660, type: 'triangle', vol: 0.3 });
        T({ t: 0.07, dur: 0.14, freq: 990, type: 'triangle', vol: 0.3 });
        break;
      case 'objective':
        [392, 523, 784].forEach((f, i) => T({ t: i * 0.11, dur: 0.4, freq: f, type: 'triangle', vol: 0.26 }));
        break;
      case 'warn':
        for (let i = 0; i < 2; i++) T({ t: i * 0.2, dur: 0.15, freq: 720, type: 'square', vol: 0.12 });
        break;
      case 'gate':
        B({ dur: 1.8, freq: 420, end: 130, type: 'bandpass', q: 2, vol: 1.1, attack: 0.2 });
        T({ dur: 1.7, freq: 62, end: 88, type: 'sawtooth', vol: 0.28, attack: 0.2 });
        break;
      case 'stomp':
        T({ dur: 0.3, freq: 82, end: 27, vol: 1.1 });
        B({ dur: 0.2, freq: 420, end: 70, vol: 0.7 });
        break;
      case 'thunder':
        B({ dur: 3.4, freq: 420, end: 45, vol: 1.1, attack: 0.05 });
        B({ t: 0.35, dur: 2.6, freq: 210, end: 40, vol: 0.9, attack: 0.3 });
        break;
      case 'whoosh':
        B({ dur: 0.28, freq: 500, end: 1900, type: 'bandpass', q: 1.2, vol: 0.5, attack: 0.09 });
        break;
    }
  }

  setMusic(on) {
    this.musicOn = on;
    if (this.ctx) this.music.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.2);
  }

  update() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.musicOn) return;
    const c = this.ctx;
    if (this.nextBeat < c.currentTime) this.nextBeat = c.currentTime + 0.05;
    while (this.nextBeat < c.currentTime + 0.2) {
      this.beat(this.nextBeat - c.currentTime, this.step++);
      this.nextBeat += 60 / 112 / 4;
    }
  }

  beat(t, s) {
    const m = this.music;
    const i = this.intensity;
    const bar = Math.floor(s / 16) % 8;
    const root = [36.7, 36.7, 43.65, 32.7, 36.7, 36.7, 48.99, 41.2][bar];
    const k = s % 16;
    if (k === 0) {
      [1, 1.5, 2].forEach((x, n) => this.tone(m, { t, dur: 2.3, freq: root * 2 * x * (1 + n * 0.002), type: 'sawtooth', vol: 0.028, attack: 0.7 }));
      this.tone(m, { t, dur: 2.2, freq: root, vol: 0.2, attack: 0.3 });
    }
    if (i > 0) {
      if ([0, 3, 6, 10, 12, 14].includes(k)) this.tone(m, { t, dur: 0.19, freq: root * 2, end: root * 1.98, type: 'sawtooth', vol: 0.07 });
      if (k === 0 || k === 10) this.tone(m, { t, dur: 0.24, freq: 115, end: 36, vol: 0.5 });
      if (k === 4 || k === 12) this.burst(m, { t, dur: 0.2, freq: 1900, type: 'bandpass', q: 0.8, vol: 0.24 });
      if (k % 2 === 0) this.burst(m, { t, dur: 0.04, freq: 8000, type: 'highpass', vol: 0.05 });
    }
    if (i > 1) {
      const line = [0, 3, 7, 10, 12, 10, 7, 3];
      this.tone(m, { t, dur: 0.12, freq: root * 8 * Math.pow(2, line[(s + bar) % 8] / 12), type: 'square', vol: 0.018 });
      if (k === 8) this.tone(m, { t, dur: 0.2, freq: 95, end: 36, vol: 0.45 });
    }
  }
}
