import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function robotMaterial(maps) {
  const m = new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, metalness: 1, roughness: 1 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 surface; attribute vec3 glow; varying vec2 vSurface; varying vec3 vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = surface; vGlow = glow;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSurface; varying vec3 vGlow;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vSurface.y;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vSurface.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;');
  };
  return m;
}

function paint(mesh, glowPower) {
  const g = mesh.geometry.clone();
  const { color, metalness, roughness, emissive, name } = mesh.material;
  const n = g.attributes.position.count;
  const power = name.startsWith('glow') ? glowPower : 0;
  const fill = (values) => {
    const a = new Float32Array(n * values.length);
    for (let i = 0; i < a.length; i++) a[i] = values[i % values.length];
    return new THREE.BufferAttribute(a, values.length);
  };
  g.setAttribute('color', fill([color.r, color.g, color.b]));
  g.setAttribute('surface', fill([metalness, roughness]));
  g.setAttribute('glow', fill([emissive.r * power, emissive.g * power, emissive.b * power]));
  return g;
}

export function mergeJoints(root, material, glowPower) {
  const joints = [];
  root.traverse((o) => joints.push(o));
  for (const joint of joints) {
    if (joint.isMesh && joint.name.startsWith('rotor')) {
      joint.geometry = paint(joint, glowPower);
      joint.material = material;
      continue;
    }
    const parts = joint.children.filter((c) => c.isMesh && !c.name.startsWith('rotor'));
    if (!parts.length) continue;
    parts.forEach((p) => p.updateMatrix());
    const merged = new THREE.Mesh(mergeGeometries(parts.map((p) => paint(p, glowPower).applyMatrix4(p.matrix))), material);
    joint.remove(...parts);
    joint.add(merged);
  }
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
}
