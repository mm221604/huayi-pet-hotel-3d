(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  class HudController {
    constructor(sim, renderer) {
      this.sim = sim;
      this.renderer = renderer;

      this.buildMode = null;
      this.buildCategory = 'retail';
      this.questTab = 'quests';
      this.bistroTab = 'ratings';
      this.selectedId = null;
      this.selectedStaffId = null;
      this.wholesaleCart = {};

      this._bindElements();
      this._bindEvents();
      this.renderBuildPalette();
      this.refresh();
    }

    _bindElements() {
      this.elStar = document.getElementById('hud-star');
      this.elRating = document.getElementById('hud-rating');
      this.elMoney = document.getElementById('hud-money');
      this.elRep = document.getElementById('hud-rep');
      this.elDay = document.getElementById('hud-day');
      this.elTime = document.getElementById('hud-time');
      this.elPhase = document.getElementById('hud-phase');
      this.elEvent = document.getElementById('hud-event');
      this.elStaffCount = document.getElementById('hud-staff-count');

      this.btnStartDay = document.getElementById('btn-start-day');
      this.speedGroup = document.getElementById('speed-group');
      this.btnSpeed0 = document.getElementById('btn-speed-0');
      this.btnSpeed1 = document.getElementById('btn-speed-1');
      this.btnSpeed2 = document.getElementById('btn-speed-2');
      this.btnBgm = document.getElementById('btn-bgm');
      this.btnSound = document.getElementById('btn-sound');

      this.btnToggleBuild = document.getElementById('btn-toggle-build');
      this.btnOpenStock = document.getElementById('btn-open-stock');
      this.btnOpenStaff = document.getElementById('btn-open-staff');
      this.btnOpenMascot = document.getElementById('btn-open-mascot');
      this.btnOpenQuests = document.getElementById('btn-open-quests');
      this.elClaimBadge = document.getElementById('hud-claim-badge');
      this.btnOpenBistro = document.getElementById('btn-open-bistro');
      this.btnOpenReport = document.getElementById('btn-open-report');
      this.btnRestockAll = document.getElementById('btn-restock-all');
      this.btnResetGame = document.getElementById('btn-reset-game');

      this.buildDrawer = document.getElementById('build-drawer');
      this.buildPalette = document.getElementById('build-palette');
      this.btnExpandShop = document.getElementById('btn-expand-shop');
      this.btnRotate = document.getElementById('btn-rotate');
      this.btnCancelBuild = document.getElementById('btn-cancel-build');

      this.inspectorCard = document.getElementById('inspector-card');
      this.inspTitle = document.getElementById('insp-title');
      this.inspLevel = document.getElementById('insp-level');
      this.inspDesc = document.getElementById('insp-desc');
      this.inspProdWrap = document.getElementById('insp-prod-wrap');
      this.inspProdSelect = document.getElementById('insp-prod-select');
      this.inspStock = document.getElementById('insp-stock');
      this.btnInspRepair = document.getElementById('btn-insp-repair');
      this.btnInspRestock = document.getElementById('btn-insp-restock');
      this.btnInspUpgrade = document.getElementById('btn-insp-upgrade');
      this.btnInspMove = document.getElementById('btn-insp-move');
      this.btnInspSell = document.getElementById('btn-insp-sell');
      this.btnInspClose = document.getElementById('btn-insp-close');

      this.summaryModal = document.getElementById('summary-modal');
      this.summaryDay = document.getElementById('summary-day');
      this.summaryBody = document.getElementById('summary-body');
      this.btnNextDay = document.getElementById('btn-next-day');

      this.stockModal = document.getElementById('stock-modal');
      this.stockList = document.getElementById('stock-list');
      this.wholesaleSummary = document.getElementById('wholesale-summary');
      this.btnBuyWholesale = document.getElementById('btn-buy-wholesale');
      this.btnCloseStock = document.getElementById('btn-close-stock');

      this.staffModal = document.getElementById('staff-modal');
      this.staffCapInfo = document.getElementById('staff-cap-info');
      this.hiredStaffList = document.getElementById('hired-staff-list');
      this.hireStaffList = document.getElementById('hire-staff-list');
      this.btnCloseStaff = document.getElementById('btn-close-staff');

      this.reportModal = document.getElementById('report-modal');
      this.reportBody = document.getElementById('report-body');
      this.btnCloseReport = document.getElementById('btn-close-report');

      this.mascotModal = document.getElementById('mascot-modal');
      this.mascotBody = document.getElementById('mascot-body');
      this.btnCloseMascot = document.getElementById('btn-close-mascot');

      this.questModal = document.getElementById('quest-modal');
      this.questModalBody = document.getElementById('quest-modal-body');
      this.btnCloseQuests = document.getElementById('btn-close-quests');
      this.tabDailyQuests = document.getElementById('tab-daily-quests');
      this.tabEncyclopedia = document.getElementById('tab-encyclopedia');

      this.bistroModal = document.getElementById('bistro-modal');
      this.bistroModalBody = document.getElementById('bistro-modal-body');
      this.btnCloseBistro = document.getElementById('btn-close-bistro');

      this.toastBox = document.getElementById('toast-box');
    }

    _bindEvents() {
      this.btnStartDay.addEventListener('click', () => {
        this.exitBuildMode();
        this.selectStaff(null);
        this.selectFacility(null);
        this.sim.startDay();
        this.refresh();
      });

      this.btnSpeed0.addEventListener('click', () => this.sim.setSpeed(0));
      this.btnSpeed1.addEventListener('click', () => this.sim.setSpeed(1));
      this.btnSpeed2.addEventListener('click', () => this.sim.setSpeed(2));

      if (this.btnBgm) {
        this.btnBgm.textContent = PetShop.Sound.bgmMuted ? '🔕' : '🎵';
        this.btnBgm.addEventListener('click', () => {
          const muted = PetShop.Sound.toggleBgm();
          this.btnBgm.textContent = muted ? '🔕' : '🎵';
          this.showToast(muted ? '已關閉背景音樂' : '已開啟背景音樂', 'info');
        });
      }

      this.btnSound.addEventListener('click', () => {
        const muted = PetShop.Sound.toggleMute();
        this.btnSound.textContent = muted ? '🔇' : '🔊';
        this.showToast(muted ? '已靜音' : '已開啟音效', 'info');
      });

      this.elEvent.addEventListener('click', () => {
        if (this.sim.currentEvent) {
          this.showToast(`${this.sim.currentEvent.title}：${this.sim.currentEvent.desc}`, 'info');
        }
      });

      this.btnToggleBuild.addEventListener('click', () => {
        if (this.sim.phase !== 'PREP') {
          this.showToast('營業中無法擺設新設施，請等打烊後再佈置喔！', 'warn');
          return;
        }
        const closed = this.buildDrawer.classList.toggle('hidden');
        if (closed) {
          this.exitBuildMode();
        } else {
          this.selectStaff(null);
          this.selectFacility(null);
          this.renderBuildPalette();
        }
      });

      this.buildDrawer.querySelectorAll('.build-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          this.buildCategory = tab.dataset.cat;
          this.buildDrawer.querySelectorAll('.build-tab').forEach((t) => t.classList.toggle('active', t === tab));
          this.renderBuildPalette();
        });
      });

      this.btnExpandShop.addEventListener('click', () => {
        const res = this.sim.expandShop();
        if (res.ok) {
          this.showToast(`🎉 店面擴建成功！現在是 ${res.expansion.label}`, 'success');
          this.renderBuildPalette();
          this.refresh();
        } else {
          this.showToast(res.reason, 'warn');
        }
      });

      this.btnRotate.addEventListener('click', () => this.rotateBuild());
      this.btnCancelBuild.addEventListener('click', () => {
        this.exitBuildMode();
        this.buildDrawer.classList.add('hidden');
      });

      this.btnOpenStock.addEventListener('click', () => {
        this.wholesaleCart = {};
        this._renderStockModal();
        this.stockModal.classList.remove('hidden');
      });
      this.btnCloseStock.addEventListener('click', () => this.stockModal.classList.add('hidden'));
      this.btnBuyWholesale.addEventListener('click', () => {
        const res = this.sim.buyWholesale(this.wholesaleCart);
        if (res.ok) {
          this.wholesaleCart = {};
          this.showToast(
            `批發進貨 ${res.totalQty} 件入庫！花費 $${res.total.toLocaleString()}${res.freeShipping ? '（已享免運）' : ''}`,
            'success'
          );
          this._renderStockModal();
          this.refresh();
        } else {
          this.showToast(res.reason, 'warn');
        }
      });

      this.btnOpenStaff.addEventListener('click', () => {
        this._renderStaffModal();
        this.staffModal.classList.remove('hidden');
      });
      this.btnCloseStaff.addEventListener('click', () => this.staffModal.classList.add('hidden'));

      this.btnOpenBistro.addEventListener('click', () => {
        this._renderBistroModal();
        this.bistroModal.classList.remove('hidden');
      });
      this.elRating.addEventListener('click', () => {
        this.bistroTab = 'ratings';
        this.bistroModal.querySelectorAll('.bistro-tab').forEach((t) => t.classList.toggle('active', t.dataset.btab === 'ratings'));
        this._renderBistroModal();
        this.bistroModal.classList.remove('hidden');
      });
      this.btnCloseBistro.addEventListener('click', () => this.bistroModal.classList.add('hidden'));
      this.bistroModal.querySelectorAll('.bistro-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          this.bistroTab = tab.dataset.btab;
          this.bistroModal.querySelectorAll('.bistro-tab').forEach((t) => t.classList.toggle('active', t === tab));
          this._renderBistroModal();
        });
      });

      this.btnInspRepair.addEventListener('click', () => {
        if (!this.selectedId) return;
        const res = this.sim.repairFacility(this.selectedId);
        if (res.ok) {
          this.showToast(`🔧 已快速修好【${res.name}】！${res.cost > 0 ? `(-$${res.cost})` : ''}`, 'success');
        }
        this.refresh();
      });

      this.btnOpenReport.addEventListener('click', () => {
        this._renderReportModal();
        this.reportModal.classList.remove('hidden');
      });
      this.btnCloseReport.addEventListener('click', () => this.reportModal.classList.add('hidden'));

      this.btnOpenMascot.addEventListener('click', () => {
        this._renderMascotModal();
        this.mascotModal.classList.remove('hidden');
      });
      this.btnCloseMascot.addEventListener('click', () => this.mascotModal.classList.add('hidden'));

      this.btnOpenQuests.addEventListener('click', () => {
        this._renderQuestModal();
        this.questModal.classList.remove('hidden');
      });
      this.btnCloseQuests.addEventListener('click', () => this.questModal.classList.add('hidden'));
      this.tabDailyQuests.addEventListener('click', () => {
        this.questTab = 'quests';
        this.tabDailyQuests.classList.add('active');
        this.tabEncyclopedia.classList.remove('active');
        this._renderQuestModal();
      });
      this.tabEncyclopedia.addEventListener('click', () => {
        this.questTab = 'encyclopedia';
        this.tabEncyclopedia.classList.add('active');
        this.tabDailyQuests.classList.remove('active');
        this._renderQuestModal();
      });

      this.btnInspUpgrade.addEventListener('click', () => {
        if (!this.selectedId) return;
        const res = this.sim.upgradeFacility(this.selectedId);
        if (res.ok) {
          this.showToast(`設施強化成功！升至 Lv.${res.level} ⚡`, 'success');
        } else {
          this.showToast(res.reason, 'warn');
        }
        this.refresh();
      });

      this.btnRestockAll.addEventListener('click', () => {
        const res = this.sim.restockAll();
        if (res.ok) {
          const extra = res.totalCost > 0 ? `（含緊急補貨 $${res.totalCost}）` : '（全部從倉庫免費補滿！）';
          this.showToast(`已補貨 ${res.totalQty} 件${extra}`, 'success');
        } else {
          this.showToast(res.reason || '目前不需要補貨', 'info');
        }
        this.refresh();
      });

      this.btnResetGame.addEventListener('click', () => {
        if (global.confirm('確定要清除目前進度，重新開一間新的《華醫寵物旅館店》嗎？')) {
          PetShop.Storage.clear();
          this.sim.initNewGame();
          this.exitBuildMode();
          this.selectStaff(null);
          this.selectFacility(null);
          this.showToast('已重置為第 1 天全新開局！', 'info');
          this.refresh();
        }
      });

      this.btnInspClose.addEventListener('click', () => this.selectFacility(null));
      this.inspProdSelect.addEventListener('change', () => {
        if (!this.selectedId) return;
        const res = this.sim.setFacilityProduct(this.selectedId, this.inspProdSelect.value);
        if (res && res.reason) this.showToast(res.reason, 'warn');
        this.refresh();
      });
      this.btnInspRestock.addEventListener('click', () => {
        if (!this.selectedId) return;
        const res = this.sim.restockFacility(this.selectedId);
        if (res.ok) {
          const msg = res.totalCost > 0 ? `補貨 +${res.qty}（花 $${res.totalCost}）` : `從倉庫免費補貨 +${res.qty}`;
          this.showToast(msg, 'success');
        } else {
          this.showToast(res.reason, 'warn');
        }
        this.refresh();
      });

      this.btnInspMove.addEventListener('click', () => {
        if (!this.selectedId) return;
        if (this.sim.phase !== 'PREP') {
          this.showToast('營業中不能移動設施喔！', 'warn');
          return;
        }
        const fac = this.sim.grid.getFacilityById(this.selectedId);
        if (!fac) return;
        this.buildMode = { type: fac.type, rotation: fac.rotation || 0, moveId: fac.id };
        this.selectFacility(null);
        this.buildDrawer.classList.remove('hidden');
        this._updateRotateLabel();
        this.showToast('請在地圖上點擊要搬過去的位置（按空白鍵可四向旋轉）', 'info');
      });

      this.btnInspSell.addEventListener('click', () => {
        if (!this.selectedId) return;
        const res = this.sim.sellFacility(this.selectedId);
        if (res.ok) {
          this.showToast(`已賣出設施，退回 $${res.refund}`, 'success');
          this.selectFacility(null);
        } else {
          this.showToast(res.reason, 'warn');
        }
        this.refresh();
      });

      this.btnNextDay.addEventListener('click', () => {
        this.sim.nextDay();
        this.refresh();
      });

      global.addEventListener('keydown', (e) => {
        if (this.buildMode && (e.code === 'Space' || e.key === 'r' || e.key === 'R')) {
          e.preventDefault();
          this.rotateBuild();
        } else if (e.key === 'Escape') {
          if (this.buildMode) this.exitBuildMode();
          if (this.selectedStaffId != null) {
            this.selectStaff(null);
            this.showToast('已取消指派站位', 'info');
          }
        }
      });
    }

    renderBuildPalette() {
      const cfg = PetShop.CONFIG;
      this.buildPalette.innerHTML = '';

      const nextExp = this.sim.getNextExpansion();
      if (nextExp && this.sim.starLevel >= nextExp.star) {
        this.btnExpandShop.classList.remove('hidden');
        this.btnExpandShop.textContent = `✨ 擴建為 ${nextExp.cols}×${nextExp.rows} ($${nextExp.cost.toLocaleString()})`;
      } else if (nextExp) {
        this.btnExpandShop.classList.remove('hidden');
        this.btnExpandShop.textContent = `🔒 ${nextExp.star}★解鎖擴建 (${nextExp.cols}×${nextExp.rows})`;
      } else {
        this.btnExpandShop.classList.add('hidden');
      }

      for (const key in cfg.FACILITIES) {
        const def = cfg.FACILITIES[key];
        if (def.category !== this.buildCategory) continue;
        const locked = this.sim.starLevel < def.unlockStar;
        const card = document.createElement('button');
        card.className = `build-item${locked ? ' locked' : ''}`;
        card.dataset.type = key;
        card.innerHTML = `
          <span class="build-dot" style="background:${def.color}"></span>
          <span class="build-name">${locked ? '🔒 ' : ''}${def.name}</span>
          <span class="build-meta">${def.width}×${def.height} 格・$${def.price}${locked ? ` (${def.unlockStar}★)` : ''}</span>
        `;
        card.addEventListener('click', () => {
          if (locked) {
            this.showToast(`需要達到 ${def.unlockStar} 星口碑才能解鎖「${def.name}」喔！`, 'warn');
            return;
          }
          this.buildMode = { type: key, rotation: 0, moveId: null };
          this._updateRotateLabel();
          this.showToast(`已選擇「${def.name}」，請點店內地板擺放`, 'info');
          this._highlightPalette();
        });
        this.buildPalette.appendChild(card);
      }
      this._highlightPalette();
    }

    _highlightPalette() {
      const items = this.buildPalette.querySelectorAll('.build-item');
      items.forEach((el) => {
        const active = this.buildMode && !this.buildMode.moveId && el.dataset.type === this.buildMode.type;
        el.classList.toggle('active', Boolean(active));
      });
    }

    _updateRotateLabel() {
      if (!this.buildMode) {
        this.btnRotate.textContent = '🔄 旋轉方向';
        return;
      }
      const labels = ['朝前', '朝右', '朝後', '朝左'];
      const rot = ((this.buildMode.rotation || 0) % 4 + 4) % 4;
      this.btnRotate.textContent = `🔄 旋轉方向 (${labels[rot]})`;
    }

    rotateBuild() {
      if (!this.buildMode) return;
      this.buildMode.rotation = ((this.buildMode.rotation || 0) + 1) % 4;
      this._updateRotateLabel();
      if (this.renderer && this.renderer.hoverTile) {
        this.updateHover(this.renderer.hoverTile.x, this.renderer.hoverTile.y);
      }
    }

    setRenderer(newRenderer) {
      if (this.renderer) {
        this.renderer.hoverTile = null;
        this.renderer.buildPreview = null;
        this.renderer.selectedFacilityId = null;
        this.renderer.selectedStaffId = null;
      }
      this.renderer = newRenderer;
      if (this.renderer) {
        this.renderer.selectedFacilityId = this.selectedId;
        this.renderer.selectedStaffId = this.selectedStaffId;
        if (this.buildMode && this.renderer.hoverTile) {
          this.updateHover(this.renderer.hoverTile.x, this.renderer.hoverTile.y);
        }
      }
    }

    selectStaff(staffId) {
      this.selectedStaffId = staffId;
      if (this.renderer) this.renderer.selectedStaffId = staffId;
      if (staffId != null) {
        this.selectedId = null;
        if (this.renderer) this.renderer.selectedFacilityId = null;
        this._updateInspector();
        this.exitBuildMode();
        this.buildDrawer.classList.add('hidden');
      }
    }

    exitBuildMode() {
      this.buildMode = null;
      if (this.renderer) this.renderer.buildPreview = null;
      this._updateRotateLabel();
      this._highlightPalette();
    }

    updateHover(gx, gy) {
      if (!this.renderer) return;
      this.renderer.hoverTile = { x: gx, y: gy };
      if (!this.buildMode) {
        this.renderer.buildPreview = null;
        return;
      }
      const { type, rotation, moveId } = this.buildMode;
      const raw = this.sim.grid.canPlaceRaw(type, gx, gy, rotation, moveId);
      this.renderer.buildPreview = {
        type, x: gx, y: gy, rotation, moveId, valid: raw.ok
      };
    }

    handleCanvasClick(gx, gy) {
      if (this.buildMode) {
        const { type, rotation, moveId } = this.buildMode;
        if (moveId) {
          const res = this.sim.moveFacility(moveId, gx, gy, rotation);
          if (res.ok) {
            this.showToast('設施搬家完成！', 'success');
            this.exitBuildMode();
          } else {
            this.showToast(res.reason, 'warn');
          }
        } else {
          const res = this.sim.buyAndPlace(type, gx, gy, rotation);
          if (res.ok) {
            const def = PetShop.CONFIG.FACILITIES[type];
            this.showToast(`擺好「${def.name}」囉！`, 'success');
            this.updateHover(gx, gy);
          } else {
            this.showToast(res.reason, 'warn');
          }
        }
        this.refresh();
        return;
      }

      // 先檢查是否正在幫員工指派新站位
      if (this.selectedStaffId != null) {
        const clickedStaff = this.sim.getStaffAt(gx, gy);
        if (clickedStaff) {
          if (clickedStaff.id === this.selectedStaffId) {
            this.selectStaff(null);
            this.showToast('已取消指派站位', 'info');
          } else {
            this.selectStaff(clickedStaff.id);
            this.showToast(`👆 改選【${clickedStaff.name}】！請點空地板指派站位（按 ESC 取消）`, 'info');
          }
          return;
        }
        const res = this.sim.moveStaffTo(this.selectedStaffId, gx, gy);
        if (res.ok) {
          const msg =
            res.mode === 'prep'
              ? `📍 已幫【${res.staff.name}】安排好新站位！`
              : `📍 已指派【${res.staff.name}】前往指定位置！`;
          this.showToast(msg, 'success');
          this.selectStaff(null);
          this.refresh();
        } else {
          this.showToast(res.reason, 'warn');
        }
        return;
      }

      // 先檢查是否點到看板店寵、地上髒污或員工本體
      if (Math.round(this.sim.mascot.x) === gx && Math.round(this.sim.mascot.y) === gy) {
        this._renderMascotModal();
        this.mascotModal.classList.remove('hidden');
        return;
      }

      const mess = this.sim.messes.find((m) => m.x === gx && m.y === gy);
      if (mess) {
        this.sim.cleanMess(mess.id);
        return;
      }

      const clickedStaff = this.sim.getStaffAt(gx, gy);
      if (clickedStaff) {
        this.selectStaff(clickedStaff.id);
        this.showToast(`👆 已選取【${clickedStaff.name}】！請點擊店內空地板指派站位（按 ESC 取消）`, 'info');
        return;
      }

      const fac = this.sim.grid.getFacilityAt(gx, gy);
      if (fac && fac.broken) {
        const res = this.sim.repairFacility(fac.id);
        if (res.ok) {
          this.showToast(`🔧 已快速修好【${res.name}】！${res.cost > 0 ? `(-$${res.cost})` : ''}`, 'success');
          this.refresh();
        }
        return;
      }
      if (fac && fac.type === 'checkout' && this.sim.phase === 'OPEN') {
        const st = this.sim.checkoutStates[fac.id];
        const hasHelper = this.sim.staff.some((s) => s.state === 'AT_CHECKOUT' && s.targetFacilityId === fac.id);
        if (st && st.queue.length > 0 && !hasHelper) {
          this.sim.serveCheckoutManual(fac.id);
          this.refresh();
          return;
        }
      }
      if (fac) {
        this.selectFacility(fac.id);
      } else {
        this.selectFacility(null);
      }
    }

    selectFacility(id) {
      if (id != null) this.selectStaff(null);
      this.selectedId = id;
      if (this.renderer) this.renderer.selectedFacilityId = id;
      this._updateInspector();
    }

    _updateInspector() {
      if (!this.selectedId) {
        this.inspectorCard.classList.add('hidden');
        return;
      }
      const fac = this.sim.grid.getFacilityById(this.selectedId);
      if (!fac) {
        this.inspectorCard.classList.add('hidden');
        return;
      }
      const def = PetShop.CONFIG.FACILITIES[fac.type];
      this.inspectorCard.classList.remove('hidden');
      this.inspTitle.textContent = def.name;
      const lvl = fac.level || 1;
      this.inspLevel.textContent = `Lv.${lvl}`;
      this.inspDesc.textContent = def.desc;

      const upgCost = this.sim.getFacilityUpgradeCost(fac);
      if (upgCost !== null) {
        this.btnInspUpgrade.classList.remove('hidden');
        this.btnInspUpgrade.textContent = `⚡ 強化升至 Lv.${lvl + 1} ($${upgCost.toLocaleString()})`;
      } else {
        this.btnInspUpgrade.classList.remove('hidden');
        this.btnInspUpgrade.textContent = '✨ 已達最高強化 Lv.3';
      }
      this.btnInspUpgrade.disabled = upgCost === null;

      if (def.shelfGroup) {
        const matchingProds = Object.values(PetShop.CONFIG.PRODUCTS).filter(
          (p) => p.shelfGroup === def.shelfGroup && p.unlockStar <= this.sim.starLevel
        );
        if (matchingProds.length > 1) {
          this.inspProdWrap.classList.remove('hidden');
          this.inspProdSelect.innerHTML = '';
          for (const p of matchingProds) {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = `${p.name} ($${this.sim.getProductPrice(p.id)})`;
            if (p.id === fac.productId) opt.selected = true;
            this.inspProdSelect.appendChild(opt);
          }
        } else {
          this.inspProdWrap.classList.add('hidden');
        }

        const prod = PetShop.CONFIG.PRODUCTS[fac.productId];
        const maxS = this.sim.grid.getFacilityMaxStock(fac);
        const need = maxS - fac.stock;
        const inWh = this.sim.warehouseStock[prod.id] || 0;
        const fromWh = Math.min(need, inWh);
        const needBuy = need - fromWh;
        const unitCost = Math.round(prod.cost * (this.sim.phase === 'OPEN' ? PetShop.CONFIG.EMERGENCY_RESTOCK_MULT : 1.0));
        const emerCost = needBuy * unitCost;

        this.inspStock.textContent = `${prod.name}：${fac.stock} / ${maxS} ${prod.unit}（倉庫還有 ${inWh}）`;
        this.btnInspRestock.classList.remove('hidden');
        this.btnInspRestock.disabled = need === 0;
        if (need === 0) {
          this.btnInspRestock.textContent = '已滿架';
        } else if (needBuy === 0) {
          this.btnInspRestock.textContent = `從倉庫免費補滿 (+${fromWh})`;
        } else {
          this.btnInspRestock.textContent = `補滿 (+${need}，花 $${emerCost})`;
        }
      } else {
        this.inspProdWrap.classList.add('hidden');
        this.btnInspRestock.classList.add('hidden');
        if (fac.type === 'checkout') {
          const st = this.sim.checkoutStates[fac.id];
          this.inspStock.textContent = `目前排隊人數：${st ? st.queue.length : 0} 人`;
        } else if (fac.type === 'pet_hotel_room') {
          const stay = this.sim.hotelStays.find((h) => h.roomId === fac.id);
          const feeMult = PetShop.CONFIG.FACILITY_UPGRADE.feeMult[(fac.level || 1) - 1] || 1.0;
          const expMult = (PetShop.CONFIG.EXPANSIONS[this.sim.expansionLevel] || PetShop.CONFIG.EXPANSIONS[0]).spendMult || 1.0;
          const roomFee = Math.round(PetShop.CONFIG.HOTEL_SERVICE.price * feeMult * expMult);
          this.inspStock.textContent = stay
            ? `🏨 毛孩溫馨入住中（已收 +$${stay.fee || roomFee} 住宿費）`
            : `空房中（營業時毛孩會自動入住，每晚賺 $${roomFee}）`;
        } else if (fac.type === 'bath_tub' || fac.type === 'groom_table') {
          const job = this.sim.groomJobs.find((j) => j.tubId === fac.id || j.tableId === fac.id);
          const hasGroomer = this.sim.staff.some((s) => s.role === 'groomer');
          if (job) {
            const pct = Math.min(99, Math.round((job.timer / Math.max(0.1, job.duration)) * 100));
            this.inspStock.textContent = `✂️ 服務中：${job.service.name} (${pct}%)`;
          } else if (!hasGroomer) {
            this.inspStock.textContent = '⚠️ 請先去「員工管理」招募持證寵物美容師！';
          } else {
            this.inspStock.textContent = '✨ 待機中（有美容師，營業時會自動接單）';
          }
        } else if (fac.type === 'warehouse_rack') {
          const totalWh = Object.values(this.sim.warehouseStock).reduce((a, b) => a + b, 0);
          this.inspStock.textContent = `倉庫總存貨：${totalWh} 件（點下方「進貨與定價」叫貨）`;
        } else {
          this.inspStock.textContent = '運作正常中';
        }
      }

      const isPrep = this.sim.phase === 'PREP';
      if (fac.broken) {
        this.btnInspRepair.classList.remove('hidden');
        this.btnInspRepair.textContent = `🔧 立即維修 ($${PetShop.CONFIG.REPAIR_COST})`;
        this.inspStock.textContent = '⚠️ 設備小故障中！維修後立刻恢復正常效率';
      } else {
        this.btnInspRepair.classList.add('hidden');
      }
      this.btnInspMove.classList.toggle('hidden', !isPrep);
      this.btnInspSell.classList.toggle('hidden', !isPrep);
      this.btnInspSell.textContent = `賣出 (+$${Math.round(def.price * 0.8)})`;
    }

    _renderStockModal() {
      const cfg = PetShop.CONFIG;
      this.stockList.innerHTML = '';

      for (const pid in cfg.PRODUCTS) {
        const prod = cfg.PRODUCTS[pid];
        const locked = prod.unlockStar > this.sim.starLevel;
        const curWh = this.sim.warehouseStock[pid] || 0;
        const curTier = this.sim.priceTier[pid] || 'normal';
        const sellPrice = this.sim.getProductPrice(pid);
        const cartQty = this.wholesaleCart[pid] || 0;

        const row = document.createElement('div');
        row.className = 'stock-row';
        if (locked) {
          row.innerHTML = `<div class="stock-info"><strong>🔒 ${prod.name}</strong><small>${prod.unlockStar} 星解鎖</small></div>`;
          this.stockList.appendChild(row);
          continue;
        }

        row.innerHTML = `
          <div class="stock-info">
            <strong>${prod.name}</strong>
            <small>批發 $${prod.cost}｜售價 $${sellPrice}｜倉庫：${curWh} ${prod.unit}</small>
          </div>
          <div class="tier-btns">
            <button class="tier-btn ${curTier === 'discount' ? 'active' : ''}" data-t="discount">9折</button>
            <button class="tier-btn ${curTier === 'normal' ? 'active' : ''}" data-t="normal">標準</button>
            <button class="tier-btn ${curTier === 'premium' ? 'active' : ''}" data-t="premium">+10%</button>
          </div>
          <div class="qty-ctrl">
            <button class="qty-btn" data-d="-5">-5</button>
            <strong style="min-width:34px;text-align:center;">+${cartQty}</strong>
            <button class="qty-btn" data-d="5">+5</button>
            <button class="qty-btn" data-d="10">+10</button>
          </div>
        `;

        row.querySelectorAll('.tier-btn').forEach((b) => {
          b.addEventListener('click', () => {
            this.sim.setPriceTier(pid, b.dataset.t);
            this._renderStockModal();
          });
        });

        row.querySelectorAll('.qty-btn').forEach((b) => {
          b.addEventListener('click', () => {
            const delta = Number(b.dataset.d);
            this.wholesaleCart[pid] = Math.max(0, (this.wholesaleCart[pid] || 0) + delta);
            this._renderStockModal();
          });
        });

        this.stockList.appendChild(row);
      }

      let goodsCost = 0;
      let totalQty = 0;
      for (const pid in this.wholesaleCart) {
        const q = this.wholesaleCart[pid] || 0;
        if (q > 0) {
          goodsCost += cfg.PRODUCTS[pid].cost * q;
          totalQty += q;
        }
      }
      if (totalQty === 0) {
        this.wholesaleSummary.textContent = '尚未選擇進貨數量（滿 $1,000 免 $80 運費）';
      } else {
        const ship = goodsCost >= cfg.WHOLESALE_FREE_SHIPPING_MIN ? 0 : cfg.WHOLESALE_SHIPPING_FEE;
        this.wholesaleSummary.textContent = `共 ${totalQty} 件・貨款 $${goodsCost.toLocaleString()} ${ship === 0 ? '🎉 已免運！' : `+ 運費 $${ship}`} ＝ 總計 $${(goodsCost + ship).toLocaleString()}`;
      }
    }

    _renderStaffModal() {
      const starInfo = this.sim.getStarInfo().cur;
      const curGroomers = this.sim.staff.filter((s) => s.role === 'groomer').length;
      this.staffCapInfo.textContent = `目前人數：${this.sim.staff.length} / ${starInfo.maxStaff} 人（美容師 ${curGroomers} / ${starInfo.maxGroomers} 人，升級星等可增加上限）`;

      this.hiredStaffList.innerHTML = '';
      if (this.sim.staff.length === 0) {
        this.hiredStaffList.innerHTML =
          '<div class="modal-sub">目前還沒有聘請店員（有客人排隊時請點擊收銀台幫結帳，建議招募工讀生或收銀員自動顧店！）。</div>';
      } else {
        for (const s of this.sim.staff) {
          const pct = Math.max(0, Math.min(100, Math.round((s.stamina / s.maxStamina) * 100)));
          const mood = Math.round(typeof s.mood === 'number' ? s.mood : 82);
          const moodCls = mood >= 70 ? 'happy' : mood >= 40 ? 'normal' : 'angry';
          const moodLbl = mood >= 70 ? `😊 開心 ${mood}%` : mood >= 40 ? `😐 普通 ${mood}%` : `😠 不滿 ${mood}%`;
          const curLvl = s.level || 1;
          const upg = PetShop.CONFIG.STAFF_UPGRADE;
          const sm = PetShop.CONFIG.STAFF_MOOD;
          const isMax = curLvl >= upg.maxLevel;
          const trainCost = isMax ? 0 : upg.costs[curLvl];
          const card = document.createElement('div');
          card.className = 'staff-card';
          card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${s.name} <span class="lvl-pill">Lv.${curLvl} ${s.title || ''}</span></strong>
              <span class="mood-pill ${moodCls}">${moodLbl}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:12px;color:#b45309;">
              <span>日薪 $${s.wage}${s.wageBonus > 0 ? ` (已加薪 +$${s.wageBonus})` : ''}</span>
              <span>${s.state === 'RESTING' ? '喝水休息中' : '工作中'}｜站位：${s.homeX != null ? `(${s.homeX},${s.homeY})` : '自由巡店'}</span>
            </div>
            <div class="stamina-bar"><div class="stamina-fill" style="width:${pct}%"></div></div>
            <small>體力：${Math.round(s.stamina)}/${s.maxStamina}｜速度：${s.speed}（心情高做事更快）</small>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button class="btn-primary btn-assign-pos" style="flex:1;padding:5px 7px;font-size:12px;">📍 指派站位</button>
              <button class="btn-secondary btn-bonus" style="flex:1;padding:5px 7px;font-size:12px;">🎁 獎金 ($${sm.bonusCost})</button>
              <button class="btn-secondary btn-raise" style="flex:1;padding:5px 7px;font-size:12px;">💵 加薪 (+$${sm.raiseStep}/日)</button>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn-upgrade btn-train" style="flex:1;padding:5px 8px;font-size:12px;" ${isMax ? 'disabled' : ''}>${isMax ? '✨ 已滿級' : `🎓 進修升等 ($${trainCost})`}</button>
              <button class="btn-danger btn-fire" style="padding:5px 9px;font-size:12px;">解雇</button>
            </div>
          `;
          card.querySelector('.btn-assign-pos').addEventListener('click', () => {
            if (this.sim.phase === 'SUMMARY') {
              this.showToast('請等點完「準備明天營業」後再安排站位喔！', 'warn');
              return;
            }
            this.staffModal.classList.add('hidden');
            this.selectStaff(s.id);
            this.showToast(`👆 請直接點擊店內任一空地板，安排【${s.name}】的新站位！`, 'info');
          });
          card.querySelector('.btn-bonus').addEventListener('click', () => {
            const res = this.sim.bonusStaff(s.id);
            if (res.ok) {
              this.showToast(`發給 ${s.name} 獎勵紅包！心情與體力瞬間回升💖`, 'success');
              this._renderStaffModal();
              this.refresh();
            } else {
              this.showToast(res.reason, 'warn');
            }
          });
          card.querySelector('.btn-raise').addEventListener('click', () => {
            const res = this.sim.raiseStaffWage(s.id);
            if (res.ok) {
              this.showToast(`${s.name} 調薪成功！日薪變為 $${res.staff.wage}，超開心✨`, 'success');
              this._renderStaffModal();
              this.refresh();
            }
          });
          card.querySelector('.btn-train').addEventListener('click', () => {
            const res = this.sim.trainStaff(s.id);
            if (res.ok) {
              this.showToast(`${s.name} 進修成功！升上 Lv.${s.level}【${s.title}】`, 'success');
              this._renderStaffModal();
              this.refresh();
            } else {
              this.showToast(res.reason, 'warn');
            }
          });
          card.querySelector('.btn-fire').addEventListener('click', () => {
            this.sim.fireStaff(s.id);
            this._renderStaffModal();
            this.refresh();
          });
          this.hiredStaffList.appendChild(card);
        }
      }

      this.hireStaffList.innerHTML = '';
      for (const role in PetShop.CONFIG.STAFF_TYPES) {
        const def = PetShop.CONFIG.STAFF_TYPES[role];
        const locked = this.sim.starLevel < def.unlockStar;
        const card = document.createElement('div');
        card.className = `staff-card${locked ? ' locked' : ''}`;
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${locked ? '🔒 ' : ''}${def.name}</strong>
            <span style="font-size:12px;color:#15803d;">日薪 $${def.wage}</span>
          </div>
          <small>${def.desc}</small>
          <button class="btn-primary" ${locked ? 'disabled' : ''}>${locked ? `${def.unlockStar} 星解鎖` : '+ 招募這名夥伴'}</button>
        `;
        card.querySelector('button').addEventListener('click', () => {
          const res = this.sim.hireStaff(role);
          if (res.ok) {
            this.showToast(`成功招募「${def.name}」！`, 'success');
            this._renderStaffModal();
            this.refresh();
          } else {
            this.showToast(res.reason, 'warn');
          }
        });
        this.hireStaffList.appendChild(card);
      }
    }

    _renderReportModal() {
      const s = this.sim.todayStats;
      const fixed = this.sim.getDailyFixedCosts();
      const gross = s.retailRevenue + s.groomRevenue + s.hotelRevenue;
      const { cur, next } = this.sim.getStarInfo();
      const exp = PetShop.CONFIG.EXPANSIONS[this.sim.expansionLevel];

      let nextHtml = '<div class="progress-box">🏆 你已經達成最高 <strong>5 星旗艦店</strong> 榮耀！</div>';
      if (next) {
        nextHtml = `
          <div class="progress-box">
            <strong>距離下一級【${next.title}】還需要：</strong><br/>
            ・口碑：${this.sim.reputation} / ${next.reqRep}<br/>
            ・累積總營業額：$${this.sim.totalRevenue.toLocaleString()} / $${next.reqRev.toLocaleString()}
          </div>
        `;
      }

      const r = this.sim.getStoreRatings();
      this.reportBody.innerHTML = `
        <div class="sum-row"><span>進駐商圈・規模</span><strong>${exp.districtName || ''}・${cur.title}</strong></div>
        <div class="sum-row"><span>夢幻經營四大評鑑</span><strong>${r.grade} 級（${r.overall} 分：氣氛${r.ambiance}/服務${r.service}/清潔${r.hygiene}/商品${r.merchandise}）</strong></div>
        <div class="sum-row"><span>累積總營業額</span><strong>$${this.sim.totalRevenue.toLocaleString()}</strong></div>
        <hr/>
        <div class="sum-row"><span>今日商品零售收入</span><strong class="profit-pos">+$${s.retailRevenue.toLocaleString()}</strong></div>
        <div class="sum-row"><span>今日美容服務收入 (${s.groomsDone} 單)</span><strong class="profit-pos">+$${s.groomRevenue.toLocaleString()}</strong></div>
        <div class="sum-row"><span>今日寵物住宿收入 (${s.hotelCheckins} 房)</span><strong class="profit-pos">+$${s.hotelRevenue.toLocaleString()}</strong></div>
        <div class="sum-row"><span>今日宣傳廣告與設備維修</span><strong class="profit-neg">-$${((s.adCost || 0) + (s.repairCost || 0)).toLocaleString()}</strong></div>
        <div class="sum-row"><span>今日預估固定開銷 (租+電+薪)</span><strong class="profit-neg">-$${(fixed.rent + fixed.utility + fixed.wages).toLocaleString()}</strong></div>
        <div class="sum-row"><span>今日累計毛收入</span><strong>$${gross.toLocaleString()}</strong></div>
        ${nextHtml}
      `;
    }

    _renderBistroModal() {
      const cfg = PetShop.CONFIG;
      const body = this.bistroModalBody;
      body.innerHTML = '';

      if (this.bistroTab === 'ratings') {
        const r = this.sim.getStoreRatings();
        const theme = cfg.DECOR_THEMES[this.sim.decorTheme] || cfg.DECOR_THEMES.warm_wood;
        const acMatch = this.sim.getAcMatchInfo();
        const logs = (this.sim.specialVisitsToday && this.sim.specialVisitsToday.logs) || [];

        const makeCard = (title, score, color, tip) => `
          <div class="rating-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${title}</strong>
              <strong style="color:${color};">${score} / 100</strong>
            </div>
            <div class="rating-bar"><div class="rating-fill" style="width:${score}%;background:${color};"></div></div>
            <small style="color:#78553a;">${tip}</small>
          </div>
        `;

        const logsHtml =
          logs.length > 0
            ? logs.map((l) => `<div>・${l}</div>`).join('')
            : '<div style="color:#78553a;">今日神秘訪客尚未完成評價（約 11:30 衛生稽查員、15:30 雜誌記者來店）。</div>';

        body.innerHTML = `
          <div class="rating-hero">
            <div>
              <strong style="font-size:16px;color:#7c2d12;">店鋪綜合評鑑報告</strong>
              <div style="font-size:12px;color:#78553a;margin-top:3px;">
                75 分以上可獲「衛生優良獎金」並登上「寵物雜誌封面」大爆紅！
              </div>
            </div>
            <div class="rating-grade">${r.grade} 級・${r.overall}分</div>
          </div>
          <div class="rating-grid">
            ${makeCard('🎨 店內氣氛', r.ambiance, '#ec4899', `目前風格：${theme.name}｜${acMatch.ideal ? '空調完美' : `建議切換「${acMatch.recommendedLabel}」`}`)}
            ${makeCard('💁 服務品質', r.service, '#3b82f6', '員工心情佳、人數充足、零故障設備會拿高分')}
            ${makeCard('🧹 環境清潔', r.hygiene, '#10b981', '維持地板無髒污、擺放垃圾桶可輕鬆破 90 分')}
            ${makeCard('🛍 商品魅力', r.merchandise, '#f59e0b', '貨架補滿、品項豐富、適度特價更有吸引力')}
          </div>
          <div class="progress-box" style="margin-top:4px;">
            <strong>🕵️ 今日神秘訪客與突擊評鑑紀錄：</strong>
            <div style="margin-top:4px;font-size:13px;">${logsHtml}</div>
          </div>
        `;
        return;
      }

      if (this.bistroTab === 'ambiance') {
        const acMatch = this.sim.getAcMatchInfo();
        const themeTitle = document.createElement('h3');
        themeTitle.textContent = '🎨 3D 裝潢主題換色（切換後地板、牆面、招牌會即時變身！）';
        body.appendChild(themeTitle);

        const tGrid = document.createElement('div');
        tGrid.className = 'theme-grid';
        for (const tid in cfg.DECOR_THEMES) {
          const th = cfg.DECOR_THEMES[tid];
          const owned = this.sim.ownedThemes.includes(tid);
          const active = this.sim.decorTheme === tid;
          const locked = this.sim.starLevel < th.unlockStar;
          const card = document.createElement('div');
          card.className = `theme-card${active ? ' active' : ''}`;
          card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${locked ? '🔒 ' : ''}${th.name}</strong>
              <span class="lvl-pill">氣氛 +${th.ambianceBonus}</span>
            </div>
            <div class="theme-swatch">
              <span style="background:${th.colors.tileEven}"></span>
              <span style="background:${th.colors.tileOdd}"></span>
              <span style="background:${th.colors.wallLeft}"></span>
              <span style="background:${th.colors.signBg}"></span>
              <small style="margin-left:4px;color:#78553a;">${th.desc}</small>
            </div>
            <button class="${active ? 'btn-secondary' : owned ? 'btn-primary' : 'btn-upgrade'}" ${active || locked ? 'disabled' : ''}>
              ${active ? '✅ 目前使用中' : locked ? `${th.unlockStar} 星解鎖` : owned ? '套用此裝潢' : `購買並換裝 ($${th.price.toLocaleString()})`}
            </button>
          `;
          card.querySelector('button').addEventListener('click', () => {
            const res = this.sim.selectDecorTheme(tid);
            if (res.ok) {
              this.showToast(`🎨 店內已換成「${th.name}」！`, 'success');
              this._renderBistroModal();
              this.refresh();
            } else {
              this.showToast(res.reason, 'warn');
            }
          });
          tGrid.appendChild(card);
        }
        body.appendChild(tGrid);

        const acTitle = document.createElement('h3');
        acTitle.textContent = `❄️ 空調溫控（今日天氣：${this.sim.currentEvent.title}・推薦 ${acMatch.recommendedLabel}）`;
        body.appendChild(acTitle);

        const acGrid = document.createElement('div');
        acGrid.className = 'ac-grid';
        for (const mid in cfg.AC_MODES) {
          const mode = cfg.AC_MODES[mid];
          const active = this.sim.acMode === mid;
          const isRec = mid === acMatch.recommendedModeId;
          const btn = document.createElement('button');
          btn.className = `ac-btn${active ? ' active' : ''}`;
          btn.innerHTML = `
            <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
              <strong>${mode.label}</strong>
              <span style="font-size:11px;">${isRec ? '✨推薦' : `電費 $${mode.dailyCost}/日`}</span>
            </div>
            <small>${mode.desc}（水電 +$${mode.dailyCost}/日）</small>
          `;
          btn.addEventListener('click', () => {
            this.sim.setAcMode(mid);
            this.showToast(`空調已切換為「${mode.label}」`, 'info');
            this._renderBistroModal();
            this.refresh();
          });
          acGrid.appendChild(btn);
        }
        body.appendChild(acGrid);
        return;
      }

      // promo tab: 宣傳廣告與商圈進駐
      const curExp = cfg.EXPANSIONS[this.sim.expansionLevel] || cfg.EXPANSIONS[0];
      const nextExp = this.sim.getNextExpansion();
      const distBox = document.createElement('div');
      distBox.className = 'progress-box';
      distBox.style.marginTop = '0';
      distBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <strong>📍 目前進駐商圈：【${curExp.districtName}】（${curExp.label}）</strong><br/>
            <small>${curExp.districtDesc}｜全店消費力 <strong>${Math.round(curExp.spendMult * 100)}%</strong>・每日租金 $${curExp.rent}</small>
          </div>
          ${
            nextExp
              ? `<button id="btn-bistro-expand" class="${this.sim.starLevel >= nextExp.star ? 'btn-upgrade' : 'btn-secondary'}" ${
                  this.sim.starLevel >= nextExp.star && this.sim.phase === 'PREP' ? '' : 'disabled'
                }>${
                  this.sim.starLevel >= nextExp.star
                    ? `搬遷進駐「${nextExp.districtName}」($${nextExp.cost.toLocaleString()})`
                    : `🔒 ${nextExp.star}★ 解鎖「${nextExp.districtName}」`
                }</button>`
              : '<span class="lvl-pill">👑 已進駐頂級旗艦商圈</span>'
          }
        </div>
      `;
      body.appendChild(distBox);
      const expBtn = distBox.querySelector('#btn-bistro-expand');
      if (expBtn) {
        expBtn.addEventListener('click', () => {
          const res = this.sim.expandShop();
          if (res.ok) {
            this.showToast(`🎉 成功進駐「${res.expansion.districtName}」(${res.expansion.label})！`, 'success');
            this._renderBistroModal();
            this.refresh();
          } else {
            this.showToast(res.reason, 'warn');
          }
        });
      }

      const adTitle = document.createElement('h3');
      adTitle.textContent = '📣 宣傳廣告企劃（主動吸引人潮與 VIP 貴賓！）';
      body.appendChild(adTitle);

      if (this.sim.activeAd || this.sim.magazineBoostToday) {
        const banner = document.createElement('div');
        banner.className = 'mascot-card';
        banner.style.background = '#ecfeff';
        banner.innerHTML = `
          <strong>🔥 進行中推廣效應：</strong>
          ${this.sim.activeAd ? `<span>【${this.sim.activeAd.name}】剩餘 ${this.sim.activeAd.daysLeft} 天（來客 +${Math.round(this.sim.activeAd.spawnBonus * 100)}%）</span>` : ''}
          ${this.sim.magazineBoostToday ? '<span style="margin-left:8px;">📰 【雜誌封面效應】今日來客與 VIP 雙加成！</span>' : ''}
        `;
        body.appendChild(banner);
      }

      for (const adId in cfg.AD_CAMPAIGNS) {
        const ad = cfg.AD_CAMPAIGNS[adId];
        const locked = this.sim.starLevel < ad.unlockStar;
        const busy = Boolean(this.sim.activeAd);
        const card = document.createElement('div');
        card.className = 'ad-card';
        card.innerHTML = `
          <div style="flex:1;min-width:210px;">
            <strong>${locked ? '🔒 ' : ''}${ad.name} <span class="lvl-pill">持續 ${ad.days} 天</span></strong>
            <small style="display:block;color:#78553a;margin-top:2px;">${ad.desc}</small>
          </div>
          <button class="${locked || busy ? 'btn-secondary' : 'btn-primary'}" ${locked || busy ? 'disabled' : ''}>
            ${locked ? `${ad.unlockStar} 星解鎖` : busy ? '宣傳進行中' : `投放廣告 ($${ad.cost.toLocaleString()})`}
          </button>
        `;
        card.querySelector('button').addEventListener('click', () => {
          const res = this.sim.startAdCampaign(adId);
          if (res.ok) {
            this.showToast(`📣 已啟動「${ad.name}」宣傳！口碑 +2、人潮湧入中！`, 'success');
            this._renderBistroModal();
            this.refresh();
          } else {
            this.showToast(res.reason, 'warn');
          }
        });
        body.appendChild(card);
      }
    }

    _renderMascotModal() {
      const m = this.sim.mascot;
      const cfg = PetShop.CONFIG.MASCOT;
      const isMax = m.level >= cfg.maxLevel;
      const reqExp = isMax ? 100 : cfg.expPerLevel(m.level);
      const expPct = isMax ? 100 : Math.min(100, Math.round((m.exp / reqExp) * 100));
      const bonus = this.sim.getMascotBonuses();

      const breedBtns = Object.values(cfg.breeds)
        .map(
          (b) =>
            `<button class="tier-btn ${m.breed === b.id ? 'active' : ''}" data-breed="${b.id}">${b.label}</button>`
        )
        .join('');

      this.mascotBody.innerHTML = `
        <div class="mascot-card">
          <div class="mascot-row" style="justify-content:space-between;">
            <div>
              <strong style="font-size:18px;color:#7c2d12;">🐾 ${m.name}</strong>
              <span class="lvl-pill">Lv.${m.level}${isMax ? ' (MAX)' : ''}</span>
            </div>
            <div class="tier-btns">${breedBtns}</div>
          </div>
          <div class="mascot-row">
            <input id="mascot-name-input" class="mascot-input" maxlength="8" value="${m.name}" />
            <button id="btn-rename-mascot" class="btn-secondary">改名字</button>
          </div>
          <small>成長經驗：${isMax ? '已滿級' : `${m.exp} / ${reqExp} EXP`}</small>
          <div class="stamina-bar" style="margin:4px 0 8px;"><div class="stamina-fill" style="width:${expPct}%;background:#f59e0b;"></div></div>
          <div class="mascot-row">
            <span style="font-size:13px;">😊 心情：<strong>${Math.round(m.mood)}%</strong></span>
            <span style="font-size:13px;">🍖 飽足：<strong>${Math.round(m.hunger)}%</strong></span>
          </div>
          <div class="progress-box" style="margin-top:8px;">
            <strong>✨ 招牌店寵目前帶給全店的招財加成：</strong><br/>
            ・結帳小費加成：<strong>+${bonus.tipBonusPct}%</strong>（心情 70% 以上再多 +4%）<br/>
            ・門外吸客魅力：<strong>+${bonus.spawnBoostPct}%</strong>｜客人排隊耐心：<strong>+${bonus.patienceBonus} 秒</strong>
          </div>
        </div>
        <div class="mascot-row" style="justify-content:center;">
          <button id="btn-care-pet" class="btn-primary">✋ 摸頭誇獎 (免費 +15 EXP)</button>
          <button id="btn-care-feed" class="btn-upgrade">🍖 餵高級點心 ($30 / +32 EXP)</button>
          <button id="btn-care-play" class="btn-secondary">🎾 陪玩逗球 ($20 / +26 EXP)</button>
        </div>
      `;

      this.mascotBody.querySelectorAll('[data-breed]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.sim.changeMascotBreed(btn.dataset.breed);
          this._renderMascotModal();
          this.showToast('看板店寵換造型囉！', 'info');
        });
      });

      this.mascotBody.querySelector('#btn-rename-mascot').addEventListener('click', () => {
        const val = this.mascotBody.querySelector('#mascot-name-input').value;
        this.sim.renameMascot(val);
        this._renderMascotModal();
        this.showToast(`店寵改名為「${this.sim.mascot.name}」囉！`, 'success');
      });

      [
        ['#btn-care-pet', 'pet'],
        ['#btn-care-feed', 'feed'],
        ['#btn-care-play', 'play']
      ].forEach(([sel, act]) => {
        this.mascotBody.querySelector(sel).addEventListener('click', () => {
          const res = this.sim.careMascot(act);
          if (!res.ok) {
            this.showToast(res.reason, 'warn');
          } else {
            this._renderMascotModal();
            this.refresh();
          }
        });
      });
    }

    _renderQuestModal() {
      this.questModalBody.innerHTML = '';
      if (this.questTab === 'quests') {
        for (const q of this.sim.dailyQuests) {
          const prog = Math.min(q.target, this.sim.getQuestProgress(q));
          const done = prog >= q.target;
          const card = document.createElement('div');
          card.className = 'quest-card';
          card.innerHTML = `
            <div style="flex:1;min-width:210px;">
              <strong>${q.label}</strong>
              <small style="display:block;color:#78553a;margin:3px 0;">進度：${prog} / ${q.target}｜獎勵：💰 $${q.rewardMoney} + ⭐ ${q.rewardRep} 口碑</small>
              <div class="stamina-bar"><div class="stamina-fill" style="width:${Math.round((prog / q.target) * 100)}%;background:${done ? '#22c55e' : '#f59e0b'};"></div></div>
            </div>
            <button class="${q.claimed ? 'btn-secondary' : done ? 'btn-primary' : 'btn-secondary'}" ${q.claimed || !done ? 'disabled' : ''}>
              ${q.claimed ? '✅ 已領取' : done ? '🎁 領取獎勵' : '進行中'}
            </button>
          `;
          card.querySelector('button').addEventListener('click', () => {
            const res = this.sim.claimQuest(q.id);
            if (res.ok) {
              this.showToast(`領取任務獎勵：+$${res.money}、+${res.rep} 口碑！`, 'success');
              this._renderQuestModal();
              this.refresh();
            }
          });
          this.questModalBody.appendChild(card);
        }
        return;
      }

      // 毛孩與常客圖鑑
      for (const entry of PetShop.CONFIG.ENCYCLOPEDIA) {
        const visits = (this.sim.encyclopedia.visits && this.sim.encyclopedia.visits[entry.key]) || 0;
        const claimed = (this.sim.encyclopedia.claimed && this.sim.encyclopedia.claimed[entry.key]) || [false, false, false];
        const card = document.createElement('div');
        card.className = 'quest-card';
        const tierBtns = entry.tiers
          .map((req, idx) => {
            const isClaimed = claimed[idx];
            const canClaim = !isClaimed && visits >= req;
            return `<button class="tier-btn ${canClaim ? 'active' : ''}" data-idx="${idx}" ${!canClaim ? 'disabled' : ''}>${
              isClaimed ? `✅${req}次` : `來${req}次領$${entry.rewards[idx]}`
            }</button>`;
          })
          .join('');

        card.innerHTML = `
          <div style="flex:1;min-width:220px;">
            <strong>${visits > 0 ? '🐾' : '❔'} ${entry.name} <span class="lvl-pill">${entry.role}</span></strong>
            <small style="display:block;color:#78553a;margin:3px 0;">${entry.desc}（累積來訪：<strong>${visits}</strong> 次）</small>
          </div>
          <div class="tier-btns">${tierBtns}</div>
        `;
        card.querySelectorAll('button[data-idx]').forEach((b) => {
          b.addEventListener('click', () => {
            const res = this.sim.claimEncyclopedia(entry.key, Number(b.dataset.idx));
            if (res.ok) {
              this.showToast(`領取「${entry.name}」好感度紅包 +$${res.reward}！`, 'success');
              this._renderQuestModal();
              this.refresh();
            }
          });
        });
        this.questModalBody.appendChild(card);
      }
    }

    showToast(msg, type = 'info') {
      const div = document.createElement('div');
      div.className = `toast toast-${type}`;
      div.textContent = msg;
      this.toastBox.appendChild(div);
      setTimeout(() => {
        div.classList.add('fade-out');
        setTimeout(() => div.remove(), 300);
      }, 2800);
    }

    formatTime(totalMinutes) {
      const m = Math.floor(totalMinutes);
      const hh = String(Math.floor(m / 60)).padStart(2, '0');
      const mm = String(m % 60).padStart(2, '0');
      return `${hh}:${mm}`;
    }

    refresh() {
      const starInfo = this.sim.getStarInfo().cur;
      this.elStar.textContent = `★${this.sim.starLevel} ${starInfo.title.split('・')[1] || ''}`;
      if (this.elRating) {
        const r = this.sim.getStoreRatings();
        this.elRating.textContent = `🏆 評鑑 ${r.grade} (${r.overall})`;
      }
      this.elMoney.textContent = `$${this.sim.money.toLocaleString()}`;
      this.elRep.textContent = `${this.sim.reputation}`;
      this.elDay.textContent = `第 ${this.sim.day} 天`;
      this.elTime.textContent = this.formatTime(this.sim.minute);
      this.elStaffCount.textContent = `${this.sim.staff.length}`;

      const claimCnt = this.sim.getClaimableCount();
      this.elClaimBadge.textContent = `${claimCnt}`;
      this.elClaimBadge.classList.toggle('hidden', claimCnt === 0);

      if (this.sim.currentEvent) {
        this.elEvent.textContent = this.sim.currentEvent.title;
        this.elEvent.title = this.sim.currentEvent.desc;
      }

      if (this.sim.phase === 'PREP') {
        this.elPhase.textContent = '開店準備中';
        this.elPhase.className = 'phase-pill prep';
        this.btnStartDay.classList.remove('hidden');
        this.speedGroup.classList.add('hidden');
        this.btnToggleBuild.disabled = false;
      } else if (this.sim.phase === 'OPEN') {
        this.elPhase.textContent = this.sim.minute >= PetShop.CONFIG.LAST_SPAWN_MINUTE ? '即將打烊' : '熱鬧營業中';
        this.elPhase.className = 'phase-pill open';
        this.btnStartDay.classList.add('hidden');
        this.speedGroup.classList.remove('hidden');
        this.btnToggleBuild.disabled = true;
        this.buildDrawer.classList.add('hidden');
      } else {
        this.elPhase.textContent = '今日已打烊';
        this.elPhase.className = 'phase-pill summary';
        this.btnStartDay.classList.add('hidden');
        this.speedGroup.classList.add('hidden');
      }

      this.btnSpeed0.classList.toggle('active', this.sim.speed === 0);
      this.btnSpeed1.classList.toggle('active', this.sim.speed === 1);
      this.btnSpeed2.classList.toggle('active', this.sim.speed === 2);

      if (PetShop.Sound && PetShop.Sound.playBgm) {
        PetShop.Sound.playBgm(this.sim.phase === 'OPEN' ? 'open' : 'prep');
      }

      this._updateInspector();
      this._updateSummaryModal();
    }

    _updateSummaryModal() {
      if (this.sim.phase !== 'SUMMARY') {
        this.summaryModal.classList.add('hidden');
        return;
      }
      const s = this.sim.todayStats;
      const gross = s.retailRevenue + s.groomRevenue + s.hotelRevenue;
      this.summaryModal.classList.remove('hidden');
      this.summaryDay.textContent = `第 ${this.sim.day} 天 營業結算報表`;
      const netClass = s.netProfit >= 0 ? 'profit-pos' : 'profit-neg';
      const netSign = s.netProfit >= 0 ? '+' : '';
      const fr = s.finalRating || this.sim.getStoreRatings();
      const exp = PetShop.CONFIG.EXPANSIONS[this.sim.expansionLevel] || PetShop.CONFIG.EXPANSIONS[0];
      const spNet = s.specialBonusNet || 0;
      this.summaryBody.innerHTML = `
        <div class="sum-row"><span>服務結帳客人</span><strong>${s.customersServed} 位（售出 ${s.itemsSold} 件）</strong></div>
        <div class="sum-row"><span>今日四大評鑑・商圈</span><strong>${fr.grade} 級 (${fr.overall}分)｜${exp.districtName || ''}</strong></div>
        <div class="sum-row"><span>零售＋美容＋住宿總收入</span><strong class="profit-pos">+$${gross.toLocaleString()}</strong></div>
        ${spNet !== 0 ? `<div class="sum-row"><span>衛生稽查與雜誌訪客獎懲</span><strong class="${spNet >= 0 ? 'profit-pos' : 'profit-neg'}">${spNet >= 0 ? '+' : '-'}$${Math.abs(spNet).toLocaleString()}</strong></div>` : ''}
        <div class="sum-row"><span>進貨・宣傳・設備維修成本</span><strong class="profit-neg">-$${(s.wholesaleCost + s.emergencyCost + s.supplyCost + (s.adCost || 0) + (s.repairCost || 0)).toLocaleString()}</strong></div>
        <div class="sum-row"><span>租金・水電・員工薪資</span><strong class="profit-neg">-$${(s.rent + s.utility + s.staffWage).toLocaleString()}</strong></div>
        <hr />
        <div class="sum-row total"><span>今日淨利</span><strong class="${netClass}">${netSign}$${s.netProfit.toLocaleString()}</strong></div>
        <div class="sum-row"><span>目前總資金 / 星等口碑</span><strong>$${this.sim.money.toLocaleString()} / ★${this.sim.starLevel} (⭐ ${this.sim.reputation})</strong></div>
      `;
    }
  }

  PetShop.HudController = HudController;
})(window);
