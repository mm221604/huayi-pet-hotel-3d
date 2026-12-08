// 漸層天空球頂、星空、雲朵、環境金屬反射 (IBL) 與霓虹輝光後處理 (UnrealBloom)

export function createSkySystem(THREE, scene, renderer) {
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#1d4ed8') },
    uMidColor: { value: new THREE.Color('#60a5fa') },
    uHorizonColor: { value: new THREE.Color('#bae6fd') },
    uSunDir: { value: new THREE.Vector3(-0.4, 0.55, -0.7).normalize() },
    uSunColor: { value: new THREE.Color('#fffbeb') },
    uNightMix: { value: 0.0 }
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uNightMix;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));

        // 太陽光暈圓盤
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 12.0) * 0.45;
        col += uSunColor * smoothstep(0.996, 0.9992, sunAmt) * 1.4;

        // 夜晚星辰
        if (uNightMix > 0.05 && d.y > 0.06) {
          float s = hash(floor(d * 240.0));
          if (s > 0.9945) {
            col += vec3(0.92, 0.96, 1.0) * uNightMix * smoothstep(0.06, 0.28, d.y) * 1.2;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(430, 32, 24), skyMat);
  scene.add(skyDome);

  // 遠景層次雲朵圈
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#fed7aa',
    emissiveIntensity: 0.12,
    roughness: 0.95,
    transparent: true,
    opacity: 0.72
  });

  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const rad = 245 + (i % 3) * 28;
    const cg = new THREE.Group();
    cg.position.set(Math.cos(ang) * rad, 52 + (i % 4) * 14, Math.sin(ang) * rad);
    cg.lookAt(0, cg.position.y, 0);
    for (const [ox, oy, sx, sy] of [[-12, -2, 16, 7], [0, 2, 22, 10], [13, -1, 15, 7]]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), cloudMat);
      puff.position.set(ox, oy, 0);
      puff.scale.set(sx, sy, 8);
      cg.add(puff);
    }
    cloudGroup.add(cg);
  }
  scene.add(cloudGroup);

  // IBL 環境反射貼圖（讓超跑烤漆與玻璃大樓有真實環境反光）
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 16, 12), skyMat);
  envScene.add(envSky);
  let lastEnvKey = '';

  const updateEnvironment = (force = false, timeHours = 10.5) => {
    const key = Math.round(timeHours * 2);
    if (!force && String(key) === lastEnvKey) return;
    lastEnvKey = String(key);
    const rt = pmrem.fromScene(envScene, 0.04);
    if (scene.environment) scene.environment.dispose();
    scene.environment = rt.texture;
  };

  const dayTop = new THREE.Color('#0284c7');
  const dayMid = new THREE.Color('#60a5fa');
  const dayHor = new THREE.Color('#e0f2fe');

  const sunTop = new THREE.Color('#312e81');
  const sunMid = new THREE.Color('#db2777');
  const sunHor = new THREE.Color('#fb923c');

  const nightTop = new THREE.Color('#020617');
  const nightMid = new THREE.Color('#0f172a');
  const nightHor = new THREE.Color('#311042');

  const update = (timeHours, playerPos) => {
    const h = ((timeHours % 24) + 24) % 24;
    let sunsetMix = 0;
    let nightMix = 0;
    if (h >= 16.5 && h < 19.0) {
      const p = (h - 16.5) / 2.5;
      sunsetMix = p < 0.65 ? p / 0.65 : (1 - p) / 0.35;
      nightMix = Math.max(0, (p - 0.52) * 2.1);
    } else if (h >= 19.0 || h < 6.0) {
      nightMix = 1;
    } else if (h >= 6.0 && h < 7.8) {
      const p = (h - 6.0) / 1.8;
      sunsetMix = (1 - p) * 0.7;
      nightMix = 1 - p;
    }

    skyUniforms.uTopColor.value.copy(dayTop).lerp(sunTop, sunsetMix).lerp(nightTop, nightMix);
    skyUniforms.uMidColor.value.copy(dayMid).lerp(sunMid, sunsetMix).lerp(nightMid, nightMix);
    skyUniforms.uHorizonColor.value.copy(dayHor).lerp(sunHor, sunsetMix).lerp(nightHor, nightMix);
    skyUniforms.uNightMix.value = nightMix;

    const sunElev = Math.max(0.08, 0.65 - sunsetMix * 0.45 - nightMix * 0.35);
    skyUniforms.uSunDir.value.set(-0.42, sunElev, -0.78).normalize();
    skyUniforms.uSunColor.value
      .set('#fffbeb')
      .lerp(new THREE.Color('#fb923c'), sunsetMix)
      .lerp(new THREE.Color('#c7d2fe'), nightMix);

    cloudMat.color
      .set('#ffffff')
      .lerp(new THREE.Color('#fbcfe8'), sunsetMix * 0.85)
      .lerp(new THREE.Color('#334155'), nightMix * 0.85);
    cloudMat.emissiveIntensity = 0.08 + sunsetMix * 0.32;
    cloudGroup.rotation.y += 0.00018;

    if (playerPos) {
      skyDome.position.set(playerPos.x, 0, playerPos.z);
      cloudGroup.position.set(playerPos.x, 0, playerPos.z);
    }

    return {
      sunsetMix,
      nightMix,
      horizonColor: skyUniforms.uHorizonColor.value
    };
  };

  return {
    update,
    updateEnvironment
  };
}

export function createPostProcessing(THREE, renderer, scene, camera, EffectComposer, RenderPass, UnrealBloomPass, OutputPass) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.42, // strength
    0.55, // radius
    0.88  // threshold（高門檻讓白天不泛白，只有霓虹、車燈與儀表板發亮）
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    setSize(w, h) {
      composer.setSize(w, h);
    },
    setNightFactor(nightMix, sunsetMix) {
      bloomPass.strength = 0.36 + sunsetMix * 0.18 + nightMix * 0.34;
    }
  };
}
