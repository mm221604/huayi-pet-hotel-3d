const BGM_TRACKS = {
  lobby: './racing/assets/audio/bgm_lobby.mp3',
  match: './racing/assets/audio/bgm_park.mp3'
};

export class BadmintonAudio {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.bgmEnabled = false;
    try {
      this.bgmEnabled = window.localStorage.getItem('huayi_badminton_bgm_on') === '1';
    } catch (e) {
      this.bgmEnabled = false;
    }
    this.bgmAudio = null;
    this.bgmKey = 'lobby';
    this._loadedKey = null;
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
    if (!this.sfxEnabled) return null;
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

  setBgm(key = 'lobby') {
    const target = BGM_TRACKS[key] ? key : 'lobby';
    this.bgmKey = target;
    if (!this.bgmAudio) {
      this.bgmAudio = new Audio();
      this.bgmAudio.loop = true;
      this.bgmAudio.preload = 'auto';
      this.bgmAudio.volume = 0.22;
    }
    if (this._loadedKey !== target) {
      this._loadedKey = target;
      this.bgmAudio.src = BGM_TRACKS[target];
    }
    if (!this.bgmEnabled) {
      this.bgmAudio.pause();
      return;
    }
    if (this.bgmAudio.paused) {
      this.bgmAudio.play().catch(() => {});
    }
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    try {
      window.localStorage.setItem('huayi_badminton_bgm_on', this.bgmEnabled ? '1' : '0');
    } catch (e) {
      // ignore storage failure
    }
    if (!this.bgmAudio) {
      if (this.bgmEnabled) this.setBgm(this.bgmKey);
    } else if (this.bgmEnabled) {
      this.bgmAudio.play().catch(() => {});
    } else {
      this.bgmAudio.pause();
    }
    return this.bgmEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    return this.sfxEnabled;
  }

  _noiseBurst(dur, filterFreq, gainVal, q = 1.6, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    try {
      const len = Math.max(256, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      const t = ctx.currentTime + delay;
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
    } catch (e) {
      // ignore audio failures
    }
  }

  _tone(freq, dur, type = 'triangle', gainVal = 0.12, freqEnd = null, delay = 0) {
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
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (e) {
      // ignore
    }
  }

  playHit(shotType = 'clear') {
    if (shotType === 'smash') {
      // 跳殺爆音：高張力拍線清脆啪響 + 低頻震盪
      this._tone(195, 0.16, 'triangle', 0.28, 58);
      this._noiseBurst(0.11, 2400, 0.34, 1.1);
      this._tone(1180, 0.06, 'sine', 0.18, 420);
    } else if (shotType === 'drop') {
      // 網前輕搓
      this._tone(720, 0.05, 'sine', 0.08, 420);
      this._noiseBurst(0.04, 1500, 0.09, 1.4);
    } else {
      // 清球／平抽清脆聲
      this._tone(680, 0.07, 'triangle', 0.14, 240);
      this._noiseBurst(0.06, 2100, 0.18, 1.5);
    }
  }

  playNetHit() {
    this._tone(210, 0.09, 'sine', 0.12, 120);
    this._noiseBurst(0.06, 900, 0.08, 2.0);
  }

  playSqueak() {
    this._tone(2200 + Math.random() * 450, 0.045, 'sine', 0.025, 1750);
  }

  playWhistle(matchEnd = false) {
    if (matchEnd) {
      this._tone(2650, 0.14, 'sine', 0.10, 2720);
      this._tone(2680, 0.34, 'sine', 0.11, 2540, 0.18);
    } else {
      this._tone(2580, 0.12, 'sine', 0.09, 2660);
    }
  }

  playApplause() {
    for (let i = 0; i < 6; i++) {
      this._noiseBurst(0.28, 1400 + Math.random() * 900, 0.08, 0.8, i * 0.09);
    }
  }

  playUnlock() {
    [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.16, 'triangle', 0.13, null, i * 0.08));
  }
}
