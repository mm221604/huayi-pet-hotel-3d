const TRACKS = { run: './racing/assets/audio/bgm_ice.mp3', boss: './racing/assets/audio/bgm_volcano.mp3', menu: './racing/assets/audio/bgm_lobby.mp3' };

export class Sound {
  constructor(save) {
    this.music = save.music;
    this.sfx = save.sfx;
    this.ctx = null;
    this.el = null;
    this.track = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.out).connect(this.ctx.destination);
      const n = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, n, n);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.play(this.track || 'menu', true);
  }

  play(name, force) {
    if (this.track === name && !force) return;
    if (this.track !== name || !this.el) {
      if (this.el) this.el.pause();
      this.el = new Audio(TRACKS[name]);
      this.el.loop = true;
      this.el.volume = name === 'menu' ? 0.3 : 0.42;
    }
    this.track = name;
    if (this.music && this.ctx) this.el.play().catch(() => { this.track = null; });
  }

  setMusic(on) {
    this.music = on;
    if (!this.el) return;
    if (on) this.el.play().catch(() => { this.track = null; });
    else this.el.pause();
  }

  duck(paused) {
    if (this.el && this.music) this.el.volume = paused ? 0.12 : 0.42;
  }

  tone(f, dur, { type = 'sine', vol = 0.2, to = null, delay = 0 } = {}) {
    if (!this.ctx || !this.sfx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur);
  }

  noise(dur, { f = 1200, to = null, q = 0.8, vol = 0.3, type = 'lowpass', delay = 0 } = {}) {
    if (!this.ctx || !this.sfx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b).connect(g).connect(this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur);
  }

  shot() { this.tone(900, 0.09, { type: 'square', vol: 0.07, to: 180 }); this.noise(0.07, { f: 3800, to: 700, vol: 0.13 }); }
  hit() { this.tone(1500, 0.05, { type: 'triangle', vol: 0.09, to: 900 }); }
  boom(k = 1) { this.noise(0.6 * k, { f: 1600, to: 60, vol: 0.55 }); this.tone(120, 0.45 * k, { vol: 0.45, to: 32 }); }
  jump() { this.tone(280, 0.16, { type: 'triangle', vol: 0.16, to: 640 }); }
  slide() { this.noise(0.35, { f: 2400, to: 500, vol: 0.18, type: 'bandpass' }); }
  land() { this.noise(0.1, { f: 420, vol: 0.25 }); }
  step() { this.noise(0.035, { f: 900, vol: 0.07 }); }
  swish() { this.noise(0.14, { f: 900, to: 3000, vol: 0.1, type: 'bandpass' }); }
  bone(n) { this.tone(760 * Math.pow(1.0595, Math.min(n, 14)), 0.1, { type: 'triangle', vol: 0.12 }); }
  power() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', vol: 0.16, delay: i * 0.06 })); }
  hurt() { this.tone(520, 0.22, { type: 'sawtooth', vol: 0.16, to: 170 }); this.noise(0.2, { f: 900, vol: 0.3 }); }
  warn() { [0, 0.22, 0.44].forEach((d) => this.tone(640, 0.15, { type: 'square', vol: 0.09, delay: d })); }
  laser() { this.tone(200, 0.4, { type: 'sawtooth', vol: 0.11, to: 1100 }); }

  bark(big) {
    const go = (delay, k) => {
      this.tone(430 * k, 0.15, { type: 'sawtooth', vol: big ? 0.3 : 0.14, to: 190 * k, delay });
      this.noise(0.13, { f: 1300 * k, to: 500, q: 2.5, vol: big ? 0.5 : 0.22, type: 'bandpass', delay });
    };
    go(0, 1);
    go(0.17, 1.12);
    if (big) this.noise(1.1, { f: 900, to: 50, vol: 0.5, delay: 0.1 });
  }
}
