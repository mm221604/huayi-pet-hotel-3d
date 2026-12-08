const ASSET_KEYS = [
  'car_viper',
  'car_muscle',
  'car_suv',
  'car_police',
  'moto_turbo',
  'cockpit_dash',
  'cockpit_wheel',
  'palm_tree',
  'street_lamp',
  'traffic_light',
  'street_prop_hydrant',
  'building_artdeco',
  'building_skyscraper',
  'beach_umbrella',
  'lifeguard_tower',
  'stunt_ramp',
  'player_avatar'
];

const CAR_PAINT_PREFIXES = ['ViperPink', 'MuscleOrange', 'Teal', 'PolBlack', 'PolWhite', 'MotoPurple'];

function upgradeVehicleMaterials(THREE, root) {
  root.traverse((ch) => {
    if (!ch.isMesh || !ch.material) return;
    const mat = ch.material;
    const nm = mat.name || '';
    if (CAR_PAINT_PREFIXES.some((p) => nm.startsWith(p))) {
      ch.material = new THREE.MeshPhysicalMaterial({
        name: nm,
        color: mat.color.clone(),
        roughness: 0.14,
        metalness: 0.48,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.45
      });
    } else if (nm.includes('Alloy') || nm.includes('Chrome')) {
      mat.envMapIntensity = 1.4;
      mat.roughness = 0.16;
    } else if (nm.includes('ViperCyan') || nm.includes('MotoCyan')) {
      mat.emissiveIntensity = 0.35;
    } else if (nm.includes('Glass')) {
      mat.envMapIntensity = 1.35;
      mat.roughness = 0.06;
    }
  });
}

export async function loadGtaAssets(THREE, GLTFLoader, basePath = './gta/assets/') {
  const loader = new GLTFLoader();
  const templates = {};

  await Promise.all(
    ASSET_KEYS.map(async (key) => {
      try {
        const gltf = await loader.loadAsync(`${basePath}${key}.glb`);
        const root = gltf.scene;
        root.traverse((ch) => {
          if (ch.isMesh) {
            ch.castShadow = true;
            ch.receiveShadow = true;
          }
        });
        if (key.startsWith('car_') || key.startsWith('moto_')) {
          upgradeVehicleMaterials(THREE, root);
        }
        templates[key] = root;
      } catch (err) {
        console.warn(`[GTA Assets] Failed to load ${key}.glb`, err);
      }
    })
  );

  return {
    templates,
    clone(key) {
      const tpl = templates[key];
      return tpl ? tpl.clone() : null;
    }
  };
}
