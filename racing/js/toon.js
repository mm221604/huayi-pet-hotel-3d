// 動森卡通 4 段賽璐璐著色、暖咖啡色手繪描邊與模型載入器

export function createToonHelper(THREE) {
  const grad = new THREE.DataTexture(
    new Uint8Array([134, 134, 134, 255, 184, 184, 184, 255, 226, 226, 226, 255, 255, 255, 255, 255]),
    4,
    1,
    THREE.RGBAFormat
  );
  grad.minFilter = THREE.NearestFilter;
  grad.magFilter = THREE.NearestFilter;
  grad.generateMipmaps = false;
  grad.needsUpdate = true;

  const outlineMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uColor: { value: new THREE.Color('#5a3921') },
      uWidth: { value: 0.02 }
    },
    vertexShader: `
      uniform float uWidth;
      void main() {
        vec3 pos = position + normalize(normal) * uWidth;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `
  });

  const inkEdgeMat = new THREE.LineBasicMaterial({ color: '#5a3921', transparent: true, opacity: 0.45 });

  function makeToonMat(opts = {}) {
    const cfg = Object.assign({}, opts);
    delete cfg.roughness;
    delete cfg.metalness;
    cfg.gradientMap = grad;
    return new THREE.MeshToonMaterial(cfg);
  }

  function toToonMaterial(srcMat) {
    if (!srcMat) return makeToonMat({ color: '#ffffff' });
    const col = srcMat.color ? srcMat.color.clone().offsetHSL(0, 0.05, 0.04) : new THREE.Color('#ffffff');
    const cfg = {
      name: srcMat.name || '',
      color: col,
      gradientMap: grad,
      transparent: !!srcMat.transparent,
      opacity: srcMat.opacity !== undefined ? srcMat.opacity : 1,
      alphaTest: srcMat.alphaTest || 0,
      side: srcMat.side !== undefined ? srcMat.side : THREE.FrontSide,
      vertexColors: !!srcMat.vertexColors
    };
    if (srcMat.map) cfg.map = srcMat.map;
    if (srcMat.emissive && srcMat.emissive.getHex() !== 0) {
      cfg.emissive = srcMat.emissive.clone();
      cfg.emissiveIntensity = srcMat.emissiveIntensity !== undefined ? srcMat.emissiveIntensity : 0.4;
    }
    return new THREE.MeshToonMaterial(cfg);
  }

  function stylizeModel(root, { addBackfaceOutline = false, addInkEdges = false } = {}) {
    // 先自動對齊腳底到 y = 0
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.0005) {
      const liftY = -box.min.y;
      for (const child of root.children) {
        child.position.y += liftY;
      }
    }

    const meshes = [];
    root.traverse((ch) => {
      if (ch.isMesh) meshes.push(ch);
    });

    for (const ch of meshes) {
      ch.castShadow = true;
      ch.receiveShadow = true;
      if (Array.isArray(ch.material)) {
        ch.material = ch.material.map((m) => toToonMaterial(m));
      } else {
        ch.material = toToonMaterial(ch.material);
      }

      if (addBackfaceOutline && ch.geometry) {
        if (!ch.geometry.attributes.normal) ch.geometry.computeVertexNormals();
        const ol = new THREE.Mesh(ch.geometry, outlineMat);
        ol.castShadow = false;
        ol.receiveShadow = false;
        root.add(ol);
        // 必須貼在同一個 mesh 下才能共用 local transform
        root.remove(ol);
        ch.add(ol);
      } else if (addInkEdges && ch.geometry) {
        const line = new THREE.LineSegments(new THREE.EdgesGeometry(ch.geometry, 28), inkEdgeMat);
        ch.add(line);
      }
    }
    return root;
  }

  return { makeToonMat, toToonMaterial, stylizeModel, outlineMat, inkEdgeMat };
}

const KART_ASSET_FILES = [
  'kart_classic',
  'kart_tub',
  'kart_bone',
  'start_arch',
  'item_box',
  'tree_park',
  'tree_sakura',
  'coin_paw'
];

const DRIVER_ASSETS = {
  shiba: './assets/3d/shiba_dog.glb',
  cat: './assets/3d/orange_cat.glb',
  poodle: './assets/3d/poodle_dog.glb',
  manager: './assets/3d/char_manager.glb'
};

export async function loadRacingAssets(THREE, GLTFLoader, toon) {
  const loader = new GLTFLoader();
  const templates = {};

  const jobs = [];
  for (const key of KART_ASSET_FILES) {
    jobs.push(
      loader.loadAsync(`./racing/assets/${key}.glb`).then((gltf) => {
        const useOutline = key.startsWith('kart_') || key === 'coin_paw';
        templates[key] = toon.stylizeModel(gltf.scene, {
          addBackfaceOutline: useOutline,
          addInkEdges: key === 'start_arch' || key === 'item_box'
        });
      }).catch((err) => console.warn('[Racing] Asset load failed:', key, err))
    );
  }

  for (const [id, url] of Object.entries(DRIVER_ASSETS)) {
    jobs.push(
      loader.loadAsync(url).then((gltf) => {
        templates[`driver_${id}`] = toon.stylizeModel(gltf.scene, {
          addBackfaceOutline: true
        });
      }).catch((err) => console.warn('[Racing] Driver load failed:', id, err))
    );
  }

  await Promise.all(jobs);
  return {
    templates,
    clone(key) {
      const t = templates[key];
      return t ? t.clone() : null;
    }
  };
}
