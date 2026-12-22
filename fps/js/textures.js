import * as THREE from 'three';

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tileNoise(size, cells, seed) {
  const r = seeded(seed);
  const g = Float32Array.from({ length: cells * cells }, r);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells;
    const y0 = Math.floor(fy);
    let ty = fy - y0;
    ty = ty * ty * (3 - 2 * ty);
    const a = y0 * cells;
    const b = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const x0 = Math.floor(fx);
      const x1 = (x0 + 1) % cells;
      let tx = fx - x0;
      tx = tx * tx * (3 - 2 * tx);
      out[y * size + x] = (g[a + x0] * (1 - tx) + g[a + x1] * tx) * (1 - ty) + (g[b + x0] * (1 - tx) + g[b + x1] * tx) * ty;
    }
  }
  return out;
}

function fbm(size, start, octaves, seed) {
  const out = new Float32Array(size * size);
  let amp = 0.5;
  let sum = 0;
  for (let o = 0; o < octaves; o++) {
    const n = tileNoise(size, Math.min(size, start << o), seed + o * 17);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    sum += amp;
    amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function texFrom(size, fill, srgb) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  fill(img.data);
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function surface(size, height, strength, color, rough) {
  const map = texFrom(size, (d) => {
    for (let i = 0; i < size * size; i++) {
      const c = color(i, height[i], i % size, (i / size) | 0);
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
  }, true);
  const normalMap = texFrom(size, (d) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const l = height[y * size + ((x - 1 + size) % size)];
        const r = height[y * size + ((x + 1) % size)];
        const u = height[((y - 1 + size) % size) * size + x];
        const b = height[((y + 1) % size) * size + x];
        const nx = (l - r) * strength;
        const ny = (b - u) * strength;
        const k = 1 / Math.hypot(nx, ny, 1);
        const i = (y * size + x) * 4;
        d[i] = (nx * k * 0.5 + 0.5) * 255; d[i + 1] = (ny * k * 0.5 + 0.5) * 255; d[i + 2] = (k * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
    }
  });
  const roughnessMap = texFrom(size, (d) => {
    for (let i = 0; i < size * size; i++) {
      const v = Math.max(0, Math.min(1, rough(i, height[i], i % size, (i / size) | 0))) * 255;
      d[i * 4] = 255; d[i * 4 + 1] = v; d[i * 4 + 2] = 255; d[i * 4 + 3] = 255;
    }
  });
  return { map, normalMap, roughnessMap };
}

export function buildSurfaces() {
  const S = 512;
  const big = fbm(S, 3, 4, 11);
  const mid = fbm(S, 8, 5, 23);
  const fine = fbm(S, 64, 3, 37);
  const spots = tileNoise(S, 128, 71);
  const mix = (a, b, t) => a + (b - a) * t;
  const cl = (v) => Math.max(0, Math.min(1, v));

  const asphaltH = big.map((v, i) => v * 0.5 + fine[i] * 0.35 + spots[i] * 0.15);
  const asphalt = surface(S, asphaltH, 5, (i) => {
    const v = 34 + fine[i] * 40 + spots[i] * 16 - big[i] * 14;
    return [v, v * 1.02, v * 1.07];
  }, (i) => 0.28 + big[i] * 0.55 + fine[i] * 0.18);

  const seam = (x, y) => (x % 256 < 4 || y % 256 < 4 ? 1 : 0);
  const concreteH = mid.map((v, i) => v * 0.45 + fine[i] * 0.2 - seam(i % S, (i / S) | 0) * 0.45);
  const concrete = surface(S, concreteH, 4, (i, h, x, y) => {
    const streak = cl((big[(i % S) + ((y >> 3) % S) * S] - 0.42) * 3);
    const v = 92 + mid[i] * 60 + fine[i] * 20 - streak * 34 - seam(x, y) * 50;
    return [v, v * 0.99, v * 0.96];
  }, (i) => 0.55 + mid[i] * 0.4);

  const rib = (x) => cl(Math.abs(((x / 64) % 1) - 0.5) * 6 - 0.9);
  const ribH = mid.map((v, i) => rib(i % S) * 0.9 + v * 0.09);
  const rust = mid.map((v, i) => cl((v * 0.6 + big[i] * 0.4 - 0.55) * 9));
  const corrugated = surface(S, ribH, 7, (i) => {
    const v = 200 - rib(i % S) * 26 + fine[i] * 40 - mid[i] * 40;
    return [mix(v, 104, rust[i]), mix(v, 58, rust[i]), mix(v, 34, rust[i])];
  }, (i) => 0.34 + mid[i] * 0.3 + rust[i] * 0.4);

  const scratch = new Float32Array(S * S);
  const r = seeded(5);
  for (let k = 0; k < 420; k++) {
    let x = r() * S;
    let y = r() * S;
    const a = r() * Math.PI * 2;
    const len = 8 + r() * 60;
    const depth = 0.15 + r() * 0.5;
    for (let s = 0; s < len; s++) {
      scratch[(((y | 0) + S) % S) * S + (((x | 0) + S) % S)] = depth;
      x += Math.cos(a); y += Math.sin(a);
    }
  }
  const metalH = mid.map((v, i) => v * 0.16 + fine[i] * 0.06 - scratch[i] * 0.3);
  const metal = surface(S, metalH, 2.2, (i) => {
    const v = 196 + fine[i] * 34 + scratch[i] * 40 - cl((mid[i] - 0.5) * 4) * 46;
    return [v, v, v];
  }, (i) => 0.62 + mid[i] * 0.55 - scratch[i] * 0.4);

  const puddles = texFrom(S, (d) => {
    for (let i = 0; i < S * S; i++) {
      d[i * 4] = big[i] * 255; d[i * 4 + 1] = mid[i] * 255; d[i * 4 + 2] = fine[i] * 255; d[i * 4 + 3] = 255;
    }
  });
  return { asphalt, concrete, corrugated, metal, puddles };
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function facade(seed, tint) {
  const r = seeded(seed);
  const cells = Array.from({ length: 48 }, () => [r(), r(), r()]);
  const paint = (glowOnly) => (g, w, h) => {
    g.fillStyle = glowOnly ? '#000' : tint;
    g.fillRect(0, 0, w, h);
    if (!glowOnly) {
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
        g.fillRect(r() * w, r() * h, 2 + r() * 5, 20 + r() * 90);
      }
      g.fillStyle = 'rgba(0,0,0,.5)';
      for (let y = 0; y < 6; y++) g.fillRect(0, (y * h) / 6, w, 5);
      for (let x = 0; x < 8; x++) g.fillRect((x * w) / 8, 0, 3, h);
    }
    cells.forEach(([a, b, c], i) => {
      const x = ((i % 8) * w) / 8 + 14;
      const y = (((i / 8) | 0) * h) / 6 + 20;
      const ww = w / 8 - 26;
      const hh = h / 6 - 38;
      const lit = a > 0.76;
      if (glowOnly) {
        if (!lit) return;
        g.fillStyle = b > 0.45 ? `rgba(255,${170 + c * 40},90,${0.35 + c * 0.5})` : `rgba(110,200,255,${0.3 + c * 0.4})`;
        g.fillRect(x, y, ww, hh);
        g.fillStyle = 'rgba(0,0,0,.55)';
        for (let k = 0; k < hh * c; k += 5) g.fillRect(x, y + k, ww, 2);
      } else {
        g.fillStyle = '#07090c';
        g.fillRect(x - 3, y - 3, ww + 6, hh + 6);
        g.fillStyle = lit ? '#2a2a26' : `rgb(${14 + c * 12},${19 + c * 14},${26 + c * 18})`;
        g.fillRect(x, y, ww, hh);
      }
      g.fillStyle = '#05070a';
      g.fillRect(x + ww / 2 - 1.5, y, 3, hh);
    });
  };
  return { map: canvasTex(1024, 768, paint(false), true), emissiveMap: canvasTex(1024, 768, paint(true), true) };
}

export function radial(stops, size = 128) {
  return canvasTex(size, size, (g, w) => {
    const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    stops.forEach(([o, c]) => q.addColorStop(o, c));
    g.fillStyle = q;
    g.fillRect(0, 0, w, w);
  });
}
