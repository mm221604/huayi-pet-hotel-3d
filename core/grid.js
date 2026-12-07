(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  class GridManager {
    constructor(cols, rows, entranceTiles) {
      this.cols = cols;
      this.rows = rows;
      this.entranceTiles = entranceTiles || [
        { x: 4, y: rows - 1 },
        { x: 5, y: rows - 1 }
      ];
      this.facilities = [];
      this.nextFacilityId = 1;
      this.occupancy = this._createEmptyGrid();
    }

    _createEmptyGrid() {
      const grid = [];
      for (let y = 0; y < this.rows; y++) {
        grid.push(new Array(this.cols).fill(null));
      }
      return grid;
    }

    expand(newCols, newRows) {
      if (newCols <= this.cols && newRows <= this.rows) return;
      this.cols = newCols;
      this.rows = newRows;
      this.entranceTiles = [
        { x: Math.floor(newCols / 2) - 1, y: newRows - 1 },
        { x: Math.floor(newCols / 2), y: newRows - 1 }
      ];
      this.occupancy = this._createEmptyGrid();
      for (const fac of this.facilities) {
        this._markOccupancy(fac, fac.id);
      }
    }

    isInside(x, y) {
      return x >= 0 && x < this.cols && y >= 0 && y < this.rows;
    }

    isEntranceTile(x, y) {
      return this.entranceTiles.some((t) => t.x === x && t.y === y);
    }

    getDimensions(type, rotation) {
      const def = PetShop.CONFIG.FACILITIES[type];
      if (!def) return { w: 1, h: 1 };
      const rot = ((rotation % 4) + 4) % 4;
      return rot % 2 === 1 ? { w: def.height, h: def.width } : { w: def.width, h: def.height };
    }

    isWalkable(x, y) {
      if (!this.isInside(x, y)) return false;
      return this.occupancy[y][x] === null;
    }

    getFacilityAt(x, y) {
      if (!this.isInside(x, y)) return null;
      const id = this.occupancy[y][x];
      if (!id) return null;
      return this.facilities.find((f) => f.id === id) || null;
    }

    getFacilityById(id) {
      return this.facilities.find((f) => f.id === id) || null;
    }

    _markOccupancy(facility, value) {
      for (let dy = 0; dy < facility.h; dy++) {
        for (let dx = 0; dx < facility.w; dx++) {
          if (this.isInside(facility.x + dx, facility.y + dy)) {
            this.occupancy[facility.y + dy][facility.x + dx] = value;
          }
        }
      }
    }

    canPlaceRaw(type, x, y, rotation, ignoreFacilityId = null) {
      const { w, h } = this.getDimensions(type, rotation);
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const cx = x + dx;
          const cy = y + dy;
          if (!this.isInside(cx, cy)) {
            return { ok: false, reason: '超出店面範圍囉！' };
          }
          if (this.isEntranceTile(cx, cy)) {
            return { ok: false, reason: '大門口不能擺東西喔！' };
          }
          const occ = this.occupancy[cy][cx];
          if (occ !== null && occ !== ignoreFacilityId) {
            return { ok: false, reason: '這個位置已經有其他設施了！' };
          }
        }
      }
      return { ok: true };
    }

    getFacilityMaxStock(fac) {
      if (!fac || !fac.productId) return 0;
      const prod = PetShop.CONFIG.PRODUCTS[fac.productId];
      if (!prod) return 0;
      const mults = PetShop.CONFIG.FACILITY_UPGRADE.stockMult;
      const mult = mults[Math.min(mults.length - 1, Math.max(0, (fac.level || 1) - 1))];
      return Math.round(prod.maxStock * mult);
    }

    placeFacility(type, x, y, rotation = 0, stock = null, forcedId = null, productId = null, level = 1) {
      const def = PetShop.CONFIG.FACILITIES[type];
      if (!def) return null;
      const { w, h } = this.getDimensions(type, rotation);
      const id = forcedId != null ? forcedId : this.nextFacilityId++;
      if (forcedId != null && forcedId >= this.nextFacilityId) {
        this.nextFacilityId = forcedId + 1;
      }
      const assignedProd = productId !== undefined && productId !== null ? productId : def.defaultProduct;
      const lvl = Math.max(1, Math.min(PetShop.CONFIG.FACILITY_UPGRADE.maxLevel, level || 1));
      const tmp = { productId: assignedProd, level: lvl };
      const maxS = assignedProd ? this.getFacilityMaxStock(tmp) : def.maxStock;
      const facility = {
        id,
        type,
        x,
        y,
        w,
        h,
        rotation: ((rotation % 4) + 4) % 4,
        productId: assignedProd,
        level: lvl,
        stock: stock !== null ? Math.min(stock, maxS) : maxS
      };
      this.facilities.push(facility);
      this._markOccupancy(facility, facility.id);
      return facility;
    }

    removeFacility(id) {
      const idx = this.facilities.findIndex((f) => f.id === id);
      if (idx === -1) return null;
      const [removed] = this.facilities.splice(idx, 1);
      this._markOccupancy(removed, null);
      return removed;
    }

    moveFacility(id, newX, newY, newRotation) {
      const fac = this.getFacilityById(id);
      if (!fac) return { ok: false, reason: '找不到該設施' };
      const rawCheck = this.canPlaceRaw(fac.type, newX, newY, newRotation, id);
      if (!rawCheck.ok) return rawCheck;

      const oldX = fac.x;
      const oldY = fac.y;
      const oldW = fac.w;
      const oldH = fac.h;
      const oldRot = fac.rotation;

      this._markOccupancy(fac, null);
      const { w, h } = this.getDimensions(fac.type, newRotation);
      fac.x = newX;
      fac.y = newY;
      fac.w = w;
      fac.h = h;
      fac.rotation = ((newRotation % 4) + 4) % 4;
      this._markOccupancy(fac, fac.id);

      const reach = this.validateReachability();
      if (!reach.ok) {
        this._markOccupancy(fac, null);
        fac.x = oldX;
        fac.y = oldY;
        fac.w = oldW;
        fac.h = oldH;
        fac.rotation = oldRot;
        this._markOccupancy(fac, fac.id);
        return reach;
      }
      return { ok: true, facility: fac };
    }

    tryPlaceWithValidation(type, x, y, rotation = 0, stock = 0) {
      const rawCheck = this.canPlaceRaw(type, x, y, rotation);
      if (!rawCheck.ok) return rawCheck;

      const fac = this.placeFacility(type, x, y, rotation, stock);
      const reach = this.validateReachability();
      if (!reach.ok) {
        this.removeFacility(fac.id);
        return reach;
      }
      return { ok: true, facility: fac };
    }

    getInteractionTiles(facility) {
      const tiles = [];
      const seen = new Set();
      const dirs = [
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 }
      ];
      for (let dy = 0; dy < facility.h; dy++) {
        for (let dx = 0; dx < facility.w; dx++) {
          const fx = facility.x + dx;
          const fy = facility.y + dy;
          for (const d of dirs) {
            const nx = fx + d.dx;
            const ny = fy + d.dy;
            const key = nx + ',' + ny;
            if (!seen.has(key) && this.isWalkable(nx, ny)) {
              seen.add(key);
              tiles.push({ x: nx, y: ny });
            }
          }
        }
      }
      return tiles;
    }

    validateReachability() {
      const visited = new Set();
      const queue = [];

      for (const ent of this.entranceTiles) {
        if (this.isWalkable(ent.x, ent.y)) {
          const k = ent.x + ',' + ent.y;
          if (!visited.has(k)) {
            visited.add(k);
            queue.push({ x: ent.x, y: ent.y });
          }
        }
      }

      if (queue.length === 0) {
        return { ok: false, reason: '大門口被堵住了，客人進不來！' };
      }

      const dirs = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 }
      ];

      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        for (const d of dirs) {
          const nx = cur.x + d.dx;
          const ny = cur.y + d.dy;
          const k = nx + ',' + ny;
          if (!visited.has(k) && this.isWalkable(nx, ny)) {
            visited.add(k);
            queue.push({ x: nx, y: ny });
          }
        }
      }

      for (const fac of this.facilities) {
        const adj = this.getInteractionTiles(fac);
        const reachable = adj.some((t) => visited.has(t.x + ',' + t.y));
        if (!reachable) {
          const def = PetShop.CONFIG.FACILITIES[fac.type];
          return {
            ok: false,
            reason: `擺這裡會讓「${def.name}」沒有通道可以走過去喔！`
          };
        }
      }

      return { ok: true };
    }

    serialize() {
      return {
        cols: this.cols,
        rows: this.rows,
        nextFacilityId: this.nextFacilityId,
        facilities: this.facilities.map((f) => ({
          id: f.id,
          type: f.type,
          x: f.x,
          y: f.y,
          rotation: f.rotation,
          stock: f.stock,
          productId: f.productId,
          level: f.level || 1
        }))
      };
    }

    deserialize(data) {
      const cols = (data && data.cols) || 10;
      const rows = (data && data.rows) || 10;
      this.cols = cols;
      this.rows = rows;
      this.entranceTiles = [
        { x: Math.floor(cols / 2) - 1, y: rows - 1 },
        { x: Math.floor(cols / 2), y: rows - 1 }
      ];
      this.facilities = [];
      this.occupancy = this._createEmptyGrid();
      this.nextFacilityId = (data && data.nextFacilityId) || 1;
      const list = (data && data.facilities) || [];
      for (const item of list) {
        this.placeFacility(item.type, item.x, item.y, item.rotation || 0, item.stock, item.id, item.productId, item.level || 1);
      }
    }
  }

  PetShop.GridManager = GridManager;
})(window);
