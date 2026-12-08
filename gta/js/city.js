import { CITY_CONFIG } from './config.js';
import {
  createAsphaltTextures,
  createSidewalkTextures,
  createSkyscraperFacade,
  createArtDecoFacade,
  createOceanBumpTexture
} from './textures.js';

function makeNeonSignTexture(text, bg, border, fg) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg;
  ctx.font = 'bold 50px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  return c;
}

export function buildCity(THREE, scene, assets, skySystem) {
  const world = new THREE.Group();
  scene.add(world);

  const colliders = [];
  const ramps = [];
  const neonMats = [];
  const lampMats = [];
  const facadeMats = [];
  const palmCrowns = [];

  // 光影系統
  const hemiLight = new THREE.HemisphereLight('#e0f2fe', '#334155', 1.05);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff5e0', 1.75);
  sunLight.position.set(-70, 110, -110);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 380;
  sunLight.shadow.camera.left = -170;
  sunLight.shadow.camera.right = 170;
  sunLight.shadow.camera.top = 170;
  sunLight.shadow.camera.bottom = -170;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // 波光粼粼動態海面（隨時間流動波紋）
  const oceanBump = createOceanBumpTexture(THREE);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#0891b2',
    roughness: 0.14,
    metalness: 0.42,
    bumpMap: oceanBump,
    bumpScale: 0.18,
    envMapIntensity: 1.45
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(980, 980), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.82;
  world.add(ocean);

  // 金色沙灘
  const sandMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.94 });
  const beach = new THREE.Mesh(
    new THREE.BoxGeometry(CITY_CONFIG.beachOuter * 2 + 24, 0.55, CITY_CONFIG.beachOuter * 2),
    sandMat
  );
  beach.position.set(12, -0.52, 0);
  beach.receiveShadow = true;
  world.add(beach);

  // 人行道拼磚貼圖地面
  const sidewalkTex = createSidewalkTextures(THREE);
  const groundSize = CITY_CONFIG.islandLimit * 2 + 4;
  const cityPad = new THREE.Mesh(
    new THREE.BoxGeometry(groundSize, 0.4, groundSize),
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.86 })
  );
  cityPad.position.set(0, -0.20, 0);
  cityPad.receiveShadow = true;
  world.add(cityPad);

  // 寫實微粒質感柏油路面＋雙黃中心線＋白線車道邊線＋斑馬線
  const asphalt = createAsphaltTextures(THREE);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    bumpMap: asphalt.bumpMap,
    bumpScale: 0.04,
    roughness: 0.68,
    metalness: 0.08,
    envMapIntensity: 0.5
  });
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const edgeLineMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
  const rw = CITY_CONFIG.roadWidth;
  const roadLen = CITY_CONFIG.islandLimit * 2;

  for (const ax of CITY_CONFIG.avenues) {
    const roadH = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.04, rw), roadMat);
    roadH.position.set(0, 0.015, ax);
    roadH.receiveShadow = true;
    world.add(roadH);

    const roadV = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.04, roadLen), roadMat);
    roadV.position.set(ax, 0.018, 0);
    roadV.receiveShadow = true;
    world.add(roadV);

    for (let sx = -130; sx <= 130; sx += 14) {
      if (CITY_CONFIG.avenues.some((a) => Math.abs(sx - a) < rw * 0.6)) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 0.32), stripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(sx, 0.042, ax);
      world.add(dash);

      for (const s of [-1, 1]) {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.16), edgeLineMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(sx, 0.041, ax + s * (rw * 0.47));
        world.add(edge);
      }
    }

    for (let sz = -130; sz <= 130; sz += 14) {
      if (CITY_CONFIG.avenues.some((a) => Math.abs(sz - a) < rw * 0.6)) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 6.5), stripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(ax, 0.044, sz);
      world.add(dash);

      for (const s of [-1, 1]) {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 14), edgeLineMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(ax + s * (rw * 0.47), 0.043, sz);
        world.add(edge);
      }
    }
  }

  // 十字路口白色斑馬線
  for (const ax of CITY_CONFIG.avenues) {
    for (const az of CITY_CONFIG.avenues) {
      for (let i = -2; i <= 2; i++) {
        const cw = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.7), edgeLineMat);
        cw.rotation.x = -Math.PI / 2;
        cw.position.set(ax + i * 2.1, 0.046, az + rw * 0.5 + 1.2);
        world.add(cw);
      }
    }
  }

  // 海濱棕櫚木棧道
  const boardwalk = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.08, roadLen),
    new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.78 })
  );
  boardwalk.position.set(132, 0.04, 0);
  boardwalk.receiveShadow = true;
  world.add(boardwalk);

  // 高質感多層建築產生器（PBR 帷幕外牆＋一樓發光店面＋屋頂霓虹框＋冷氣機組）
  const skyFacadeCyan = createSkyscraperFacade(THREE, '#1e293b', '#38bdf8');
  const skyFacadePink = createSkyscraperFacade(THREE, '#312e81', '#f472b6');

  const addBuilding = (x, z, w, d, h, style = 'skyscraper', neonColor = '#22d3ee', signText = '', wallHex = '#fce7f3', trimHex = '#2dd4bf') => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);

    let fac;
    let isGlass = false;
    if (style === 'artdeco') {
      fac = createArtDecoFacade(THREE, wallHex, trimHex, neonColor);
    } else {
      isGlass = true;
      fac = neonColor === '#ec4899' || neonColor === '#f43f5e' ? skyFacadePink : skyFacadeCyan;
    }

    const wallMat = new THREE.MeshStandardMaterial({
      map: fac.map,
      emissive: '#ffffff',
      emissiveMap: fac.emissiveMap,
      emissiveIntensity: 0.25,
      roughness: isGlass ? 0.16 : 0.62,
      metalness: isGlass ? 0.55 : 0.12,
      envMapIntensity: isGlass ? 1.35 : 0.45
    });
    facadeMats.push(wallMat);

    // 主樓體
    const lowerH = h * 0.72;
    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, d), wallMat);
    baseMesh.position.y = lowerH * 0.5;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    grp.add(baseMesh);

    // 退縮上層塔樓
    const upperH = h * 0.28;
    const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, upperH, d * 0.76), wallMat);
    upperMesh.position.y = lowerH + upperH * 0.5;
    upperMesh.castShadow = true;
    grp.add(upperMesh);

    // 一樓遮雨棚／立體門廊突出
    if (style === 'artdeco') {
      const canopyMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.45 });
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.35, 1.8), canopyMat);
      canopy.position.set(0, 3.6, d * 0.5 + 0.85);
      grp.add(canopy);
    }

    // 屋頂發光霓虹框＋機械頂蓋
    const neonMat = new THREE.MeshStandardMaterial({
      color: neonColor,
      emissive: neonColor,
      emissiveIntensity: 1.1,
      roughness: 0.2
    });
    neonMats.push(neonMat);
    const rimA = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.5, d + 0.4), neonMat);
    rimA.position.y = lowerH + 0.15;
    grp.add(rimA);

    const rimB = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78 + 0.3, 0.45, d * 0.78 + 0.3), neonMat);
    rimB.position.y = h + 0.15;
    grp.add(rimB);

    if (h >= 24) {
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 7, 8), neonMat);
      spire.position.y = h + 3.5;
      grp.add(spire);
    }

    if (signText) {
      const sTex = new THREE.CanvasTexture(makeNeonSignTexture(signText, '#090d1e', neonColor, '#ffffff'));
      sTex.colorSpace = THREE.SRGBColorSpace;
      const signMat = new THREE.MeshStandardMaterial({
        map: sTex,
        emissive: neonColor,
        emissiveMap: sTex,
        emissiveIntensity: 1.05
      });
      neonMats.push(signMat);
      const signMesh = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.86, 16), 3.4, 0.42), signMat);
      signMesh.position.set(0, Math.min(lowerH * 0.62, 13.5), d * 0.5 + 0.3);
      grp.add(signMesh);
    }

    world.add(grp);
    colliders.push({
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5
    });
  };

  // 九大城市街區
  const blockSpecs = [
    { bx: 0, bz: 0, kind: 'downtown' },
    { bx: -80, bz: -80, kind: 'dealership' },
    { bx: 0, bz: -80, kind: 'pastel' },
    { bx: 80, bz: -80, kind: 'safehouse' },
    { bx: -80, bz: 0, kind: 'club' },
    { bx: 80, bz: 0, kind: 'hotel' },
    { bx: -80, bz: 80, kind: 'harbor' },
    { bx: 0, bz: 80, kind: 'garage' },
    { bx: 80, bz: 80, kind: 'resort' }
  ];

  for (const blk of blockSpecs) {
    const { bx, bz, kind } = blk;
    if (kind === 'downtown') {
      addBuilding(bx - 14, bz - 14, 22, 22, 46, 'skyscraper', '#ec4899', 'HUAYI VICE');
      addBuilding(bx + 15, bz - 13, 20, 22, 56, 'skyscraper', '#22d3ee', 'NEON TOWER');
      addBuilding(bx - 13, bz + 15, 22, 20, 38, 'skyscraper', '#a855f7');
      addBuilding(bx + 15, bz + 15, 18, 18, 30, 'artdeco', '#fbbf24', 'SKY PLAZA', '#e0e7ff', '#38bdf8');
    } else if (kind === 'hotel') {
      addBuilding(bx + 10, bz - 14, 22, 22, 26, 'artdeco', '#f472b6', 'PALM HOTEL', '#fce7f3', '#2dd4bf');
      addBuilding(bx + 10, bz + 14, 22, 20, 22, 'artdeco', '#2dd4bf', 'OCEAN CLUB', '#ccfbf1', '#f472b6');
      addBuilding(bx - 15, bz, 18, 42, 20, 'artdeco', '#fb923c', '', '#fef3c7', '#fb7185');
    } else if (kind === 'club') {
      addBuilding(bx - 14, bz - 12, 24, 22, 30, 'skyscraper', '#f43f5e', 'NEON CLUB');
      addBuilding(bx + 15, bz - 14, 20, 20, 36, 'skyscraper', '#38bdf8');
      addBuilding(bx + 6, bz + 15, 38, 18, 22, 'artdeco', '#c084fc', 'STAR ARCADE', '#ede9fe', '#a855f7');
    } else if (kind === 'pastel') {
      addBuilding(bx - 14, bz - 12, 24, 22, 24, 'artdeco', '#fb7185', '', '#fed7aa', '#2dd4bf');
      addBuilding(bx + 14, bz - 10, 22, 24, 34, 'skyscraper', '#38bdf8', 'VICE MALL');
      addBuilding(bx, bz + 15, 44, 18, 22, 'artdeco', '#a855f7', '', '#ddd6fe', '#f472b6');
    } else if (kind === 'resort') {
      addBuilding(bx + 10, bz - 14, 22, 20, 20, 'artdeco', '#f59e0b', 'SUN RESORT', '#fde68a', '#06b6d4');
      addBuilding(bx + 10, bz + 14, 22, 20, 24, 'artdeco', '#ec4899', '', '#fbcfe8', '#14b8a6');
      addBuilding(bx - 14, bz, 18, 42, 18, 'artdeco', '#14b8a6', '', '#99f6e4', '#f59e0b');
    } else if (kind === 'dealership') {
      addBuilding(bx - 14, bz - 14, 22, 20, 15, 'artdeco', '#fbbf24', '華醫超跑車行', '#e2e8f0', '#f59e0b');
      addBuilding(bx + 14, bz + 14, 20, 22, 28, 'skyscraper', '#38bdf8');
    } else if (kind === 'safehouse') {
      addBuilding(bx + 10, bz - 12, 20, 18, 13, 'artdeco', '#4ade80', '海景安全屋', '#fff7ed', '#22c55e');
      addBuilding(bx - 15, bz + 14, 20, 20, 24, 'artdeco', '#22d3ee', '', '#bae6fd', '#ec4899');
    } else if (kind === 'garage') {
      addBuilding(bx + 15, bz + 12, 22, 22, 18, 'skyscraper', '#38bdf8');
      addBuilding(bx - 18, bz + 14, 16, 20, 18, 'artdeco', '#fb923c', '', '#fef3c7', '#38bdf8');
      const garMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: '#38bdf8',
        emissiveIntensity: 0.8
      });
      neonMats.push(garMat);
      const garRoof = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 14), garMat);
      garRoof.position.set(-12, 6.2, 72);
      world.add(garRoof);
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6, 14), garMat);
      p1.position.set(-19.5, 3, 72);
      world.add(p1);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6, 14), garMat);
      p2.position.set(-4.5, 3, 72);
      world.add(p2);
      const gTex = new THREE.CanvasTexture(makeNeonSignTexture("PAY 'N' SPRAY 🔧", '#020617', '#38bdf8', '#7dd3fc'));
      gTex.colorSpace = THREE.SRGBColorSpace;
      const gSign = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 0.4), new THREE.MeshBasicMaterial({ map: gTex }));
      gSign.position.set(-12, 6.6, 64.9);
      world.add(gSign);
    } else if (kind === 'harbor') {
      const cColors = ['#ef4444', '#3b82f6', '#eab308', '#10b981'];
      for (let i = 0; i < 4; i++) {
        const cx = bx - 16 + (i % 2) * 14;
        const cz = bz - 14 + Math.floor(i / 2) * 16;
        const cont = new THREE.Mesh(
          new THREE.BoxGeometry(11, 4.5, 5),
          new THREE.MeshStandardMaterial({ color: cColors[i], roughness: 0.45, metalness: 0.25 })
        );
        cont.position.set(cx, 2.25, cz);
        cont.castShadow = true;
        world.add(cont);
        colliders.push({ minX: cx - 5.5, maxX: cx + 5.5, minZ: cz - 2.5, maxZ: cz + 2.5 });
      }
      addBuilding(bx + 16, bz - 14, 18, 22, 19, 'skyscraper', '#c084fc', 'HARBOR PORT');
    }
  }

  // 三座 Blender 特技斜坡跳台
  const addStuntRamp = (x, z, rotY, width = 8, height = 4.2, length = 16) => {
    const rampMesh = assets ? assets.clone('stunt_ramp') : null;
    if (rampMesh) {
      rampMesh.position.set(x, 0, z);
      rampMesh.rotation.y = rotY + Math.PI;
      rampMesh.scale.set(width, height, length);
      rampMesh.traverse((ch) => {
        if (ch.isMesh && ch.material && (ch.material.name || '').includes('Neon')) {
          neonMats.push(ch.material);
        }
      });
      world.add(rampMesh);
    }
    ramps.push({ x, z, rotY, width, height, length });
  };

  addStuntRamp(152, 24, Math.PI, 8, 4.4, 16);
  addStuntRamp(-80, 102, Math.PI / 2, 9, 5.2, 18);
  addStuntRamp(40, 10, 0, 7, 3.8, 15);

  // Blender 彎曲棕櫚樹沿著海濱大道＆沙灘
  for (let pz = -126; pz <= 126; pz += 18) {
    if (CITY_CONFIG.avenues.some((a) => Math.abs(pz - a) < 10)) continue;
    for (const px of [129, 144]) {
      const palm = assets ? assets.clone('palm_tree') : null;
      if (palm) {
        palm.position.set(px, px > 136 ? -0.25 : 0, pz + (px > 136 ? 7 : 0));
        palm.scale.setScalar(0.95 + Math.random() * 0.24);
        palm.rotation.y = Math.random() * Math.PI * 2;
        world.add(palm);
        palmCrowns.push(palm);
      }
    }
  }

  // 海灘遮陽傘＋救生員塔＋街角紅綠燈＋消防栓護柱
  if (assets) {
    for (const uz of [-92, -56, -18, 48, 86, 118]) {
      const umb = assets.clone('beach_umbrella');
      if (umb) {
        umb.position.set(154 + (Math.random() - 0.5) * 6, -0.25, uz);
        umb.rotation.y = -Math.PI / 2 + (Math.random() - 0.5) * 0.4;
        world.add(umb);
      }
    }
    for (const tz of [-42, 74]) {
      const tower = assets.clone('lifeguard_tower');
      if (tower) {
        tower.position.set(162, -0.25, tz);
        tower.rotation.y = -Math.PI / 2;
        world.add(tower);
        colliders.push({ minX: 160.2, maxX: 163.8, minZ: tz - 1.8, maxZ: tz + 1.8 });
      }
    }
    // 重要路口紅綠燈＆消防栓
    for (const [tx, tz, rot] of [
      [-48, 48, 0], [48, 48, Math.PI / 2], [48, -48, Math.PI], [-48, -48, -Math.PI / 2],
      [112, 48, 0], [112, -48, 0]
    ]) {
      const tl = assets.clone('traffic_light');
      if (tl) {
        tl.position.set(tx, 0, tz);
        tl.rotation.y = rot;
        world.add(tl);
      }
      const hyd = assets.clone('street_prop_hydrant');
      if (hyd) {
        hyd.position.set(tx - 2.2, 0, tz + 2.2);
        world.add(hyd);
      }
    }
  }

  // Blender 曲線路燈
  for (const ax of CITY_CONFIG.avenues) {
    for (let k = -110; k <= 110; k += 40) {
      if (CITY_CONFIG.avenues.some((a) => Math.abs(k - a) < 11)) continue;
      const lamp = assets ? assets.clone('street_lamp') : null;
      if (lamp) {
        lamp.position.set(ax - 8.2, 0, k);
        lamp.traverse((ch) => {
          if (ch.isMesh && ch.material && (ch.material.name || '').includes('Glow')) {
            ch.material = ch.material.clone();
            lampMats.push(ch.material);
          }
        });
        world.add(lamp);
      }
    }
  }

  // 地標發光圈
  const addZoneBeacon = (x, z, color) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.2, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.06, z);
    world.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 18, 20, 1, true), beamMat);
    beam.position.set(x, 9, z);
    world.add(beam);
  };

  addZoneBeacon(-12, 62, '#38bdf8');
  addZoneBeacon(-66, -66, '#fbbf24');
  addZoneBeacon(72, -68, '#4ade80');

  const getGroundHeight = (x, z) => {
    let groundY = 0;
    for (const r of ramps) {
      const dx = x - r.x;
      const dz = z - r.z;
      const cos = Math.cos(-r.rotY);
      const sin = Math.sin(-r.rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= r.width * 0.5 && Math.abs(lz) <= r.length * 0.5) {
        const t = (lz + r.length * 0.5) / r.length;
        const h = t * r.height;
        if (h > groundY) groundY = h;
      }
    }
    if (x > CITY_CONFIG.islandLimit + 3 || Math.abs(x) > CITY_CONFIG.islandLimit + 3 || Math.abs(z) > CITY_CONFIG.islandLimit + 3) {
      if (Math.abs(x) <= CITY_CONFIG.beachOuter + 14 && Math.abs(z) <= CITY_CONFIG.beachOuter) {
        return Math.max(groundY, -0.25);
      }
      return -0.8;
    }
    return groundY;
  };

  const getDistrictName = (x, z) => {
    if (x > 112) return '🌴 海濱棕櫚大道';
    if (Math.abs(x) < 42 && Math.abs(z) < 42) return '🌃 霓虹市中心';
    if (x < -42 && z > 42) return '🚀 港口特技工業區';
    if (x < -42 && z < -42) return '🏎️ 華醫超跑車行區';
    if (x > 42 && z < -42) return '🏠 北岸海景別墅區';
    if (Math.abs(x) < 42 && z > 42) return '🔧 烤漆修車廠街區';
    return '🌆 華醫罪惡海島';
  };

  const daySun = new THREE.Color('#fff7e6');
  const sunsetSun = new THREE.Color('#fb923c');
  const nightSun = new THREE.Color('#818cf8');

  const updateSky = (timeHours, dt, playerPos) => {
    const skyState = skySystem.update(timeHours, playerPos);
    const { sunsetMix, nightMix, horizonColor } = skyState;

    if (!scene.fog) scene.fog = new THREE.FogExp2(horizonColor, 0.0028);
    scene.fog.color.copy(horizonColor);
    scene.fog.density = 0.0026 + sunsetMix * 0.0006 + nightMix * 0.0011;

    sunLight.color.copy(daySun).lerp(sunsetSun, sunsetMix).lerp(nightSun, nightMix);
    sunLight.intensity = 1.75 - sunsetMix * 0.35 - nightMix * 1.15;
    hemiLight.intensity = 1.05 - nightMix * 0.55;

    const glowFactor = Math.min(1, sunsetMix * 0.65 + nightMix * 1.0);
    for (const m of neonMats) m.emissiveIntensity = 0.75 + glowFactor * 1.45;
    for (const m of lampMats) m.emissiveIntensity = 0.25 + glowFactor * 1.95;
    for (const m of facadeMats) m.emissiveIntensity = 0.16 + glowFactor * 1.05;

    oceanBump.offset.x += dt * 0.018;
    oceanBump.offset.y += dt * 0.012;

    const t = performance.now() * 0.0012;
    for (let i = 0; i < palmCrowns.length; i++) {
      palmCrowns[i].rotation.z = Math.sin(t + i) * 0.02;
    }
    return skyState;
  };

  return {
    colliders,
    ramps,
    getGroundHeight,
    getDistrictName,
    updateSky
  };
}
