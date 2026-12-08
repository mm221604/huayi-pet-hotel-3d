const RACING_BGM_PATHS = {
  lobby: './racing/assets/audio/bgm_lobby.mp3',
  park: './racing/assets/audio/bgm_park.mp3',
  sakura: './racing/assets/audio/bgm_sakura.mp3',
  volcano: './racing/assets/audio/bgm_volcano.mp3',
  ice: './racing/assets/audio/bgm_ice.mp3',
  results: './racing/assets/audio/bgm_results.mp3'
};

export class RacingAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;

    this.bgmEnabled = true;
    try {
      const saved = window.localStorage.getItem('huayi_racing_bgm_on');
      if (saved === '0') this.bgmEnabled = false;
    } catch (e) {
      this.bgmEnabled = true;
    }

    this.bgmAudio = null;
    this.bgmKey = 'lobby';
    this._loadedBgmKey = null;
    this._finalLap = false;
    this._engineOsc = null;
    this._engineGain = null;
    this._engineFilter = null;
    this._bindUnlock();
  }

  _bindUnlock() {
    const unlock = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.bgmAudio && this.bgmEnabled && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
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

  _ensureBgm() {
    if (!this.bgmAudio) {
      this.bgmAudio = new Audio();
      this.bgmAudio.loop = true;
      this.bgmAudio.preload = 'auto';
      this.bgmAudio.volume = 0.36;
    }
    return this.bgmAudio;
  }

  setBgm(key = 'lobby') {
    const targetKey = RACING_BGM_PATHS[key] ? key : 'lobby';
    this.bgmKey = targetKey;
    const el = this._ensureBgm();
    if (this._loadedBgmKey !== targetKey) {
      this._loadedBgmKey = targetKey;
      el.src = RACING_BGM_PATHS[targetKey];
    }
    el.playbackRate = this._finalLap ? 1.12 : 1.0;
    if (!this.bgmEnabled) {
      el.pause();
      return;
    }
    if (el.paused) {
      el.play().catch(() => {});
    }
  }

  setFinalLap(isFinal) {
    this._finalLap = !!isFinal;
    if (this.bgmAudio) {
      this.bgmAudio.playbackRate = this._finalLap ? 1.12 : 1.0;
    }
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    try {
      window.localStorage.setItem('huayi_racing_bgm_on', this.bgmEnabled ? '1' : '0');
    } catch (e) {
      // ignore storage failure
    }
    if (this.bgmAudio) {
      if (this.bgmEnabled) this.bgmAudio.play().catch(() => {});
      else this.bgmAudio.pause();
    } else if (this.bgmEnabled) {
      this.setBgm(this.bgmKey);
    }
    return this.bgmEnabled;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled && this._engineGain && this.ctx) {
      this._engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
    return this.enabled;
  }

  updateEngine(speedRatio = 0, boosting = false, active = false) {
    if (!this.enabled || !active || !this.ctx || this.ctx.state !== 'running') {
      if (this._engineGain && this.ctx) {
        this._engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      }
      return;
    }
    try {
      if (!this._engineOsc) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 68;
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        gain.gain.value = 0.0001;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        this._engineOsc = osc;
        this._engineFilter = filter;
        this._engineGain = gain;
      }
      const r = Math.max(0, Math.min(1.4, speedRatio));
      const freq = 66 + r * 95 + (boosting ? 34 : 0);
      const cut = 260 + r * 300 + (boosting ? 220 : 0);
      const vol = 0.012 + Math.min(1, r) * 0.016 + (boosting ? 0.006 : 0);
      const now = this.ctx.currentTime;
      this._engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
      this._engineFilter.frequency.setTargetAtTime(cut, now, 0.08);
      this._engineGain.gain.setTargetAtTime(vol, now, 0.06);
    } catch (e) {
      // ignore engine synth failures
    }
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
