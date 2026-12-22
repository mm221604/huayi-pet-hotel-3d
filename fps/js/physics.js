export class Physics {
  constructor(bounds) {
    this.boxes = [];
    this.bounds = bounds;
    this.w = bounds.maxX - bounds.minX;
    this.d = bounds.maxZ - bounds.minZ;
  }

  add(x, y, z, w, h, d, tag) {
    const b = { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, tag };
    this.boxes.push(b);
    return b;
  }

  remove(box) {
    const i = this.boxes.indexOf(box);
    if (i >= 0) this.boxes.splice(i, 1);
  }

  bake() {
    this.gridS = this.makeGrid(0.42);
    this.gridL = this.makeGrid(1.2);
  }

  makeGrid(pad) {
    const g = new Uint8Array(this.w * this.d);
    for (let z = 0; z < this.d; z++) {
      for (let x = 0; x < this.w; x++) {
        const cx = this.bounds.minX + x + 0.5;
        const cz = this.bounds.minZ + z + 0.5;
        if (this.boxes.some((b) => b.y0 < 1.4 && b.y1 > 0.4 && cx > b.x0 - pad && cx < b.x1 + pad && cz > b.z0 - pad && cz < b.z1 + pad)) g[z * this.w + x] = 1;
      }
    }
    return g;
  }

  cell(x, z) {
    const cx = Math.max(0, Math.min(this.w - 1, Math.floor(x - this.bounds.minX)));
    const cz = Math.max(0, Math.min(this.d - 1, Math.floor(z - this.bounds.minZ)));
    return cz * this.w + cx;
  }

  nearestOpen(grid, x, z) {
    const start = this.cell(x, z);
    if (!grid[start]) return start;
    const sx = start % this.w;
    const sz = (start / this.w) | 0;
    let best = start;
    let bd = Infinity;
    for (let dz = -5; dz <= 5; dz++) {
      for (let dx = -5; dx <= 5; dx++) {
        const nx = sx + dx;
        const nz = sz + dz;
        if (nx < 0 || nz < 0 || nx >= this.w || nz >= this.d) continue;
        const d = dx * dx + dz * dz;
        if (!grid[nz * this.w + nx] && d < bd) {
          bd = d;
          best = nz * this.w + nx;
        }
      }
    }
    return best;
  }

  flow(grid, x, z) {
    const dist = new Uint16Array(grid.length).fill(65535);
    const queue = new Uint32Array(grid.length);
    const s = this.nearestOpen(grid, x, z);
    dist[s] = 0;
    queue[0] = s;
    let head = 0;
    let tail = 1;
    while (head < tail) {
      const c = queue[head++];
      const cx = c % this.w;
      const nd = dist[c] + 1;
      const n = [cx > 0 ? c - 1 : -1, cx < this.w - 1 ? c + 1 : -1, c - this.w, c + this.w];
      for (const k of n) {
        if (k < 0 || k >= grid.length || grid[k] || dist[k] !== 65535) continue;
        dist[k] = nd;
        queue[tail++] = k;
      }
    }
    return dist;
  }

  steer(dist, grid, x, z, out) {
    const c = this.nearestOpen(grid, x, z);
    const cx = c % this.w;
    const cz = (c / this.w) | 0;
    let best = c !== this.cell(x, z) ? Infinity : dist[c];
    let bx = cx;
    let bz = cz;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= this.w || nz >= this.d) continue;
        if (dx && dz && (grid[cz * this.w + nx] || grid[nz * this.w + cx])) continue;
        const v = dist[nz * this.w + nx];
        if (v < best) {
          best = v;
          bx = nx;
          bz = nz;
        }
      }
    }
    const ox = this.bounds.minX + bx + 0.5 - x;
    const oz = this.bounds.minZ + bz + 0.5 - z;
    const l = Math.hypot(ox, oz) || 1;
    out.x = ox / l;
    out.z = oz / l;
    return best;
  }

  ray(o, d, max) {
    let t = max;
    let hit = null;
    for (const b of this.boxes) {
      let t0 = 0;
      let t1 = t;
      let axis = 0;
      let ok = true;
      for (let a = 0; a < 3; a++) {
        const p = a === 0 ? o.x : a === 1 ? o.y : o.z;
        const v = a === 0 ? d.x : a === 1 ? d.y : d.z;
        const lo = a === 0 ? b.x0 : a === 1 ? b.y0 : b.z0;
        const hi = a === 0 ? b.x1 : a === 1 ? b.y1 : b.z1;
        if (Math.abs(v) < 1e-9) {
          if (p < lo || p > hi) { ok = false; break; }
          continue;
        }
        let q0 = (lo - p) / v;
        let q1 = (hi - p) / v;
        if (q0 > q1) [q0, q1] = [q1, q0];
        if (q0 > t0) { t0 = q0; axis = a; }
        if (q1 < t1) t1 = q1;
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 > 0 && t0 < t) {
        t = t0;
        hit = { box: b, axis };
      }
    }
    if (d.y < -1e-6) {
      const g = -o.y / d.y;
      if (g > 0 && g < t) {
        t = g;
        hit = { box: null, axis: 1 };
      }
    }
    if (!hit) return null;
    const n = { x: 0, y: 0, z: 0 };
    if (hit.axis === 0) n.x = -Math.sign(d.x);
    if (hit.axis === 1) n.y = -Math.sign(d.y);
    if (hit.axis === 2) n.z = -Math.sign(d.z);
    return { t, n, box: hit.box };
  }

  clear(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const l = Math.hypot(dx, dy, dz);
    if (l < 0.01) return true;
    return !this.ray(a, { x: dx / l, y: dy / l, z: dz / l }, l - 0.05);
  }

  move(p, r, h, dx, dy, dz, step = 0) {
    const res = { ground: false, wall: false };
    const overlap = (b) => p.x + r > b.x0 && p.x - r < b.x1 && p.z + r > b.z0 && p.z - r < b.z1 && p.y + h > b.y0 && p.y < b.y1 - 1e-4;
    const side = (axis, v) => {
      p[axis] += v;
      for (const b of this.boxes) {
        if (!overlap(b)) continue;
        if (step && b.y1 - p.y <= step) {
          p.y = b.y1;
          continue;
        }
        res.wall = true;
        const lo = axis === 'x' ? b.x0 : b.z0;
        const hi = axis === 'x' ? b.x1 : b.z1;
        p[axis] = p[axis] - lo < hi - p[axis] ? lo - r - 1e-4 : hi + r + 1e-4;
      }
    };
    side('x', dx);
    side('z', dz);
    p.y += dy;
    for (const b of this.boxes) {
      if (!overlap(b)) continue;
      if (dy <= 0) {
        p.y = b.y1;
        res.ground = true;
      } else {
        p.y = b.y0 - h - 1e-4;
        res.ceiling = true;
      }
    }
    if (p.y <= 0) {
      p.y = 0;
      res.ground = true;
    }
    return res;
  }
}
