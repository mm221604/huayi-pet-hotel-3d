import { COURT } from './config.js';

const texLoaderCache = {};
function loadCrowdTexture(THREE, url) {
  if (!texLoaderCache[url]) {
    const t = new THREE.TextureLoader().load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(5, 1);
    texLoaderCache[url] = t;
  }
  return texLoaderCache[url];
}

function makeCourtTexture(arena) {
  const W = 1024;
  const H = 2048;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const padM = 0.78;
  const totalWM = COURT.DOUBLES_W + padM * 2;
  const totalLM = COURT.LENGTH + padM * 2;

  ctx.fillStyle = arena.matSurround;
  ctx.fillRect(0, 0, W, H);

  if (arena.woodCourt) {
    const plankW = 16;
    for (let x = 0; x < W; x += plankW) {
      const shade = ((x / plankW) % 4 - 1.5) * 6;
      ctx.fillStyle = `rgb(${176 + shade}, ${124 + shade}, ${68 + shade})`;
      ctx.fillRect(x, 0, plankW - 1, H);
    }
    ctx.strokeStyle = 'rgba(65, 36, 14, 0.16)';
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 6500; i++) {
      const gx = Math.random() * W;
      const gy = Math.random() * H;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  const toPxX = (xm) => ((xm + totalWM * 0.5) / totalWM) * W;
  const toPxY = (zm) => ((zm + totalLM * 0.5) / totalLM) * H;

  const xMin = toPxX(-COURT.HALF_DOUBLES_W);
  const xMax = toPxX(COURT.HALF_DOUBLES_W);
  const yMin = toPxY(-COURT.HALF_L);
  const yMax = toPxY(COURT.HALF_L);
  if (!arena.woodCourt) {
    ctx.fillStyle = arena.matColor;
    ctx.fillRect(xMin, yMin, xMax - xMin, yMax - yMin);
  }

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.font = '800 38px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HUAYI OPEN', W * 0.5, toPxY(-4.0));
  ctx.fillText('PRO TOUR', W * 0.5, toPxY(4.2));
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = Math.max(4, (0.044 / totalWM) * W);
  const line = (x1m, z1m, x2m, z2m) => {
    ctx.beginPath();
    ctx.moveTo(toPxX(x1m), toPxY(z1m));
    ctx.lineTo(toPxX(x2m), toPxY(z2m));
    ctx.stroke();
  };

  line(-COURT.HALF_DOUBLES_W, -COURT.HALF_L, COURT.HALF_DOUBLES_W, -COURT.HALF_L);
  line(-COURT.HALF_DOUBLES_W, COURT.HALF_L, COURT.HALF_DOUBLES_W, COURT.HALF_L);
  line(-COURT.HALF_DOUBLES_W, -COURT.HALF_L, -COURT.HALF_DOUBLES_W, COURT.HALF_L);
  line(COURT.HALF_DOUBLES_W, -COURT.HALF_L, COURT.HALF_DOUBLES_W, COURT.HALF_L);
  line(-COURT.HALF_SINGLES_W, -COURT.HALF_L, -COURT.HALF_SINGLES_W, COURT.HALF_L);
  line(COURT.HALF_SINGLES_W, -COURT.HALF_L, COURT.HALF_SINGLES_W, COURT.HALF_L);
  line(-COURT.HALF_DOUBLES_W, -COURT.SERVICE_LINE, COURT.HALF_DOUBLES_W, -COURT.SERVICE_LINE);
  line(-COURT.HALF_DOUBLES_W, COURT.SERVICE_LINE, COURT.HALF_DOUBLES_W, COURT.SERVICE_LINE);
  line(-COURT.HALF_DOUBLES_W, -COURT.DOUBLES_BACK, COURT.HALF_DOUBLES_W, -COURT.DOUBLES_BACK);
  line(-COURT.HALF_DOUBLES_W, COURT.DOUBLES_BACK, COURT.HALF_DOUBLES_W, COURT.DOUBLES_BACK);
  line(0, -COURT.HALF_L, 0, -COURT.SERVICE_LINE);
  line(0, COURT.SERVICE_LINE, 0, COURT.HALF_L);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.setLineDash([12, 12]);
  line(-COURT.HALF_DOUBLES_W, 0, COURT.HALF_DOUBLES_W, 0);
  ctx.restore();

  return { canvas: c, totalWM, totalLM };
}

function makeWoodSurroundTexture(woodColor) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = woodColor;
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 24) {
    ctx.fillStyle = (x / 24) % 3 === 0 ? 'rgba(255,255,255,0.035)' : (x / 24) % 3 === 1 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.015)';
    ctx.fillRect(x, 0, 23, 512);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(x + 23, 0, 1, 512);
  }
  for (let y = 0; y < 512; y += 96) {
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, y, 512, 1);
  }
  return c;
}

function makeNetMeshTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(22, 24, 30, 0.78)';
  ctx.lineWidth = 2.0;
  const step = 16;
  for (let x = -128; x < 384; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 128, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 128, 0);
    ctx.stroke();
  }
  return c;
}

function makeBannerTexture(text, accent) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  const bgGrad = ctx.createLinearGradient(0, 0, 1024, 0);
  bgGrad.addColorStop(0, '#090e1a');
  bgGrad.addColorStop(0.5, '#11192e');
  bgGrad.addColorStop(1, '#090e1a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 128);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 1024, 8);
  ctx.fillRect(0, 120, 1024, 8);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 65, 920);
  return c;
}

function makeVolumetricBeamMaterial(THREE, colorHex, opacity = 0.08) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity }
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float edge = pow(abs(dot(n, v)), 2.0);
        float fadeVert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float a = edge * fadeVert * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `
  });
}

export function buildStadium(THREE, scene, arena) {
  const group = new THREE.Group();
  scene.add(group);

  scene.background = new THREE.Color(arena.bgColor);
  scene.fog = new THREE.FogExp2(arena.fogColor, arena.nightMode ? 0.014 : 0.010);

  // 寫實體育館主聚光燈與輪廓光影
  const hemi = new THREE.HemisphereLight('#f8fafc', '#0f172a', arena.ambientIntensity * 0.85);
  scene.add(hemi);

  const mainLightA = new THREE.DirectionalLight(arena.spotColor, arena.spotIntensity * 0.85);
  mainLightA.position.set(5.5, 16, 8);
  mainLightA.castShadow = true;
  mainLightA.shadow.mapSize.set(2048, 2048);
  mainLightA.shadow.camera.left = -11;
  mainLightA.shadow.camera.right = 11;
  mainLightA.shadow.camera.top = 11;
  mainLightA.shadow.camera.bottom = -11;
  mainLightA.shadow.camera.far = 36;
  mainLightA.shadow.bias = -0.0004;
  scene.add(mainLightA);

  const rimLight = new THREE.DirectionalLight('#cbd5e1', arena.nightMode ? 1.35 : 0.9);
  rimLight.position.set(-6, 10, -11);
  scene.add(rimLight);

  // 高光澤實木環場地板
  const woodTex = new THREE.CanvasTexture(makeWoodSurroundTexture(arena.floorWood));
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.repeat.set(7, 10);
  const gymFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 44),
    new THREE.MeshPhysicalMaterial({
      map: woodTex,
      roughness: arena.woodCourt ? 0.24 : 0.28,
      metalness: 0.04,
      clearcoat: 0.42,
      clearcoatRoughness: 0.20
    })
  );
  gymFloor.rotation.x = -Math.PI / 2;
  gymFloor.position.y = -0.008;
  gymFloor.receiveShadow = true;
  group.add(gymFloor);

  // 標準羽球場 PBR 霧面地膠
  const { canvas: courtCanvas, totalWM, totalLM } = makeCourtTexture(arena);
  const courtTex = new THREE.CanvasTexture(courtCanvas);
  courtTex.colorSpace = THREE.SRGBColorSpace;
  courtTex.anisotropy = 8;
  const courtMat = new THREE.MeshPhysicalMaterial({
    map: courtTex,
    roughness: arena.woodCourt ? 0.28 : 0.56,
    metalness: 0.03,
    clearcoat: arena.woodCourt ? 0.35 : 0.14,
    clearcoatRoughness: 0.36
  });
  const courtMesh = new THREE.Mesh(new THREE.PlaneGeometry(totalWM, totalLM), courtMat);
  courtMesh.rotation.x = -Math.PI / 2;
  courtMesh.position.y = 0.002;
  courtMesh.receiveShadow = true;
  group.add(courtMesh);

  // 網柱 (1.55m) 與自然微垂羽球網
  const postMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.22 });
  const baseWeightMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.45, roughness: 0.45 });
  for (const sx of [-1, 1]) {
    const px = sx * (COURT.HALF_DOUBLES_W + 0.06);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, COURT.POST_H, 16), postMat);
    post.position.set(px, COURT.POST_H * 0.5, 0);
    post.castShadow = true;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.38), baseWeightMat);
    base.position.set(px + sx * 0.08, 0.04, 0);
    base.castShadow = true;
    group.add(post, base);
  }

  const netTex = new THREE.CanvasTexture(makeNetMeshTexture());
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping;
  netTex.repeat.set(24, 3);
  const netMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT.DOUBLES_W, 0.76),
    new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.8
    })
  );
  netMesh.position.set(0, COURT.NET_H - 0.38, 0);
  group.add(netMesh);

  const tapeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
  const tapeSegs = 12;
  const segW = (COURT.DOUBLES_W + 0.08) / tapeSegs;
  for (let i = 0; i < tapeSegs; i++) {
    const u0 = -1 + (i / tapeSegs) * 2;
    const u1 = -1 + ((i + 1) / tapeSegs) * 2;
    const um = (u0 + u1) * 0.5;
    const ym = COURT.NET_H + (COURT.POST_H - COURT.NET_H) * (um * um);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(segW + 0.005, 0.052, 0.016), tapeMat);
    seg.position.set(um * (COURT.HALF_DOUBLES_W + 0.04), ym, 0);
    seg.castShadow = true;
    group.add(seg);
  }

  // 主審高腳裁判椅（簡潔專業金屬機構）
  const chairGroup = new THREE.Group();
  const metalFrame = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8, roughness: 0.25 });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.6 });
  for (const [lx, lz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 1.85, 8), metalFrame);
    leg.position.set(lx, 0.925, lz);
    leg.castShadow = true;
    chairGroup.add(leg);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.07, 0.54), seatMat);
  seat.position.set(0, 1.85, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.48, 0.06), seatMat);
  back.position.set(0, 2.09, 0.24);
  chairGroup.add(seat, back);
  chairGroup.position.set(-COURT.HALF_DOUBLES_W - 1.25, 0, 0);
  chairGroup.rotation.y = Math.PI / 2;
  group.add(chairGroup);

  // 場邊 LED 贊助商擋板
  const bannerTex = new THREE.CanvasTexture(makeBannerTexture(arena.bannerMain, arena.bannerAccent));
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    emissive: '#ffffff',
    emissiveMap: bannerTex,
    emissiveIntensity: arena.nightMode ? 0.62 : 0.38,
    roughness: 0.35
  });
  for (const bz of [-9.4, 9.6]) {
    for (const bx of [-4.1, 4.1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.88, 0.16), bannerMat);
      b.position.set(bx, 0.44, bz);
      if (bz > 0) b.rotation.y = Math.PI;
      b.castShadow = true;
      group.add(b);
    }
  }
  for (const sx of [-1, 1]) {
    for (const bz of [-4.3, 4.3]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.88, 0.16), bannerMat);
      b.position.set(sx * 7.8, 0.44, bz);
      b.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      b.castShadow = true;
      group.add(b);
    }
  }

  // 📸 攝影級 360° 環場真實體育館觀眾席全景牆（完全取代膠囊人偶！）
  const crowdUrl = arena.nightMode
    ? './badminton/assets/stadium_crowd_night.jpg'
    : './badminton/assets/stadium_crowd_day.jpg';
  const crowdTex = loadCrowdTexture(THREE, crowdUrl);
  const crowdWall = new THREE.Mesh(
    new THREE.CylinderGeometry(16.5, 16.5, 11.4, 48, 1, true),
    new THREE.MeshBasicMaterial({
      map: crowdTex,
      side: THREE.BackSide,
      fog: false,
      color: arena.nightMode ? '#c8d6f0' : '#dde4ec'
    })
  );
  crowdWall.position.y = 5.55;
  group.add(crowdWall);

  // 深色場館高頂封蓋，讓上方不會透出空白
  const ceilingCap = new THREE.Mesh(
    new THREE.CircleGeometry(17.5, 48),
    new THREE.MeshBasicMaterial({ color: arena.nightMode ? '#050811' : '#0f172a', side: THREE.BackSide })
  );
  ceilingCap.rotation.x = Math.PI / 2;
  ceilingCap.position.y = 11.2;
  group.add(ceilingCap);

  // 觀眾席相機閃光燈（得分／重殺時隨機閃爍）
  const flashes = [];
  const flashGeo = new THREE.PlaneGeometry(0.36, 0.36);
  for (let i = 0; i < 14; i++) {
    const fm = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const fl = new THREE.Mesh(flashGeo, fm);
    const ang = -Math.PI * 0.85 + (i / 13) * (Math.PI * 0.70);
    fl.position.set(Math.cos(ang) * 15.8, 1.8 + (i % 4) * 1.15, Math.sin(ang) * 15.8);
    fl.lookAt(0, 1.5, 0);
    group.add(fl);
    flashes.push({ mat: fm, life: 0 });
  }

  // 體育館頂部鋼構燈架與柔和體積聚光燈錐
  const trussMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.78, roughness: 0.35 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: arena.spotColor });
  for (const tz of [-7.0, -2.2, 2.2, 7.0]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(24, 0.28, 0.28), trussMat);
    beam.position.set(0, 10.6, tz);
    group.add(beam);
  }

  const volMat = makeVolumetricBeamMaterial(THREE, arena.spotColor, arena.nightMode ? 0.11 : 0.06);
  const volGeo = new THREE.ConeGeometry(3.4, 10.4, 20, 1, true);
  for (const lx of [-3.6, 3.6]) {
    for (const lz of [-4.6, 0, 4.6]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.7), bulbMat);
      panel.position.set(lx, 10.35, lz);
      group.add(panel);

      const cone = new THREE.Mesh(volGeo, volMat);
      cone.position.set(lx * 0.85, 5.15, lz * 0.9);
      group.add(cone);
    }
  }

  const triggerCheer = () => {
    for (const f of flashes) {
      if (Math.random() < 0.7) f.life = 0.12 + Math.random() * 0.38;
    }
  };

  const update = (dt) => {
    for (const f of flashes) {
      if (f.life > 0) {
        f.life -= dt;
        f.mat.opacity = Math.max(0, Math.min(1, f.life * 4)) * (Math.random() > 0.3 ? 0.95 : 0.15);
      } else {
        f.mat.opacity = 0;
      }
    }
  };

  const dispose = () => {
    scene.remove(group);
    scene.remove(hemi);
    scene.remove(mainLightA);
    scene.remove(rimLight);
  };

  return { arena, update, triggerCheer, dispose };
}
