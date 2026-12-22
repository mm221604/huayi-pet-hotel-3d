import { TOWER_LIST, KINGDOM_UPGRADES } from './config.js';

const HERO_PORTRAITS = {
  shiba_knight: './assets/2d/pet_shiba.png',
  cat_wizard: './assets/2d/pet_cat.png'
};

export class TdHUD {
  constructor() {
    this.lobbyEl = document.getElementById('td-lobby');
    this.hudTop = document.getElementById('td-hud-top');
    this.hudBottom = document.getElementById('td-hud-bottom');
    this.mapGrid = document.getElementById('td-map-grid');
    this.heroGrid = document.getElementById('td-hero-grid');
    this.upgradeGrid = document.getElementById('td-upgrade-grid');
    this.gemsEl = document.getElementById('td-gems-badge');
    this.killsEl = document.getElementById('td-kills-badge');

    this.livesEl = document.getElementById('td-lives');
    this.goldEl = document.getElementById('td-gold');
    this.waveEl = document.getElementById('td-wave');
    this.nextWaveBtn = document.getElementById('btn-td-next-wave');
    this.speedBtn = document.getElementById('btn-td-speed');

    this.heroAvatar = document.getElementById('td-hero-avatar');
    this.heroBadge = document.getElementById('td-hero-name');
    this.heroHpFill = document.getElementById('td-hero-hp-fill');
    this.heroHpText = document.getElementById('td-hero-hp-text');
    this.btnSkillQ = document.getElementById('btn-td-skill-q');
    this.btnSkillE = document.getElementById('btn-td-skill-e');

    this.buildCard = document.getElementById('td-build-card');
    this.buildCardBody = document.getElementById('td-build-card-body');
    this.toastEl = document.getElementById('td-toast');
    this.finishModal = document.getElementById('td-finish-modal');
    this.finishTitle = document.getElementById('td-finish-title');
    this.finishStars = document.getElementById('td-finish-stars');
    this.finishStats = document.getElementById('td-finish-stats');
    this.finishReward = document.getElementById('td-finish-reward');

    this.overlayCanvas = document.getElementById('td-overlay-2d');
    this.ctx2d = this.overlayCanvas ? this.overlayCanvas.getContext('2d') : null;
    this._toastTimer = null;
  }

  showToast(msg) {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), 2300);
  }

  setLobbyVisible(vis) {
    if (this.lobbyEl) this.lobbyEl.classList.toggle('hidden', !vis);
    const inGame = !vis;
    if (this.hudTop) this.hudTop.classList.toggle('hidden', !inGame);
    if (this.hudBottom) this.hudBottom.classList.toggle('hidden', !inGame);
    if (vis) this.hideBuildCard();
  }

  renderLobby(maps, heroes, state, save, callbacks) {
    if (this.gemsEl) this.gemsEl.textContent = `💎 王國寶石：${save.gems}`;
    if (this.killsEl) this.killsEl.textContent = `🤖 累計擊退：${save.totalKills}`;

    if (this.mapGrid) {
      this.mapGrid.innerHTML = maps
        .map((m) => {
          const stars = Number(save.mapStars[m.id]) || 0;
          const starStr = stars > 0 ? '⭐'.repeat(stars) : '尚未通關';
          return `
          <button type="button" class="pick-card ${state.mapId === m.id ? 'active' : ''}" data-pick="map" data-id="${m.id}">
            <div class="pick-head">
              <span class="swatch" style="background:${m.groundColor}"></span>
              <span class="pick-name">${m.name}</span>
              <span class="pick-badge">${starStr}</span>
            </div>
            <div class="pick-sub">${m.badge}</div>
            <div class="pick-desc">${m.desc}</div>
          </button>`;
        })
        .join('');
    }

    if (this.heroGrid) {
      this.heroGrid.innerHTML = heroes
        .map((h) => {
          const img = HERO_PORTRAITS[h.id] || './assets/2d/pet_shiba.png';
          return `
          <button type="button" class="pick-card hero-pick ${state.heroId === h.id ? 'active' : ''}" data-pick="hero" data-id="${h.id}">
            <img src="${img}" alt="${h.name}" class="lobby-hero-art" />
            <div class="hero-pick-meta">
              <div class="pick-head">
                <span class="pick-name">${h.icon} ${h.name}</span>
              </div>
              <div class="pick-sub">${h.title}</div>
              <div class="pick-desc">
                <span class="mini-key">Q</span> ${h.skills.q.name} ｜ <span class="mini-key">E</span> ${h.skills.e.name}
              </div>
            </div>
          </button>`;
        })
        .join('');
    }

    if (this.upgradeGrid) {
      this.upgradeGrid.innerHTML = KINGDOM_UPGRADES.map((u) => {
        const lvl = save.upgrades[u.id] || 0;
        const isMax = lvl >= u.maxLevel;
        const cost = isMax ? 0 : u.costs[lvl];
        return `
        <button type="button" class="upgrade-card ${isMax ? 'maxed' : ''}" data-upgrade="${u.id}">
          <div class="up-head"><span>${u.icon} ${u.name}</span><span class="up-lvl">Lv.${lvl}/${u.maxLevel}</span></div>
          <div class="up-desc">${u.desc}</div>
          <div class="up-cost">${isMax ? '✅ 已滿級' : `💎 ${cost} 升級`}</div>
        </button>`;
      }).join('');
    }

    this.lobbyEl?.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => callbacks.onPick(btn.dataset.pick, btn.dataset.id));
    });
    this.lobbyEl?.querySelectorAll('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => callbacks.onUpgrade(btn.dataset.upgrade));
    });
  }

  updateInGameHUD(combat, heroDef, speedMult) {
    if (!combat) return;
    if (this.livesEl) this.livesEl.textContent = `❤️ ${combat.lives}/${combat.maxLives}`;
    if (this.goldEl) this.goldEl.textContent = `🪙 ${combat.gold}G`;
    const dispWave = Math.min(combat.totalWaves, combat.waveIndex + 1);
    if (this.waveEl) this.waveEl.textContent = `🌊 第 ${dispWave} / ${combat.totalWaves} 波`;

    if (this.nextWaveBtn) {
      if (combat.waveState === 'pre_wave' && combat.waveIndex < combat.totalWaves) {
        this.nextWaveBtn.disabled = false;
        this.nextWaveBtn.classList.add('pulse-ready');
        if (combat.waveIndex === 0) {
          this.nextWaveBtn.textContent = '▶ 出動第 1 波！';
        } else {
          const sec = Math.max(1, Math.ceil(combat.nextWaveTimer));
          const bonus = Math.min(30, Math.round(combat.nextWaveTimer * 2));
          this.nextWaveBtn.textContent = `⚡ 提前第 ${combat.waveIndex + 1} 波 (+${bonus}G・${sec}s)`;
        }
      } else {
        this.nextWaveBtn.disabled = true;
        this.nextWaveBtn.classList.remove('pulse-ready');
        this.nextWaveBtn.textContent = combat.waveState === 'finished' ? '✅ 已結束' : '⚔️ 交戰中...';
      }
    }

    if (this.speedBtn) {
      this.speedBtn.textContent = speedMult > 1 ? '⏩ 2x 加速中' : '▶ 1x 正常速';
      this.speedBtn.classList.toggle('active-speed', speedMult > 1);
    }

    const h = combat.hero;
    if (h) {
      if (this.heroAvatar) {
        const wantSrc = HERO_PORTRAITS[heroDef.id] || './assets/2d/pet_shiba.png';
        if (!this.heroAvatar.dataset.heroId || this.heroAvatar.dataset.heroId !== heroDef.id) {
          this.heroAvatar.src = wantSrc;
          this.heroAvatar.dataset.heroId = heroDef.id;
        }
      }
      if (this.heroBadge) this.heroBadge.textContent = `${heroDef.icon} ${heroDef.name}`;
      const hpPct = h.alive ? Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100)) : 0;
      if (this.heroHpFill) this.heroHpFill.style.width = `${hpPct}%`;
      if (this.heroHpText) {
        this.heroHpText.textContent = h.alive
          ? `${Math.ceil(h.hp)} / ${h.maxHp}`
          : `復活中 ${h.respawnTimer.toFixed(1)}s`;
      }

      this._updateSkillBtn(this.btnSkillQ, 'Q', heroDef.skills.q, h.qCd, h.alive);
      this._updateSkillBtn(this.btnSkillE, 'E', heroDef.skills.e, h.eCd, h.alive);
    }
  }

  _updateSkillBtn(btn, keyLabel, skillDef, cdLeft, alive) {
    if (!btn) return;
    const onCd = cdLeft > 0.05 || !alive;
    btn.classList.toggle('on-cd', onCd);
    btn.title = skillDef.desc;
    btn.innerHTML = `
      <span class="sk-key">${keyLabel}</span>
      <span class="sk-ico">${skillDef.icon}</span>
      <span class="sk-meta">
        <span class="sk-name">${skillDef.name}</span>
        ${cdLeft > 0.05 ? `<span class="sk-cd">${cdLeft.toFixed(1)}s</span>` : '<span class="sk-ready">就緒</span>'}
      </span>
    `;
  }

  showBuildCard(padIndex, towerObj, gold, screenX, screenY, actions) {
    if (!this.buildCard || !this.buildCardBody) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const x = Math.max(185, Math.min(vw - 185, screenX));
    const y = Math.max(155, Math.min(vh - 180, screenY));
    this.buildCard.style.left = `${x}px`;
    this.buildCard.style.top = `${y}px`;
    this.buildCard.classList.remove('hidden');

    if (!towerObj) {
      this.buildCardBody.innerHTML = `
        <div class="bc-title">
          <span>🏗️ 選擇建造防禦塔</span>
          <span class="lv-tag">塔基 #${padIndex + 1}</span>
        </div>
        <div class="bc-grid-2x2">
          ${TOWER_LIST.map((t) => {
            const cost = t.levels[0].cost;
            const afford = gold >= cost;
            return `
            <button type="button" class="bc-tile ${afford ? '' : 'cant'}" data-build="${t.id}" data-range="${t.levels[0].range}" data-color="${t.color}">
              <span class="bc-ico-badge" style="background:${t.color}">${t.icon}</span>
              <div class="bc-tile-name">${t.name}</div>
              <div class="bc-tile-cost">🪙 ${cost}G</div>
              <div class="bc-tile-tag">${t.shortDesc.split('・')[0]}</div>
            </button>`;
          }).join('')}
        </div>
      `;
      this.buildCardBody.querySelectorAll('[data-build]').forEach((btn) => {
        btn.addEventListener('pointerenter', () => {
          actions.onPreviewTower?.(padIndex, Number(btn.dataset.range), btn.dataset.color);
        });
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          btn.blur();
          actions.onBuild(padIndex, btn.dataset.build);
        });
      });
    } else {
      const lvl = towerObj.level;
      const cur = towerObj.def.levels[lvl];
      const next = lvl < 2 ? towerObj.def.levels[lvl + 1] : null;
      const refund = Math.round(towerObj.investedGold * 0.75);
      const statLine = next
        ? `攻擊 ${cur.damage} → <b>${next.damage}</b> ｜ 射程 ${cur.range} → <b>${next.range}m</b>`
        : `攻擊 ${cur.damage} ｜ 射程 ${cur.range}m ｜ 冷卻 ${cur.cooldown}s`;

      this.buildCardBody.innerHTML = `
        <div class="bc-title">
          <span>${towerObj.def.icon} ${towerObj.def.name}</span>
          <span class="lv-tag">${'★'.repeat(lvl + 1)} Lv.${lvl + 1}</span>
        </div>
        <div class="bc-stats">${statLine}</div>
        <div class="bc-actions">
          ${
            next
              ? `<button type="button" id="btn-bc-upgrade" class="bc-btn up ${gold >= next.cost ? '' : 'cant'}">⬆️ 升級 Lv.${lvl + 2} (🪙 ${next.cost}G)</button>`
              : `<div class="bc-max-tag">⭐ 已達最高 Lv.3 王牌階</div>`
          }
          <button type="button" id="btn-bc-sell" class="bc-btn sell">💰 拆除退費 (+${refund}G)</button>
        </div>
      `;
      document.getElementById('btn-bc-upgrade')?.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        actions.onUpgradeTower(padIndex);
      });
      document.getElementById('btn-bc-sell')?.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        actions.onSellTower(padIndex);
      });
    }
  }

  hideBuildCard() {
    if (this.buildCard) this.buildCard.classList.add('hidden');
  }

  showFinishModal(won, mapName, stars, kills, livesLeft, maxLives, rewardInfo) {
    if (!this.finishModal) return;
    this.finishTitle.textContent = won ? `🏆 ${mapName} 守衛成功！` : `💥 毛孩城堡被突破了...`;
    this.finishStars.textContent = won ? '⭐'.repeat(stars) + '☆'.repeat(3 - stars) : '再接再厲！';
    this.finishStats.textContent = `剩餘城堡生命 ${livesLeft}/${maxLives} ｜ 擊退機械軍團 ${kills} 隻`;
    this.finishReward.textContent =
      rewardInfo.earnedGems > 0
        ? `💎 獲得 ${rewardInfo.earnedGems} 顆王國寶石！（目前共 ${rewardInfo.save.gems} 顆）`
        : `💡 至少擊退 12 隻機械兵可獲得寶石獎勵！`;
    this.finishModal.classList.remove('hidden');
  }

  hideFinishModal() {
    if (this.finishModal) this.finishModal.classList.add('hidden');
  }

  draw2DOverlay(combat, camera, THREE) {
    const canvas = this.overlayCanvas;
    const ctx = this.ctx2d;
    if (!canvas || !ctx || !combat) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.clearRect(0, 0, w, h);

    const proj = new THREE.Vector3();

    // 防禦塔等級金星徽章
    ctx.font = 'bold 12px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    for (const t of combat.towers) {
      proj.set(t.x, 1.95 + t.level * 0.14, t.z);
      proj.project(camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      const stars = '★'.repeat(t.level + 1);
      const pillW = 14 + (t.level + 1) * 11;
      ctx.fillStyle = t.buffTimer > 0 ? 'rgba(217, 119, 6, 0.92)' : 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.roundRect(sx - pillW / 2, sy - 9, pillW, 17, 8);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillText(stars, sx, sy + 4);
    }

    // 敵人精雕圓角血條
    for (const e of combat.enemies) {
      if (e.dead) continue;
      proj.set(e.x, e.def.isBoss ? 2.7 : 1.24, e.z);
      proj.project(camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;

      const bw = e.def.isBoss ? 86 : 44;
      const bh = e.def.isBoss ? 10 : 7;
      const bx = sx - bw * 0.5;
      const by = sy;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.roundRect(bx - 1.5, by - 1.5, bw + 3, bh + 3, 5);
      ctx.fill();

      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
      const fillW = Math.max(0, bw * ratio);
      if (fillW > 0) {
        const g = ctx.createLinearGradient(bx, by, bx, by + bh);
        if (e.freezeTimer > 0) {
          g.addColorStop(0, '#7dd3fc');
          g.addColorStop(1, '#0284c7');
        } else if (e.slowTimer > 0) {
          g.addColorStop(0, '#bae6fd');
          g.addColorStop(1, '#38bdf8');
        } else if (e.def.isBoss) {
          g.addColorStop(0, '#fde047');
          g.addColorStop(1, '#ea580c');
        } else {
          g.addColorStop(0, '#86efac');
          g.addColorStop(1, '#16a34a');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(bx, by, fillW, bh, 4);
        ctx.fill();
      }

      if (e.def.isBoss) {
        ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(`👑 ${e.def.name}`, sx, by - 6);
      }
    }

    // 立體描邊飄字
    ctx.font = '900 15px "Microsoft JhengHei", sans-serif';
    for (const pop of combat.popups) {
      proj.set(pop.x, pop.y, pop.z);
      proj.project(camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      const alpha = Math.max(0, 1 - pop.age / pop.maxAge);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(pop.text, sx, sy);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, sx, sy);
    }
    ctx.globalAlpha = 1;
  }
}
