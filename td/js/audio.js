export class TowerDefenseAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmEnabled = false;
    this.sfxEnabled = true;
    this.bgmTimer = null;
    this.step = 0;

    const unlock = () => {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.7;
        this.master.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = this.bgmEnabled ? 0.14 : 0.0;
        this.bgmGain.connect(this.master);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxEnabled ? 0.45 : 0.0;
        this.sfxGain.connect(this.master);
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.bgmEnabled && !this.bgmTimer) {
        this._startBgmLoop();
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  _tone(freq, dur, type = 'triangle', vol = 0.25, dest = 'sfx', endFreq = null, delay = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(dest === 'bgm' ? this.bgmGain : this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _startBgmLoop() {
    if (this.bgmTimer) return;
    // 輕快王國冒險八分音符進行曲
    const melody = [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33];
    const bass = [261.63, 261.63, 196.0, 196.0, 220.0, 220.0, 196.0, 196.0];
    this.bgmTimer = setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const i = this.step % melody.length;
      this._tone(melody[i], 0.24, 'triangle', 0.24, 'bgm');
      this._tone(bass[i], 0.28, 'sine', 0.22, 'bgm');
      this.step += 1;
    }, 280);
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmEnabled ? 0.14 : 0.0, this.ctx.currentTime, 0.05);
    }
    if (this.bgmEnabled && this.ctx && !this.bgmTimer) {
      this._startBgmLoop();
    }
    return this.bgmEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.45 : 0.0, this.ctx.currentTime, 0.05);
    }
    return this.sfxEnabled;
  }

  playShot(kind) {
    if (!this.sfxEnabled || !this.ctx) return;
    if (kind === 'arrow') {
      this._tone(740, 0.09, 'triangle', 0.16, 'sfx', 320);
    } else if (kind === 'magic') {
      this._tone(620, 0.16, 'sine', 0.2, 'sfx', 980);
    } else if (kind === 'bomb') {
      this._tone(240, 0.18, 'sawtooth', 0.22, 'sfx', 85);
    } else if (kind === 'frost') {
      this._tone(960, 0.18, 'sine', 0.15, 'sfx', 680);
    } else if (kind === 'melee') {
      this._tone(360, 0.11, 'sawtooth', 0.18, 'sfx', 150);
    }
  }

  playExplosion() {
    if (!this.sfxEnabled || !this.ctx) return;
    this._tone(160, 0.26, 'sawtooth', 0.32, 'sfx', 42);
    this._tone(95, 0.3, 'triangle', 0.28, 'sfx', 36);
  }

  playBuild() {
    if (!this.sfxEnabled || !this.ctx) return;
    this._tone(392, 0.11, 'triangle', 0.28, 'sfx', 523);
    this._tone(587, 0.16, 'triangle', 0.26, 'sfx', null, 0.08);
  }

  playSell() {
    if (!this.sfxEnabled || !this.ctx) return;
    this._tone(660, 0.12, 'sine', 0.24, 'sfx', 880);
  }

  playCoin() {
    if (!this.sfxEnabled || !this.ctx) return;
    this._tone(988, 0.08, 'sine', 0.14, 'sfx', 1318);
  }

  playSkill() {
    if (!this.sfxEnabled || !this.ctx) return;
    this._tone(440, 0.16, 'triangle', 0.28, 'sfx', 660);
    this._tone(660, 0.22, 'sine', 0.3, 'sfx', 1046, 0.08);
  }

  playWaveHorn() {
    if (!this.sfxEnabled || !this.ctx) return;
    this._tone(330, 0.2, 'sawtooth', 0.2, 'sfx', 330);
    this._tone(440, 0.34, 'sawtooth', 0.24, 'sfx', 440, 0.18);
  }

  playHitCastle() {
    if (!this.sfxEnabled || !this.ctx) return;
    this._tone(140, 0.28, 'square', 0.28, 'sfx', 68);
  }

  playVictory() {
    if (!this.sfxEnabled || !this.ctx) return;
    [523, 659, 784, 1046].forEach((f, idx) => {
      this._tone(f, 0.28, 'triangle', 0.3, 'sfx', null, idx * 0.11);
    });
  }

  playDefeat() {
    if (!this.sfxEnabled || !this.ctx) return;
    [392, 349, 311, 261].forEach((f, idx) => {
      this._tone(f, 0.3, 'sawtooth', 0.22, 'sfx', null, idx * 0.14);
    });
  }
}
