import * as THREE from 'three';
import { LANES, SPEED, POWERUPS } from './config.js';
import { ROOF_HW } from './world.js';
import { animateTrooper, collect } from './actors.js';

const PAINTS = ['#c8452e', '#2f6fb3', '#d99a2b', '#3d8f6a', '#8d949c'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

export class Track {
  constructor(scene, world, models, fx) {
    Object.assign(this, { scene, world, models, fx });
    this.pool = {};
    this.props = { tank: models.tank, ac: models.ac };
    this.boneGeo = this.makeBone();
    this.boneMat = new THREE.MeshStandardMaterial({ color: '#ffd76a', metalness: 0.85, roughness: 0.22, emissive: '#ff9d1c', emissiveIntensity: 0.45 });
    this.bones3 = new THREE.InstancedMesh(this.boneGeo, this.boneMat, 260);
    this.bones3.frustumCulled = false;
    scene.add(this.bones3);
    this.paint = PAINTS.map((c) => {
      let m = null;
      models.container.traverse((o) => { if (o.isMesh && o.material.name === 'paint') m = o.material.clone(); });
      m.color.set(c);
      return m;
    });
    this.beamMat = new THREE.MeshStandardMaterial({ color: '#e7b423', roughness: 0.45, metalness: 0.4 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: '#23272e', roughness: 0.5, metalness: 0.6 });
    this.redGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2d1a').multiplyScalar(3), toneMapped: false });
    this.gateMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { time: world.time },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform float time;void main(){float l=smoothstep(.75,1.,abs(sin(u.y*28.+sin(u.x*30.+time*6.)*.25)));float g=smoothstep(.9,1.,abs(sin(u.x*40.)));gl_FragColor=vec4(vec3(1.,.12,.08)*(l*1.5+g*.35+.16),1.);}'
    });
    this.reset();
  }

  makeBone() {
    const s = new THREE.Shape();
    const r = 0.1;
    s.moveTo(-0.17, 0.05);
    s.lineTo(0.17, 0.05);
    s.absarc(0.21, 0.09, r, Math.PI * 1.1, Math.PI * -0.1, true);
    s.absarc(0.21, -0.09, r, Math.PI * 0.1, Math.PI * 0.9, true);
    s.lineTo(-0.17, -0.05);
    s.absarc(-0.21, -0.09, r, Math.PI * 0.1, Math.PI * 0.9 - Math.PI * 2, true);
    s.absarc(-0.21, 0.09, r, Math.PI * 1.1 - Math.PI * 2, Math.PI * -0.1 - Math.PI * 2, true);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 8 });
    g.center();
    return g.scale(1.25, 1.25, 1.25);
  }

  reset() {
    (this.obs || []).forEach((o) => this.release(o));
    (this.roofs || []).forEach((r) => r.dispose());
    this.roofs = [];
    this.obs = [];
    this.bones = [];
    this.end = -12;
    this.y = 0;
    this.count = 0;
    this.boss = false;
    this.lastPower = 0;
  }

  take(type) {
    const free = this.pool[type] || (this.pool[type] = []);
    const m = free.pop() || this.make(type);
    m.visible = true;
    m.scale.setScalar(1);
    m.rotation.set(0, 0, 0);
    this.scene.add(m);
    return m;
  }

  release(o) {
    if (!o.mesh) return;
    this.scene.remove(o.mesh);
    this.pool[o.look].push(o.mesh);
    o.mesh = null;
  }

  slab(g, mat, w, h, l, x, y, z) {
    const m = new THREE.Mesh(this.world.box, mat);
    m.scale.set(w, h, l);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  }

  make(type) {
    const src = { ac: 'ac', container: 'container', barrel: 'barrel', mouse: 'mouse', drone: 'drone', trooper: 'trooper' }[type];
    if (src) {
      const c = this.models[src].clone();
      if (type === 'ac') c.scale.set(1.2, 0.85, 1);
      const g = new THREE.Group();
      g.add(c);
      g.userData.parts = collect(c);
      return g;
    }
    const g = new THREE.Group();
    if (type === 'bar') {
      this.slab(g, this.beamMat, 2.5, 0.5, 0.4, 0, 1.25, 0);
      for (let i = -2; i <= 2; i++) this.slab(g, this.darkMat, 0.24, 0.5, 0.42, i * 0.52, 1.25, 0).rotation.z = 0.5;
      this.slab(g, this.darkMat, 2.5, 1.2, 0.2, 0, 2.05, 0);
      this.slab(g, this.redGlow, 2.3, 0.06, 0.44, 0, 0.98, 0);
      for (const s of [-1, 1]) this.slab(g, this.darkMat, 0.14, 2.7, 0.3, s * 1.24, 1.35, 0);
    } else if (type === 'gate') {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(ROOF_HW * 2 - 1, 4.4), this.gateMat);
      p.position.y = 2.3;
      g.add(p);
      for (const s of [-1, 1]) this.slab(g, this.darkMat, 0.6, 5, 0.8, s * (ROOF_HW - 0.4), 2.5, 0);
      this.slab(g, this.darkMat, ROOF_HW * 2, 0.5, 0.7, 0, 4.7, 0);
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), this.redGlow);
      c.position.set(0, 2.3, 0.3);
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 10, 36), this.darkMat);
      r.position.copy(c.position);
      g.add(c, r);
      g.userData.core = c;
    } else {
      const k = POWERUPS[type];
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d');
      x.font = '84px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(k.icon, 64, 70);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false }));
      s.scale.setScalar(0.95);
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(k.color).multiplyScalar(1.8), wireframe: true, transparent: true, opacity: 0.55, toneMapped: false }));
      g.add(s, b);
      g.userData.spin = b;
    }
    return g;
  }

  add(type, d, lane, y, extra = {}) {
    const look = type === 'low' ? 'ac' : type === 'box' ? 'container' : type;
    const o = { type, look, d, lane, x: lane === null ? 0 : LANES[lane], y, hw: 1, hd: 0.5, y0: y, y1: y + 1, hp: 0, r: 0, ty: 0.6, t: Math.random() * 5, vd: 0, dead: false, ...extra };
    o.mesh = this.take(look);
    if (type === 'box') {
      const m = pick(this.paint);
      o.mesh.traverse((c) => { if (c.isMesh && (c.material.name === 'paint' || this.paint.includes(c.material))) c.material = m; });
    }
    o.mesh.position.set(o.x, y, -d);
    this.obs.push(o);
    return o;
  }

  low(d, l, y) { return this.add('low', d, l, y, { hd: 0.5, y1: y + 1.0 }); }
  bar(d, l, y) { return this.add('bar', d, l, y, { hd: 0.2, y0: y + 0.95, y1: y + 2.7, hw: 1.2 }); }
  box(d, l, y) { return this.add('box', d, l, y, { hd: 2.95, y1: y + 2.6, solid: true, hw: 1.08 }); }
  barrel(d, l, y) { return this.add('barrel', d, l, y, { hd: 0.36, y1: y + 0.95, hw: 0.4, hp: 1, r: 0.75, ty: 0.5 }); }
  mouse(d, l, y, hp) { return this.add('mouse', d, l, y, { hd: 0.4, y1: y + 0.65, hw: 0.5, hp, max: hp, r: 0.75, ty: 0.4, vd: -5, enemy: true }); }
  trooper(d, l, y, hp) { return this.add('trooper', d, l, y, { hd: 0.35, y1: y + 1.7, hw: 0.55, hp, max: hp, r: 0.95, ty: 1.1, enemy: true, cool: 1.1 }); }
  drone(d, l, y, hp) { return this.add('drone', d, l, y, { hp, max: hp, r: 0.95, ty: 3.1, enemy: true, fly: true, cool: 1.6, life: 9 }); }
  gate(d, y, hp) { return this.add('gate', d, null, y, { hw: 9, hd: 0.2, y1: y + 9, hp, max: hp, r: 1.15, ty: 2.3 }); }
  power(d, l, y, kind) { return this.add(kind, d, l, y, { pickup: kind, hw: 0.9, hd: 0.8, y1: y + 2, ty: 1 }); }

  line(d, l, y, n = 6, arc = 0) {
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      this.bones.push({ d: d + i * 1.7, x: LANES[l], y: y + 0.65 + Math.sin(k * Math.PI) * arc, got: false });
    }
  }

  speedAt(d) { return Math.min(SPEED.max, SPEED.start + Math.max(0, d) * SPEED.perMeter); }

  row(d, y, dist) {
    const [a, b, c] = shuffle([0, 1, 2]);
    const hp = 26 * (1 + dist / 2600);
    const script = ['low1', 'bar1', 'box1', 'mouse', 'low3', 'gate', 'drone', 'bar3'];
    const w = [['low1', 2], ['low3', 2], ['bar1', 1.5], ['bar3', 2], ['box1', 2], ['box2', 3], ['mix', 3.5], ['mouse', 4], ['trooper', dist > 300 ? 3.6 : 0], ['drone', dist > 200 ? 3 : 0], ['gate', 1.5], ['barrel', 1.6]];
    let kind = script[this.count];
    if (!kind) {
      let t = Math.random() * w.reduce((s, v) => s + v[1], 0);
      kind = w.find((v) => (t -= v[1]) < 0)[0];
    }
    this.count += 1;
    let free = b;
    const arc = (l) => this.line(d - 4.2, l, y, 6, 1.7);
    if (kind === 'low1') { this.low(d, a, y); arc(a); }
    else if (kind === 'low3') { [0, 1, 2].forEach((l) => this.low(d, l, y)); arc(a); }
    else if (kind === 'bar1') { this.bar(d, a, y); this.line(d - 4, a, y - 0.25); }
    else if (kind === 'bar3') { [0, 1, 2].forEach((l) => this.bar(d, l, y)); this.line(d - 4, a, y - 0.25); }
    else if (kind === 'box1') { this.box(d, a, y); this.line(d - 4, b, y); }
    else if (kind === 'box2') { this.box(d, a, y); this.box(d + 1, b, y); this.line(d - 4, c, y); if (Math.random() < 0.4) this.line(d - 2, a, y + 2.6, 3); free = c; }
    else if (kind === 'mix') { this.box(d, a, y); this.low(d, b, y); this.bar(d, c, y); if (Math.random() < 0.5) arc(b); else this.line(d - 4, c, y - 0.25); free = null; }
    else if (kind === 'mouse') { (dist > 500 ? [a, b, c] : [a, b]).forEach((l, i) => this.mouse(d + 6 + i * 2, l, y, hp * 0.8)); free = null; }
    else if (kind === 'trooper') { this.trooper(d, a, y, hp * 2.2); if (dist > 1200) this.trooper(d + 2, b, y, hp * 2.2); this.line(d - 4, c, y); free = c; }
    else if (kind === 'drone') { this.drone(d, a, y, hp * 1.5); if (dist > 1000) this.drone(d + 4, b, y, hp * 1.5); this.line(d - 4, b, y); }
    else if (kind === 'gate') { this.gate(d + 5, y, hp * 1.7); this.line(d - 4, 1, y); free = null; }
    else if (kind === 'barrel') { this.barrel(d, a, y); this.barrel(d + 0.6, b, y); this.trooper(d + 2.4, a, y, hp * 1.6); this.line(d - 4, c, y); free = null; }
    if (dist > 450 && kind !== 'drone' && Math.random() < 0.28) this.drone(d + 9, Math.floor(Math.random() * 3), y, hp * 1.2);
    if (free !== null && dist - this.lastPower > 170 && Math.random() < 0.5) {
      this.lastPower = dist;
      this.power(d + 1, free, y, pick(['magnet', 'shield', 'over', 'chip', 'chip', 'heart']));
    }
  }

  extend(pd) {
    while (this.end < pd + 260) {
      const d0 = this.end;
      const v = this.speedAt(d0);
      const first = this.roofs.length === 0;
      const len = this.boss ? 90 : first ? 150 : 75 + Math.random() * 65;
      const r = { d0, d1: d0 + len, y: this.y, walls: [] };
      this.roofs.push(r);
      if (this.boss) {
        for (let d = d0 + 6; d < r.d1 - 10; d += 22) this.line(d, Math.floor(Math.random() * 3), r.y, 5);
        this.end = r.d1;
      } else {
        const beat = v * Math.max(0.98, 1.42 - d0 / 7000);
        for (let d = d0 + (first ? 52 : Math.max(9, v * 0.75)); d < r.d1 - v * 0.62; d += beat + Math.random() * 3) this.row(d, r.y, d);
        const wide = d0 > 260 && Math.random() < 0.38;
        const gap = v * (wide ? 1.75 : 0.32 + Math.random() * 0.2);
        this.y = THREE.MathUtils.clamp(this.y + (Math.random() - 0.55) * 2, -3, 3);
        if (this.y > r.y + 0.6) this.y = r.y + 0.6;
        this.end = r.d1 + gap;
        if (wide) {
          const side = Math.random() < 0.5 ? -1 : 1;
          r.walls.push({ side, d0: r.d1 - 1.5, d1: this.end - v * 0.1 });
          for (let d = r.d1 + 3; d < this.end - 3; d += 1.7) this.bones.push({ d, x: side * 3.2, y: r.y + 1.75, got: false });
        } else {
          this.line(r.d1 - 1, Math.floor(Math.random() * 3), r.y, 6, 1.6);
        }
        r.gap = wide ? 'wall' : 'gap';
      }
      this.world.buildRoof(r, this.props);
    }
    while (this.roofs.length && this.roofs[0].d1 < pd - 24) this.roofs.shift().dispose();
  }

  clearAhead(pd) {
    this.obs.forEach((o) => { if (o.d > pd) this.release(o); });
    this.obs = this.obs.filter((o) => o.mesh);
    this.bones = this.bones.filter((b) => b.d <= pd + 5);
    const cur = this.roofs.find((r) => r.d1 > pd - 1) || this.roofs[this.roofs.length - 1];
    this.roofs.filter((r) => r.d0 > cur.d0).forEach((r) => r.dispose());
    this.roofs = this.roofs.filter((r) => r.d0 <= cur.d0);
    if (cur.walls.length) {
      cur.walls = [];
      cur.dispose();
      this.world.buildRoof(cur, this.props);
    }
    cur.gap = null;
    this.end = cur.d1;
    this.y = cur.y;
  }

  roofAt(d) { return this.roofs.find((r) => d >= r.d0 - 0.3 && d <= r.d1 + 0.3); }

  update(dt, time, pd) {
    const E = this.e || (this.e = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() });
    let n = 0;
    this.bones = this.bones.filter((b) => !b.got && b.d > pd - 8);
    for (const b of this.bones) {
      if (n >= 260 || b.d > pd + 150) continue;
      E.e.set(0.35, time * 3 + b.d * 0.35, 0.5);
      E.m.compose(E.p.set(b.x, b.y, -b.d), E.q.setFromEuler(E.e), E.s.setScalar(1));
      this.bones3.setMatrixAt(n++, E.m);
    }
    this.bones3.count = n;
    this.bones3.instanceMatrix.needsUpdate = true;
    for (const o of this.obs) {
      if (!o.mesh) continue;
      o.t += dt;
      const m = o.mesh;
      if (o.fling) {
        o.fling.t += dt;
        m.position.x += o.fling.x * dt;
        m.position.y += (9 - o.fling.t * 24) * dt;
        m.position.z -= o.fling.v * dt;
        m.rotation.x -= 5 * dt;
        m.rotation.z += o.fling.x * 0.4 * dt;
        if (o.fling.t > 1.6) this.release(o);
        continue;
      }
      if (o.vd && o.d < pd + 75) o.d += o.vd * dt;
      const parts = m.userData.parts;
      if (o.type === 'mouse') {
        for (const w of ['wheelFR', 'wheelFL', 'wheelBR', 'wheelBL']) parts[w].rotation.x += dt * 26;
        const r = this.roofAt(o.d);
        if (!r) { this.release(o); continue; }
      } else if (o.type === 'drone') {
        for (let i = 0; i < 4; i++) parts[`rotor${i}`].rotation.y += dt * 42;
      } else if (o.type === 'trooper') {
        m.userData.parts = parts;
        animateTrooper(m, o.t, false);
      } else if (o.type === 'gate') {
        m.userData.core.rotation.y += dt * 3;
      }
      if (m.userData.spin) {
        m.userData.spin.rotation.y += dt * 1.7;
        m.position.set(o.x, o.y + 1.05 + Math.sin(o.t * 3) * 0.12, -o.d);
      } else {
        m.position.set(o.x, o.y + (o.fly ? 3.1 + Math.sin(o.t * 2.4) * 0.22 : 0), -o.d);
      }
      if (o.d < pd - 12) this.release(o);
    }
    this.obs = this.obs.filter((o) => o.mesh);
  }
}
