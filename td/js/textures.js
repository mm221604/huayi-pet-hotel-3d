function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(THREE, canvas, repeatX = 1, repeatY = 1, isSrgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createGroundTexture(THREE, theme = 'meadow') {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = seededRand(theme === 'forge' ? 911 : theme === 'valley' ? 402 : 107);

  if (theme === 'forge') {
    ctx.fillStyle = '#2d2936';
    ctx.fillRect(0, 0, size, size);
    // 黑曜石板塊斑紋
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(68, 64, 78, 0.45)' : 'rgba(24, 24, 30, 0.55)';
      ctx.beginPath();
      ctx.ellipse(rng() * size, rng() * size, 18 + rng() * 44, 14 + rng() * 34, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // 熾熱熔岩裂紋
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      let x = rng() * size;
      let y = rng() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (rng() - 0.5) * 70;
        y += (rng() - 0.5) * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 4;
    }
    return toTexture(THREE, c, 3, 2.2, true);
  }

  const base = theme === 'valley' ? '#3d8f56' : '#4fa642';
  const dark = theme === 'valley' ? 'rgba(30, 92, 52, 0.42)' : 'rgba(46, 125, 42, 0.36)';
  const bright = theme === 'valley' ? 'rgba(110, 198, 114, 0.35)' : 'rgba(148, 224, 86, 0.38)';

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = rng() < 0.5 ? dark : bright;
    ctx.beginPath();
    ctx.ellipse(rng() * size, rng() * size, 24 + rng() * 52, 18 + rng() * 44, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // 手繪草葉筆觸
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 340; i++) {
    const gx = rng() * size;
    const gy = rng() * size;
    ctx.strokeStyle = rng() < 0.5 ? '#2f7a2c' : '#86efac';
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 3, gy - 7);
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 6, gy - 8);
    ctx.stroke();
  }

  // 點綴手繪小野花
  const flowerColors = ['#fef08a', '#f9a8d4', '#ffffff', '#bae6fd'];
  for (let i = 0; i < 42; i++) {
    const fx = rng() * size;
    const fy = rng() * size;
    ctx.fillStyle = flowerColors[Math.floor(rng() * flowerColors.length)];
    ctx.beginPath();
    ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTexture(THREE, c, 3, 2.2, true);
}

export function createRoadTexture(THREE, theme = 'meadow') {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = seededRand(theme === 'forge' ? 777 : 223);

  const mortar = theme === 'forge' ? '#334155' : '#9c8259';
  const stones =
    theme === 'forge'
      ? ['#64748b', '#788496', '#525f70', '#94a3b8']
      : theme === 'valley'
      ? ['#cbbba0', '#dfd2bc', '#b7a68c', '#e8decb']
      : ['#e7cfa0', '#f3dfb8', '#d7bc88', '#ecd5a8'];

  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 6;
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + shift + 5;
      const y = r * ch + 5;
      const w = cw - 10;
      const h = ch - 10;
      ctx.fillStyle = stones[Math.floor(rng() * stones.length)];
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 14);
      ctx.fill();

      // 石板頂緣高光與底部柔和陰影
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 3, w - 8, h * 0.28, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(30,20,10,0.14)';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + h * 0.72, w - 8, h * 0.24, 8);
      ctx.fill();
    }
  }

  return toTexture(THREE, c, 1, 2.6, true);
}

export function createCliffTexture(THREE, theme = 'meadow') {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = seededRand(555);

  ctx.fillStyle = theme === 'forge' ? '#1c1917' : '#6c472c';
  ctx.fillRect(0, 0, w, h);

  // 岩塊層次
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle =
      theme === 'forge'
        ? rng() < 0.5 ? '#292524' : '#44403c'
        : rng() < 0.5 ? '#593922' : '#855837';
    ctx.beginPath();
    ctx.roundRect(rng() * w - 20, 48 + rng() * (h - 60), 48 + rng() * 80, 26 + rng() * 44, 10);
    ctx.fill();
  }

  // 頂層草皮／熔岩垂邊
  const topCol = theme === 'forge' ? '#ea580c' : theme === 'valley' ? '#3d8f56' : '#4fa642';
  ctx.fillStyle = topCol;
  ctx.fillRect(0, 0, w, 28);
  for (let x = 0; x < w; x += 24) {
    ctx.beginPath();
    ctx.arc(x + 12, 26, 12 + rng() * 8, 0, Math.PI);
    ctx.fill();
  }

  return toTexture(THREE, c, 4, 1, true);
}

export function createWaterTexture(THREE) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, size, 0);
  g.addColorStop(0, '#0284c7');
  g.addColorStop(0.5, '#0ea5e9');
  g.addColorStop(1, '#0284c7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let y = 18; y < size; y += 34) {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.quadraticCurveTo(size * 0.35, y - 10, size * 0.6, y + 4);
    ctx.quadraticCurveTo(size * 0.85, y + 12, size - 12, y - 2);
    ctx.stroke();
  }
  return toTexture(THREE, c, 1, 5, true);
}

export function createRuneTexture(THREE, color = '#fde047') {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;

  // 外環與內環
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 186, 0, Math.PI * 2);
  ctx.stroke();

  // 六芒星線條
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i * 2 * Math.PI) / 3 + (k * Math.PI) / 3;
      const x = cx + Math.cos(a) * 184;
      const y = cy + Math.sin(a) * 184;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 環繞符文刻點
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 205, cy + Math.sin(a) * 205, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createShadowBlobTexture(THREE) {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(12, 18, 30, 0.58)');
  g.addColorStop(0.65, 'rgba(12, 18, 30, 0.25)');
  g.addColorStop(1, 'rgba(12, 18, 30, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createRoadBumpTexture(THREE) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = seededRand(307);

  ctx.fillStyle = '#181818';
  ctx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 6;
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + shift + 5;
      const y = r * ch + 5;
      const w = cw - 10;
      const h = ch - 10;
      const shade = 205 + Math.floor(rng() * 42);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 14);
      ctx.fill();
    }
  }
  return toTexture(THREE, c, 1, 2.6, false);
}

export function createGroundBumpTexture(THREE) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = seededRand(812);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 240; i++) {
    const v = 90 + Math.floor(rng() * 130);
    ctx.fillStyle = `rgba(${v},${v},${v},0.38)`;
    ctx.beginPath();
    ctx.ellipse(rng() * size, rng() * size, 6 + rng() * 18, 4 + rng() * 14, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(THREE, c, 3, 2.2, false);
}

export function createCliffBumpTexture(THREE) {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = seededRand(555);

  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 48; i++) {
    const v = 135 + Math.floor(rng() * 105);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.roundRect(rng() * w - 20, 48 + rng() * (h - 60), 48 + rng() * 80, 26 + rng() * 44, 10);
    ctx.fill();
  }
  ctx.fillStyle = '#e5e5e5';
  ctx.fillRect(0, 0, w, 28);
  return toTexture(THREE, c, 4, 1, false);
}
