import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILES = ['t_archer', 't_mage', 't_mortar', 't_frost', 't_thunder', 't_garden', 'c_archer', 'c_mage', 'c_gunner', 'c_frost', 'c_spark', 'c_farmer',
  'c_knight', 'c_wizard', 'c_guard', 'e_mouse', 'e_hound', 'e_tank', 'e_bee', 'e_shield', 'e_medic', 'e_roller', 'e_boss_cat', 'e_boss_turtle', 'e_boss_dragon',
  'p_props', 'p_castle', 'p_portal'];

export const shared = { uTime: { value: 0 }, uRim: { value: new THREE.Color(0.5, 0.5, 0.55) } };

// 所有模型共用一種材質：顏色、粗糙度、金屬度、發光都烘進頂點，每個零件只要一次繪製
export function kitMaterial({ sway = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.userData.tint = { value: new THREE.Vector4(1, 1, 1, 0) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uTint: m.userData.tint });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 surf;varying vec3 vSurf;uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSurf=surf;${sway ? `
        #ifdef USE_INSTANCING
        float ph=instanceMatrix[3][0]*.7+instanceMatrix[3][2]*.5;
        transformed.x+=sin(uTime*1.5+ph)*position.y*position.y*${sway.toFixed(3)};
        transformed.z+=cos(uTime*1.1+ph)*position.y*position.y*${(sway * 0.6).toFixed(3)};
        #endif` : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurf;uniform vec4 uTint;uniform vec3 uRim;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,uTint.rgb,uTint.a);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;')
      .replace('#include <emissivemap_fragment>', `
        float rimK=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
        totalEmissiveRadiance+=diffuseColor.rgb*vSurf.z*1.7+uRim*rimK*(diffuseColor.rgb*.7+.08)+uTint.rgb*uTint.a*.45;`);
  };
  m.customProgramCacheKey = () => `kit${sway}`;
  return m;
}

function bakeGeometry(prims) {
  let nv = 0;
  let ni = 0;
  for (const p of prims) {
    nv += p.geometry.attributes.position.count;
    ni += p.geometry.index.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const col = new Float32Array(nv * 3);
  const srf = new Float32Array(nv * 3);
  const idx = new Uint32Array(ni);
  let v = 0;
  let i = 0;
  for (const p of prims) {
    const { position, normal, color } = p.geometry.attributes;
    const m = p.material;
    const glow = m.emissive.r + m.emissive.g + m.emissive.b > 0.02 ? m.emissiveIntensity : 0;
    const base = glow ? m.emissive : m.color;
    for (let k = 0; k < position.count; k++) {
      const o = (v + k) * 3;
      pos.set([position.getX(k), position.getY(k), position.getZ(k)], o);
      nor.set([normal.getX(k), normal.getY(k), normal.getZ(k)], o);
      col.set(color ? [base.r * color.getX(k), base.g * color.getY(k), base.b * color.getZ(k)] : [base.r, base.g, base.b], o);
      srf.set([m.roughness, m.metalness, glow], o);
    }
    const ix = p.geometry.index;
    for (let k = 0; k < ix.count; k++) idx[i + k] = ix.getX(k) + v;
    v += position.count;
    i += ix.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(srf, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

export class Kit {
  constructor() {
    this.material = kitMaterial();
    this.swayMaterial = kitMaterial({ sway: 0.035 });
    this.nodes = {};
  }

  async load(onProgress) {
    const loader = new GLTFLoader();
    let done = 0;
    await Promise.all(FILES.map(async (f) => {
      const gltf = await loader.loadAsync(`./td/models/${f}.glb`);
      const isNode = (o) => gltf.parser.associations.get(o)?.nodes !== undefined;
      const bake = (src) => {
        const prims = src.isMesh ? [src] : src.children.filter((c) => c.isMesh && !isNode(c));
        const suit = src.children.filter((c) => isNode(c) && c.userData.name === 'suit');
        for (const s of suit) prims.push(...(s.isMesh ? [s] : s.children));
        const out = prims.length ? new THREE.Mesh(bakeGeometry(prims), this.material) : new THREE.Object3D();
        out.name = src.userData.name || src.name;
        out.position.copy(src.position);
        out.quaternion.copy(src.quaternion);
        out.scale.copy(src.scale);
        out.castShadow = out.receiveShadow = true;
        for (const c of src.children) if (isNode(c) && !suit.includes(c)) out.add(bake(c));
        return out;
      };
      for (const c of gltf.scene.children) this.nodes[f.startsWith('t_') || f === 'p_props' ? `${f}/${c.userData.name || c.name}` : f] = bake(c);
      done += 1;
      onProgress(done / FILES.length);
    }));
  }

  make(key, material) {
    const src = this.nodes[key];
    if (!src) throw new Error(`沒有這個模型：${key}`);
    const o = src.clone(true);
    const parts = {};
    o.traverse((n) => {
      parts[n.name] = n;
      if (n.isMesh && material) n.material = material;
    });
    o.userData.parts = parts;
    return o;
  }

  // 防禦塔＋毛孩；回傳會跟著目標轉動的節點
  tower(id, stage, crewId, material) {
    const root = this.make(`t_${id}/L${stage}`, material);
    const find = (n) => root.userData.parts[`${n}_${stage}`];
    const crew = this.make(`c_${crewId}`, material);
    const slot = find('crew');
    const aim = [];
    const barrel = find('barrel');
    if (barrel) {
      root.updateMatrixWorld(true);
      barrel.attach(slot);
      aim.push(barrel);
    } else if (id !== 'thunder' && id !== 'garden') {
      aim.push(slot);
      if (find('guns')) aim.push(find('guns'));
    }
    crew.scale.setScalar({ thunder: 0.62, garden: 0.72, mortar: 0.62 }[id] || 0.84);
    root.scale.setScalar(1.14);
    if (id === 'garden') crew.position.set(0.1, 0, 0.12);
    slot.add(crew);
    return { root, crew, slot, aim, spin: find('spin'), float: find('float'), wheel: find('wheel'), barrel };
  }

  instanced(key, matrices, material = this.material) {
    const m = new THREE.InstancedMesh(this.nodes[key].geometry, material, matrices.length);
    matrices.forEach((x, i) => m.setMatrixAt(i, x));
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  // 用遊戲的 3D 模型直接拍成介面頭像
  portraits(renderer) {
    const size = 168;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    const key = new THREE.DirectionalLight(0xfff0da, 3.2);
    key.position.set(3, 5, 6);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8aa0c0, 2.2), key);
    const oldSize = renderer.getSize(new THREE.Vector2());
    const oldRatio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    const out = {};
    const shoot = (name, obj, { yaw = 0.5, pitch = 0.3, top = false } = {}) => {
      obj.rotation.y = yaw;
      scene.add(obj);
      const box = new THREE.Box3().setFromObject(obj);
      const c = box.getCenter(new THREE.Vector3());
      const s = box.getSize(new THREE.Vector3());
      let r = Math.max(s.y, Math.max(s.x, s.z) * 0.92) * 0.56;
      if (top) {
        c.y = box.max.y - s.y * 0.33;
        r = s.y * 0.37;
      }
      const d = r / Math.tan((12 * Math.PI) / 180);
      cam.position.set(c.x, c.y + d * Math.sin(pitch), c.z + d * Math.cos(pitch));
      cam.lookAt(c);
      renderer.render(scene, cam);
      out[name] = renderer.domElement.toDataURL('image/png');
      scene.remove(obj);
    };
    for (const [id, crew] of [['archer', 'archer'], ['mage', 'mage'], ['mortar', 'gunner'], ['frost', 'frost'], ['thunder', 'spark'], ['garden', 'farmer']]) {
      for (let st = 1; st <= 5; st++) shoot(`t_${id}_${st}`, this.tower(id, st, crew).root, { yaw: 0.35 });
    }
    for (const c of ['knight', 'wizard', 'guard']) shoot(`c_${c}`, this.make(`c_${c}`), { yaw: 0.25, pitch: 0.12, top: true });
    for (const k of Object.keys(this.nodes)) if (k.startsWith('e_')) shoot(k, this.make(k), { yaw: 0.55, pitch: 0.25 });
    renderer.setPixelRatio(oldRatio);
    renderer.setSize(oldSize.x, oldSize.y, false);
    return out;
  }
}
