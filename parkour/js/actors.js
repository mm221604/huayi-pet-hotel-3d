import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GLOW = { glow_cyan: 3.2, glow_red: 3.4, glow_amber: 2.8 };
const FILES = {
  dog: 'dog', mouse: 'enemy_mouse', drone: 'enemy_drone', trooper: 'enemy_trooper', boss: 'enemy_boss',
  ac: 'prop_ac', container: 'prop_container', barrel: 'prop_barrel', tank: 'prop_tank'
};

export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  const names = Object.keys(FILES);
  let done = 0;
  const out = {};
  await Promise.all(names.map(async (n) => {
    const g = await loader.loadAsync(`./parkour/assets/${FILES[n]}.glb`);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const k = GLOW[o.material.name];
      if (k) {
        o.material.emissiveIntensity = k;
        o.castShadow = false;
      }
    });
    out[n] = g.scene;
    done += 1;
    onProgress(done / names.length);
  }));
  return out;
}

const FUR_HEAD = 'attribute vec4 fmask;varying vec2 vM;varying vec3 vP;uniform float shell;';

export class Dog {
  constructor(model, low) {
    this.root = new THREE.Group();
    this.model = model;
    this.root.add(model);
    this.n = {};
    this.main = { value: new THREE.Color() };
    this.light = { value: new THREE.Color() };
    this.rim = { value: new THREE.Color('#ffd9b0') };
    this.phase = 0;
    const layers = low ? 0 : 6;
    this.furMats = Array.from({ length: layers + 1 }, (_, i) => this.furMaterial(i / 6, i));
    const furs = [];
    model.traverse((o) => {
      this.n[o.name] = o;
      if (o.isMesh && o.material.name === 'fur') furs.push(o);
    });
    for (const o of furs) {
      const g = o.geometry;
      const src = g.attributes.color;
      const a = new Float32Array(src.count * 4);
      for (let i = 0; i < src.count; i++) a.set([src.getX(i), src.getY(i), o.name === 'head' ? 0.4 : 1, 1], i * 4);
      g.setAttribute('fmask', new THREE.BufferAttribute(a, 4));
      g.deleteAttribute('color');
      o.material = this.furMats[0];
      for (let i = 1; i <= layers; i++) {
        const s = new THREE.Mesh(g, this.furMats[i]);
        s.receiveShadow = true;
        o.add(s);
      }
    }
    this.n.face.position.z -= 0.012;
    this.rest = {};
    for (const [k, o] of Object.entries(this.n)) this.rest[k] = { p: o.position.clone(), r: o.rotation.clone() };
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(0.98, 32, 20), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec3 n;varying vec3 v;varying vec3 p;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;p=position;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec3 n;varying vec3 v;varying vec3 p;uniform float t;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.4);float h=smoothstep(.93,1.,sin(p.y*22.-t*5.));gl_FragColor=vec4(vec3(.15,.7,1.)*(f*1.7+h*.18),1.);}'
    }));
    this.shield.position.y = 0.65;
    this.shield.visible = false;
    this.root.add(this.shield);
    this.aim = new THREE.Vector3();
    this.tmp = new THREE.Vector3();
  }

  furMaterial(h, i) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, envMapIntensity: 0.6 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { shell: { value: h }, cMain: this.main, cLight: this.light, cRim: this.rim });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${FUR_HEAD}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=fmask.xy;vP=position;transformed+=(normal*shell*.026+vec3(0.,-.008,.012)*shell*shell)*fmask.z;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vM;varying vec3 vP;uniform float shell;uniform vec3 cMain,cLight,cRim;
        float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cell=vP*115.;float st=h31(floor(cell)+7.);if(shell>.01){float r=length(fract(cell)-.5);if(st<shell*.95||r>.78*(1.15-shell))discard;}
        vec3 fc=mix(cMain,cLight,vM.x);fc=mix(fc,vec3(.92,.52,.46),vM.y*.8);diffuseColor.rgb=fc*(.62+.42*shell+.14*st);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr=pow(1.-max(0.,dot(normalize(vNormal),normalize(vViewPosition))),3.);totalEmissiveRadiance+=cRim*fc*fr*.75;`);
    };
    m.customProgramCacheKey = () => `fur${i ? 1 : 0}`;
    return m;
  }

  skin(s) {
    this.main.value.set(s.main);
    this.light.value.set(s.light);
  }

  aimAt(p) {
    this.aim.copy(p);
  }

  update(dt, st) {
    const { n, rest } = this;
    const mode = st.mode;
    this.shield.material.uniforms.t.value += dt;
    this.phase += dt * (mode === 'idle' ? 2 : 7.5 + st.speed * 0.32);
    const p = this.phase;
    const e = 1 - Math.exp(-16 * dt);
    const set = (k, v) => { n[k].rotation.x += (rest[k].r.x + v - n[k].rotation.x) * e; };
    const body = n.body;
    let by = 0;
    let bp = 0;
    if (mode === 'idle') {
      for (const k of ['fuL', 'fuR', 'flL', 'flR', 'buL', 'buR', 'blL', 'blR']) set(k, 0);
      by = Math.sin(p) * 0.008;
      n.head.rotation.z = Math.sin(p * 0.45) * 0.13;
      n.head.rotation.x = Math.sin(p * 0.8) * 0.04;
    } else if (mode === 'run' || mode === 'wall') {
      const f = p * 1.35;
      const leg = (u, l, o, A) => {
        const a = f + o;
        n[u].rotation.x = Math.sin(a) * A;
        n[l].rotation.x = u[0] === 'f' ? -Math.max(0, Math.cos(a)) * 1.25 : -Math.max(0, Math.cos(a)) * 1.1 + 0.15;
      };
      leg('fuL', 'flL', 0, 0.95);
      leg('fuR', 'flR', -0.45, 0.95);
      leg('buL', 'blL', Math.PI - 0.2, 0.9);
      leg('buR', 'blR', Math.PI - 0.6, 0.9);
      by = Math.abs(Math.sin(f)) * 0.075 - 0.03;
      bp = Math.cos(f) * 0.12;
      n.head.rotation.x = -bp * 0.8 + 0.03;
      n.head.rotation.z *= 0.9;
    } else if (mode === 'air') {
      const up = st.vy > 0 ? 1 : 0.35;
      set('fuL', 1.25 * up);
      set('fuR', 1.05 * up);
      set('flL', -0.5);
      set('flR', -0.7);
      set('buL', -1.1 * up);
      set('buR', -0.9 * up);
      set('blL', -0.3);
      set('blR', -0.3);
      bp = Math.max(-0.35, Math.min(0.4, st.vy * 0.028));
      n.head.rotation.x = -bp * 0.6;
    } else {
      set('fuL', 1.35);
      set('fuR', 1.2);
      set('flL', 0.15);
      set('flR', 0.1);
      set('buL', 1.15);
      set('buR', 1.25);
      set('blL', 0.3);
      set('blR', 0.2);
      by = -0.31;
      bp = 0.1;
      n.head.rotation.x = -0.12;
    }
    body.position.y += (rest.body.p.y + by - body.position.y) * (mode === 'run' ? 0.6 : e);
    body.rotation.x += (bp - body.rotation.x) * (mode === 'run' ? 0.5 : e);
    const spin = st.flip > 0 ? (1 - st.flip) * Math.PI * 2 : 0;
    this.model.position.y = spin ? 0.6 - Math.cos(spin) * 0.6 : 0;
    this.model.position.z = spin ? Math.sin(spin) * 0.6 : 0;
    this.model.rotation.x = -spin;
    n.tail.rotation.y = Math.sin(p * (mode === 'idle' ? 4.5 : 1.35)) * (mode === 'idle' ? 0.5 : 0.22);
    n.tail.rotation.x = mode === 'idle' ? 0 : -0.25 + Math.sin(p * 1.35) * 0.1;
    this.root.updateMatrixWorld(true);
    const t = this.tmp.copy(this.aim);
    n.body.worldToLocal(t).sub(n.turret.position);
    const yaw = Math.atan2(-t.x, -t.z);
    const pit = Math.atan2(t.y, Math.hypot(t.x, t.z));
    const k = 1 - Math.exp(-25 * dt);
    n.turret.rotation.y += (Math.max(-1.6, Math.min(1.6, yaw)) - n.turret.rotation.y) * k;
    n.gun.rotation.x += (Math.max(-0.3, Math.min(1.1, pit)) - n.gun.rotation.x) * k;
    n.gun.position.z += (rest.gun.p.z - n.gun.position.z) * k;
  }

  muzzle(out, side) {
    return this.n.gun.localToWorld(out.set(side * 0.03, 0.04, -0.45));
  }

  recoil() {
    this.n.gun.position.z = this.rest.gun.p.z + 0.07;
  }
}

export function animateTrooper(o, t, walk) {
  const p = o.userData.parts || (o.userData.parts = collect(o));
  const s = Math.sin(t * 9) * (walk ? 0.6 : 0.04);
  p.legL.rotation.x = s;
  p.legR.rotation.x = -s;
  p.shinL.rotation.x = Math.max(0, -s) * 1.2;
  p.shinR.rotation.x = Math.max(0, s) * 1.2;
  p.armR.rotation.x = -0.05 + Math.sin(t * 2) * 0.03;
  p.head.rotation.y = Math.sin(t * 1.4) * 0.12;
}

export function collect(o) {
  const p = {};
  o.traverse((c) => { p[c.name] = c; });
  return p;
}
