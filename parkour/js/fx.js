import * as THREE from 'three';

const MAX = 1400;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
const C = new THREE.Color();
const FWD = new THREE.Vector3(0, 0, 1);

export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.glow = glowTexture();
    this.p = [];
    this.next = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3).fill(-9999);
    this.col = new Float32Array(MAX * 3);
    this.size = new Float32Array(MAX);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.glow }, h: { value: 720 } },
      vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;uniform float h;void main(){c=color;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(size*h/max(.5,-v.z),h*.3);}',
      fragmentShader: 'uniform sampler2D map;varying vec3 c;void main(){gl_FragColor=vec4(c*texture2D(map,gl_PointCoord).a,1.);}',
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < MAX; i++) this.p.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, s: 0, r: 0, gg: 0, b: 0 });

    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#59616b', metalness: 0.7, roughness: 0.4 }), 90);
    this.debris.frustumCulled = false;
    this.debris.castShadow = true;
    scene.add(this.debris);
    this.d = Array.from({ length: 90 }, () => ({ life: 0, p: new THREE.Vector3(0, -9999, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 0.1 }));
    this.nd = 0;

    this.bolts = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.045, 0.9, 3, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), 80);
    this.bolts.frustumCulled = false;
    scene.add(this.bolts);

    const ringG = new THREE.RingGeometry(0.86, 1, 64);
    this.rings = Array.from({ length: 10 }, () => {
      const r = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      r.visible = false;
      r.userData = { t: 1, dur: 1, max: 1 };
      scene.add(r);
      return r;
    });
    this.nr = 0;
    this.light = new THREE.PointLight('#ff9a4a', 0, 26, 1.6);
    scene.add(this.light);
    this.muzzle = new THREE.PointLight('#5fe0ff', 0, 9, 1.8);
    scene.add(this.muzzle);
  }

  spawn(x, y, z, vx, vy, vz, life, size, color, k = 1, g = 0) {
    const i = this.next;
    this.next = (i + 1) % MAX;
    C.set(color);
    Object.assign(this.p[i], { life, max: life, vx, vy, vz, g, s: size, r: C.r * k, gg: C.g * k, b: C.b * k });
    this.pos.set([x, y, z], i * 3);
  }

  burst(p, n, color, { speed = 7, size = 0.25, life = 0.5, k = 2, g = 12, vz = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const u = Math.random() * 2 - 1;
      const s = Math.sqrt(1 - u * u);
      const v = speed * (0.3 + Math.random() * 0.8);
      this.spawn(p.x, p.y, p.z, Math.cos(a) * s * v, u * v + 2, Math.sin(a) * s * v + vz, life * (0.5 + Math.random() * 0.7), size * (0.5 + Math.random()), color, k, g);
    }
  }

  chunks(p, n, speed = 9, vz = 0, size = 0.22) {
    for (let i = 0; i < n; i++) {
      const d = this.d[this.nd];
      this.nd = (this.nd + 1) % this.d.length;
      d.life = 1.6;
      d.p.copy(p).add(V.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5));
      d.v.set((Math.random() - 0.5) * speed * 1.6, Math.random() * speed, (Math.random() - 0.5) * speed + vz);
      d.w.set(Math.random() * 14, Math.random() * 14, Math.random() * 14);
      d.s = size * (0.4 + Math.random());
    }
  }

  ring(p, max, dur, color, flat = false) {
    const r = this.rings[this.nr];
    this.nr = (this.nr + 1) % this.rings.length;
    r.visible = true;
    r.position.copy(p);
    r.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
    r.material.color.set(color).multiplyScalar(2);
    r.userData = { t: 0, dur, max };
  }

  explode(p, k = 1, vz = 0) {
    this.burst(p, Math.round(26 * k), '#ff8a2b', { speed: 9 * k, size: 0.55 * k, life: 0.55, k: 2.4, vz });
    this.burst(p, Math.round(14 * k), '#ffe9a8', { speed: 14 * k, size: 0.18, life: 0.5, k: 3, vz });
    this.spawn(p.x, p.y, p.z, 0, 0, vz, 0.22, 4.5 * k, '#ffb45a', 1.6);
    this.chunks(p, Math.round(7 * k), 9, vz);
    this.ring(p, 3.2 * k, 0.4, '#ffa04a');
    this.light.position.copy(p);
    this.light.intensity = 160 * k;
  }

  update(dt, bolts) {
    for (let i = 0; i < MAX; i++) {
      const q = this.p[i];
      if (q.life <= 0) continue;
      q.life -= dt;
      const j = i * 3;
      if (q.life <= 0) {
        this.pos[j + 1] = -9999;
        this.size[i] = 0;
        continue;
      }
      q.vy -= q.g * dt;
      this.pos[j] += q.vx * dt;
      this.pos[j + 1] += q.vy * dt;
      this.pos[j + 2] += q.vz * dt;
      const f = q.life / q.max;
      this.col[j] = q.r * f;
      this.col[j + 1] = q.gg * f;
      this.col[j + 2] = q.b * f;
      this.size[i] = q.s * (0.4 + 0.6 * f);
    }
    for (const n of ['position', 'color', 'size']) this.points.geometry.attributes[n].needsUpdate = true;
    this.d.forEach((d, i) => {
      if (d.life > 0) {
        d.life -= dt;
        d.v.y -= 26 * dt;
        d.p.addScaledVector(d.v, dt);
        d.r.x += d.w.x * dt;
        d.r.y += d.w.y * dt;
      }
      M.compose(d.p, Q.setFromEuler(d.r), S.setScalar(d.life > 0 ? d.s * Math.min(1, d.life * 2) : 0));
      this.debris.setMatrixAt(i, M);
    });
    this.debris.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) {
      const u = r.userData;
      if (!r.visible) continue;
      u.t += dt / u.dur;
      if (u.t >= 1) r.visible = false;
      r.scale.setScalar(Math.max(0.01, u.max * (1 - Math.pow(1 - Math.min(1, u.t), 3))));
      r.material.opacity = 1 - u.t;
    }
    this.light.intensity *= Math.exp(-9 * dt);
    this.muzzle.intensity *= Math.exp(-22 * dt);
    let n = 0;
    for (const b of bolts) {
      if (n >= 80) break;
      M.compose(b.p, Q.setFromUnitVectors(FWD, V.copy(b.v).normalize()), S.setScalar(b.big ? 1.7 : 1));
      this.bolts.setMatrixAt(n, M);
      this.bolts.setColorAt(n, C.set(b.big ? '#ffc02e' : '#39d8ff').multiplyScalar(4));
      n++;
    }
    this.bolts.count = n;
    this.bolts.instanceMatrix.needsUpdate = true;
    if (this.bolts.instanceColor) this.bolts.instanceColor.needsUpdate = true;
  }
}
