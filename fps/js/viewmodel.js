import * as THREE from 'three';
import { WEAPONS } from './config.js';

const SCALE = 0.3;
const E = new THREE.Euler();

function furShells(mesh, count, length) {
  const base = mesh.material;
  base.color.setScalar(0.62);
  base.roughness = 0.95;
  for (let i = 1; i <= count; i++) {
    const h = i / count;
    const m = base.clone();
    m.color.setScalar(0.55 + h * 0.6);
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFur;')
        .replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${(length * h).toFixed(5)} + vec3(0., ${(-length * 0.55 * h * h).toFixed(5)}, ${(length * 0.7 * h * h).toFixed(5)}); vFur = position;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vFur;
        float furHash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }`)
        .replace('#include <map_fragment>', `vec3 fp=vFur*760.; vec3 fc=floor(fp); float fh=furHash(fc); float fd=length(fract(fp)-.5);
          if(fh<${(h * 0.92).toFixed(3)}||fd>${(0.72 - h * 0.34).toFixed(3)}) discard;
          diffuseColor.rgb*=.78+fh*.4;`);
    };
    m.customProgramCacheKey = () => `fur${i}-${length}`;
    const shell = new THREE.Mesh(mesh.geometry, m);
    shell.userData.noAO = true;
    mesh.add(shell);
  }
}

export class ViewModel {
  constructor(camera, assets, metal, fur) {
    this.root = new THREE.Group();
    this.root.scale.setScalar(SCALE);
    camera.add(this.root);
    this.guns = {};
    this.kick = 0;
    this.kickRot = 0;
    this.ads = 0;
    this.sway = new THREE.Vector2();
    this.bob = 0;
    this.lower = 0;
    this.pounce = 0;
    this.throwT = 0;
    this.land = 0;
    this.sprint = 0;
    const detail = Object.fromEntries(['map', 'normalMap', 'roughnessMap'].map((k) => {
      const t = metal[k].clone();
      t.repeat.set(5, 5);
      return [k, t];
    }));
    const flashTex = this.makeFlash();
    for (const w of Object.values(WEAPONS)) {
      const g = new THREE.Group();
      const model = assets[w.id].scene;
      const nodes = {};
      const furs = [];
      model.traverse((o) => {
        o.userData.noAO = false;
        o.layers.set(1);
        if (o.name) nodes[o.name] = o;
        if (!o.isMesh) return;
        const n = o.material.name;
        if (n === 'fur') furs.push(o);
        else if (n.startsWith('glow')) o.material.emissiveIntensity = 3;
        else if (n !== 'claw' && n !== 'black_skin' && !o.material.map) {
          Object.assign(o.material, detail, { needsUpdate: true });
          o.material.color.multiplyScalar(1.9);
          o.material.metalness *= 0.8;
        }
        o.frustumCulled = false;
      });
      furs.forEach((o) => furShells(o, fur, 0.0085));
      model.traverse((o) => o.layers.set(1));
      g.add(model);
      const flash = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: flashTex, color: new THREE.Color(7, 4.4, 2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        if (i) {
          p.rotation.set(0, Math.PI / 2, i === 2 ? Math.PI / 2 : 0);
          p.scale.set(1.5, 0.6, 1);
          p.position.z = -0.12;
        }
        p.layers.set(1);
        flash.add(p);
      }
      flash.position.set(...w.muzzle);
      flash.visible = false;
      g.add(flash);
      const dot = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), new THREE.MeshBasicMaterial({ map: this.makeReticle(), color: new THREE.Color(5, 0.6, 0.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      dot.position.set(0, 0.1, 0);
      dot.layers.set(1);
      g.add(dot);
      g.visible = false;
      this.root.add(g);
      const rest = {};
      for (const k of ['pawL', 'pawR', 'mag', 'bolt']) if (nodes[k]) rest[k] = { p: nodes[k].position.clone(), r: nodes[k].rotation.clone() };
      this.guns[w.id] = { g, nodes, rest, flash, dot, w };
    }
    this.snout = assets.snout.scene;
    this.snout.traverse((o) => { if (o.isMesh && o.material.name === 'fur') this.snoutFur = o; });
    furShells(this.snoutFur, fur, 0.008);
    this.snout.traverse((o) => { o.layers.set(1); o.frustumCulled = false; });
    this.snout.scale.setScalar(1.25);
    this.root.add(this.snout);
    this.current = 'rifle';
    this.flashT = 0;
  }

  makeFlash() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.translate(64, 64);
    for (let i = 0; i < 11; i++) {
      g.rotate((Math.PI * 2) / 11 + (i % 3) * 0.12);
      const l = 26 + (i % 4) * 12;
      const q = g.createLinearGradient(0, 0, l, 0);
      q.addColorStop(0, 'rgba(255,235,190,.9)');
      q.addColorStop(1, 'rgba(255,110,20,0)');
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(0, -7);
      g.lineTo(l, 0);
      g.lineTo(0, 7);
      g.fill();
    }
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 26);
    q.addColorStop(0, 'rgba(255,255,240,1)');
    q.addColorStop(1, 'rgba(255,150,50,0)');
    g.fillStyle = q;
    g.fillRect(-64, -64, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  makeReticle() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(64, 64, 44, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(64, 64, 6, 0, 7);
    g.fill();
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(64, 64);
      g.rotate((i * Math.PI) / 2);
      g.fillRect(-2.5, 34, 5, 18);
      g.restore();
    }
    return new THREE.CanvasTexture(c);
  }

  setWeapon(id) {
    this.current = id;
    for (const [k, v] of Object.entries(this.guns)) v.g.visible = k === id;
  }

  fire() {
    const G = this.guns[this.current];
    this.kick = Math.min(1.6, this.kick + 1);
    this.flashT = 0.045;
    G.flash.visible = true;
    G.flash.rotation.z = Math.random() * 6.3;
    G.flash.scale.setScalar((this.current === 'shotgun' ? 1.5 : 1) * (0.75 + Math.random() * 0.5));
    this.boltT = this.current === 'shotgun' ? 0.5 : 0.06;
    this.boltMax = this.boltT;
  }

  point(name, out) {
    const G = this.guns[this.current];
    return G.g.localToWorld(out.set(...G.w[name]));
  }

  update(dt, s) {
    const G = this.guns[this.current];
    const w = G.w;
    const damp = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
    this.ads = damp(this.ads, s.ads ? 1 : 0, 15);
    this.sprint = damp(this.sprint, s.sprinting ? 1 : 0, 10);
    this.lower = damp(this.lower, s.lower ? 1 : 0, 13);
    this.kick = damp(this.kick, 0, 13);
    this.land = damp(this.land, 0, 9);
    this.sway.x = damp(this.sway.x, Math.max(-1, Math.min(1, s.lookX * 0.02)), 11);
    this.sway.y = damp(this.sway.y, Math.max(-1, Math.min(1, s.lookY * 0.02)), 11);
    this.bob += dt * s.speed * 1.75;
    const free = 1 - this.ads * 0.88;
    const amp = Math.min(1, s.speed / 5) * free * (s.ground ? 1 : 0.2);
    const bx = Math.sin(this.bob) * 0.011 * amp * (1 + this.sprint);
    const by = -Math.abs(Math.cos(this.bob)) * 0.013 * amp * (1 + this.sprint);
    const breath = Math.sin(s.time * 1.7) * 0.0025 * free;
    const p = w.hip.map((v, i) => v + (w.ads[i] - v) * this.ads);
    const k = this.kick;

    let rx = 0;
    let ry = 0;
    let rz = 0;
    let py = 0;
    const L = { x: 0, y: 0, z: 0, r: 0 };
    G.nodes.mag.visible = true;
    const R = s.reload;
    if (R > 0) {
      const env = Math.min(1, R * 7) * Math.min(1, (1 - R) * 7);
      rx = 0.32 * env;
      rz = -0.42 * env;
      ry = 0.16 * env;
      py = 0.02 * env;
      const bell = (a, b) => (R > a && R < b ? Math.sin(((R - a) / (b - a)) * Math.PI) : 0);
      const pull = bell(0.12, 0.72);
      L.y = -0.15 * pull;
      L.z = 0.2 * pull;
      L.x = -0.05 * pull;
      const m = G.nodes.mag;
      const rest = G.rest.mag.p;
      if (this.current === 'rifle') {
        const out = R < 0.38 ? Math.max(0, (R - 0.16) / 0.22) : Math.max(0, 1 - (R - 0.44) / 0.18);
        m.position.set(rest.x, rest.y - out * 0.34, rest.z + out * 0.05);
        m.visible = !(R > 0.38 && R < 0.44);
      }
      if (R > 0.8) rx -= bell(0.8, 0.94) * 0.12;
    } else if (G.rest.mag) G.nodes.mag.position.copy(G.rest.mag.p);

    if (this.boltT > 0) this.boltT -= dt;
    const bk = this.boltT > 0 ? Math.sin((1 - this.boltT / this.boltMax) * Math.PI) : 0;
    G.nodes.bolt.position.copy(G.rest.bolt.p).z += bk * (this.current === 'shotgun' ? 0.1 : 0.05);
    if (this.current === 'shotgun') L.z += bk * 0.1;

    if (this.throwT > 0) {
      this.throwT -= dt;
      const t = Math.sin((1 - Math.max(0, this.throwT) / 0.45) * Math.PI);
      L.x -= 0.1 * t;
      L.y += 0.18 * t;
      L.z -= 0.12 * t;
      rz += 0.1 * t;
    }
    if (this.pounce > 0) {
      this.pounce -= dt;
      const t = Math.sin((1 - Math.max(0, this.pounce) / 0.42) * Math.PI);
      py -= 0.1 * t;
      rx -= 0.35 * t;
      L.x += 0.2 * t;
      L.y += 0.16 * t;
      L.z -= 0.3 * t;
      this.pounceK = t;
    } else this.pounceK = 0;

    const pawL = G.nodes.pawL;
    const pl = G.rest.pawL.p;
    pawL.position.set(pl.x + L.x, pl.y + L.y, pl.z + L.z);
    pawL.rotation.x = G.rest.pawL.r.x + L.y * 2;

    G.g.position.set(
      p[0] + bx - this.sway.x * 0.024 * free + this.sprint * -0.03,
      p[1] + by + breath + this.sway.y * 0.02 * free - this.lower * 0.24 - this.land * 0.035 + py - this.sprint * 0.03,
      p[2] + k * w.kick * (1 - this.ads * 0.35)
    );
    E.set(
      rx + k * 0.045 * (1 - this.ads * 0.8) - this.lower * 0.7 - this.sprint * 0.16 + this.sway.y * 0.05 * free,
      ry - this.sway.x * 0.07 * free + this.sprint * 0.62,
      rz - this.sway.x * 0.09 * free + bx * 2.2 + this.sprint * 0.12 + (Math.random() - 0.5) * k * 0.012
    );
    G.g.rotation.copy(E);
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) G.flash.visible = false;
    }
    G.dot.material.opacity = 0.35 + this.ads * 0.65;
    const pant = Math.sin(s.time * (s.sprinting || s.low ? 15 : 3)) * (s.sprinting || s.low ? 0.0035 : 0.0012);
    this.snout.position.set(this.sway.x * 0.012, -0.242 - this.ads * 0.09 + pant - by * 0.5 + this.pounceK * 0.06, -0.2 - this.pounceK * 0.1);
    this.snout.rotation.set(0.12 + this.sway.y * 0.04, -this.sway.x * 0.05, 0);
  }
}
