export class BadmintonHUD {
  constructor() {
    this.lobbyEl = document.getElementById('bm-lobby');
    this.walletEl = document.getElementById('bm-wallet');
    this.recordEl = document.getElementById('bm-career');
    this.athleteGrid = document.getElementById('bm-athlete-grid');
    this.racketGrid = document.getElementById('bm-racket-grid');
    this.arenaGrid = document.getElementById('bm-arena-grid');
    this.diffGrid = document.getElementById('bm-diff-grid');
    this.pointsBar = document.getElementById('bm-points-bar');

    this.hudTop = document.getElementById('bm-hud-top');
    this.hudBottom = document.getElementById('bm-hud-bottom');
    this.pNameEl = document.getElementById('sb-p-name');
    this.aNameEl = document.getElementById('sb-a-name');
    this.pScoreEl = document.getElementById('sb-p-score');
    this.aScoreEl = document.getElementById('sb-a-score');
    this.pServeDot = document.getElementById('sb-p-serve');
    this.aServeDot = document.getElementById('sb-a-serve');
    this.targetEl = document.getElementById('sb-target');

    this.radarBox = document.getElementById('bm-radar');
    this.radarSpeedEl = document.getElementById('bm-radar-speed');
    this.smashFillEl = document.getElementById('bm-smash-fill');
    this.calloutEl = document.getElementById('bm-callout');
    this.serveBannerEl = document.getElementById('bm-serve-banner');
    this.speedLinesEl = document.getElementById('bm-speed-lines');
    this.toastEl = document.getElementById('bm-toast');

    this.finishModal = document.getElementById('bm-finish-modal');
    this.finishTitle = document.getElementById('bm-finish-title');
    this.finishScore = document.getElementById('bm-finish-score');
    this.finishStats = document.getElementById('bm-finish-stats');
    this.finishReward = document.getElementById('bm-finish-reward');

    this._toastTimer = null;
    this._calloutTimer = null;
    this._radarTimer = null;
  }

  showToast(msg) {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), 2300);
  }

  showCallout(text, color = '#f8fafc') {
    if (!this.calloutEl) return;
    this.calloutEl.textContent = text;
    this.calloutEl.style.color = color;
    this.calloutEl.classList.add('show');
    clearTimeout(this._calloutTimer);
    this._calloutTimer = setTimeout(() => this.calloutEl.classList.remove('show'), 1100);
  }

  showRadar(kmh, isSmash = false) {
    if (!this.radarBox || !this.radarSpeedEl) return;
    this.radarSpeedEl.textContent = `${kmh} km/h`;
    this.radarBox.classList.toggle('smash', isSmash);
    this.radarBox.classList.add('show');
    clearTimeout(this._radarTimer);
    this._radarTimer = setTimeout(() => this.radarBox.classList.remove('show'), 1800);
  }

  setSpeedLines(active) {
    if (this.speedLinesEl) this.speedLinesEl.classList.toggle('active', !!active);
  }

  setServeHint(text) {
    if (!this.serveBannerEl) return;
    if (!text) {
      this.serveBannerEl.classList.add('hidden');
    } else {
      this.serveBannerEl.textContent = text;
      this.serveBannerEl.classList.remove('hidden');
    }
  }

  setLobbyVisible(vis) {
    if (this.lobbyEl) this.lobbyEl.classList.toggle('hidden', !vis);
    const inGame = !vis;
    if (this.hudTop) this.hudTop.classList.toggle('hidden', !inGame);
    if (this.hudBottom) this.hudBottom.classList.toggle('hidden', !inGame);
    if (vis) {
      this.setServeHint('');
      this.setSpeedLines(false);
    }
  }

  renderLobby(athletes, rackets, arenas, diffs, state, saveData, onPick) {
    if (this.walletEl) this.walletEl.textContent = `🪙 獎金：${saveData.coins}`;
    if (this.recordEl) {
      const spd = saveData.fastestSmashKmh > 0 ? `・⚡ 極速 ${saveData.fastestSmashKmh} km/h` : '';
      this.recordEl.textContent = `🏆 戰績 ${saveData.wins} 勝 ${saveData.losses} 敗${spd}`;
    }

    if (this.athleteGrid) {
      this.athleteGrid.innerHTML = athletes
        .map(
          (a) => `
          <button type="button" class="pick-card ${state.athleteId === a.id ? 'active' : ''}" data-pick="athlete" data-id="${a.id}">
            <div class="pick-head">
              <span class="swatch" style="background:${a.shirtColor}"></span>
              <span class="pick-name">${a.name}</span>
              <span class="pick-eng">${a.eng}</span>
            </div>
            <div class="pick-sub">${a.title}</div>
            <div class="pick-bars">殺球 ${'★'.repeat(a.stats.power)} ｜ 腳步 ${'★'.repeat(a.stats.speed)} ｜ 控球 ${'★'.repeat(a.stats.control)}</div>
          </button>`
        )
        .join('');
    }

    if (this.racketGrid) {
      this.racketGrid.innerHTML = rackets
        .map((r) => {
          const own = saveData.unlockedRackets.includes(r.id);
          const tag = own
            ? '<span class="badge-own">✅ 已裝備 / 擁有</span>'
            : `<span class="badge-lock">🔒 ${r.price} 🪙 解鎖</span>`;
          return `
          <button type="button" class="pick-card ${state.racketId === r.id ? 'active' : ''} ${own ? '' : 'locked'}" data-pick="racket" data-id="${r.id}">
            <div class="pick-head"><span class="pick-name">${r.name}</span>${tag}</div>
            <div class="pick-sub">${r.desc}</div>
          </button>`;
        })
        .join('');
    }

    if (this.arenaGrid) {
      this.arenaGrid.innerHTML = arenas
        .map(
          (ar) => `
          <button type="button" class="pick-card ${state.arenaId === ar.id ? 'active' : ''}" data-pick="arena" data-id="${ar.id}">
            <div class="pick-head"><span class="swatch" style="background:${ar.matColor}"></span><span class="pick-name">${ar.name}</span></div>
            <div class="pick-sub">${ar.sub}</div>
          </button>`
        )
        .join('');
    }

    if (this.diffGrid) {
      this.diffGrid.innerHTML = diffs
        .map(
          (d) => `
          <button type="button" class="pick-card ${state.diffId === d.id ? 'active' : ''}" data-pick="diff" data-id="${d.id}">
            <div class="pick-head"><span class="pick-name">${d.name}</span><span class="badge-own">+${d.rewardCoins} 🪙</span></div>
            <div class="pick-sub">${d.desc}</div>
          </button>`
        )
        .join('');
    }

    if (this.pointsBar) {
      this.pointsBar.querySelectorAll('[data-pts]').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.pts) === state.targetPoints);
      });
    }

    this.lobbyEl.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => onPick(btn.dataset.pick, btn.dataset.id));
    });
  }

  updateScoreboard(playerName, aiName, pScore, aScore, serverSide, targetPoints, smashCharge) {
    if (this.pNameEl) this.pNameEl.textContent = playerName;
    if (this.aNameEl) this.aNameEl.textContent = aiName;
    if (this.pScoreEl) this.pScoreEl.textContent = String(pScore);
    if (this.aScoreEl) this.aScoreEl.textContent = String(aScore);
    if (this.pServeDot) this.pServeDot.classList.toggle('on', serverSide === 'player');
    if (this.aServeDot) this.aServeDot.classList.toggle('on', serverSide === 'ai');
    if (this.targetEl) this.targetEl.textContent = `${targetPoints} 分賽`;
    if (this.smashFillEl) this.smashFillEl.style.width = `${Math.round(smashCharge)}%`;
  }

  showFinishModal(won, pName, aName, pScore, aScore, peakSmash, rewardInfo) {
    if (!this.finishModal) return;
    if (this.finishTitle) this.finishTitle.textContent = won ? '🏆 奪下冠軍！華醫公開賽勝利' : '🥈 惜敗一局，再接再厲！';
    if (this.finishScore) this.finishScore.textContent = `${pName}  ${pScore}  :  ${aScore}  ${aName}`;
    if (this.finishStats) {
      const rec = rewardInfo.isNewSpeedRecord ? ' ✨ 新紀錄！' : '';
      this.finishStats.textContent = `⚡ 本場最快球速：${Math.round(peakSmash)} km/h${rec} ｜ 生涯戰績：${rewardInfo.save.wins} 勝 ${rewardInfo.save.losses} 敗`;
    }
    if (this.finishReward) {
      this.finishReward.textContent = `🪙 本場獎金 +${rewardInfo.earned} 金幣（總錢包 🪙 ${rewardInfo.save.coins}）`;
    }
    this.finishModal.classList.remove('hidden');
  }

  hideFinishModal() {
    if (this.finishModal) this.finishModal.classList.add('hidden');
  }
}
