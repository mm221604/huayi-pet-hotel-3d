function makeRoadTexture(roadColor) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = roadColor;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillRect(123, 20, 10, 96);
  ctx.fillRect(123, 148, 10, 84);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.50)';
  ctx.fillRect(10, 0, 8, 256);
  ctx.fillRect(238, 0, 8, 256);
  return c;
}

function makeStartBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#1e293b' : '#fffdf8';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  return c;
}

function makeStartGridTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 160);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(14, 96);
  ctx.lineTo(14, 16);
  ctx.lineTo(114, 16);
  ctx.lineTo(114, 96);
  ctx.stroke();
  return c;
}

function makePawDecalTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.beginPath();
  ctx.ellipse(128, 160, 52, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [x, y, rx, ry] of [[68, 92, 20, 26], [108, 66, 20, 28], [148, 66, 20, 28], [188, 92, 20, 26]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function makeRainbowBoostTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#f43f5e');
  g.addColorStop(0.25, '#f59e0b');
  g.addColorStop(0.5, '#10b981');
  g.addColorStop(0.75, '#38bdf8');
  g.addColorStop(1, '#a855f7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  for (const cy of [70, 145, 215]) {
    ctx.beginPath();
    ctx.moveTo(44, cy + 36);
    ctx.lineTo(128, cy - 22);
    ctx.lineTo(212, cy + 36);
    ctx.stroke();
  }
  return c;
}

function makeChevronSignTexture(flipX = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);

  ctx.save();
  if (flipX) {
    ctx.translate(256, 0);
    ctx.scale(-1, 1);
  }
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const ox of [44, 108, 172]) {
    ctx.beginPath();
    ctx.moveTo(ox, 28);
    ctx.lineTo(ox + 34, 64);
    ctx.lineTo(ox, 100);
    ctx.stroke();
  }
  ctx.restore();
  return c;
}

function makeBalloonTexture(c1, c2) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(i * 32, 0, 32, 128);
  }
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 56, 256, 16);
  return c;
}

function buildRibbonMesh(THREE, samples, halfOffsetLeft, halfOffsetRight, yOffset, material, uvTiles = 32, alternateColors = null) {
  const n = samples.length;
  const positions = [];
  const uvs = [];
  const indices = [];
  const colors = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const pL = s.pos.clone().addScaledVector(s.right, halfOffsetLeft);
    const pR = s.pos.clone().addScaledVector(s.right, halfOffsetRight);
    positions.push(pL.x, s.pos.y + yOffset, pL.z, pR.x, s.pos.y + yOffset, pR.z);
    const v = (i / n) * uvTiles;
    uvs.push(0, v, 1, v);

    if (alternateColors) {
      const col = new THREE.Color(i % 2 === 0 ? alternateColors[0] : alternateColors[1]);
      colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
    }
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (alternateColors) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

function buildSkirtMesh(THREE, samples, latOffset, topYOffset, bottomY, material, alternateColors = null) {
  const n = samples.length;
  const positions = [];
  const indices = [];
  const colors = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const p = s.pos.clone().addScaledVector(s.right, latOffset);
    const topY = s.pos.y + topYOffset;
    const botY = typeof bottomY === 'function' ? bottomY(s) : bottomY;
    positions.push(p.x, topY, p.z, p.x, botY, p.z);
    if (alternateColors) {
      const col = new THREE.Color(i % 2 === 0 ? alternateColors[0] : alternateColors[1]);
      colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
    }
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (alternateColors) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function createSkyDome(THREE, trackDef) {
  let topCol = '#2563eb';
  let midCol = '#7dd3fc';
  let horCol = '#e0f2fe';
  if (trackDef.theme === 'sakura') {
    topCol = '#7dd3fc'; midCol = '#fbcfe8'; horCol = '#fff1f7';
  } else if (trackDef.theme === 'volcano') {
    topCol = '#431407'; midCol = '#ea580c'; horCol = '#fde047';
  } else if (trackDef.theme === 'ice') {
    topCol = '#1e3a8a'; midCol = '#38bdf8'; horCol = '#f0f9ff';
  }
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topCol) },
      uMid: { value: new THREE.Color(midCol) },
      uHor: { value: new THREE.Color(horCol) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.28, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(new THREE.SphereGeometry(850, 24, 16), mat);
}

export function buildTrack(THREE, scene, trackDef, assets, toon) {
  const group = new THREE.Group();
  scene.add(group);

  scene.background = new THREE.Color(trackDef.skyColor);
  scene.fog = new THREE.FogExp2(trackDef.skyColor, 0.00095);
  group.add(createSkyDome(THREE, trackDef));

  const hemi = new THREE.HemisphereLight('#fffdf6', '#d9e4b8', 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff8eb', 1.50);
  sun.position.set(60, 95, 55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -380;
  sun.shadow.camera.right = 380;
  sun.shadow.camera.top = 380;
  sun.shadow.camera.bottom = -380;
  sun.shadow.camera.far = 650;
  scene.add(sun);

  // 3D 平滑閉合賽道樣條曲線
  const ctrl = trackDef.controlPoints.map((p) =>
    p.length >= 3 ? new THREE.Vector3(p[0], p[1], p[2]) : new THREE.Vector3(p[0], 0, p[1])
  );
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'catmullrom', 0.5);
  const SAMPLE_COUNT = 480;
  const samples = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const pos = curve.getPointAt(t);
    pos.y = Math.max(0.12, pos.y);
    const tangent3 = curve.getTangentAt(t).normalize();
    const tangent = tangent3.clone().setY(0).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    samples.push({ t, pos, tangent, tangent3, right, slopePitch: 0 });
  }
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const sPrev = samples[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const sNext = samples[(i + 1) % SAMPLE_COUNT];
    const horiz = Math.hypot(sNext.pos.x - sPrev.pos.x, sNext.pos.z - sPrev.pos.z) || 1;
    samples[i].slopePitch = Math.asin(THREE.MathUtils.clamp((sNext.pos.y - sPrev.pos.y) / horiz, -0.65, 0.65));
  }

  const halfW = trackDef.roadWidth * 0.5;

  // 草地、海濱、熔岩或冰原背景地面
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600),
    toon.makeToonMat({ color: trackDef.groundColor })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.08;
  lawn.receiveShadow = true;
  group.add(lawn);

  if (trackDef.theme === 'sakura') {
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 1600),
      toon.makeToonMat({ color: '#fde68a' })
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(220, -0.06, 0);
    sand.receiveShadow = true;
    group.add(sand);

    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 1600),
      toon.makeToonMat({ color: '#38bdf8' })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(380, -0.04, 0);
    group.add(sea);
  } else if (trackDef.theme === 'volcano') {
    const lavaLake = new THREE.Mesh(
      new THREE.CircleGeometry(210, 32),
      toon.makeToonMat({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.72 })
    );
    lavaLake.rotation.x = -Math.PI / 2;
    lavaLake.position.set(175, -0.05, 10);
    group.add(lavaLake);
  } else if (trackDef.theme === 'ice') {
    const iceLake = new THREE.Mesh(
      new THREE.CircleGeometry(220, 32),
      toon.makeToonMat({ color: '#7dd3fc' })
    );
    iceLake.rotation.x = -Math.PI / 2;
    iceLake.position.set(-195, -0.05, 10);
    group.add(iceLake);
  }

  // 周邊遠景山丘／火山錐／冰山群
  const hillColorA = trackDef.theme === 'volcano' ? '#292524' : trackDef.theme === 'ice' ? '#bae6fd' : trackDef.theme === 'sakura' ? '#86efac' : '#74d66d';
  const hillColorB = trackDef.theme === 'volcano' ? '#44403c' : trackDef.theme === 'ice' ? '#7dd3fc' : trackDef.theme === 'sakura' ? '#a7f3d0' : '#5ac458';
  const hillMatA = toon.makeToonMat({ color: hillColorA });
  const hillMatB = toon.makeToonMat({ color: hillColorB });
  const glowRimMat = trackDef.theme === 'volcano'
    ? toon.makeToonMat({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 0.8 })
    : null;
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const rad = 440 + (i % 3) * 45;
    const hx = Math.cos(ang) * rad;
    const hz = Math.sin(ang) * rad;
    if (trackDef.theme === 'sakura' && hx > 130) continue;

    if (trackDef.theme === 'volcano') {
      const h = 58 + (i % 3) * 20;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(46 + (i % 4) * 10, h, 8), i % 2 === 0 ? hillMatA : hillMatB);
      peak.position.set(hx, h * 0.5 - 2, hz);
      group.add(peak);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(8, 12, 6, 8), glowRimMat);
      rim.position.set(hx, h - 4, hz);
      group.add(rim);
    } else if (trackDef.theme === 'ice') {
      const h = 64 + (i % 4) * 18;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(38 + (i % 3) * 10, h, 6), i % 2 === 0 ? hillMatA : hillMatB);
      spire.position.set(hx, h * 0.5 - 2, hz);
      group.add(spire);
    } else {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), i % 2 === 0 ? hillMatA : hillMatB);
      hill.scale.set(58 + (i % 4) * 14, 22 + (i % 3) * 9, 58 + ((i + 1) % 4) * 12);
      hill.position.set(hx, -2.0, hz);
      hill.receiveShadow = true;
      group.add(hill);
    }
  }

  // 主柏油賽道緞帶
  const roadTex = new THREE.CanvasTexture(makeRoadTexture(trackDef.roadColor));
  roadTex.colorSpace = THREE.SRGBColorSpace;
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  const roadMesh = buildRibbonMesh(
    THREE,
    samples,
    -halfW,
    halfW,
    0.03,
    toon.makeToonMat({ map: roadTex, side: THREE.DoubleSide }),
    72
  );
  group.add(roadMesh);

  // 高架斜坡與橋墩裙牆（立體道路下方包覆不懸空）
  const skirtMat = toon.makeToonMat({ color: '#94a3b8', side: THREE.DoubleSide });
  group.add(buildSkirtMesh(THREE, samples, -halfW - 1.35, 0.04, -0.2, skirtMat));
  group.add(buildSkirtMesh(THREE, samples, halfW + 1.35, 0.04, -0.2, skirtMat));

  const pillarMat = toon.makeToonMat({ color: '#e2e8f0' });
  for (let i = 0; i < SAMPLE_COUNT; i += 14) {
    const s = samples[i];
    if (s.pos.y < 1.5) continue;
    for (const side of [-1, 1]) {
      const px = s.pos.x + s.right.x * side * (halfW * 0.72);
      const pz = s.pos.z + s.right.z * side * (halfW * 0.72);
      const h = s.pos.y + 0.2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, h, 10), pillarMat);
      col.position.set(px, h * 0.5 - 0.2, pz);
      col.castShadow = true;
      group.add(col);
    }
  }

  // 左右路緣石與主題雙色安全護欄＋立柱
  const curbPalette =
    trackDef.theme === 'ice' ? ['#0284c7', '#ffffff']
      : trackDef.theme === 'volcano' ? ['#f97316', '#1e293b']
        : ['#ef4444', '#fffdf8'];
  const curbMat = toon.makeToonMat({ vertexColors: true, side: THREE.DoubleSide });
  group.add(buildRibbonMesh(THREE, samples, -halfW - 1.35, -halfW, 0.045, curbMat, 1, curbPalette));
  group.add(buildRibbonMesh(THREE, samples, halfW, halfW + 1.35, 0.045, curbMat, 1, curbPalette));

  const railPalette =
    trackDef.theme === 'sakura' ? ['#f43f5e', '#fffdf8']
      : trackDef.theme === 'volcano' ? ['#f97316', '#1e293b']
        : trackDef.theme === 'ice' ? ['#0284c7', '#ffffff']
          : ['#f97316', '#fffdf8'];
  const railMat = toon.makeToonMat({ vertexColors: true, side: THREE.DoubleSide });
  const railDist = halfW + 2.85;
  group.add(buildSkirtMesh(THREE, samples, -railDist, 0.92, (s) => s.pos.y + 0.12, railMat, railPalette));
  group.add(buildSkirtMesh(THREE, samples, railDist, 0.92, (s) => s.pos.y + 0.12, railMat, railPalette));
  const postMat = toon.makeToonMat({ color: '#475569' });
  for (let i = 0; i < SAMPLE_COUNT; i += 10) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      const px = s.pos.x + s.right.x * side * (railDist + 0.14);
      const pz = s.pos.z + s.right.z * side * (railDist + 0.14);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.05, 8), postMat);
      post.position.set(px, s.pos.y + 0.5, pz);
      group.add(post);
    }
  }

  // 起終點黑白方格線、起跑排位格、大肉球貼花與骨頭拱門
  const startS = samples[0];
  const startYaw = Math.atan2(-startS.tangent.x, -startS.tangent.z);
  const checkerTex = new THREE.CanvasTexture(makeStartBannerTexture());
  checkerTex.colorSpace = THREE.SRGBColorSpace;
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(trackDef.roadWidth, 3.2),
    new THREE.MeshBasicMaterial({ map: checkerTex })
  );
  startLine.rotation.order = 'YXZ';
  startLine.rotation.y = startYaw;
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(startS.pos.x, startS.pos.y + 0.055, startS.pos.z);
  group.add(startLine);

  const gridTex = new THREE.CanvasTexture(makeStartGridTexture());
  gridTex.colorSpace = THREE.SRGBColorSpace;
  const gridMat = new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const row = Math.floor(i / 2);
    const lat = i % 2 === 0 ? -4.2 : 4.2;
    const backDist = 5.0 + row * 4.8;
    const gx = startS.pos.x - startS.tangent.x * backDist + startS.right.x * lat;
    const gz = startS.pos.z - startS.tangent.z * backDist + startS.right.z * lat;
    const box = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), gridMat);
    box.rotation.order = 'YXZ';
    box.rotation.y = startYaw;
    box.rotation.x = -Math.PI / 2;
    box.position.set(gx, startS.pos.y + 0.055, gz);
    group.add(box);
  }

  // 路面肉球印記裝飾
  const pawTex = new THREE.CanvasTexture(makePawDecalTexture());
  pawTex.colorSpace = THREE.SRGBColorSpace;
  const pawS = samples[9];
  const pawDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(9.0, 9.0),
    new THREE.MeshBasicMaterial({ map: pawTex, transparent: true, depthWrite: false })
  );
  pawDecal.rotation.order = 'YXZ';
  pawDecal.rotation.y = Math.atan2(-pawS.tangent.x, -pawS.tangent.z);
  pawDecal.rotation.x = -Math.PI / 2;
  pawDecal.position.set(pawS.pos.x, pawS.pos.y + 0.05, pawS.pos.z);
  group.add(pawDecal);

  const arch = assets ? assets.clone('start_arch') : null;
  if (arch) {
    arch.position.set(startS.pos.x, startS.pos.y, startS.pos.z);
    arch.rotation.y = startYaw;
    arch.scale.set(trackDef.roadWidth / 16, 1.15, 1.15);
    group.add(arch);
  }

  // 起終點兩側觀眾看台＋歡呼應援觀眾
  const spectators = [];
  const standBaseMat = toon.makeToonMat({ color: '#f8fafc' });
  const standStepMat = toon.makeToonMat({ color: '#cbd5e1' });
  const canopyColor =
    trackDef.theme === 'sakura' ? '#ec4899'
      : trackDef.theme === 'volcano' ? '#ea580c'
        : trackDef.theme === 'ice' ? '#0284c7'
          : '#ef4444';
  const canopyMat = toon.makeToonMat({ color: canopyColor });
  const shirtColors = ['#f43f5e', '#38bdf8', '#fbbf24', '#10b981', '#a855f7'];
  for (const side of [-1, 1]) {
    const standCenter = samples[2];
    const sg = new THREE.Group();
    const standDist = halfW + 8.5;
    sg.position.set(
      standCenter.pos.x + standCenter.right.x * side * standDist,
      standCenter.pos.y,
      standCenter.pos.z + standCenter.right.z * side * standDist
    );
    sg.rotation.y = startYaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2);

    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 4.4), standBaseMat);
    base.position.set(0, 0.7, 0);
    sg.add(base);
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 2.8), standStepMat);
    tier2.position.set(0, 2.0, -0.7);
    sg.add(tier2);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.45, 5.0), canopyMat);
    roof.position.set(0, 5.1, -0.4);
    roof.rotation.x = 0.14;
    sg.add(roof);

    for (let k = 0; k < 8; k++) {
      const sp = new THREE.Group();
      const sColor = shirtColors[(k + (side > 0 ? 2 : 0)) % shirtColors.length];
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.8, 8),
        toon.makeToonMat({ color: sColor })
      );
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 6),
        toon.makeToonMat({ color: '#fde68a' })
      );
      head.position.y = 0.62;
      sp.add(body, head);
      const bx = -6.2 + k * 1.75;
      const by = k % 2 === 0 ? 1.8 : 3.05;
      const bz = k % 2 === 0 ? 0.9 : -0.6;
      sp.position.set(bx, by, bz);
      sg.add(sp);
      spectators.push({ mesh: sp, baseY: by, phase: k * 0.9 + side });
    }
    group.add(sg);
  }

  // 彎道連續閃爍導向箭頭看板 (>>>)
  const chevronSigns = [];
  let lastSignIdx = -24;
  const signFrameMat = toon.makeToonMat({ color: '#1e293b' });
  const signTexRight = new THREE.CanvasTexture(makeChevronSignTexture(false));
  const signTexLeft = new THREE.CanvasTexture(makeChevronSignTexture(true));
  signTexRight.colorSpace = THREE.SRGBColorSpace;
  signTexLeft.colorSpace = THREE.SRGBColorSpace;
  for (let i = 18; i < SAMPLE_COUNT - 18; i++) {
    if (i - lastSignIdx < 24) continue;
    const s = samples[i];
    const sNext = samples[(i + 9) % SAMPLE_COUNT];
    const turnDot = sNext.tangent.dot(s.right);
    if (Math.abs(turnDot) < 0.22) continue;

    lastSignIdx = i;
    const outsideSide = turnDot > 0 ? -1 : 1;
    const signGroup = new THREE.Group();
    const outDist = halfW + 3.5;
    signGroup.position.set(
      s.pos.x + s.right.x * outsideSide * outDist,
      s.pos.y,
      s.pos.z + s.right.z * outsideSide * outDist
    );
    signGroup.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8), postMat);
    poleL.position.set(-1.3, 1.8, 0);
    const poleR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8), postMat);
    poleR.position.set(1.3, 1.8, 0);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.9, 0.25), signFrameMat);
    board.position.set(0, 3.2, 0);

    const faceMat = new THREE.MeshBasicMaterial({
      map: turnDot > 0 ? signTexRight : signTexLeft,
      color: new THREE.Color(0xffffff)
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.7), faceMat);
    face.position.set(0, 3.2, 0.15);
    signGroup.add(poleL, poleR, board, face);
    group.add(signGroup);
    chevronSigns.push({ mat: faceMat, phase: chevronSigns.length * 0.8 });
  }

  // 彩虹加速板（貼合坡度傾斜）
  const boostPads = [];
  const boostTex = new THREE.CanvasTexture(makeRainbowBoostTexture());
  boostTex.colorSpace = THREE.SRGBColorSpace;
  for (const bt of trackDef.boostTs) {
    const idx = Math.floor(bt * SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[idx];
    const padHolder = new THREE.Group();
    padHolder.position.set(s.pos.x, s.pos.y + 0.06, s.pos.z);
    padHolder.rotation.order = 'YXZ';
    padHolder.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    padHolder.rotation.x = s.slopePitch;
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 7.2),
      new THREE.MeshBasicMaterial({ map: boostTex })
    );
    pad.rotation.x = -Math.PI / 2;
    padHolder.add(pad);
    group.add(padHolder);
    boostPads.push({ x: s.pos.x, y: s.pos.y, z: s.pos.z, radius: 4.4 });
  }

  // 飛躍木跳台
  const ramps = [];
  const rampMat = toon.makeToonMat({ color: '#f59e0b' });
  const rampTrimMat = toon.makeToonMat({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.4 });
  for (const rt of trackDef.rampTs) {
    const idx = Math.floor(rt * SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[idx];
    const rg = new THREE.Group();
    rg.position.set(s.pos.x, s.pos.y, s.pos.z);
    rg.rotation.order = 'YXZ';
    rg.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    rg.rotation.x = s.slopePitch;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.35, 9.5), rampMat);
    deck.position.set(0, 0.72, 0);
    deck.rotation.x = -0.19;
    rg.add(deck);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.25, 0.6), rampTrimMat);
    lip.position.set(0, 1.48, -4.5);
    rg.add(lip);
    group.add(rg);
    ramps.push({ x: s.pos.x, y: s.pos.y, z: s.pos.z, radius: 5.4, t: rt });
  }

  // 道路金幣（沿 3D 曲線擺放）
  const coins = [];
  for (let i = 0; i < 36; i++) {
    const t = ((i / 36) + 0.03) % 1;
    const idx = Math.floor(t * SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[idx];
    const lat = (i % 3 - 1) * 4.8;
    const cx = s.pos.x + s.right.x * lat;
    const cz = s.pos.z + s.right.z * lat;
    const coinMesh = assets ? assets.clone('coin_paw') : null;
    if (coinMesh) {
      const baseY = s.pos.y + 0.45;
      coinMesh.position.set(cx, baseY, cz);
      coinMesh.scale.setScalar(1.2);
      group.add(coinMesh);
      coins.push({ mesh: coinMesh, x: cx, baseY, z: cz, active: true, timer: 0 });
    }
  }

  // 🐾 肉球道具箱
  const itemBoxes = [];
  for (const it of trackDef.itemRowTs) {
    const idx = Math.floor(it * SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[idx];
    for (const lat of [-5.8, 0, 5.8]) {
      const bx = s.pos.x + s.right.x * lat;
      const bz = s.pos.z + s.right.z * lat;
      const boxMesh = assets ? assets.clone('item_box') : null;
      if (boxMesh) {
        const baseY = s.pos.y + 0.65;
        boxMesh.position.set(bx, baseY, bz);
        group.add(boxMesh);
        itemBoxes.push({ mesh: boxMesh, x: bx, baseY, z: bz, active: true, timer: 0 });
      }
    }
  }

  // 路面挑戰障礙物（火山落石／極地冰錐）
  const obstacles = [];
  if (trackDef.obstacles && trackDef.obstacles.length) {
    const rockMat = toon.makeToonMat({ color: '#334155' });
    const lavaRingMat = toon.makeToonMat({ color: '#fb923c', emissive: '#ea580c', emissiveIntensity: 0.75 });
    const iceMat = toon.makeToonMat({ color: '#e0f2fe', emissive: '#38bdf8', emissiveIntensity: 0.25 });
    for (const ob of trackDef.obstacles) {
      const idx = Math.floor(ob.t * SAMPLE_COUNT) % SAMPLE_COUNT;
      const s = samples[idx];
      const ox = s.pos.x + s.right.x * ob.lat;
      const oz = s.pos.z + s.right.z * ob.lat;
      const og = new THREE.Group();
      og.position.set(ox, s.pos.y, oz);
      if (trackDef.theme === 'ice') {
        const mainCone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.2, 6), iceMat);
        mainCone.position.y = 1.6;
        mainCone.castShadow = true;
        const sideCone = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.0, 5), iceMat);
        sideCone.position.set(0.75, 0.9, 0.25);
        sideCone.rotation.z = -0.35;
        og.add(mainCone, sideCone);
      } else {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), rockMat);
        rock.position.y = 1.25;
        rock.castShadow = true;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.18, 6, 14), lavaRingMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.22;
        og.add(rock, ring);
      }
      group.add(og);
      obstacles.push({ x: ox, y: s.pos.y, z: oz, lat: ob.lat, radius: 2.0, mesh: og });
    }
  }

  // 路旁主題造景（公園／櫻花樹、黑曜石岩柱、極地冰晶柱）
  const treeKey = trackDef.theme === 'sakura' ? 'tree_sakura' : 'tree_park';
  const minClear = halfW + 10.5;
  const rockSpireMat = trackDef.theme === 'volcano' ? toon.makeToonMat({ color: '#1c1917' }) : null;
  const rockGlowMat = trackDef.theme === 'volcano' ? toon.makeToonMat({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.7 }) : null;
  const iceSpireMat = trackDef.theme === 'ice' ? toon.makeToonMat({ color: '#bae6fd' }) : null;

  for (let i = 0; i < SAMPLE_COUNT; i += 12) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      const distOut = halfW + 13.5 + (i % 3) * 6.0;
      const tx = s.pos.x + s.right.x * side * distOut;
      const tz = s.pos.z + s.right.z * side * distOut;
      if (trackDef.theme === 'sakura' && tx > 46) continue;

      let safe = true;
      for (let j = 0; j < SAMPLE_COUNT; j += 3) {
        const d = Math.hypot(tx - samples[j].pos.x, tz - samples[j].pos.z);
        if (d < minClear) { safe = false; break; }
      }
      if (!safe) continue;

      if (trackDef.theme === 'volcano') {
        const sp = new THREE.Group();
        const h = 4.5 + (i % 4) * 1.6;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(1.7, h, 6), rockSpireMat);
        spire.position.y = h * 0.5;
        const baseGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.6, 7), rockGlowMat);
        baseGlow.position.y = 0.25;
        sp.add(spire, baseGlow);
        sp.position.set(tx, -0.05, tz);
        group.add(sp);
      } else if (trackDef.theme === 'ice') {
        const h = 5.0 + (i % 4) * 1.8;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(1.8, h, 6), iceSpireMat);
        spire.position.set(tx, h * 0.5 - 0.05, tz);
        group.add(spire);
      } else {
        const tree = assets ? assets.clone(treeKey) : null;
        if (tree) {
          tree.position.set(tx, -0.05, tz);
          tree.scale.setScalar(1.1 + (i % 4) * 0.14);
          tree.rotation.y = (i * 0.7 + side) % (Math.PI * 2);
          group.add(tree);
        }
      }
    }
  }

  // 天空熱氣球造景
  const balloons = [];
  const balloonColors = [
    ['#f43f5e', '#fffdf8'],
    ['#38bdf8', '#fde047']
  ];
  for (let i = 0; i < 2; i++) {
    const bg = new THREE.Group();
    const bTex = new THREE.CanvasTexture(makeBalloonTexture(balloonColors[i][0], balloonColors[i][1]));
    bTex.colorSpace = THREE.SRGBColorSpace;
    const env = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 16, 12),
      toon.makeToonMat({ map: bTex })
    );
    env.scale.set(1, 1.22, 1);
    env.position.y = 5.5;
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.5, 2.1),
      toon.makeToonMat({ color: '#b45309' })
    );
    basket.position.y = -2.2;
    bg.add(env, basket);
    const ang = i * Math.PI + 0.7;
    const rad = 240 + i * 48;
    const baseY = 48 + i * 10;
    bg.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
    group.add(bg);
    balloons.push({ mesh: bg, ang, rad, baseY, speed: 0.03 + i * 0.01 });
  }

  // 天空飄浮動森卡通白雲
  const clouds = [];
  const cloudMat = toon.makeToonMat({ color: trackDef.theme === 'volcano' ? '#fed7aa' : '#fffdf8' });
  for (let i = 0; i < 10; i++) {
    const cg = new THREE.Group();
    const ang = (i / 10) * Math.PI * 2;
    const rad = 300 + (i % 3) * 40;
    cg.position.set(Math.cos(ang) * rad, 52 + (i % 4) * 8, Math.sin(ang) * rad);
    for (const [ox, oy, r] of [[-4, -0.5, 4.2], [0, 1.2, 5.8], [4.5, -0.4, 3.8]]) {
      const sph = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      sph.position.set(ox, oy, 0);
      cg.add(sph);
    }
    group.add(cg);
    clouds.push({ mesh: cg, ang, rad, y: cg.position.y, speed: 0.015 + (i % 3) * 0.005 });
  }

  // 主題天氣粒子（櫻花花瓣／火山火星／極地雪花）
  let weather = null;
  let weatherMode = null;
  if (trackDef.theme === 'sakura' || trackDef.theme === 'volcano' || trackDef.theme === 'ice') {
    weatherMode = trackDef.theme;
    const count = trackDef.theme === 'ice' ? 220 : 180;
    const posArr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      posArr[i * 3] = (Math.random() - 0.5) * 680;
      posArr[i * 3 + 1] = Math.random() * 26 + 1;
      posArr[i * 3 + 2] = (Math.random() - 0.5) * 680;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const pCol = trackDef.theme === 'volcano' ? '#fb923c' : trackDef.theme === 'ice' ? '#ffffff' : '#f9a8d4';
    const pSize = trackDef.theme === 'volcano' ? 0.78 : 0.72;
    weather = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: pCol, size: pSize, transparent: true, opacity: 0.9 })
    );
    group.add(weather);
  }

  const projectToTrack = (x, z, hintIdx = -1) => {
    let bestIdx = 0;
    let bestDSq = Infinity;
    if (hintIdx >= 0) {
      for (let off = -34; off <= 34; off++) {
        const idx = (hintIdx + off + SAMPLE_COUNT) % SAMPLE_COUNT;
        const dx = x - samples[idx].pos.x;
        const dz = z - samples[idx].pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDSq) { bestDSq = dSq; bestIdx = idx; }
      }
    }
    if (bestDSq > 900 || hintIdx < 0) {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const dx = x - samples[i].pos.x;
        const dz = z - samples[i].pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDSq) { bestDSq = dSq; bestIdx = i; }
      }
    }
    const s = samples[bestIdx];
    const sNext = samples[(bestIdx + 1) % SAMPLE_COUNT];
    const relX = x - s.pos.x;
    const relZ = z - s.pos.z;
    const signedOffset = relX * s.right.x + relZ * s.right.z;
    const alongDot = relX * s.tangent.x + relZ * s.tangent.z;
    const segLen = Math.hypot(sNext.pos.x - s.pos.x, sNext.pos.z - s.pos.z) || 1;
    const frac = THREE.MathUtils.clamp(alongDot / segLen, 0, 1);
    const groundY = s.pos.y + (sNext.pos.y - s.pos.y) * frac;
    const slopePitch = s.slopePitch + (sNext.slopePitch - s.slopePitch) * frac;
    return {
      idx: bestIdx,
      progress: s.t,
      signedOffset,
      groundY,
      slopePitch,
      center: s.pos,
      tangent: s.tangent,
      right: s.right,
      onRoad: Math.abs(signedOffset) <= halfW + 1.0,
      maxBound: halfW + 1.75
    };
  };

  const update = (dt) => {
    const t = performance.now() * 0.0025;
    for (const c of coins) {
      if (!c.active) {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.active = true;
          c.mesh.visible = true;
        }
      } else {
        c.mesh.rotation.y = t + c.x;
        c.mesh.position.y = c.baseY + Math.sin(t * 1.4 + c.z) * 0.12;
      }
    }

    for (const b of itemBoxes) {
      if (!b.active) {
        b.timer -= dt;
        if (b.timer <= 0) {
          b.active = true;
          b.mesh.visible = true;
        }
      } else {
        b.mesh.rotation.y = t * 0.9 + b.x;
        b.mesh.position.y = b.baseY + Math.sin(t * 1.6 + b.z) * 0.15;
      }
    }

    for (const sp of spectators) {
      sp.mesh.position.y = sp.baseY + Math.abs(Math.sin(t * 2.6 + sp.phase)) * 0.35;
    }

    for (const sg of chevronSigns) {
      const pulse = Math.sin(t * 3.8 + sg.phase) > 0 ? 1.0 : 0.45;
      sg.mat.color.setRGB(pulse, pulse, pulse * 0.92);
    }

    for (const bl of balloons) {
      bl.ang += bl.speed * dt;
      bl.mesh.position.set(
        Math.cos(bl.ang) * bl.rad,
        bl.baseY + Math.sin(t * 0.9 + bl.ang) * 2.2,
        Math.sin(bl.ang) * bl.rad
      );
    }

    for (const cl of clouds) {
      cl.ang += cl.speed * dt;
      cl.mesh.position.set(Math.cos(cl.ang) * cl.rad, cl.y, Math.sin(cl.ang) * cl.rad);
      cl.mesh.lookAt(0, cl.y, 0);
    }

    if (weather) {
      const arr = weather.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        if (weatherMode === 'volcano') {
          arr[i] += 1.2 * dt;
          arr[i + 1] += 3.2 * dt;
          if (arr[i + 1] > 28) {
            arr[i + 1] = 0.4;
            arr[i] = (Math.random() - 0.5) * 680;
          }
        } else {
          arr[i] += (weatherMode === 'ice' ? 1.5 : 2.2) * dt;
          arr[i + 1] -= (weatherMode === 'ice' ? 2.4 : 2.8) * dt;
          if (arr[i + 1] < 0.2) {
            arr[i + 1] = 26;
            arr[i] = (Math.random() - 0.5) * 680;
          }
        }
      }
      weather.geometry.attributes.position.needsUpdate = true;
    }
  };

  const dispose = () => {
    scene.remove(group);
    scene.remove(hemi);
    scene.remove(sun);
  };

  return {
    trackDef,
    samples,
    boostPads,
    ramps,
    obstacles,
    coins,
    itemBoxes,
    projectToTrack,
    update,
    dispose
  };
}
