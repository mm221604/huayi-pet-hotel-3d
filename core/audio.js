(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  class SoundManager {
    constructor() {
      this.muted = false;
      this.ctx = null;
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _tone(freq, dur, type = 'sine', vol = 0.08, delay = 0) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    }

    playCash() {
      this._tone(880, 0.09, 'triangle', 0.09, 0);
      this._tone(1318, 0.16, 'triangle', 0.09, 0.07);
    }

    playRestock() {
      this._tone(523, 0.08, 'sine', 0.07, 0);
      this._tone(659, 0.1, 'sine', 0.07, 0.06);
    }

    playClean() {
      this._tone(740, 0.1, 'sine', 0.06, 0);
    }

    playBubble() {
      this._tone(600, 0.08, 'sine', 0.05, 0);
      this._tone(820, 0.1, 'sine', 0.05, 0.05);
    }

    playLevelUp() {
      this._tone(523, 0.12, 'triangle', 0.1, 0);
      this._tone(659, 0.12, 'triangle', 0.1, 0.1);
      this._tone(784, 0.14, 'triangle', 0.1, 0.2);
      this._tone(1046, 0.28, 'triangle', 0.11, 0.32);
    }

    playWarn() {
      this._tone(260, 0.14, 'sawtooth', 0.04, 0);
    }
  }

  PetShop.Sound = new SoundManager();
})(window);
