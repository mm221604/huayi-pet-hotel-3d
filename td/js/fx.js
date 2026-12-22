import * as THREE from 'three';

const MAX = 1400;

class Particles {
  constructor(scene, additive) {
    this.list = [];
    const g = (this.geo = new THREE.BufferGeometry());
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 4);
    this.siz = new Float32Array(MAX * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 2));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { px: { value: 900 } },
      vertexShader: 'attribute vec4 aCol;attribute vec2 aSize;uniform float px;varying vec4 c;varying float k;void main(){c=aCol;k=aSize.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=aSize.x*px/-m.z;}',
      fragmentShader: `varying vec4 c;varying float k;void main(){vec2 p=gl_PointCoord*2.-1.;float d=length(p);float a=k>1.5?max(smoothstep(.12,.0,abs(p.x*p.y)*4.)*smoothstep(1.,.1,d),smoothstep(.35,0.,d)):k>.5?smoothstep(1.,.75,d):smoothstep(1.,0.,d);
        if(a*c.a<.01)discard;gl_FragColor=vec4(c.rgb,c.a*a);
        #include <colorspace_fragment>
        }`
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 6 : 5;
    scene.add(this.points);
  }

  add(p) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push(p);
  }

  update(dt) {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      this.list[n] = p;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = p.vy * drag - p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.grav > 0 && p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.35;
      }
      const u = p.age / p.life;
      this.pos.set([p.x, p.y, p.z], n * 3);
      this.col.set([p.c.r, p.c.g, p.c.b, p.alpha * (u < 0.1 ? u * 10 : 1 - ((u - 0.1) / 0.9) ** 1.5)], n * 4);
      this.siz.set([p.s0 + (p.s1 - p.s0) * u, p.shape], n * 2);
      n += 1;
    }
    this.list.length = n;
    this.geo.setDrawRange(0, n);
    for (const a of Object.values(this.geo.attributes)) a.needsUpdate = true;
  }
}

function ringTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.strokeStyle = g.fillStyle = '#fff';
  if (kind === 'wave') {
    const r = g.createRadialGradient(0, 0, 60, 0, 0, 126);
    r.addColorStop(0, 'rgba(255,255,255,0)');
    r.addColorStop(0.75, 'rgba(255,255,255,.35)');
    r.addColorStop(0.92, 'rgba(255,255,255,1)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(-128, -128, 256, 256);
  } else if (kind === 'glow') {
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 126);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.55, 'rgba(255,255,255,.55)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(-128, -128, 256, 256);
  } else {
    g.lineWidth = 5;
    for (const r of [122, 104, 58]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    g.lineWidth = 3;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i * 2 * Math.PI) / 3 + (k * Math.PI) / 3;
        g.lineTo(Math.cos(a) * 104, Math.sin(a) * 104);
      }
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i * Math.PI) / 6);
      g.beginPath();
      g.ellipse(0, -113, 3, 6, 0, 0, 7);
      g.fill();
      g.restore();
    }
  }
  return new THREE.CanvasTexture(c);
}

const rand = (a, b) => a + Math.random() * (b - a);
const hot = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);

export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.glow = new Particles(scene, true);
    this.soft = new Particles(scene, false);
    this.tex = { wave: ringTexture('wave'), rune: ringTexture('rune'), glow: ringTexture('glow') };
    this.plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.decals = [];
    this.beams = [];
    this.rocks = [];
    this.shake = 0;
    this.eye = new THREE.Vector3(0, 10, 10);
    this.rockGeo = new THREE.IcosahedronGeometry(1, 0);
  }

  _p(sys, o) {
    sys.add({ age: 0, vx: 0, vy: 0, vz: 0, grav: 0, drag: 1.5, alpha: 1, s0: 0.2, s1: 0, shape: 0, life: 0.5, ...o });
  }

  burst(x, y, z, color, n = 12, speed = 3, size = 0.16, { shape = 2, life = 0.55, grav = 5, up = 1 } = {}) {
    const c = hot(color, 1.5);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const v = speed * rand(0.35, 1);
      this._p(this.glow, { x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(0.2, 1) * speed * up, c, s0: size * rand(0.7, 1.4), s1: 0, life: life * rand(0.7, 1.3), grav, shape });
    }
  }

  smoke(x, y, z, color = '#d8d2c8', n = 6, size = 0.5, alpha = 0.5) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const v = rand(0.3, 1.5);
      this._p(this.soft, { x: x + Math.cos(a) * 0.12, y: y + rand(0, 0.2), z: z + Math.sin(a) * 0.12, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(0.3, 1.1), c, s0: size * 0.5, s1: size * rand(1.2, 2), alpha, life: rand(0.5, 1), drag: 2.4 });
    }
  }

  puff(x, y, z, color, size = 0.25, life = 0.35, vy = 0) {
    this._p(this.glow, { x, y, z, vy, c: hot(color, 1.3), s0: size, s1: 0, life });
  }

  explosion(x, y, z, r, color = '#ff9a3c') {
    this._p(this.glow, { x, y: y + 0.3, z, c: hot('#fff0c0', 2.2), s0: r * 1.9, s1: r * 2.4, life: 0.16 });
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * 6.283;
      this._p(this.glow, { x: x + Math.cos(a) * r * 0.3, y: y + rand(0.1, 0.5), z: z + Math.sin(a) * r * 0.3, vx: Math.cos(a) * r * 1.4, vz: Math.sin(a) * r * 1.4, vy: rand(0.5, 1.8), c: hot(color, 1.5), s0: r * 0.75, s1: r * 0.2, life: rand(0.25, 0.45), drag: 4 });
    }
    this.burst(x, y + 0.2, z, '#ffd27a', 10, r * 3.2, 0.13, { up: 1.3, grav: 9 });
    this.smoke(x, y + 0.2, z, '#6d6460', 6, r * 0.75, 0.5);
    this.ring(x, z, r * 1.15, color, 0.35, 'wave');
  }

  ring(x, z, r, color, life = 0.45, kind = 'wave', { y = 0.12, hold = false, spin = 0, alpha = 0.95 } = {}) {
    const m = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ map: this.tex[kind], color: hot(color, 1.35), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, y, z);
    m.renderOrder = 4;
    m.scale.setScalar(hold ? r : r * 0.2);
    this.scene.add(m);
    const d = { m, r, life, age: 0, hold, spin, alpha, dead: false };
    this.decals.push(d);
    return d;
  }

  // 閃電與光束：兩片交叉的發光緞帶
  beam(a, b, color, { life = 0.16, width = 0.06, jag = 0.22, steps = 8 } = {}) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3().subVectors(this.eye, a)).normalize();
    const pos = [];
    const uv = [];
    const idx = [];
    const p = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      p.copy(a).addScaledVector(dir, i / steps);
      if (i && i < steps && jag) p.addScaledVector(side, rand(-jag, jag)).setY(p.y + rand(-jag, jag));
      for (const s of [-1, 1]) {
        pos.push(p.x + side.x * width * 3 * s, p.y + side.y * width * 3 * s, p.z + side.z * width * 3 * s);
        uv.push(s, i / steps);
      }
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    if (!this.beamMat) {
      this.beamMat = (c) => new THREE.ShaderMaterial({
        uniforms: { c: { value: hot(c, 1.4) }, o: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 v;uniform vec3 c;uniform float o;void main(){float d=abs(v.x);vec3 k=mix(c,vec3(2.),smoothstep(.35,.05,d));gl_FragColor=vec4(k,o*(smoothstep(1.,0.,d)*.5+smoothstep(.35,.1,d)));}'
      });
    }
    const m = new THREE.Mesh(g, this.beamMat(color));
    m.frustumCulled = false;
    m.renderOrder = 7;
    this.scene.add(m);
    this.beams.push({ m, life, age: 0 });
  }

  // 被擊毀的機器噴出零件
  debris(x, y, z, colors, n = 6, size = 0.08) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.rockGeo, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.4, metalness: 0.4, flatShading: true }));
      m.scale.set(size * rand(0.6, 1.5), size * rand(0.5, 1), size * rand(0.6, 1.5));
      m.position.set(x, y, z);
      m.castShadow = true;
      this.scene.add(m);
      const a = Math.random() * 6.283;
      this.rocks.push({ m, vx: Math.cos(a) * rand(0.8, 2.6), vz: Math.sin(a) * rand(0.8, 2.6), vy: rand(2, 4.4), age: 0, life: rand(0.8, 1.3), w: rand(-12, 12), s: m.scale.clone() });
    }
  }

  update(dt) {
    this.glow.update(dt);
    this.soft.update(dt);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.decals = this.decals.filter((d) => {
      d.age += dt;
      const u = d.age / d.life;
      if (u >= 1 || d.dead) {
        this.scene.remove(d.m);
        d.m.material.dispose();
        return false;
      }
      if (!d.hold) d.m.scale.setScalar(d.r * (0.2 + 0.8 * (1 - (1 - u) ** 3)));
      d.m.rotation.y += d.spin * dt;
      d.m.material.opacity = d.alpha * (d.hold ? Math.min(1, u * 12, (1 - u) * 5) : 1 - u ** 1.5);
      return true;
    });
    this.beams = this.beams.filter((b) => {
      b.age += dt;
      if (b.age >= b.life) {
        this.scene.remove(b.m);
        b.m.geometry.dispose();
        b.m.material.dispose();
        return false;
      }
      b.m.material.uniforms.o.value = 1 - b.age / b.life;
      return true;
    });
    this.rocks = this.rocks.filter((r) => {
      r.age += dt;
      if (r.age >= r.life) {
        this.scene.remove(r.m);
        r.m.material.dispose();
        return false;
      }
      r.vy -= 12 * dt;
      r.m.position.x += r.vx * dt;
      r.m.position.z += r.vz * dt;
      r.m.position.y += r.vy * dt;
      if (r.m.position.y < 0.06) {
        r.m.position.y = 0.06;
        r.vy *= -0.4;
        r.vx *= 0.6;
        r.vz *= 0.6;
      }
      r.m.rotation.x += r.w * dt;
      r.m.rotation.z += r.w * dt * 0.7;
      r.m.scale.copy(r.s).multiplyScalar(Math.min(1, (r.life - r.age) * 4));
      return true;
    });
  }

  clear() {
    this.glow.list.length = this.soft.list.length = 0;
    for (const d of this.decals) d.dead = true;
    for (const b of this.beams) b.age = b.life;
    for (const r of this.rocks) r.age = r.life;
    this.shake = 0;
    this.update(0);
  }
}
