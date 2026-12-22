const CHORDS = {
  meadow: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]],
  valley: [[62, 66, 69], [59, 62, 66], [67, 71, 74], [69, 73, 76]],
  snow: [[57, 60, 64], [65, 69, 72], [60, 64, 67], [67, 71, 74]],
  forge: [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54]]
};
const LEAD = [0, 2, 1, 2, 3, 2, 1, 2, 0, 1, 2, 3, 4, 3, 2, 1];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export class TdAudio {
  constructor(prefs) {
    this.music = prefs.music;
    this.sfx = prefs.sfx;
    this.theme = 'meadow';
    this.battle = false;
    this.last = {};
    const unlock = () => this._unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => {
      if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume();
    });
  }

  _unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    const comp = c.createDynamicsCompressor();
    comp.connect(c.destination);
    this.sfxBus = c.createGain();
    this.sfxBus.gain.value = this.sfx ? 0.5 : 0;
    this.sfxBus.connect(comp);
    this.bgmBus = c.createGain();
    this.bgmBus.gain.value = this.music ? 0.2 : 0;
    this.bgmBus.connect(comp);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.step = 0;
    this.next = c.currentTime + 0.1;
    setInterval(() => this._schedule(), 60);
  }

  _tone(f, dur, type, vol, { to, at = 0, bus = this.sfxBus, attack = 0.008 } = {}) {
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  _hiss(dur, vol, freq, { to, at = 0, bus = this.sfxBus, type = 'lowpass', q = 0.8 } = {}) {
    const t = this.ctx.currentTime + at;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.bgmBus && bus === this.bgmBus ? this.bgmBus : bus);
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }

  _schedule() {
    const c = this.ctx;
    if (!this.music || c.state !== 'running') {
      this.next = c.currentTime + 0.1;
      return;
    }
    const len = this.battle ? 0.17 : 0.21;
    while (this.next < c.currentTime + 0.2) {
      const at = Math.max(0, this.next - c.currentTime);
      const s = this.step % 16;
      const ch = CHORDS[this.theme][Math.floor(this.step / 16) % 4];
      const o = { at, bus: this.bgmBus };
      const li = LEAD[(s + (Math.floor(this.step / 64) % 2) * 3) % 16];
      if (s % 2 === 0 || this.battle) this._tone(hz(ch[li % 3] + 12 * (1 + Math.floor(li / 3))), 0.32, 'triangle', 0.2, o);
      if (s === 0) for (const n of ch) this._tone(hz(n), len * 15, 'sine', 0.13, { ...o, attack: 0.25 });
      if (s % 4 === 0) this._tone(hz(ch[0] - 24 + (s === 12 ? 7 : 0)), 0.34, 'triangle', 0.5, o);
      if (this.battle) {
        if (s % 8 === 0) this._tone(130, 0.18, 'sine', 0.9, { ...o, to: 45 });
        if (s % 8 === 4) this._hiss(0.13, 0.35, 1800, { ...o, type: 'bandpass' });
        if (s % 2) this._hiss(0.04, 0.12, 7000, { ...o, type: 'highpass' });
      }
      this.next += len;
      this.step += 1;
    }
  }

  setMusic(on) {
    this.music = on;
    if (this.ctx) this.bgmBus.gain.setTargetAtTime(on ? 0.2 : 0, this.ctx.currentTime, 0.08);
  }

  setSfx(on) {
    this.sfx = on;
    if (this.ctx) this.sfxBus.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.03);
  }

  play(name) {
    if (!this.ctx || !this.sfx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] || 0) < 0.055) return;
    this.last[name] = now;
    const v = 0.94 + Math.random() * 0.12;
    const T = (f, d, t, g, o) => this._tone(f * v, d, t, g, o);
    const N = (...a) => this._hiss(...a);
    switch (name) {
      case 'arrow': T(900, 0.07, 'triangle', 0.13, { to: 300 }); N(0.06, 0.12, 3500, { type: 'bandpass' }); break;
      case 'snipe': N(0.22, 0.4, 3000, { to: 300 }); T(300, 0.14, 'square', 0.12, { to: 70 }); break;
      case 'orb': T(520, 0.2, 'sine', 0.2, { to: 1100 }); T(780, 0.2, 'sine', 0.09, { to: 1500 }); break;
      case 'bomb': T(170, 0.2, 'sine', 0.5, { to: 50 }); N(0.12, 0.3, 900, { to: 200 }); break;
      case 'rocket': N(0.35, 0.22, 700, { to: 2600, type: 'bandpass' }); break;
      case 'ice': T(1400, 0.2, 'sine', 0.1, { to: 900 }); T(2100, 0.25, 'sine', 0.06, { at: 0.03 }); break;
      case 'bolt': N(0.16, 0.3, 5000, { to: 900, type: 'bandpass', q: 2 }); T(120, 0.1, 'sawtooth', 0.12, { to: 60 }); break;
      case 'beam': T(240, 0.16, 'sawtooth', 0.05, { to: 260 }); break;
      case 'boom': T(110, 0.35, 'sine', 0.6, { to: 34 }); N(0.4, 0.45, 1500, { to: 120 }); break;
      case 'slash': N(0.14, 0.26, 2400, { to: 700, type: 'bandpass' }); break;
      case 'hit': T(220, 0.05, 'square', 0.05, { to: 140 }); break;
      case 'die': N(0.12, 0.16, 2600, { to: 500 }); T(420, 0.12, 'square', 0.05, { to: 110 }); break;
      case 'coin': T(1046, 0.08, 'sine', 0.12); T(1568, 0.14, 'sine', 0.11, { at: 0.06 }); break;
      case 'build': N(0.1, 0.3, 700); T(392, 0.12, 'triangle', 0.25, { to: 523 }); T(784, 0.2, 'triangle', 0.2, { at: 0.1 }); break;
      case 'upgrade': [523, 659, 784, 1046].forEach((f, i) => T(f, 0.2, 'triangle', 0.2, { at: i * 0.06 })); break;
      case 'sell': T(700, 0.14, 'triangle', 0.2, { to: 350 }); break;
      case 'skill': T(330, 0.3, 'triangle', 0.28, { to: 880 }); N(0.35, 0.2, 700, { to: 4000, type: 'bandpass' }); break;
      case 'horn': [294, 392, 494].forEach((f, i) => T(f, 0.5, 'sawtooth', 0.09, { at: i * 0.1, attack: 0.04 })); break;
      case 'wave': [196, 294, 392].forEach((f, i) => T(f, 0.45, 'sawtooth', 0.1, { at: i * 0.13, attack: 0.04 })); break;
      case 'boss': [98, 92, 82].forEach((f, i) => T(f, 0.7, 'sawtooth', 0.22, { at: i * 0.32, attack: 0.06 })); N(1, 0.2, 300); break;
      case 'castle': T(130, 0.3, 'square', 0.2, { to: 50 }); N(0.3, 0.4, 600); break;
      case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => T(f, 0.45, 'triangle', 0.26, { at: i * 0.13 })); break;
      case 'lose': [392, 349, 311, 233].forEach((f, i) => T(f, 0.5, 'triangle', 0.26, { at: i * 0.2 })); break;
      case 'click': T(660, 0.05, 'triangle', 0.14); break;
      default: throw new Error(`沒有這個音效：${name}`);
    }
  }
}
