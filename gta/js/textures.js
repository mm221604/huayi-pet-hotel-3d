// 高解析度程式化 PBR 貼圖與 3D 駕駛艙動態儀表生成器

export function createAsphaltTextures(THREE) {
  const cMap = document.createElement('canvas');
  cMap.width = 512;
  cMap.height = 512;
  const ctx = cMap.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = 512;
  cBump.height = 512;
  const bCtx = cBump.getContext('2d');

  ctx.fillStyle = '#1b2232';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // 細碎瀝青石粒與輪胎壓痕變化
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 22 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 15})`;
    const sz = Math.random() > 0.7 ? 2 : 1;
    ctx.fillRect(x, y, sz, sz);

    const bv = 100 + Math.floor(Math.random() * 55);
    bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    bCtx.fillRect(x, y, sz, sz);
  }

  // 微微反光的胎痕帶
  const trackGrad = ctx.createLinearGradient(0, 0, 512, 0);
  trackGrad.addColorStop(0.18, 'rgba(10, 14, 24, 0)');
  trackGrad.addColorStop(0.28, 'rgba(10, 14, 24, 0.25)');
  trackGrad.addColorStop(0.38, 'rgba(10, 14, 24, 0)');
  trackGrad.addColorStop(0.62, 'rgba(10, 14, 24, 0)');
  trackGrad.addColorStop(0.72, 'rgba(10, 14, 24, 0.25)');
  trackGrad.addColorStop(0.82, 'rgba(10, 14, 24, 0)');
  ctx.fillStyle = trackGrad;
  ctx.fillRect(0, 0, 512, 512);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 2);

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 2);

  return { map, bumpMap };
}

export function createSidewalkTextures(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const shade = 196 + Math.floor(Math.random() * 20);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(24, 24);
  return map;
}

export function createSkyscraperFacade(THREE, wallHex = '#1e293b', tintHex = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  const e = document.createElement('canvas');
  e.width = 512;
  e.height = 1024;
  const eCtx = e.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 1024);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 1024);

  // 一樓大廳落地櫥窗（底部 140px）
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(0, 884, 512, 140);
  const lobbyGrad = eCtx.createLinearGradient(0, 884, 0, 1024);
  lobbyGrad.addColorStop(0, '#f472b6');
  lobbyGrad.addColorStop(1, '#38bdf8');
  eCtx.fillStyle = lobbyGrad;
  eCtx.fillRect(28, 904, 456, 100);
  ctx.fillStyle = '#334155';
  for (let gx = 20; gx < 500; gx += 76) {
    ctx.fillRect(gx, 884, 14, 140);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(gx, 884, 14, 140);
  }

  // 玻璃帷幕樓層與室內燈光變化
  const cols = 8;
  const rows = 16;
  const padX = 24;
  const topH = 870;
  const cellW = (512 - padX * 2) / cols;
  const cellH = (topH - 28) / rows;

  for (let r = 0; r < rows; r++) {
    // 樓層金屬橫樑
    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 20 + r * cellH - 4, 512, 8);
    for (let col = 0; col < cols; col++) {
      const wx = padX + col * cellW + 5;
      const wy = 24 + r * cellH + 4;
      const ww = cellW - 10;
      const wh = cellH - 12;

      const lit = Math.random() > 0.34;
      const warm = Math.random() > 0.48;
      ctx.fillStyle = lit ? (warm ? '#fde68a' : tintHex) : '#1e293b';
      ctx.fillRect(wx, wy, ww, wh);

      // 窗框細格與百葉窗線條
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(wx, wy, ww, wh * 0.3);

      if (lit) {
        eCtx.fillStyle = warm ? '#fbbf24' : tintHex;
        eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

export function createArtDecoFacade(THREE, wallHex = '#fce7f3', trimHex = '#2dd4bf', neonHex = '#ec4899') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  const e = document.createElement('canvas');
  e.width = 512;
  e.height = 1024;
  const eCtx = e.getContext('2d');

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 512, 1024);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 1024);

  // 垂直裝飾藝術浮雕線條
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, 22, 1024);
  ctx.fillRect(490, 0, 22, 1024);
  ctx.fillRect(244, 24, 24, 830);

  // 樓層暖光飯店房間窗戶
  for (let r = 0; r < 6; r++) {
    const ry = 54 + r * 130;
    ctx.fillStyle = trimHex;
    ctx.fillRect(22, ry + 92, 468, 12);
    for (const wx of [48, 140, 296, 388]) {
      const lit = Math.random() > 0.28;
      ctx.fillStyle = '#334155';
      ctx.fillRect(wx - 4, ry - 4, 80, 94);
      ctx.fillStyle = lit ? '#fef3c7' : '#1e293b';
      ctx.fillRect(wx, ry, 72, 86);
      if (lit) {
        eCtx.fillStyle = '#fde68a';
        eCtx.fillRect(wx + 2, ry + 2, 68, 82);
      }
    }
  }

  // 一樓霓虹咖啡廳／商店櫥窗與條紋遮雨棚
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(22, 845, 468, 179);
  eCtx.fillStyle = neonHex;
  eCtx.fillRect(36, 862, 440, 12);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(48, 888, 180, 118);
  ctx.fillRect(284, 888, 180, 118);
  eCtx.fillStyle = '#fbbf24';
  eCtx.fillRect(52, 892, 172, 110);
  eCtx.fillRect(288, 892, 172, 110);

  // 門框與櫥窗十字細條
  ctx.fillStyle = '#334155';
  ctx.fillRect(134, 888, 8, 118);
  ctx.fillRect(370, 888, 8, 118);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

export function createOceanBumpTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 16 + Math.random() * 34;
    const v = 105 + Math.floor(Math.random() * 60);
    ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.35)`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  return tex;
}

export function createLiveCockpitGauge(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;

  let lastDrawKey = '';
  const update = (kmh = 0, nitro = 100, gear = 'D') => {
    const kRounded = Math.round(kmh);
    const nRounded = Math.round(nitro);
    const key = `${kRounded}_${nRounded}_${gear}`;
    if (key === lastDrawKey) return;
    lastDrawKey = key;

    ctx.fillStyle = '#060b19';
    ctx.fillRect(0, 0, 512, 256);

    // 外框發光邊線
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 496, 240);

    // 左側圓弧轉速表
    const cx = 148;
    const cy = 145;
    const rad = 88;
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, cy, rad, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();

    const rpmRatio = Math.min(1, kRounded / 240);
    const grad = ctx.createLinearGradient(cx - rad, cy, cx + rad, cy);
    grad.addColorStop(0, '#22d3ee');
    grad.addColorStop(0.65, '#ec4899');
    grad.addColorStop(1, '#f43f5e');
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * rpmRatio));
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 54px "Microsoft JhengHei", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(kRounded), cx, cy + 12);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('KM/H', cx, cy + 40);

    // 右側檔位＋氮氣條
    ctx.fillStyle = '#ec4899';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(gear, 376, 86);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('VICE SPORT MODE', 376, 122);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`NITRO ${nRounded}%`, 290, 166);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(290, 180, 184, 22);
    ctx.fillStyle = nRounded > 25 ? '#22d3ee' : '#f43f5e';
    ctx.fillRect(293, 183, Math.max(0, (178 * nRounded) / 100), 16);

    texture.needsUpdate = true;
  };

  update(0, 100, 'P');
  return { texture, update };
}

export function createCenterInfotainmentTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#090d1e';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#ec4899';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  // 模擬小地圖道路網與 VICE RADIO UI
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  for (let x = 40; x < 260; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, 236); ctx.stroke();
  }
  for (let y = 40; y < 230; y += 64) {
    ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(256, y); ctx.stroke();
  }
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath(); ctx.arc(140, 128, 10, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#f472b6';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('🌴 VICE RADIO', 284, 78);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Ocean Drive FM', 284, 118);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('● GPS READY', 284, 168);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  return tex;
}
