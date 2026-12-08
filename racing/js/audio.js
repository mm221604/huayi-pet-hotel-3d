export class RacingAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch (e) {
      return null;
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  _tone(freq, dur, type = 'triangle', gainVal = 0.14, freqEnd = null, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (e) {
      // ignore audio context failures
    }
  }

  playCountdown(isGo = false) {
    if (isGo) {
      this._tone(880, 0.28, 'triangle', 0.18, 1175);
    } else {
      this._tone(440, 0.16, 'sine', 0.14);
    }
  }

  playCoin() {
    this._tone(988, 0.08, 'sine', 0.12);
    this._tone(1319, 0.16, 'sine', 0.12, null, 0.06);
  }

  playBoost() {
    this._tone(240, 0.26, 'sawtooth', 0.11, 720);
  }

  playNitroReady() {
    this._tone(660, 0.09, 'triangle', 0.12);
    this._tone(990, 0.16, 'triangle', 0.14, null, 0.07);
  }

  playNitroBoost() {
    this._tone(220, 0.42, 'sawtooth', 0.13, 980);
    this._tone(440, 0.38, 'triangle', 0.12, 1320, 0.04);
  }

  playItemTick() {
    this._tone(640 + Math.random() * 240, 0.05, 'square', 0.05);
  }

  playItemReady() {
    this._tone(587, 0.08, 'triangle', 0.13);
    this._tone(880, 0.18, 'triangle', 0.15, null, 0.07);
  }

  playItemUse(kind) {
    if (kind === 'fish') this._tone(260, 0.36, 'sawtooth', 0.13, 880);
    else if (kind === 'bone') this._tone(520, 0.22, 'triangle', 0.14, 240);
    else if (kind === 'yarn') this._tone(360, 0.14, 'sine', 0.13, 180);
    else if (kind === 'shield') this._tone(440, 0.28, 'sine', 0.13, 880);
  }

  playSpinOut() {
    this._tone(540, 0.34, 'sawtooth', 0.12, 130);
  }

  playShieldBlock() {
    this._tone(720, 0.12, 'sine', 0.15, 1280);
  }

  playUnlock() {
    [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.16, 'triangle', 0.14, null, i * 0.08));
  }

  playFinish(rank) {
    const notes = rank === 1 ? [523, 659, 784, 1046] : [440, 554, 659];
    notes.forEach((f, i) => this._tone(f, 0.24, 'triangle', 0.15, null, i * 0.11));
  }
}
