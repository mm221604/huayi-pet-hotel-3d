import {
  createGroundTexture,
  createRoadTexture,
  createCliffTexture,
  createWaterTexture,
  createRuneTexture,
  createShadowBlobTexture,
  createRoadBumpTexture,
  createGroundBumpTexture,
  createCliffBumpTexture
} from './textures.js';

export function buildPathSampler(waypoints) {
  const pts = waypoints.map(([x, z]) => ({ x, z }));
  const segs = [];
  let totalLength = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    segs.push({
      ax: a.x,
      az: a.z,
      bx: b.x,
      bz: b.z,
      dx: dx / (len || 1),
      dz: dz / (len || 1),
      len,
      startDist: totalLength,
      endDist: totalLength + len,
      angle: Math.atan2(dx, dz)
    });
    totalLength += len;
  }

  function sample(dist) {
    const d = Math.max(0, Math.min(totalLength, dist));
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (d <= s.endDist || i === segs.length - 1) {
        const local = d - s.startDist;
        return {
          x: s.ax + s.dx * local,
          z: s.az + s.dz * local,
          dirX: s.dx,
          dirZ: s.dz,
          angle: s.angle
        };
      }
    }
    const last = pts[pts.length - 1];
    return { x: last.x, z: last.z, dirX: 1, dirZ: 0, angle: Math.PI * 0.5 };
  }

  return { pts, segs, totalLength, sample };
}

function pointToSegmentDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return Math.hypot(px - ax, pz - az);
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) return Math.hypot(px - bx, pz - bz);
  const b = c1 / c2;
  return Math.hypot(px - (ax + b * vx), pz - (az + b * vz));
}

function createSkyTexture(THREE, topHex, midHex, botHex) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, topHex);
  g.addColorStop(0.48, midHex);
  g.addColorStop(1, botHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildTdMap(THREE, scene, mapDef, assets) {
  const root = new THREE.Group();
  scene.add(root);

  const shadowTex = createShadowBlobTexture(THREE);
  const runeTex = createRuneTexture(THREE, '#facc15');
  const groundTex = createGroundTexture(THREE, mapDef.theme);
  const groundBump = createGroundBumpTexture(THREE);
  const cliffTex = createCliffTexture(THREE, mapDef.theme);
  const cliffBump = createCliffBumpTexture(THREE);
  const roadTex = createRoadTexture(THREE, mapDef.theme);
  const roadBump = createRoadBumpTexture(THREE);
  const waterTex = createWaterTexture(THREE);

  // 1. 漸層天空穹頂（避免單色死白與無層次感）
  const skyPalette =
    mapDef.theme === 'forge'
      ? ['#1e1b4b', '#9a3412', '#fb923c']
      : mapDef.theme === 'valley'
      ? ['#1d4ed8', '#60a5fa', '#e0f2fe']
      : ['#0284c7', '#7dd3fc', '#fef3c7'];
  const skyTex = createSkyTexture(THREE, skyPalette[0], skyPalette[1], skyPalette[2]);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(75, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  root.add(skyDome);
  scene.background = new THREE.Color(skyPalette[1]);
  scene.fog = new THREE.FogExp2(skyPalette[2], 0.006);

  // 2. 暖金日光＋高反差深影（立體手遊微縮沙盤光感）
  const hemi = new THREE.HemisphereLight(0xfef9c3, 0x334155, 0.72);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.05);
  sun.position.set(12, 20, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 52;
  sun.shadow.camera.left = -15;
  sun.shadow.camera.right = 15;
  sun.shadow.camera.top = 13;
  sun.shadow.camera.bottom = -13;
  sun.shadow.bias = -0.0004;
  root.add(hemi, sun);

  const rim = new THREE.DirectionalLight(mapDef.theme === 'forge' ? 0xfb923c : 0x60a5fa, 0.65);
  rim.position.set(-14, 8, -12);
  root.add(rim);

  // 3. 多層浮空微縮島嶼（手繪紋理＋凹凸浮雕＋岩層剖面＋底部收束浮空岩盤）
  const topMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    bumpMap: groundBump,
    bumpScale: 0.035,
    roughness: 0.88,
    metalness: 0.02
  });
  const sideMat = new THREE.MeshStandardMaterial({
    map: cliffTex,
    bumpMap: cliffBump,
    bumpScale: 0.08,
    roughness: 0.9,
    metalness: 0.02
  });
  const deepRockMat = new THREE.MeshStandardMaterial({
    color: mapDef.theme === 'forge' ? '#1c1917' : '#4a3525',
    roughness: 0.95
  });

  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.42, 17.8), topMat);
  topSlab.position.set(0, -0.21, 0);
  topSlab.receiveShadow = true;
  topSlab.name = 'GroundPlane';

  const cliffBand = new THREE.Mesh(new THREE.BoxGeometry(24.2, 1.8, 17.2), sideMat);
  cliffBand.position.set(0, -1.32, 0);

  const underRock = new THREE.Mesh(new THREE.BoxGeometry(21.6, 1.25, 14.8), deepRockMat);
  underRock.position.set(0, -2.75, 0);

  const rockTip = new THREE.Mesh(new THREE.ConeGeometry(8.5, 2.2, 8), deepRockMat);
  rockTip.rotation.x = Math.PI;
  rockTip.rotation.y = Math.PI * 0.25;
  rockTip.position.set(0, -4.4, 0);

  root.add(topSlab, cliffBand, underRock, rockTip);

  // 4. 手繪石板磚道路＋凹凸貼圖＋圓角彎道＋立體路緣邊石
  const sampler = buildPathSampler(mapDef.waypoints);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    bumpMap: roadBump,
    bumpScale: 0.06,
    roughness: 0.8,
    metalness: 0.04
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: mapDef.theme === 'forge' ? '#475569' : '#9a7b56',
    roughness: 0.9
  });

  for (const s of sampler.segs) {
    const repY = Math.max(1, s.len / 2.2);
    const segTex = roadTex.clone();
    segTex.needsUpdate = true;
    segTex.repeat.set(1, repY);
    const segBump = roadBump.clone();
    segBump.needsUpdate = true;
    segBump.repeat.set(1, repY);
    const segRoadMat = new THREE.MeshStandardMaterial({
      map: segTex,
      bumpMap: segBump,
      bumpScale: 0.06,
      roughness: 0.78
    });

    const mx = (s.ax + s.bx) * 0.5;
    const mz = (s.az + s.bz) * 0.5;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.04, s.len + 1.56), curbMat);
    curb.position.set(mx, 0.016, mz);
    curb.rotation.y = s.angle;
    curb.receiveShadow = true;

    const road = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.055, s.len + 1.28), segRoadMat);
    road.position.set(mx, 0.025, mz);
    road.rotation.y = s.angle;
    road.receiveShadow = true;
    root.add(curb, road);
  }
  for (const pt of sampler.pts) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.052, 16), roadMat);
    cap.position.set(pt.x, 0.026, pt.z);
    cap.receiveShadow = true;
    root.add(cap);
  }

  // 5. 溪谷清澈水脈＋木橋欄杆 / 火山發光熔岩與晶柱
  if (Array.isArray(mapDef.riverX)) {
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.9
    });
    const bridgeWood = new THREE.MeshStandardMaterial({ color: '#854d0e', roughness: 0.72 });
    const postWood = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.65 });
    for (const rx of mapDef.riverX) {
      const stream = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.04, 17.7), waterMat);
      stream.position.set(rx, 0.018, 0);
      stream.receiveShadow = true;
      root.add(stream);

      for (const s of sampler.segs) {
        if (Math.abs(s.az - s.bz) < 0.25 && ((s.ax < rx && s.bx > rx) || (s.bx < rx && s.ax > rx))) {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.11, 1.76), bridgeWood);
          deck.position.set(rx, 0.06, s.az);
          deck.castShadow = true;
          deck.receiveShadow = true;
          root.add(deck);
          for (const rz of [-0.78, 0.78]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.1, 0.1), postWood);
            rail.position.set(rx, 0.34, s.az + rz);
            rail.castShadow = true;
            root.add(rail);
            for (const px of [-0.82, 0.82]) {
              const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.14), postWood);
              post.position.set(rx + px, 0.22, s.az + rz);
              root.add(post);
            }
          }
        }
      }
    }
  }

  if (mapDef.theme === 'forge') {
    const lavaMat = new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#f97316',
      emissiveIntensity: 2.0,
      roughness: 0.25
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#fdba74',
      emissive: '#ea580c',
      emissiveIntensity: 1.4,
      roughness: 0.2
    });
    for (const [lx, lz, lw, ld] of [
      [-10.2, 5.8, 3.3, 0.65],
      [9.4, -5.8, 3.6, 0.65],
      [-0.4, -6.9, 4.5, 0.5],
      [4.9, 6.8, 3.9, 0.55]
    ]) {
      const pool = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.045, ld), lavaMat);
      pool.position.set(lx, 0.018, lz);
      root.add(pool);
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.95, 5), crystalMat);
      shard.position.set(lx + lw * 0.35, 0.45, lz);
      shard.rotation.z = -0.2;
      root.add(shard);
    }
  }

  const animatedProps = [];

  // 6. 環繞浮空島的 3D 澎澎白雲＋空中光點微粒
  const cloudMat = new THREE.MeshStandardMaterial({
    color: mapDef.theme === 'forge' ? '#cbd5e1' : '#ffffff',
    roughness: 0.92,
    metalness: 0.0
  });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rad = 16.5 + (i % 2) * 3.2;
    const cloud = new THREE.Group();
    for (const [bx, by, bz, r] of [
      [0, 0, 0, 0.72],
      [-0.65, -0.1, 0.1, 0.52],
      [0.68, -0.12, -0.05, 0.54],
      [0.1, 0.28, 0.08, 0.48]
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set(bx, by, bz);
      cloud.add(puff);
    }
    cloud.position.set(Math.cos(ang) * rad, -1.8 + (i % 3) * 1.4, Math.sin(ang) * rad);
    cloud.scale.setScalar(1.1 + (i % 2) * 0.35);
    root.add(cloud);
    animatedProps.push({ kind: 'cloud', mesh: cloud, ang, rad, speed: 0.028 + (i % 3) * 0.01 });
  }

  // 7. 傳送門、主堡與主題動態地標（草地風車）
  function addBlobShadow(x, z, scale) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(scale, scale),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.78, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, 0.032, z);
    root.add(sh);
  }

  if (assets.enemyPortal) {
    const portal = assets.enemyPortal.clone(true);
    const s0 = sampler.sample(0);
    portal.position.set(s0.x, 0.02, s0.z);
    portal.rotation.y = s0.angle;
    portal.scale.setScalar(1.08);
    portal.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    root.add(portal);
    addBlobShadow(s0.x, s0.z, 2.5);

    const spinRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.055, 8, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4d79').multiplyScalar(1.55), transparent: true, opacity: 0.95, toneMapped: false })
    );
    spinRing.position.set(s0.x, 1.08, s0.z);
    spinRing.rotation.y = s0.angle;
    root.add(spinRing);
    animatedProps.push({ kind: 'spin', mesh: spinRing });
  }

  if (assets.castleKeep) {
    const castle = assets.castleKeep.clone(true);
    const sEnd = sampler.sample(sampler.totalLength);
    castle.position.set(sEnd.x + 0.35, 0.02, sEnd.z);
    castle.rotation.y = sEnd.angle + Math.PI;
    castle.scale.setScalar(1.22);
    castle.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    root.add(castle);
    addBlobShadow(sEnd.x + 0.35, sEnd.z, 3.0);
  }

  // 主題動態風車地標（青草莊園與溪谷）
  if (mapDef.theme !== 'forge') {
    const mx = -9.6;
    const mz = 5.4;
    const mill = new THREE.Group();
    mill.position.set(mx, 0, mz);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.52, 1.65, 8),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.72 })
    );
    body.position.y = 0.82;
    body.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.52, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })
    );
    roof.position.y = 1.88;
    const blades = new THREE.Group();
    blades.position.set(0, 1.45, 0.44);
    const bladeMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.6 });
    const sailMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.5 });
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.05), bladeMat);
      spar.position.y = 0.43;
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.64, 0.025), sailMat);
      sail.position.set(0.14, 0.5, 0);
      arm.add(spar, sail);
      blades.add(arm);
    }
    mill.add(body, roof, blades);
    root.add(mill);
    addBlobShadow(mx, mz, 1.5);
    animatedProps.push({ kind: 'blades', mesh: blades });
  }

  // 8. 精緻石砌防禦塔地基（含懸浮水晶標記與法陣）
  const padStoneMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.68 });
  const padRimMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75 });
  const crystalMarkerMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f59e0b',
    emissiveIntensity: 1.55,
    roughness: 0.25,
    metalness: 0.35
  });
  const padMeshes = [];
  const pads = mapDef.pads.map(([px, pz], index) => {
    const padGroup = new THREE.Group();
    padGroup.position.set(px, 0, pz);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.16, 12), padRimMat);
    plinth.position.y = 0.08;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    plinth.userData.padIndex = index;

    const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.04, 12), padStoneMat);
    topDisc.position.y = 0.165;
    topDisc.receiveShadow = true;
    topDisc.userData.padIndex = index;

    const ringMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: '#fde047',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.95), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.036;

    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), crystalMarkerMat);
    marker.position.y = 0.44;
    marker.userData.padIndex = index;

    padGroup.add(plinth, topDisc, ring, marker);
    root.add(padGroup);
    padMeshes.push(plinth, topDisc, marker);

    return {
      index,
      x: px,
      z: pz,
      plinth,
      ring,
      ringMat,
      marker,
      occupiedTower: null
    };
  });

  // 9. 沿路暖光小路燈與童話風格多球冠樹木
  const postMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6, metalness: 0.4 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#fbbf24',
    emissiveIntensity: 2.8,
    roughness: 0.2
  });
  for (let i = 1; i < sampler.pts.length - 1; i++) {
    const pt = sampler.pts[i];
    const lx = pt.x + (i % 2 === 0 ? 1.08 : -1.08);
    const lz = pt.z + (i % 2 === 0 ? 1.08 : -1.08);
    const nearPad = pads.some((p) => Math.hypot(p.x - lx, p.z - lz) < 1.15);
    if (nearPad) continue;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 6), postMat);
    pole.position.set(lx, 0.36, lz);
    pole.castShadow = true;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lampGlowMat);
    bulb.position.set(lx, 0.75, lz);
    root.add(pole, bulb);
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b3e1e', roughness: 0.85 });
  const leafPalette =
    mapDef.theme === 'forge'
      ? ['#57534e', '#44403c']
      : mapDef.theme === 'valley'
      ? ['#15803d', '#16a34a']
      : ['#16a34a', '#22c55e', '#4ade80'];
  const rockMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.82 });

  const candidates = [
    [-10.6, 3.8], [-8.8, 6.9], [-5.8, 6.8], [-3.4, 6.7], [1.2, 6.8], [4.5, 6.8], [8.8, 6.4], [10.8, 5.2],
    [-10.5, -6.5], [-7.4, -6.7], [-4.2, -6.7], [-1.0, -6.8], [3.4, -6.7], [7.6, -6.6], [10.6, -6.2],
    [10.8, 1.4], [-10.8, 0.4], [0.2, 0.4], [8.5, 3.8], [-9.2, 3.8], [5.4, 4.6], [-6.6, -0.1]
  ];

  for (let i = 0; i < candidates.length; i++) {
    const [cx, cz] = candidates[i];
    let blocked = false;
    for (const s of sampler.segs) {
      if (pointToSegmentDist(cx, cz, s.ax, s.az, s.bx, s.bz) < 1.65) {
        blocked = true;
        break;
      }
    }
    for (const p of pads) {
      if (Math.hypot(cx - p.x, cz - p.z) < 1.55) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    if (mapDef.theme !== 'forge' && i % 3 !== 0) {
      const tree = new THREE.Group();
      tree.position.set(cx, 0, cz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.56, 7), trunkMat);
      trunk.position.y = 0.28;
      trunk.castShadow = true;
      tree.add(trunk);

      const lMat = new THREE.MeshStandardMaterial({
        color: leafPalette[i % leafPalette.length],
        roughness: 0.72
      });
      for (const [bx, by, bz, r] of [
        [0, 0.78, 0, 0.46],
        [-0.24, 0.68, 0.15, 0.34],
        [0.24, 0.70, -0.12, 0.32],
        [0.05, 1.06, 0.04, 0.34]
      ]) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), lMat);
        puff.position.set(bx, by, bz);
        puff.castShadow = true;
        puff.receiveShadow = true;
        tree.add(puff);
      }
      root.add(tree);
      addBlobShadow(cx, cz, 1.35);
    } else {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36 + (i % 3) * 0.1, 0), rockMat);
      rock.position.set(cx, 0.2, cz);
      rock.scale.set(1.25, 0.72, 1.0);
      rock.rotation.y = i * 0.9;
      rock.castShadow = true;
      rock.receiveShadow = true;
      root.add(rock);
      addBlobShadow(cx, cz, 1.05);
    }
  }

  // 10. GPU InstancedMesh 風吹搖曳 3D 立體草海（火山圖為微晶簇）＋夢幻漂浮光塵
  const windUniform = { value: 0 };
  const bladeGeo = new THREE.ConeGeometry(0.085, 0.28, 4);
  bladeGeo.translate(0, 0.14, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: mapDef.theme === 'forge' ? '#fb923c' : mapDef.theme === 'valley' ? '#22c55e' : '#65d64a',
    emissive: mapDef.theme === 'forge' ? '#ea580c' : '#000000',
    emissiveIntensity: mapDef.theme === 'forge' ? 1.4 : 0,
    roughness: 0.72
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float windH = max(0.0, position.y);
        float ix = 0.0;
        float iz = 0.0;
        #ifdef USE_INSTANCING
          ix = instanceMatrix[3][0];
          iz = instanceMatrix[3][2];
        #endif
        float sway = sin(uWindTime * 2.4 + ix * 0.55 + iz * 0.45) * 0.11 * windH;
        transformed.x += sway;
        transformed.z += sway * 0.6;`
      );
  };

  const grassPlacements = [];
  let gSeed = 1337;
  const gRand = () => {
    gSeed = (gSeed * 1664525 + 1013904223) >>> 0;
    return gSeed / 4294967296;
  };
  const wantCount = mapDef.theme === 'forge' ? 220 : 880;
  for (let tries = 0; tries < wantCount * 3 && grassPlacements.length < wantCount; tries++) {
    const gx = (gRand() - 0.5) * 23.2;
    const gz = (gRand() - 0.5) * 16.4;
    let skip = false;
    for (const s of sampler.segs) {
      if (pointToSegmentDist(gx, gz, s.ax, s.az, s.bx, s.bz) < 1.15) {
        skip = true;
        break;
      }
    }
    if (!skip && Array.isArray(mapDef.riverX)) {
      for (const rx of mapDef.riverX) {
        if (Math.abs(gx - rx) < 1.0) {
          skip = true;
          break;
        }
      }
    }
    if (!skip && pads.some((p) => Math.hypot(gx - p.x, gz - p.z) < 1.05)) skip = true;
    if (!skip) grassPlacements.push([gx, gz, 0.75 + gRand() * 0.85, gRand() * Math.PI * 2]);
  }

  if (grassPlacements.length > 0) {
    const instGrass = new THREE.InstancedMesh(bladeGeo, grassMat, grassPlacements.length);
    instGrass.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < grassPlacements.length; i++) {
      const [gx, gz, gs, gr] = grassPlacements[i];
      dummy.position.set(gx, 0.01, gz);
      dummy.rotation.set(0, gr, 0);
      dummy.scale.set(gs, gs, gs);
      dummy.updateMatrix();
      instGrass.setMatrixAt(i, dummy.matrix);
      if (mapDef.theme !== 'forge') {
        tint.setHSL(0.28 + (gRand() - 0.5) * 0.06, 0.7, 0.42 + gRand() * 0.14);
        instGrass.setColorAt(i, tint);
      }
    }
    instGrass.instanceMatrix.needsUpdate = true;
    if (instGrass.instanceColor) instGrass.instanceColor.needsUpdate = true;
    root.add(instGrass);
  }

  // 夢幻飄浮螢火光塵 / 火山火星
  const moteCount = 65;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 23;
    motePos[i * 3 + 1] = 0.4 + Math.random() * 4.5;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteColor = mapDef.theme === 'forge' ? '#ff944d' : '#fef08a';
  const motes = new THREE.Points(
    moteGeom,
    new THREE.PointsMaterial({
      color: new THREE.Color(moteColor).multiplyScalar(1.5),
      size: 0.15,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      toneMapped: false
    })
  );
  root.add(motes);

  let hoveredPadIndex = -1;
  let selectedPadIndex = -1;

  function setHoverPad(idx) {
    hoveredPadIndex = idx;
  }

  function setSelectedPad(idx) {
    selectedPadIndex = idx;
  }

  function update(dt) {
    const t = performance.now() * 0.0032;
    windUniform.value += dt;
    waterTex.offset.y -= dt * 0.35;

    const mArr = moteGeom.attributes.position.array;
    for (let i = 0; i < moteCount; i++) {
      mArr[i * 3 + 1] += dt * 0.28;
      mArr[i * 3] += Math.sin(t + i) * dt * 0.15;
      if (mArr[i * 3 + 1] > 5.0) mArr[i * 3 + 1] = 0.35;
    }
    moteGeom.attributes.position.needsUpdate = true;

    for (const item of animatedProps) {
      if (item.kind === 'spin') {
        item.mesh.rotation.z += dt * 2.1;
      } else if (item.kind === 'blades') {
        item.mesh.rotation.z -= dt * 1.15;
      } else if (item.kind === 'cloud') {
        item.ang += dt * item.speed;
        item.mesh.position.x = Math.cos(item.ang) * item.rad;
        item.mesh.position.z = Math.sin(item.ang) * item.rad;
      }
    }
    for (const p of pads) {
      const empty = !p.occupiedTower;
      p.marker.visible = empty;
      if (empty) {
        p.marker.position.y = 0.44 + Math.sin(t * 1.4 + p.index) * 0.08;
        p.marker.rotation.y += dt * 1.8;
      }

      if (p.index === selectedPadIndex) {
        p.ring.visible = true;
        p.ringMat.color.set('#facc15');
        p.ringMat.opacity = 0.95;
        p.ring.rotation.z += dt * 0.9;
        p.ring.scale.setScalar(1.08);
      } else if (p.index === hoveredPadIndex) {
        p.ring.visible = true;
        p.ringMat.color.set('#38bdf8');
        p.ringMat.opacity = 0.92;
        p.ring.rotation.z += dt * 1.1;
        p.ring.scale.setScalar(1.05);
      } else if (empty) {
        p.ring.visible = true;
        p.ringMat.color.set('#fef08a');
        p.ringMat.opacity = 0.42 + Math.sin(t + p.index) * 0.14;
        p.ring.rotation.z += dt * 0.25;
        p.ring.scale.setScalar(1.0);
      } else {
        p.ring.visible = false;
      }
    }
  }

  function dispose() {
    scene.remove(root);
  }

  return {
    root,
    sampler,
    pads,
    padMeshes,
    groundMesh: topSlab,
    setHoverPad,
    setSelectedPad,
    update,
    dispose
  };
}
