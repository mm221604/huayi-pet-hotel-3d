import { ITEM_DEFS } from './items.js';

export class RacingHUD {
  constructor() {
    this.lobbyEl = document.getElementById('race-lobby');
    this.walletEl = document.getElementById('lobby-wallet');
    this.racerGrid = document.getElementById('racer-grid');
    this.kartGrid = document.getElementById('kart-grid');
    this.trackGrid = document.getElementById('track-grid');
    this.countdownEl = document.getElementById('race-countdown');
    this.hudTopLeft = document.getElementById('race-hud-tl');
    this.hudTopCenter = document.getElementById('race-hud-tc');
    this.hudBottomLeft = document.getElementById('race-hud-bl');
    this.hudBottomCenter = document.getElementById('race-hud-bc');
    this.hudBottomRight = document.getElementById('race-hud-br');
    this.itemBtn = document.getElementById('hud-item-btn');
    this.rankEl = document.getElementById('hud-rank');
    this.lapEl = document.getElementById('hud-lap');
    this.timerEl = document.getElementById('hud-timer');
    this.coinEl = document.getElementById('hud-coins');
    this.driftBadge = document.getElementById('hud-drift-badge');
    this.n2oSlotsEl = document.getElementById('hud-n2o-slots');
    this.n2oFillEl = document.getElementById('hud-n2o-fill');
    this.speedLinesEl = document.getElementById('speed-lines');
    this.calloutEl = document.getElementById('race-callout');
    this.speedoCanvas = document.getElementById('speedo-canvas');
    this.speedoCtx = this.speedoCanvas ? this.speedoCanvas.getContext('2d') : null;
    this.mapCanvas = document.getElementById('track-minimap');
    this.mapCtx = this.mapCanvas ? this.mapCanvas.getContext('2d') : null;
    this.finishModal = document.getElementById('finish-modal');
    this.finishList = document.getElementById('finish-standings');
    this.finishReward = document.getElementById('finish-reward');
    this.toastEl = document.getElementById('race-toast');
    this._toastTimer = null;
    this._calloutTimer = null;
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

  showCallout(text, color = '#fbbf24') {
    if (!this.calloutEl) return;
    this.calloutEl.textContent = text;
    this.calloutEl.style.color = color;
    this.calloutEl.classList.add('show');
    clearTimeout(this._calloutTimer);
    this._calloutTimer = setTimeout(() => {
      this.calloutEl.classList.remove('show');
    }, 1150);
  }

  renderLobby(racers, karts, tracks, state, saveData, onSelect) {
    if (this.walletEl) {
      this.walletEl.textContent = `🪙 我的金幣：${saveData.coins}`;
    }

    if (this.racerGrid) {
      this.racerGrid.innerHTML = racers
        .map(
          (r) => `
          <button type="button" class="pick-card ${state.racerId === r.id ? 'active' : ''}" data-pick="racer" data-id="${r.id}">
            <div class="pick-title">${r.name}</div>
            <div class="pick-sub">${r.title}</div>
            <div class="pick-bars">極速 ${'★'.repeat(r.stats.speed)}｜甩尾 ${'★'.repeat(r.stats.drift)}</div>
          </button>`
        )
        .join('');
    }

    if (this.kartGrid) {
      this.kartGrid.innerHTML = karts
        .map((k) => {
          const unlocked = saveData.unlockedKarts.includes(k.id);
          const lockHtml = unlocked
            ? '<span class="unlock-tag ok">✅ 已擁有</span>'
            : `<span class="unlock-tag lock">🔒 ${k.price} 🪙 解鎖</span>`;
          return `
          <button type="button" class="pick-card ${state.kartId === k.id ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-pick="kart" data-id="${k.id}">
            <div class="pick-title-row"><span class="pick-title">${k.name}</span>${lockHtml}</div>
            <div class="pick-sub">${k.desc}</div>
          </button>`;
        })
        .join('');
    }

    if (this.trackGrid) {
      const medals = { 1: '🥇', 2: '🥈', 3: '🥉', 4: '🏅' };
      this.trackGrid.innerHTML = tracks
        .map((t) => {
          const rec = saveData.records && saveData.records[t.id];
          const recText = rec && rec.bestTime
            ? `${medals[rec.bestRank] || '🏅'} 最佳 ${this.formatTime(rec.bestTime)}`
            : '🐾 尚未挑戰紀錄';
          return `
          <button type="button" class="pick-card ${state.trackId === t.id ? 'active' : ''}" data-pick="track" data-id="${t.id}">
            <div class="pick-title-row"><span class="pick-title">${t.name}</span><span class="rec-tag">${recText}</span></div>
            <div class="pick-sub">${t.difficulty}・${t.desc}</div>
          </button>`;
        })
        .join('');
    }

    this.lobbyEl.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => onSelect(btn.dataset.pick, btn.dataset.id));
    });
  }

  setLobbyVisible(vis) {
    if (this.lobbyEl) this.lobbyEl.classList.toggle('hidden', !vis);
    const inRace = !vis;
    [this.hudTopLeft, this.hudTopCenter, this.hudBottomLeft, this.hudBottomCenter, this.hudBottomRight].forEach((el) => {
      if (el) el.classList.toggle('hidden', !inRace);
    });
    if (vis && this.speedLinesEl) {
      this.speedLinesEl.classList.remove('active', 'nitro');
    }
  }

  setCountdown(text) {
    if (!this.countdownEl) return;
    if (!text) {
      this.countdownEl.classList.add('hidden');
    } else {
      this.countdownEl.textContent = text;
      this.countdownEl.classList.remove('hidden');
    }
  }

  formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec - Math.floor(sec)) * 100);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
  }

  updateRace(karts, playerKart, track, raceTime) {
    if (!playerKart) return;
    const rankLabels = ['🥇 1st', '🥈 2nd', '🥉 3rd', '4th'];
    if (this.rankEl) this.rankEl.textContent = rankLabels[playerKart.rank - 1] || `${playerKart.rank}`;
    if (this.lapEl) this.lapEl.textContent = `LAP ${playerKart.lap} / ${track.trackDef.totalLaps}`;
    if (this.timerEl) this.timerEl.textContent = this.formatTime(raceTime);
    if (this.coinEl) this.coinEl.textContent = `🪙 ${playerKart.coins}`;

    const kmh = Math.round(Math.abs(playerKart.speed) * 3.8);
    this._drawSpeedometer(kmh, playerKart.boostTimer > 0, playerKart.nitroTimer > 0);

    if (this.speedLinesEl) {
      this.speedLinesEl.classList.toggle('active', playerKart.boostTimer > 0);
      this.speedLinesEl.classList.toggle('nitro', playerKart.nitroTimer > 0);
    }

    if (this.driftBadge) {
      if (playerKart.drifting && playerKart.driftTier === 2) {
        this.driftBadge.textContent = '🔥 超級紅火';
        this.driftBadge.className = 'drift-tag orange';
      } else if (playerKart.drifting && playerKart.driftTier === 1) {
        this.driftBadge.textContent = '💨 甩尾藍火';
        this.driftBadge.className = 'drift-tag blue';
      } else if (playerKart.drifting) {
        this.driftBadge.textContent = '集氣中...';
        this.driftBadge.className = 'drift-tag blue';
      } else {
        this.driftBadge.textContent = '準備甩尾';
        this.driftBadge.className = 'drift-tag';
      }
    }

    if (this.n2oSlotsEl) {
      const cards = this.n2oSlotsEl.querySelectorAll('.n2o-card');
      cards.forEach((el, idx) => {
        el.classList.toggle('filled', idx < playerKart.nitroCards);
      });
    }
    if (this.n2oFillEl) {
      const pct = playerKart.nitroCards >= 2 ? 100 : Math.min(100, Math.round(playerKart.nitroCharge * 100));
      this.n2oFillEl.style.width = `${pct}%`;
    }

    if (this.itemBtn) {
      if (playerKart.itemRollTimer > 0) {
        const icons = ['🐟', '🧶', '🦴', '🫧'];
        const pick = icons[Math.floor(performance.now() / 110) % icons.length];
        this.itemBtn.textContent = `${pick} 抽選道具中...`;
        this.itemBtn.className = 'storybook-pill item-slot rolling';
      } else if (playerKart.heldItem && ITEM_DEFS[playerKart.heldItem]) {
        const d = ITEM_DEFS[playerKart.heldItem];
        this.itemBtn.textContent = `${d.icon} ${d.name} [E 發射]`;
        this.itemBtn.className = 'storybook-pill item-slot ready';
      } else {
        this.itemBtn.textContent = '🐾 撞道具箱抽道具 [E]';
        this.itemBtn.className = 'storybook-pill item-slot';
      }
    }

    this._drawMinimap(karts, track);
  }

  _drawSpeedometer(kmh, isBoost, isNitro) {
    const ctx = this.speedoCtx;
    if (!ctx) return;
    const W = this.speedoCanvas.width;
    const H = this.speedoCanvas.height;
    ctx.clearRect(0, 0, W, H);

    const cx = W * 0.5;
    const cy = H * 0.62;
    const r = 52;
    const startAng = Math.PI * 0.8;
    const endAng = Math.PI * 2.2;
    const ratio = Math.min(1, kmh / 220);
    const valAng = startAng + (endAng - startAng) * ratio;

    // 錶盤底弧
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAng, endAng);
    ctx.stroke();

    // 速度發光彩色弧線
    const arcGrad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    if (isNitro) {
      arcGrad.addColorStop(0, '#38bdf8');
      arcGrad.addColorStop(1, '#2563eb');
    } else if (isBoost) {
      arcGrad.addColorStop(0, '#fbbf24');
      arcGrad.addColorStop(1, '#ef4444');
    } else {
      arcGrad.addColorStop(0, '#22c55e');
      arcGrad.addColorStop(0.65, '#38bdf8');
      arcGrad.addColorStop(1, '#f97316');
    }
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAng, Math.max(startAng + 0.02, valAng));
    ctx.stroke();

    // 刻度線
    for (let i = 0; i <= 10; i++) {
      const a = startAng + ((endAng - startAng) * i) / 10;
      const rIn = i % 2 === 0 ? r - 15 : r - 11;
      ctx.strokeStyle = i >= 8 ? '#ef4444' : '#64748b';
      ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
      ctx.stroke();
    }

    // 轉動指針
    ctx.strokeStyle = isNitro ? '#0284c7' : '#ef4444';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(valAng) * (r - 12), cy + Math.sin(valAng) * (r - 12));
    ctx.stroke();

    ctx.fillStyle = '#5c3218';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // 中央數位時速
    ctx.fillStyle = isNitro ? '#0284c7' : isBoost ? '#ea580c' : '#1e293b';
    ctx.font = '900 24px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(kmh), cx, cy + 28);
    ctx.fillStyle = '#64748b';
    ctx.font = '700 10px "Microsoft JhengHei", sans-serif';
    ctx.fillText('km/h', cx, cy + 41);
  }

  _drawMinimap(karts, track) {
    const ctx = this.mapCtx;
    if (!ctx || !track.samples.length) return;
    const W = this.mapCanvas.width;
    const H = this.mapCanvas.height;
    ctx.clearRect(0, 0, W, H);

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of track.samples) {
      if (s.pos.x < minX) minX = s.pos.x;
      if (s.pos.x > maxX) maxX = s.pos.x;
      if (s.pos.z < minZ) minZ = s.pos.z;
      if (s.pos.z > maxZ) maxZ = s.pos.z;
    }
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const pad = 18;
    const scale = (W - pad * 2) / span;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const toX = (x) => W * 0.5 + (x - cx) * scale;
    const toY = (z) => H * 0.5 + (z - cz) * scale;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 10;
    ctx.beginPath();
    track.samples.forEach((s, i) => {
      if (i === 0) ctx.moveTo(toX(s.pos.x), toY(s.pos.z));
      else ctx.lineTo(toX(s.pos.x), toY(s.pos.z));
    });
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.stroke();

    for (const k of karts) {
      ctx.fillStyle = k.racer.dotColor;
      ctx.strokeStyle = k.isPlayer ? '#ffffff' : '#5a3921';
      ctx.lineWidth = k.isPlayer ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(toX(k.x), toY(k.z), k.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  showFinishModal(karts, playerKart, rewardInfo) {
    if (!this.finishModal || !this.finishList) return;
    const sorted = [...karts].sort((a, b) => a.rank - b.rank);
    const medals = ['🥇 第 1 名', '🥈 第 2 名', '🥉 第 3 名', '4th'];
    this.finishList.innerHTML = sorted
      .map(
        (k) => `
        <div class="finish-row ${k.isPlayer ? 'me' : ''}">
          <span><b>${medals[k.rank - 1] || k.rank}</b> ${k.racer.name} ${k.isPlayer ? '(你)' : ''}</span>
          <span>${k.finished ? this.formatTime(k.finishTime) : '衝刺中'}・🪙 ${k.coins}</span>
        </div>`
      )
      .join('');
    if (this.finishReward && rewardInfo && playerKart) {
      const recBadge = rewardInfo.isNewRecord ? ' <span class="unlock-tag ok">✨ 破個人新紀錄！</span>' : '';
      this.finishReward.innerHTML = `🪙 本場獲得：賽道 ${playerKart.coins} ＋ 名次獎金 ${rewardInfo.rewardCoins} ＝ <b>+${rewardInfo.totalEarned} 金幣</b>（總錢包 🪙 ${rewardInfo.save.coins}）${recBadge}`;
    }
    this.finishModal.classList.remove('hidden');
  }

  hideFinishModal() {
    if (this.finishModal) this.finishModal.classList.add('hidden');
  }
}
