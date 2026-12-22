import * as THREE from 'three';
import { canvasTex, radial } from './textures.js';

const V = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, 1);

export class Fx {
  constructor(scene, phys) {
    this.scene = scene;
    this.phys = phys;
    this.shake = 0;
    this.shock = 0;
    this.glow = radial([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,240,210,.75)'], [0.5, 'rgba(255,190,120,.18)'], [1, 'rgba(0,0,0,0)']]);
    this.smoke = canvasTex(128, 128, (g, w) => {
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * 6.3;
        const d = Math.random() * 28;
        const r = 14 + Math.random() * 20;
        const x = w / 2 + Math.cos(a) * d;
        const y = w / 2 + Math.sin(a) * d;
        const q = g.createRadialGradient(x, y, 0, x, y, r);
        q.addColorStop(0, 'rgba(255,255,255,.16)');
        q.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = q;
        g.fillRect(0, 0, w, w);
      }
    });
    this.fire = canvasTex(128, 128, (g, w) => {
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * 6.3;
        const d = Math.random() * 30;
        const r = 10 + Math.random() * 20;
        const x = w / 2 + Math.cos(a) * d;
        const y = w / 2 + Math.sin(a) * d;
        const q = g.createRadialGradient(x, y, 0, x, y, r);
        q.addColorStop(0, `rgba(255,${120 + Math.random() * 110},50,.4)`);
        q.addColorStop(1, 'rgba(120,20,0,0)');
        g.fillStyle = q;
        g.fillRect(0, 0, w, w);
      }
    });
    this.initSparks();
    this.initSprites();
    this.initTracers();
    this.initDecals();
    this.initShells();
    this.gibs = [];
    this.lights = [0, 1].map(() => {
      const l = new THREE.PointLight(0xffa850, 0, 22, 1.7);
      l.userData.life = 0;
      scene.add(l);
      return l;
    });
  }

  initSparks() {
    this.sn = 700;
    this.si = 0;
    this.sp = Array.from({ length: this.sn }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, g: 9, c: [1, 1, 1] }));
    const g = new THREE.BufferGeometry();
    this.sPos = new THREE.BufferAttribute(new Float32Array(this.sn * 6), 3);
    this.sCol = new THREE.BufferAttribute(new Float32Array(this.sn * 6), 3);
    g.setAttribute('position', this.sPos);
    g.setAttribute('color', this.sCol);
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    m.frustumCulled = false;
    this.scene.add(m);
  }

  sparks(pos, n, dir, speed = 6, color = [5, 2.6, 0.8], spread = 0.8, life = 0.45) {
    for (let i = 0; i < n; i++) {
      const s = this.sp[this.si++ % this.sn];
      s.p.copy(pos);
      s.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * spread);
      if (dir) s.v.add(dir);
      s.v.multiplyScalar(speed * (0.35 + Math.random()));
      s.life = s.max = life * (0.5 + Math.random());
      s.c = color;
    }
  }

  initSprites() {
    this.pool = Array.from({ length: 110 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
      s.visible = false;
      this.scene.add(s);
      return { s, life: 0 };
    });
    this.pi = 0;
  }

  puff(pos, { tex = 'smoke', size = 0.5, grow = 1, life = 0.6, color = 0x6a7078, boost = 1, opacity = 0.5, vel, add = false }) {
    const e = this.pool[this.pi++ % this.pool.length];
    const m = e.s.material;
    m.map = this[tex];
    m.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending;
    m.color.set(color).multiplyScalar(boost);
    m.rotation = Math.random() * 6.3;
    m.needsUpdate = true;
    e.s.position.copy(pos);
    e.s.visible = true;
    Object.assign(e, { size, grow, life, max: life, opacity, v: vel ? vel.clone() : null });
    e.s.scale.setScalar(size);
    m.opacity = opacity;
  }

  initTracers() {
    const g = new THREE.CylinderGeometry(0.008, 0.008, 1, 5, 1, true);
    g.rotateX(Math.PI / 2);
    this.tracers = Array.from({ length: 28 }, () => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false;
      m.userData.noAO = true;
      this.scene.add(m);
      return { m, t: 0 };
    });
    this.ti = 0;
  }

  tracer(from, to) {
    const e = this.tracers[this.ti++ % this.tracers.length];
    e.from = from.clone();
    e.dir = to.clone().sub(from);
    e.len = e.dir.length();
    if (e.len < 2) return;
    e.dir.divideScalar(e.len);
    e.t = 0;
    e.m.visible = true;
    e.m.quaternion.setFromUnitVectors(FWD, e.dir);
  }

  initDecals() {
    const t = canvasTex(64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 0, 32, 32, 30);
      q.addColorStop(0, 'rgba(4,4,5,1)');
      q.addColorStop(0.28, 'rgba(8,8,9,.95)');
      q.addColorStop(0.4, 'rgba(120,120,120,.5)');
      q.addColorStop(1, 'rgba(20,20,20,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    });
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3 }), 120);
    this.decals.count = 0;
    this.decals.frustumCulled = false;
    this.decals.userData.noAO = true;
    this.di = 0;
    this.scene.add(this.decals);
    this.dummy = new THREE.Object3D();
  }

  decal(pos, n, size = 0.13) {
    const d = this.dummy;
    d.position.copy(pos).addScaledVector(V.set(n.x, n.y, n.z), 0.006);
    d.quaternion.setFromUnitVectors(FWD, V);
    d.rotateZ(Math.random() * 6.3);
    d.scale.setScalar(size * (0.8 + Math.random() * 0.5));
    d.updateMatrix();
    this.decals.setMatrixAt(this.di++ % 120, d.matrix);
    this.decals.count = Math.min(120, this.di);
    this.decals.instanceMatrix.needsUpdate = true;
  }

  initShells() {
    const g = new THREE.CylinderGeometry(0.007, 0.007, 0.032, 8);
    this.shells = Array.from({ length: 24 }, () => {
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.25 }));
      m.visible = false;
      this.scene.add(m);
      return { m, life: 0, v: new THREE.Vector3() };
    });
    this.shi = 0;
  }

  shell(pos, right, up, big) {
    const e = this.shells[this.shi++ % this.shells.length];
    e.m.position.copy(pos);
    e.m.visible = true;
    e.m.scale.setScalar(big ? 1.5 : 1);
    e.m.material.color.set(big ? 0xc8401c : 0xd9a441);
    e.v.copy(right).multiplyScalar(1.5 + Math.random()).addScaledVector(up, 1.8 + Math.random());
    e.life = 1.6;
  }

  light(pos, color, power, life = 0.12) {
    const l = this.lights.reduce((a, b) => (a.userData.life < b.userData.life ? a : b));
    l.position.copy(pos);
    l.color.set(color);
    l.userData = { life, max: life, power };
  }

  impact(pos, n, metal) {
    V.set(n.x, n.y, n.z);
    this.sparks(pos, metal ? 9 : 5, V.clone(), 4, metal ? [6, 3.4, 1.2] : [2.2, 1.7, 1.1], 0.6, 0.3);
    this.puff(pos.clone().addScaledVector(V, 0.08), { size: 0.16, grow: 1.9, life: 0.5, color: metal ? 0x59616a : 0x8d8d88, opacity: 0.42, vel: V.clone().multiplyScalar(0.6) });
    this.decal(pos, n);
  }

  explosion(pos, r = 3) {
    this.puff(pos, { tex: 'glow', size: r * 2.2, grow: 1, life: 0.16, color: 0xffd9a0, boost: 4, opacity: 1, add: true });
    for (let i = 0; i < 9; i++) {
      V.set(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(r);
      this.puff(pos.clone().addScaledVector(V, 0.5), { tex: 'fire', size: r * 0.5, grow: r * 1.7, life: 0.35 + Math.random() * 0.3, color: 0xffc890, boost: 2.6, opacity: 1, add: true, vel: V.clone().multiplyScalar(1.4) });
      this.puff(pos.clone().addScaledVector(V, 0.4), { size: r * 0.6, grow: r * 0.9, life: 1.3 + Math.random(), color: 0x22262b, opacity: 0.5, vel: V.clone().multiplyScalar(0.5).add(UP) });
    }
    this.sparks(pos, 60, UP.clone().multiplyScalar(0.5), 11, [7, 3, 0.7], 1, 0.9);
    this.light(pos.clone().setY(pos.y + 0.8), 0xffa04a, 420 * r, 0.42);
  }

  scatter(root, from) {
    const parts = [];
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (o.isMesh && !o.userData.ghost && o.parent && o.userData.gib !== false) parts.push(o); });
    parts.slice(0, 26).forEach((o) => {
      this.scene.attach(o);
      const v = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).sub(from).setY(0).normalize();
      v.multiplyScalar(1 + Math.random() * 4).add(V.set((Math.random() - 0.5) * 3, 2 + Math.random() * 4, (Math.random() - 0.5) * 3));
      this.gibs.push({ o, v, w: new THREE.Vector3(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5), life: 3 + Math.random() * 1.5 });
    });
  }

  clear() {
    this.gibs.forEach((g) => this.scene.remove(g.o));
    this.gibs = [];
    this.di = 0;
    this.decals.count = 0;
  }

  update(dt) {
    const P = this.sPos.array;
    const C = this.sCol.array;
    this.sp.forEach((s, i) => {
      const k = i * 6;
      if (s.life <= 0) {
        if (C[k] || C[k + 1]) C.fill(0, k, k + 6);
        return;
      }
      s.life -= dt;
      s.v.y -= s.g * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.02) {
        s.p.y = 0.02;
        s.v.y *= -0.35;
        s.v.x *= 0.6;
        s.v.z *= 0.6;
      }
      const a = Math.max(0, s.life / s.max);
      s.p.toArray(P, k);
      P[k + 3] = s.p.x - s.v.x * 0.022;
      P[k + 4] = s.p.y - s.v.y * 0.022;
      P[k + 5] = s.p.z - s.v.z * 0.022;
      for (let c = 0; c < 3; c++) {
        C[k + c] = s.c[c] * a;
        C[k + 3 + c] = s.c[c] * a * 0.15;
      }
    });
    this.sPos.needsUpdate = this.sCol.needsUpdate = true;

    for (const e of this.pool) {
      if (e.life <= 0) continue;
      e.life -= dt;
      if (e.life <= 0) {
        e.s.visible = false;
        continue;
      }
      const k = e.life / e.max;
      e.s.scale.setScalar(e.size + e.grow * (1 - k * k));
      e.s.material.opacity = e.opacity * Math.min(1, k * 1.6);
      if (e.v) {
        e.s.position.addScaledVector(e.v, dt);
        e.v.multiplyScalar(1 - dt * 1.6);
      }
    }
    for (const e of this.tracers) {
      if (!e.m.visible) continue;
      e.t += dt * 210;
      const l = Math.min(5, e.len * 0.6);
      if (e.t > e.len) {
        e.m.visible = false;
        continue;
      }
      e.m.position.copy(e.from).addScaledVector(e.dir, Math.min(e.len - l / 2, e.t + l / 2));
      e.m.scale.set(1, 1, l);
      e.m.material.color.setRGB(3.6, 2.1, 0.9);
    }
    for (const e of this.shells) {
      if (e.life <= 0) continue;
      e.life -= dt;
      e.v.y -= 9 * dt;
      e.m.position.addScaledVector(e.v, dt);
      if (e.m.position.y < 0.015) {
        e.m.position.y = 0.015;
        e.v.set(e.v.x * 0.4, -e.v.y * 0.3, e.v.z * 0.4);
      }
      e.m.rotation.x += dt * 16 * (e.life > 0.8 ? 1 : 0);
      e.m.rotation.z += dt * 11 * (e.life > 0.8 ? 1 : 0);
      if (e.life <= 0) e.m.visible = false;
    }
    for (const l of this.lights) {
      const u = l.userData;
      if (u.life > 0) {
        u.life -= dt;
        l.intensity = u.power * Math.max(0, u.life / u.max) ** 2;
      } else l.intensity = 0;
    }
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i];
      g.life -= dt;
      g.v.y -= 13 * dt;
      g.o.position.addScaledVector(g.v, dt);
      g.o.rotation.x += g.w.x * dt;
      g.o.rotation.z += g.w.z * dt;
      if (g.o.position.y < 0.12) {
        g.o.position.y = 0.12;
        g.v.set(g.v.x * 0.55, Math.abs(g.v.y) * 0.25, g.v.z * 0.55);
        g.w.multiplyScalar(0.5);
      }
      if (Math.random() < dt * 3 && g.life > 1.5) this.puff(g.o.position, { size: 0.15, grow: 0.5, life: 0.7, color: 0x24282d, opacity: 0.35, vel: UP });
      if (g.life < 0.4) g.o.scale.multiplyScalar(1 - dt * 6);
      if (g.life <= 0) {
        this.scene.remove(g.o);
        this.gibs.splice(i, 1);
      }
    }
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.shock = Math.max(0, this.shock - dt * 2.6);
  }
}
