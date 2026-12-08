(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  const BGM_PATHS = {
    prep: './assets/audio/bgm_pet_hotel.mp3',
    open: './assets/audio/bgm_pet_open.mp3'
  };

  class SoundManager {
    constructor() {
      this.muted = false;
      this.ctx = null;

      this.bgmMuted = false;
      try {
        this.bgmMuted = global.localStorage.getItem('huayi_pet_bgm_muted') === '1';
      } catch (e) {
        this.bgmMuted = false;
      }
      this.bgmAudio = null;
      this.bgmKey = 'prep';
      this._loadedKey = null;
      this.bgmVolume = 0.34;
      this._unlockBound = false;
      this._bindUnlock();
    }

    _bindUnlock() {
      if (this._unlockBound) return;
      this._unlockBound = true;
      const unlock = () => {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        if (this.bgmAudio && !this.muted && !this.bgmMuted && this.bgmAudio.paused) {
          this.bgmAudio.play().catch(() => {});
        }
      };
      global.addEventListener('pointerdown', unlock, { passive: true });
      global.addEventListener('keydown', unlock, { passive: true });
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

    _ensureBgm() {
      if (!this.bgmAudio) {
        this.bgmAudio = new Audio();
        this.bgmAudio.loop = true;
        this.bgmAudio.preload = 'auto';
        this.bgmAudio.volume = this.bgmVolume;
      }
      return this.bgmAudio;
    }

    playBgm(key = 'prep') {
      const targetKey = BGM_PATHS[key] ? key : 'prep';
      this.bgmKey = targetKey;
      const el = this._ensureBgm();
      if (this._loadedKey !== targetKey) {
        this._loadedKey = targetKey;
        el.src = BGM_PATHS[targetKey];
      }
      if (this.muted || this.bgmMuted) {
        el.pause();
        return;
      }
      if (el.paused) {
        el.play().catch(() => {});
      }
    }

    toggleBgm() {
      this.bgmMuted = !this.bgmMuted;
      try {
        global.localStorage.setItem('huayi_pet_bgm_muted', this.bgmMuted ? '1' : '0');
      } catch (e) {
        // ignore storage errors
      }
      if (this.bgmAudio) {
        if (this.bgmMuted || this.muted) this.bgmAudio.pause();
        else this.bgmAudio.play().catch(() => {});
      } else if (!this.bgmMuted && !this.muted) {
        this.playBgm(this.bgmKey);
      }
      return this.bgmMuted;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.bgmAudio) {
        if (this.muted || this.bgmMuted) this.bgmAudio.pause();
        else this.bgmAudio.play().catch(() => {});
      }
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
