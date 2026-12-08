import { CITY_CONFIG, LANDMARKS, TIME_PRESETS } from './config.js';

export class HUD {
  constructor() {
    this.radarCanvas = document.getElementById('radar-canvas');
    this.radarCtx = this.radarCanvas ? this.radarCanvas.getContext('2d') : null;
    this.cashEl = document.getElementById('gta-cash');
    this.hpBar = document.getElementById('gta-hp-fill');
    this.armorBar = document.getElementById('gta-armor-fill');
    this.starsEl = document.getElementById('gta-stars');
    this.timeBtn = document.getElementById('btn-cycle-time');
    this.viewBtn = document.getElementById('btn-toggle-view');
    this.districtEl = document.getElementById('gta-district');
    this.promptEl = document.getElementById('gta-prompt');
    this.drivePanel = document.getElementById('drive-hud');
    this.speedEl = document.getElementById('drive-speed');
    this.carNameEl = document.getElementById('drive-car-name');
    this.nitroFill = document.getElementById('drive-nitro-fill');
    this.driftBadge = document.getElementById('drive-drift-badge');
    this.lockHint = document.getElementById('gta-lock-hint');
    this.startOverlay = document.getElementById('gta-start-overlay');
    this.toastEl = document.getElementById('gta-toast');
    this._lastDistrict = '';
    this._toastTimer = null;
  }

  hideStartOverlay() {
    if (this.startOverlay) this.startOverlay.classList.add('hidden');
  }

  showToast(msg) {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, 2400);
  }

  update({ player, vehicles, city, timeHours, presetIndex, pointerLocked }) {
    if (this.cashEl) this.cashEl.textContent = `$${player.cash.toLocaleString()}`;
    if (this.hpBar) this.hpBar.style.width = `${Math.max(0, Math.min(100, player.health))}%`;
    if (this.armorBar) this.armorBar.style.width = `${Math.max(0, Math.min(100, player.armor))}%`;

    if (this.starsEl) {
      const spans = this.starsEl.querySelectorAll('.star');
      spans.forEach((el, idx) => {
        el.classList.toggle('active', idx < player.wantedStars);
      });
    }

    if (this.timeBtn) {
      const hh = Math.floor(((timeHours % 24) + 24) % 24);
      const mm = Math.floor((timeHours - Math.floor(timeHours)) * 60);
      const pad = (n) => String(n).padStart(2, '0');
      const preset = TIME_PRESETS[presetIndex] || TIME_PRESETS[0];
      const icon = hh >= 19 || hh < 6 ? '🌃' : hh >= 16.5 ? '🌇' : '☀️';
      this.timeBtn.textContent = `${icon} ${pad(hh)}:${pad(mm)} (${preset.label.slice(2)})`;
    }

    if (this.viewBtn) {
      this.viewBtn.textContent = player.firstPerson ? '👁️ 第一人稱 [V]' : '🎥 第三人稱 [V]';
    }

    const district = city.getDistrictName(player.x, player.z);
    if (this.districtEl) this.districtEl.textContent = district;
    if (district !== this._lastDistrict) {
      this._lastDistrict = district;
      if (this.startOverlay && this.startOverlay.classList.contains('hidden')) {
        this.showToast(`📍 進入 ${district}`);
      }
    }

    if (this.lockHint) {
      this.lockHint.textContent = pointerLocked
        ? '🖱️ 滑鼠鎖定中（移動轉頭・按 ESC 解鎖）'
        : '🖱️ 點畫面可滑鼠轉頭（也可用 Q/E 轉向・F 上下車・V 換視角）';
    }

    // 上下車互動提示
    if (this.promptEl) {
      if (player.currentCar) {
        this.promptEl.textContent = '按 [F] 下車 ｜ [W/S] 油門倒車 ｜ [Shift] 氮氣 ｜ [空白] 甩尾 ｜ [V] 換視角';
        this.promptEl.classList.remove('hidden');
      } else {
        const near = vehicles.findNearestEnterable(player.x, player.z, 5.0);
        if (near) {
          this.promptEl.textContent = `🚗 按 [F] 上車駕駛「${near.def.name}」`;
          this.promptEl.classList.remove('hidden');
        } else {
          this.promptEl.classList.add('hidden');
        }
      }
    }

    // 右下角駕駛儀表板
    if (this.drivePanel) {
      if (player.currentCar) {
        this.drivePanel.classList.remove('hidden');
        const kmh = Math.round(Math.abs(player.currentCar.speed) * 3.6);
        if (this.speedEl) this.speedEl.textContent = String(kmh);
        if (this.carNameEl) this.carNameEl.textContent = player.currentCar.def.name;
        if (this.nitroFill) this.nitroFill.style.width = `${Math.round(player.currentCar.nitro)}%`;
        if (this.driftBadge) {
          this.driftBadge.classList.toggle('hidden', !player.currentCar.drifting);
        }
      } else {
        this.drivePanel.classList.add('hidden');
      }
    }

    this._drawRadar(player, vehicles, city);
  }

  _drawRadar(player, vehicles, city) {
    const ctx = this.radarCtx;
    if (!ctx) return;
    const W = this.radarCanvas.width;
    const H = this.radarCanvas.height;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const R = W * 0.5 - 4;
    const scale = 0.72;
    const yaw = player.currentCar ? player.currentCar.yaw : player.yaw;

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    // 海水背景
    ctx.fillStyle = '#083344';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(yaw);
    ctx.translate(-player.x * scale, -player.z * scale);

    // 沙灘外環
    const bo = CITY_CONFIG.beachOuter * scale;
    ctx.fillStyle = '#d4a373';
    ctx.fillRect(-bo + 12 * scale, -bo, bo * 2 + 24 * scale, bo * 2);

    // 城市地面
    const il = CITY_CONFIG.islandLimit * scale;
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(-il, -il, il * 2, il * 2);

    // 道路網
    ctx.fillStyle = '#475569';
    const rw = CITY_CONFIG.roadWidth * scale;
    for (const av of CITY_CONFIG.avenues) {
      const pos = av * scale;
      ctx.fillRect(-il, pos - rw * 0.5, il * 2, rw);
      ctx.fillRect(pos - rw * 0.5, -il, rw, il * 2);
    }

    // 建築方塊
    ctx.fillStyle = '#312e81';
    for (const b of city.colliders) {
      ctx.fillRect(
        b.minX * scale,
        b.minZ * scale,
        (b.maxX - b.minX) * scale,
        (b.maxZ - b.minZ) * scale
      );
    }

    // 地標與車輛亮點
    for (const lm of LANDMARKS) {
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lm.x * scale, lm.z * scale, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const v of vehicles.vehicles) {
      if (v === player.currentCar) continue;
      ctx.fillStyle = v.def.isPolice ? '#38bdf8' : v.isTraffic ? '#94a3b8' : '#fde047';
      ctx.beginPath();
      ctx.arc(v.x * scale, v.z * scale, v.isTraffic ? 2.1 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 中心玩家箭頭（朝上）
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx + 5.5, cy + 5);
    ctx.lineTo(cx, cy + 2.5);
    ctx.lineTo(cx - 5.5, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 旋轉中的北方 (N) 指示標記
    const nx = cx + Math.sin(yaw) * (R - 11);
    const ny = cy - Math.cos(yaw) * (R - 11);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(nx, ny, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);

    ctx.restore();
  }
}
