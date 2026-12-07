(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  class IsoRenderer {
    constructor(canvas, sim) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.sim = sim;

      this.tileW = 64;
      this.tileH = 32;
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;

      this.hoverTile = null;
      this.buildPreview = null;
      this.selectedFacilityId = null;
      this.selectedStaffId = null;

      this.sprites = {};
      this._preloadSprites();

      this._resize();
      global.addEventListener('resize', () => this._resize());
    }

    _preloadSprites() {
      const paths = {
        staff_manager: 'assets/2d/staff_manager.png',
        office: 'assets/2d/cust_office.png',
        cat_lover: 'assets/2d/cust_cat_lover.png',
        dog_owner: 'assets/2d/cust_dog_owner.png',
        dog: 'assets/2d/pet_shiba.png',
        cat: 'assets/2d/pet_cat.png'
      };
      for (const key in paths) {
        const img = new Image();
        img.src = paths[key];
        this.sprites[key] = img;
      }
    }

    _resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.viewW = w;
      this.viewH = h;
    }

    _getOrigin() {
      const cols = this.sim.grid.cols;
      const rows = this.sim.grid.rows;
      const centerIsoY = ((cols - 1) + (rows - 1)) * 0.5 * (this.tileH * 0.5) * this.zoom;
      return {
        x: this.viewW * 0.5 + this.panX,
        y: this.viewH * 0.5 - centerIsoY + 34 + this.panY
      };
    }

    gridToScreen(gx, gy) {
      const o = this._getOrigin();
      const tw = this.tileW * this.zoom;
      const th = this.tileH * this.zoom;
      return {
        x: o.x + (gx - gy) * (tw * 0.5),
        y: o.y + (gx + gy) * (th * 0.5)
      };
    }

    screenToGrid(sx, sy) {
      const o = this._getOrigin();
      const tw = this.tileW * this.zoom;
      const th = this.tileH * this.zoom;
      const dx = sx - o.x;
      const dy = sy - o.y;
      const gx = (dx / (tw * 0.5) + dy / (th * 0.5)) * 0.5;
      const gy = (dy / (th * 0.5) - dx / (tw * 0.5)) * 0.5;
      return { x: Math.floor(gx + 0.5), y: Math.floor(gy + 0.5), rawX: gx, rawY: gy };
    }

    render() {
      const ctx = this.ctx;
      const w = this.viewW;
      const h = this.viewH;
      ctx.clearRect(0, 0, w, h);

      const theme = PetShop.CONFIG.DECOR_THEMES[this.sim.decorTheme || 'warm_wood'] || PetShop.CONFIG.DECOR_THEMES.warm_wood;
      const tc = theme.colors;
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, tc.bg2dTop);
      bgGrad.addColorStop(1, tc.bg2dBot);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      this._drawFloorAndWalls(ctx);
      this._drawEntrance(ctx);
      this._drawMesses(ctx);

      const selStaff = this.selectedStaffId ? this.sim.staff.find((s) => s.id === this.selectedStaffId) : null;
      if (selStaff) {
        this._drawTileHighlight(ctx, Math.round(selStaff.x), Math.round(selStaff.y), 'rgba(14, 165, 233, 0.36)', '#0284c7');
      }

      if (this.hoverTile && this.sim.grid.isInside(this.hoverTile.x, this.hoverTile.y)) {
        if (selStaff) {
          const ok = this.sim.grid.isWalkable(this.hoverTile.x, this.hoverTile.y);
          this._drawTileHighlight(
            ctx,
            this.hoverTile.x,
            this.hoverTile.y,
            ok ? 'rgba(34, 197, 94, 0.36)' : 'rgba(239, 68, 68, 0.38)',
            ok ? '#16a34a' : '#dc2626'
          );
        } else {
          this._drawTileHighlight(ctx, this.hoverTile.x, this.hoverTile.y, 'rgba(251, 191, 36, 0.28)', '#d97706');
        }
      }

      const drawables = [];
      for (const fac of this.sim.grid.facilities) {
        drawables.push({ kind: 'facility', depth: fac.x + fac.w * 0.5 + (fac.y + fac.h * 0.5), data: fac });
      }
      for (const st of this.sim.staff) {
        drawables.push({ kind: 'staff', depth: st.x + st.y + 0.34, data: st });
      }
      drawables.push({ kind: 'mascot', depth: this.sim.mascot.x + this.sim.mascot.y + 0.35, data: this.sim.mascot });
      for (const cust of this.sim.customers) {
        drawables.push({ kind: 'customer', depth: cust.x + cust.y + 0.35, data: cust });
        if (cust.petType && cust.petActive) {
          drawables.push({ kind: 'pet', depth: cust.petX + cust.petY + 0.36, data: cust });
        }
      }

      drawables.sort((a, b) => a.depth - b.depth);

      for (const item of drawables) {
        if (item.kind === 'facility') this._drawFacility(ctx, item.data);
        else if (item.kind === 'staff') this._drawStaff(ctx, item.data);
        else if (item.kind === 'mascot') this._drawMascot(ctx, item.data);
        else if (item.kind === 'customer') this._drawCustomer(ctx, item.data);
        else if (item.kind === 'pet') this._drawPet(ctx, item.data);
      }

      this._drawGroomAndHotelPets(ctx);

      if (this.buildPreview) {
        this._drawBuildPreview(ctx, this.buildPreview);
      }

      for (const cust of this.sim.customers) {
        if (cust.bubble) this._drawBubble(ctx, cust);
      }
      this._drawFloatingTexts(ctx);
    }

    _tileCorners(gx, gy) {
      return {
        top: this.gridToScreen(gx - 0.5, gy - 0.5),
        right: this.gridToScreen(gx + 0.5, gy - 0.5),
        bottom: this.gridToScreen(gx + 0.5, gy + 0.5),
        left: this.gridToScreen(gx - 0.5, gy + 0.5)
      };
    }

    _drawFloorAndWalls(ctx) {
      const theme = PetShop.CONFIG.DECOR_THEMES[this.sim.decorTheme || 'warm_wood'] || PetShop.CONFIG.DECOR_THEMES.warm_wood;
      const tc = theme.colors;
      const cols = this.sim.grid.cols;
      const rows = this.sim.grid.rows;
      const wallH = 66 * this.zoom;

      const pTop = this.gridToScreen(-0.5, -0.5);
      const pRight = this.gridToScreen(cols - 0.5, -0.5);
      const pBottom = this.gridToScreen(cols - 0.5, rows - 0.5);
      const pLeft = this.gridToScreen(-0.5, rows - 0.5);

      ctx.fillStyle = tc.baseSide;
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y);
      ctx.lineTo(pBottom.x, pBottom.y);
      ctx.lineTo(pBottom.x, pBottom.y + 14 * this.zoom);
      ctx.lineTo(pLeft.x, pLeft.y + 14 * this.zoom);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = tc.base;
      ctx.beginPath();
      ctx.moveTo(pBottom.x, pBottom.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pRight.x, pRight.y + 14 * this.zoom);
      ctx.lineTo(pBottom.x, pBottom.y + 14 * this.zoom);
      ctx.closePath();
      ctx.fill();

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const c = this._tileCorners(x, y);
          ctx.fillStyle = (x + y) % 2 === 0 ? tc.tileEven : tc.tileOdd;
          ctx.beginPath();
          ctx.moveTo(c.top.x, c.top.y);
          ctx.lineTo(c.right.x, c.right.y);
          ctx.lineTo(c.bottom.x, c.bottom.y);
          ctx.lineTo(c.left.x, c.left.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(180, 140, 90, 0.25)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      ctx.fillStyle = tc.wallLeft;
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y);
      ctx.lineTo(pTop.x, pTop.y);
      ctx.lineTo(pTop.x, pTop.y - wallH);
      ctx.lineTo(pLeft.x, pLeft.y - wallH);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tc.wallStroke;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = tc.wallRight;
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pRight.x, pRight.y - wallH);
      ctx.lineTo(pTop.x, pTop.y - wallH);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tc.wallStroke;
      ctx.stroke();

      const midTop = { x: (pTop.x + pRight.x) * 0.5, y: (pTop.y + pRight.y) * 0.5 - wallH * 0.58 };
      ctx.save();
      ctx.translate(midTop.x, midTop.y);
      ctx.rotate(Math.atan2(pRight.y - pTop.y, pRight.x - pTop.x));
      const signW = 190 * this.zoom;
      const signH = 34 * this.zoom;
      ctx.fillStyle = tc.signBg;
      this._roundRect(ctx, -signW * 0.5, -signH * 0.5, signW, signH, 8 * this.zoom);
      ctx.fill();
      ctx.strokeStyle = tc.signBorder;
      ctx.lineWidth = 2.5 * this.zoom;
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.font = `bold ${Math.round(15 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('華醫寵物旅館店', 10 * this.zoom, 1);
      const px = -68 * this.zoom;
      const py = 1 * this.zoom;
      ctx.fillStyle = tc.signBorder;
      ctx.beginPath();
      ctx.ellipse(px, py + 2 * this.zoom, 5 * this.zoom, 4 * this.zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [dx, dy] of [[-5, -4], [-1.8, -6], [1.8, -6], [5, -4]]) {
        ctx.beginPath();
        ctx.arc(px + dx * this.zoom, py + dy * this.zoom, 1.9 * this.zoom, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawEntrance(ctx) {
      const ents = this.sim.grid.entranceTiles;
      for (const ent of ents) {
        const c = this._tileCorners(ent.x, ent.y);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(c.top.x, c.top.y);
        ctx.lineTo(c.right.x, c.right.y);
        ctx.lineTo(c.bottom.x, c.bottom.y);
        ctx.lineTo(c.left.x, c.left.y);
        ctx.closePath();
        ctx.fill();
      }
      const mid = this.gridToScreen((ents[0].x + ents[1].x) * 0.5, this.sim.grid.rows - 0.65);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(11 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('入口 / 出口', mid.x, mid.y + 4 * this.zoom);
    }

    _drawMesses(ctx) {
      for (const m of this.sim.messes) {
        const pos = this.gridToScreen(m.x, m.y);
        const kind = m.kind || 'pawprints';
        ctx.fillStyle = kind === 'puddle' ? 'rgba(56, 189, 248, 0.68)' : kind === 'furball' ? 'rgba(245, 158, 11, 0.78)' : 'rgba(120, 53, 15, 0.72)';
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y, 11 * this.zoom, 5.5 * this.zoom, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.round(10 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(kind === 'puddle' ? '💧' : kind === 'furball' ? '🧶' : '🐾', pos.x, pos.y - 6 * this.zoom);
      }
    }

    _drawTileHighlight(ctx, gx, gy, fill, stroke) {
      const c = this._tileCorners(gx, gy);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(c.top.x, c.top.y);
      ctx.lineTo(c.right.x, c.right.y);
      ctx.lineTo(c.bottom.x, c.bottom.y);
      ctx.lineTo(c.left.x, c.left.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    _drawIsoBox(ctx, gx, gy, w, h, boxHeight, topColor, leftColor, rightColor, strokeColor) {
      const pTop = this.gridToScreen(gx - 0.42, gy - 0.42);
      const pRight = this.gridToScreen(gx + w - 0.58, gy - 0.42);
      const pBottom = this.gridToScreen(gx + w - 0.58, gy + h - 0.58);
      const pLeft = this.gridToScreen(gx - 0.42, gy + h - 0.58);
      const bh = boxHeight * this.zoom;

      ctx.fillStyle = leftColor;
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y);
      ctx.lineTo(pBottom.x, pBottom.y);
      ctx.lineTo(pBottom.x, pBottom.y - bh);
      ctx.lineTo(pLeft.x, pLeft.y - bh);
      ctx.closePath();
      ctx.fill();
      if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = 1.5; ctx.stroke(); }

      ctx.fillStyle = rightColor;
      ctx.beginPath();
      ctx.moveTo(pBottom.x, pBottom.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pRight.x, pRight.y - bh);
      ctx.lineTo(pBottom.x, pBottom.y - bh);
      ctx.closePath();
      ctx.fill();
      if (strokeColor) ctx.stroke();

      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y - bh);
      ctx.lineTo(pRight.x, pRight.y - bh);
      ctx.lineTo(pBottom.x, pBottom.y - bh);
      ctx.lineTo(pLeft.x, pLeft.y - bh);
      ctx.closePath();
      ctx.fill();
      if (strokeColor) ctx.stroke();

      return { pTop, pRight, pBottom, pLeft, bh };
    }

    _drawFacility(ctx, fac) {
      const def = PetShop.CONFIG.FACILITIES[fac.type];
      if (!def) return;
      if (this.selectedFacilityId === fac.id) {
        for (let dy = 0; dy < fac.h; dy++) {
          for (let dx = 0; dx < fac.w; dx++) {
            this._drawTileHighlight(ctx, fac.x + dx, fac.y + dy, 'rgba(59,130,246,0.22)', '#2563eb');
          }
        }
      }

      const mid = this.gridToScreen(fac.x + (fac.w - 1) * 0.5, fac.y + (fac.h - 1) * 0.5);

      const drawBrokenBadge = () => {
        const by = mid.y - 54 * this.zoom;
        ctx.fillStyle = '#dc2626';
        this._roundRect(ctx, mid.x - 36 * this.zoom, by - 9 * this.zoom, 72 * this.zoom, 18 * this.zoom, 5);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(10 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔧 故障!點我修', mid.x, by);
      };

      if (fac.type === 'checkout') {
        const box = this._drawIsoBox(ctx, fac.x, fac.y, fac.w, fac.h, 28, '#f3d5b5', '#8b5e3c', '#6f4518', '#4a2c0f');
        const st = this.sim.checkoutStates[fac.id];
        const hasHelper = this.sim.staff.some((s) => s.state === 'AT_CHECKOUT' && s.targetFacilityId === fac.id);
        if (st && st.progress > 0) {
          const pct = Math.min(1, st.progress / PetShop.CONFIG.BASE_CHECKOUT_SEC);
          const barW = 42 * this.zoom;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(mid.x - barW * 0.5, box.pTop.y - box.bh - 30 * this.zoom, barW, 6 * this.zoom);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(mid.x - barW * 0.5, box.pTop.y - box.bh - 30 * this.zoom, barW * pct, 6 * this.zoom);
        } else if (st && st.queue.length > 0 && !hasHelper && !fac.broken) {
          const by = mid.y - 46 * this.zoom;
          ctx.fillStyle = '#fef3c7';
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 1.5;
          this._roundRect(ctx, mid.x - 40 * this.zoom, by - 9 * this.zoom, 80 * this.zoom, 18 * this.zoom, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#92400e';
          ctx.font = `bold ${Math.round(9.5 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('💵 有人結帳!點我', mid.x, by);
        }
        if (fac.broken) drawBrokenBadge();
        return;
      }

      this._drawIsoBox(ctx, fac.x, fac.y, fac.w, fac.h, 30, def.topColor, def.color, '#5c3d2e', '#4a2c0f');

      if (fac.broken) {
        drawBrokenBadge();
        return;
      }

      if (fac.productId) {
        const maxS = this.sim.grid.getFacilityMaxStock(fac);
        const lvlTag = (fac.level || 1) > 1 ? `Lv.${fac.level} ` : '';
        const labelY = mid.y - 44 * this.zoom;
        if (fac.stock === 0) {
          ctx.fillStyle = '#dc2626';
          this._roundRect(ctx, mid.x - 28 * this.zoom, labelY - 10 * this.zoom, 56 * this.zoom, 18 * this.zoom, 5);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = `bold ${Math.round(10 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('缺貨!點我', mid.x, labelY - 1 * this.zoom);
        } else {
          ctx.fillStyle = (fac.level || 1) > 1 ? '#fef3c7' : 'rgba(255,255,255,0.9)';
          this._roundRect(ctx, mid.x - 24 * this.zoom, labelY - 8 * this.zoom, 48 * this.zoom, 15 * this.zoom, 4);
          ctx.fill();
          ctx.fillStyle = '#334155';
          ctx.font = `bold ${Math.round(10 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${lvlTag}${fac.stock}/${maxS}`, mid.x, labelY);
        }
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        this._roundRect(ctx, mid.x - 34 * this.zoom, mid.y - 46 * this.zoom, 68 * this.zoom, 15 * this.zoom, 4);
        ctx.fill();
        ctx.fillStyle = '#5c3d2e';
        ctx.font = `bold ${Math.round(9 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(def.name.slice(0, 5), mid.x, mid.y - 38.5 * this.zoom);
      }
    }

    _drawCharacterSprite(ctx, sx, sy, shirtColor, hairColor, badgeText, isStaff = false, spriteKey = null, facingLeft = true) {
      const z = this.zoom;
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2 * z, 11 * z, 5 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      const sprite = spriteKey ? this.sprites[spriteKey] : null;
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const drawH = (isStaff ? 54 : 58) * z;
        const drawW = drawH * (sprite.naturalWidth / sprite.naturalHeight);
        ctx.save();
        ctx.translate(sx, sy + 2 * z);
        if (!facingLeft) ctx.scale(-1, 1);
        ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();

        if (badgeText) {
          ctx.fillStyle = 'rgba(124, 45, 18, 0.9)';
          this._roundRect(ctx, sx - 18 * z, sy - drawH - 14 * z, 36 * z, 14 * z, 4);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = `bold ${Math.round(9 * z)}px "Microsoft JhengHei", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, sx, sy - drawH - 7 * z);
        }
        return;
      }

      ctx.fillStyle = shirtColor;
      this._roundRect(ctx, sx - 7 * z, sy - 16 * z, 14 * z, 15 * z, 4 * z);
      ctx.fill();
      ctx.fillStyle = '#fde6d2';
      ctx.beginPath();
      ctx.arc(sx, sy - 22 * z, 7.5 * z, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawMascot(ctx, m) {
      const pos = this.gridToScreen(m.x, m.y);
      const z = this.zoom;
      const bob = m.path && m.path.length > 0 ? Math.abs(Math.sin(m.walkPhase)) * 3 * z : 0;
      const px = pos.x;
      const py = pos.y - bob;

      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(px, pos.y + 1 * z, 9 * z, 4 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      const breedDef = PetShop.CONFIG.MASCOT.breeds[m.breed] || PetShop.CONFIG.MASCOT.breeds.dog;
      const sprite = this.sprites[breedDef.sprite];
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const drawH = 33 * z;
        const drawW = drawH * (sprite.naturalWidth / sprite.naturalHeight);
        ctx.save();
        ctx.translate(px, py + 2 * z);
        if (m.facingLeft === false) ctx.scale(-1, 1);
        ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();
      }
      ctx.fillStyle = '#fef3c7';
      this._roundRect(ctx, px - 28 * z, py - 46 * z, 56 * z, 14 * z, 4);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#7c2d12';
      ctx.font = `bold ${Math.round(9 * z)}px "Microsoft JhengHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🐾${m.name} Lv.${m.level}`, px, py - 39 * z);
    }

    _drawStaff(ctx, s) {
      const pos = this.gridToScreen(s.x, s.y);
      const bob = s.path && s.path.length > 0 ? Math.abs(Math.sin(s.walkPhase)) * 3 * this.zoom : 0;
      const roleName = s.role === 'groomer' ? '美容師' : s.role === 'cashier' ? '收銀員' : s.role === 'stocker' ? '理貨員' : '工讀生';
      const badge = s.actionText ? `${roleName} ${s.actionText}` : roleName;
      this._drawCharacterSprite(ctx, pos.x, pos.y - bob, '#f59e0b', '#3b2314', badge, true, 'staff_manager', s.facingLeft !== false);
    }

    _drawCustomer(ctx, c) {
      const pos = this.gridToScreen(c.x, c.y);
      const bob = c.path && c.path.length > 0 ? Math.abs(Math.sin(c.walkPhase)) * 3 * this.zoom : 0;
      const spKey = c.archetypeId === 'vip' ? 'cat_lover' : c.archetypeId;
      const badge = c.specialRole ? (c.specialRole === 'inspector' ? '🕵️稽查' : '📸記者') : null;
      this._drawCharacterSprite(ctx, pos.x, pos.y - bob, c.shirtColor, c.hairColor, badge, false, spKey, c.facingLeft !== false);
    }

    _drawPet(ctx, c) {
      const pos = this.gridToScreen(c.petX, c.petY);
      const z = this.zoom;
      const bob = Math.abs(Math.sin(c.walkPhase + 1.2)) * 2.5 * z;
      const px = pos.x;
      const py = pos.y - bob;

      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(px, pos.y + 1 * z, 8 * z, 3.8 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      const spKey = c.petType === 'cat' ? 'cat' : 'dog';
      const sprite = this.sprites[spKey];
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const drawH = 29 * z;
        const drawW = drawH * (sprite.naturalWidth / sprite.naturalHeight);
        ctx.save();
        ctx.translate(px, py + 2 * z);
        if (c.facingLeft === false) ctx.scale(-1, 1);
        ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();
      }
    }

    _drawGroomAndHotelPets(ctx) {
      const z = this.zoom;
      const drawAtFac = (fac, petType, label, bg, border, fg, offsetY) => {
        if (!fac) return;
        const mid = this.gridToScreen(fac.x + (fac.w - 1) * 0.5, fac.y + (fac.h - 1) * 0.5);
        const px = mid.x;
        const py = mid.y - offsetY * z;
        const spKey = petType === 'cat' ? 'cat' : 'dog';
        const sprite = this.sprites[spKey];
        if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          const drawH = 30 * z;
          const drawW = drawH * (sprite.naturalWidth / sprite.naturalHeight);
          ctx.drawImage(sprite, px - drawW * 0.5, py - drawH, drawW, drawH);
        }
        ctx.font = `bold ${Math.round(9.5 * z)}px "Microsoft JhengHei", sans-serif`;
        const tw = ctx.measureText(label).width + 12 * z;
        ctx.fillStyle = bg;
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.5;
        this._roundRect(ctx, px - tw * 0.5, py - 42 * z, tw, 16 * z, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, px, py - 34 * z);
      };

      for (const job of this.sim.groomJobs) {
        if (job.stage !== 'BATHING' && job.stage !== 'TRIMMING') continue;
        const facId = job.stage === 'BATHING' ? job.tubId : job.tableId;
        const fac = this.sim.grid.getFacilityById(facId);
        const pct = Math.min(99, Math.round((job.timer / Math.max(0.1, job.duration)) * 100));
        drawAtFac(
          fac,
          job.petType,
          job.stage === 'BATHING' ? `🫧 泡泡浴 ${pct}%` : `✂️ 吹剪中 ${pct}%`,
          '#fdf2f8',
          '#ec4899',
          '#9d174d',
          18
        );
      }

      for (const stay of this.sim.hotelStays) {
        const room = this.sim.grid.getFacilityById(stay.roomId);
        drawAtFac(
          room,
          stay.petType,
          `🏨 入住中 +$${stay.fee || 600}`,
          '#fef3c7',
          '#d97706',
          '#92400e',
          12
        );
      }
    }

    _drawBubble(ctx, c) {
      const pos = this.gridToScreen(c.x, c.y);
      const z = this.zoom;
      const bx = pos.x;
      const by = pos.y - 68 * z;
      const text = `${c.bubble.icon} ${c.bubble.text}`;
      ctx.font = `bold ${Math.round(11 * z)}px "Microsoft JhengHei", sans-serif`;
      const tw = ctx.measureText(text).width + 14 * z;
      const bh = 20 * z;

      ctx.fillStyle = c.bubble.tone === 'bad' ? '#fee2e2' : c.bubble.tone === 'good' ? '#dcfce7' : c.bubble.tone === 'warn' ? '#fef3c7' : '#ffffff';
      ctx.strokeStyle = c.bubble.tone === 'bad' ? '#ef4444' : c.bubble.tone === 'good' ? '#22c55e' : '#d97706';
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, bx - tw * 0.5, by - bh * 0.5, tw, bh, 8 * z);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx, by);
    }

    _drawFloatingTexts(ctx) {
      const z = this.zoom;
      for (const ft of this.sim.floatingTexts) {
        const pos = this.gridToScreen(ft.gx, ft.gy);
        const progress = 1 - ft.life / ft.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress * 0.9);
        ctx.font = `bold ${Math.round(14 * z)}px "Microsoft JhengHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, pos.x, pos.y - (45 + progress * 34) * z);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, pos.x, pos.y - (45 + progress * 34) * z);
        ctx.restore();
      }
    }

    _drawBuildPreview(ctx, preview) {
      const { w, h } = this.sim.grid.getDimensions(preview.type, preview.rotation);
      const fill = preview.valid ? 'rgba(34, 197, 94, 0.42)' : 'rgba(239, 68, 68, 0.45)';
      const stroke = preview.valid ? '#15803d' : '#b91c1c';
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const tx = preview.x + dx;
          const ty = preview.y + dy;
          if (this.sim.grid.isInside(tx, ty)) this._drawTileHighlight(ctx, tx, ty, fill, stroke);
        }
      }
      const rot = ((preview.rotation || 0) % 4 + 4) % 4;
      const arrows = ['正面 ↓', '正面 →', '正面 ↑', '正面 ←'];
      const mid = this.gridToScreen(preview.x + (w - 1) * 0.5, preview.y + (h - 1) * 0.5);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.font = `bold ${Math.round(12 * this.zoom)}px "Microsoft JhengHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(arrows[rot], mid.x, mid.y);
      ctx.fillText(arrows[rot], mid.x, mid.y);
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  PetShop.IsoRenderer = IsoRenderer;
})(window);
