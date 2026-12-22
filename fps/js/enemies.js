import * as THREE from 'three';
import { ENEMIES } from './config.js';
import { mergeJoints, robotMaterial } from './merge.js';

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const D = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class Enemies {
  constructor(game, assets, metal) {
    this.g = game;
    this.list = [];
    this.shots = [];
    this.marks = [];
    this.flowT = 0;
    this.steerV = { x: 0, z: 0 };
    const detail = Object.fromEntries(['map', 'normalMap', 'roughnessMap'].map((k) => {
      const t = metal[k].clone();
      t.repeat.set(1.3, 1.3);
      return [k, t];
    }));
    const material = robotMaterial(detail);
    this.models = {};
    for (const type of Object.keys(ENEMIES)) {
      const m = assets[type].scene;
      mergeJoints(m, material, 4);
      this.models[type] = m;
    }
    this.ghost = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { a: { value: 0 } },
      vertexShader: 'varying vec3 n,v; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-m.xyz; gl_Position=projectionMatrix*m; }',
      fragmentShader: 'uniform float a; varying vec3 n,v; void main(){ float f=pow(clamp(1.-abs(dot(normalize(n),normalize(v))),0.,1.),1.6); gl_FragColor=vec4(vec3(1.6,.25,.08)*(f+.1)*a,1.); }'
    });
    this.boltGeo = new THREE.CapsuleGeometry(0.045, 0.5, 4, 8);
    this.boltGeo.rotateX(Math.PI / 2);
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 1.3, 0.5) });
    this.markGeo = new THREE.RingGeometry(0.86, 1, 48);
    this.markGeo.rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 40);
    this.discGeo.rotateX(-Math.PI / 2);
  }

  spawn(type, x, z) {
    if (type === 'boss') this.flowT = 0;
    const cfg = ENEMIES[type];
    const obj = this.models[type].clone(true);
    const nodes = {};
    const meshes = [];
    obj.traverse((o) => {
      if (o.name) nodes[o.name] = o;
      if (o.isMesh) meshes.push(o);
    });
    const ghosts = meshes.map((m) => {
      const gm = new THREE.Mesh(m.geometry, this.ghost);
      gm.userData.ghost = gm.userData.noAO = true;
      gm.visible = false;
      m.add(gm);
      return gm;
    });
    const hp = cfg.hp * this.g.diff.hp;
    const e = {
      type, cfg, obj, nodes, ghosts, hp, maxHp: hp, pos: new THREE.Vector3(x, cfg.flying ? 4 : 0, z), yaw: Math.atan2(this.g.player.pos.x - x, this.g.player.pos.z - z),
      phase: Math.random() * 6, spawnT: 0.8, fireT: 0.9 + Math.random() * 1.6, burst: 0, strafe: Math.random() < 0.5 ? -1 : 1, strafeT: 0, speed: 0, flinch: 0, seen: 0,
      range: 8 + Math.random() * 9, alt: 2.9 + Math.random() * 1.9, attack: null, attackT: 2.5, dead: false, vel: new THREE.Vector3(), beep: 0, step: 0, enraged: false
    };
    obj.position.copy(e.pos);
    this.g.scene.add(obj);
    this.list.push(e);
    A.copy(e.pos).setY(0.05);
    this.g.fx.light(A.clone().setY(1.4), 0x54c8ff, 260, 0.5);
    this.g.fx.puff(A.clone().setY(1), { tex: 'glow', size: 0.6, grow: 3.4, life: 0.35, color: 0x59cfff, boost: 2.4, opacity: 1, add: true });
    this.g.fx.sparks(A.clone().setY(0.4), 26, UP, 6, [0.8, 3.6, 6], 0.5, 0.6);
    this.g.sound('whoosh', e.pos, 0.6);
    return e;
  }

  clear() {
    this.list.forEach((e) => this.g.scene.remove(e.obj));
    this.shots.forEach((s) => this.g.scene.remove(s.m));
    this.marks.forEach((m) => this.g.scene.remove(m.o));
    this.list = [];
    this.shots = [];
    this.marks = [];
  }

  rayHit(o, d, max) {
    let best = null;
    let t = max;
    for (const e of this.list) {
      if (e.dead || e.spawnT > 0.35) continue;
      const s = Math.sin(e.yaw);
      const c = Math.cos(e.yaw);
      for (const [hx, hy, hz, r, crit] of e.cfg.hits) {
        A.set(e.pos.x + hx * c + hz * s - o.x, e.pos.y + hy - o.y, e.pos.z - hx * s + hz * c - o.z);
        const b = A.dot(d);
        const q = A.lengthSq() - b * b;
        if (b < 0 || q > r * r) continue;
        const k = b - Math.sqrt(r * r - q);
        if (k > 0 && k < t) {
          t = k;
          best = { e, t: k, crit: !!crit };
        }
      }
    }
    return best;
  }

  damage(e, amount, point, crit, dir) {
    if (e.dead) return false;
    e.hp -= amount;
    e.flinch = Math.min(1, e.flinch + amount / 60);
    e.seen = 4;
    if (point) this.g.fx.sparks(point, crit ? 18 : 9, dir ? D.copy(dir).multiplyScalar(-0.7) : null, 6, crit ? [8, 5, 1.4] : [5, 2.6, 0.9], 0.8, 0.4);
    if (e.type === 'boss' && !e.enraged && e.hp < e.maxHp * 0.5) {
      e.enraged = true;
      this.g.onBossRage(e);
    }
    if (e.hp > 0) return false;
    this.kill(e);
    return true;
  }

  kill(e) {
    e.dead = true;
    const c = A.copy(e.pos).setY(e.pos.y + (e.type === 'boss' ? 2.8 : e.type === 'trooper' ? 1 : 0.2)).clone();
    e.ghosts.forEach((m) => m.removeFromParent());
    this.g.fx.scatter(e.obj, c);
    this.g.scene.remove(e.obj);
    const r = { trooper: 1.3, drone: 1.3, mouse: 2.6, boss: 6 }[e.type];
    this.g.fx.explosion(c, r);
    this.g.sound('boom', c, e.type === 'boss' ? 1.4 : 0.6);
    this.list.splice(this.list.indexOf(e), 1);
    if (e.type === 'mouse') this.blast(c, 3, 60, true);
    this.g.onKill(e, c);
  }

  blast(pos, radius, dmg, friendly, player = !friendly) {
    if (friendly) {
      for (const e of [...this.list]) {
        A.copy(e.pos).setY(e.pos.y + (e.cfg.flying ? 0 : Math.min(1, e.cfg.eye)));
        const d = Math.max(0, A.distanceTo(pos) - e.cfg.radius);
        if (d < radius && !e.dead) this.damage(e, dmg * (1 - (d / radius) * 0.65), null, false);
      }
    }
    if (player) {
      B.copy(this.g.player.pos).setY(this.g.player.pos.y + 0.7);
      const d = B.distanceTo(pos);
      if (d < radius) this.g.hurt(dmg * (1 - (d / radius) * 0.6), pos);
    }
    const dd = pos.distanceTo(this.g.player.pos);
    this.g.fx.shake = Math.min(1.6, this.g.fx.shake + Math.max(0, 1.2 - dd / 18));
    if (dd < 7) this.g.fx.shock = Math.min(1, this.g.fx.shock + 0.7);
  }

  shoot(from, spread, dmg, speed = 27) {
    const p = this.g.player;
    B.copy(p.pos).setY(p.pos.y + 0.85);
    const lead = from.distanceTo(B) / speed;
    B.addScaledVector(p.vel, lead * 0.35);
    const s = spread * this.g.diff.aim;
    D.copy(B).sub(from).normalize();
    D.x += (Math.random() - 0.5) * s;
    D.y += (Math.random() - 0.5) * s * 0.6;
    D.z += (Math.random() - 0.5) * s;
    D.normalize();
    const m = new THREE.Mesh(this.boltGeo, this.boltMat);
    m.userData.noAO = true;
    m.position.copy(from);
    m.lookAt(A.copy(from).add(D));
    this.g.scene.add(m);
    this.shots.push({ m, v: D.clone().multiplyScalar(speed), dmg, life: 3 });
    this.g.fx.puff(from, { tex: 'glow', size: 0.5, grow: 0.3, life: 0.07, color: 0xff6a3a, boost: 3, opacity: 1, add: true });
    this.g.sound('enemyShot', from, 0.55);
  }

  updateShots(dt) {
    const p = this.g.player;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      const len = s.v.length() * dt;
      D.copy(s.v).normalize();
      const hit = this.g.world.phys.ray(s.m.position, D, len + 0.05);
      B.copy(p.pos).setY(Math.max(p.pos.y + 0.35, Math.min(p.pos.y + 1.15, s.m.position.y)));
      A.copy(B).sub(s.m.position);
      const along = Math.max(0, Math.min(len, A.dot(D)));
      const miss = A.addScaledVector(D, -along).length();
      let gone = false;
      if (miss < 0.36 && (!hit || along < hit.t)) {
        this.g.hurt(s.dmg, s.m.position);
        gone = true;
      } else if (hit) {
        const pt = s.m.position.clone().addScaledVector(D, hit.t);
        this.g.fx.sparks(pt, 8, A.set(hit.n.x, hit.n.y, hit.n.z), 4, [7, 1.6, 0.6], 0.6, 0.3);
        this.g.fx.decal(pt, hit.n, 0.16);
        gone = true;
      }
      s.life -= dt;
      if (gone || s.life <= 0) {
        this.g.scene.remove(s.m);
        this.shots.splice(i, 1);
      } else s.m.position.addScaledVector(s.v, dt);
    }
  }

  mark(x, z, r, delay, dmg) {
    const o = new THREE.Group();
    const ring = new THREE.Mesh(this.markGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.6, 0.2), transparent: true, depthWrite: false }));
    const disc = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.12, 0.05), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.scale.setScalar(r);
    ring.userData.noAO = disc.userData.noAO = true;
    o.add(ring, disc);
    o.position.set(x, 0.04, z);
    this.g.scene.add(o);
    const rocket = new THREE.Mesh(this.boltGeo, this.boltMat);
    rocket.scale.setScalar(2.4);
    rocket.visible = false;
    rocket.userData.noAO = true;
    o.add(rocket);
    rocket.rotation.x = Math.PI / 2;
    this.marks.push({ o, disc, rocket, r, t: delay, max: delay, dmg });
  }

  updateMarks(dt) {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      m.t -= dt;
      m.disc.scale.setScalar(Math.max(0.01, m.r * (1 - m.t / m.max)));
      if (m.t < 0.5) {
        m.rocket.visible = true;
        m.rocket.position.y = m.t * 45;
      }
      if (m.t <= 0) {
        const p = m.o.position.clone().setY(0.4);
        this.g.fx.explosion(p, m.r * 0.8);
        this.g.sound('boom', p, 0.8);
        this.blast(p, m.r + 0.4, m.dmg, false);
        this.g.scene.remove(m.o);
        this.marks.splice(i, 1);
      }
    }
  }

  update(dt) {
    const g = this.g;
    const P = g.player.pos;
    const ph = g.world.phys;
    this.flowT -= dt;
    if (this.flowT <= 0 || !this.flowS) {
      this.flowT = 0.28;
      this.flowS = ph.flow(ph.gridS, P.x, P.z);
      if (this.list.some((e) => e.type === 'boss')) this.flowL = ph.flow(ph.gridL, P.x, P.z);
    }
    const eye = B.copy(P).setY(P.y + 1).clone();
    for (const e of [...this.list]) {
      if (e.dead) continue;
      e.phase += dt;
      e.flinch = Math.max(0, e.flinch - dt * 4);
      if (e.spawnT > 0) {
        e.spawnT -= dt;
        e.obj.scale.setScalar(Math.max(0.01, 1 - Math.max(0, e.spawnT) / 0.8));
        if (e.spawnT <= 0) e.obj.scale.setScalar(1);
      }
      A.copy(e.pos).setY(e.pos.y + e.cfg.eye);
      e.losT = (e.losT || 0) - dt;
      if (e.losT <= 0) {
        e.losT = 0.18 + Math.random() * 0.1;
        e.los = ph.clear(A, eye);
      }
      const dx = P.x - e.pos.x;
      const dz = P.z - e.pos.z;
      const dist = Math.hypot(dx, dz);
      const want = Math.atan2(dx, dz);
      this[e.type](e, dt, dist, dx / (dist || 1), dz / (dist || 1), want);
      if (e.dead) continue;
      e.obj.position.copy(e.pos);
      e.obj.rotation.y = e.yaw;
    }
    this.updateShots(dt);
    this.updateMarks(dt);
    const a = g.scent;
    this.ghost.uniforms.a.value = a;
    for (const e of this.list) for (const m of e.ghosts) m.visible = a > 0.02;
  }

  turn(e, want, dt, rate) {
    const d = Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw));
    e.yaw += Math.max(-rate * dt, Math.min(rate * dt, d));
    return Math.abs(d);
  }

  walk(e, dt, mx, mz, speed) {
    for (const o of this.list) {
      if (o === e || o.cfg.flying !== e.cfg.flying) continue;
      const x = e.pos.x - o.pos.x;
      const z = e.pos.z - o.pos.z;
      const d = Math.hypot(x, z);
      const min = e.cfg.radius + o.cfg.radius + 0.5;
      if (d < min && d > 0.01) {
        mx += (x / d) * (1 - d / min) * 1.6;
        mz += (z / d) * (1 - d / min) * 1.6;
      }
    }
    const l = Math.hypot(mx, mz);
    if (l > 1) {
      mx /= l;
      mz /= l;
    }
    const ox = e.pos.x;
    const oz = e.pos.z;
    const r = this.g.world.phys.move(e.pos, e.cfg.radius, e.type === 'boss' ? 4 : 1.2, mx * speed * dt, 0, mz * speed * dt);
    e.speed = Math.hypot(e.pos.x - ox, e.pos.z - oz) / Math.max(dt, 1e-4);
    return r.wall;
  }

  follow(e, dt, speed, big) {
    const ph = this.g.world.phys;
    ph.steer(big ? this.flowL : this.flowS, big ? ph.gridL : ph.gridS, e.pos.x, e.pos.z, this.steerV);
    this.walk(e, dt, this.steerV.x, this.steerV.z, speed);
    return Math.atan2(this.steerV.x, this.steerV.z);
  }

  gait(e, stride, amount) {
    const s = Math.min(1, e.speed / 2.2);
    e.step += e.speed * stride * 0.016;
    const n = e.nodes;
    const a = Math.sin(e.step) * amount * s;
    n.legL.rotation.x = -a;
    n.legR.rotation.x = a;
    n.shinL.rotation.x = Math.max(0, Math.cos(e.step)) * amount * 1.3 * s;
    n.shinR.rotation.x = Math.max(0, -Math.cos(e.step)) * amount * 1.3 * s;
    return Math.abs(Math.cos(e.step)) * s;
  }

  trooper(e, dt, dist, ux, uz, want) {
    let face = want;
    if (e.los) e.seen = 3;
    else e.seen -= dt;
    if (e.los && dist < 26) {
      e.strafeT -= dt;
      if (e.strafeT <= 0) {
        e.strafeT = 0.9 + Math.random() * 1.6;
        e.strafe = [-1, 1, -1, 1, 0][(Math.random() * 5) | 0];
      }
      const f = dist > e.range + 3 ? 0.8 : dist < e.range - 3 ? -0.8 : 0;
      const slow = e.burst > 0 ? 0.35 : 0.8;
      if (this.walk(e, dt, ux * f - uz * e.strafe, uz * f + ux * e.strafe, e.cfg.speed * slow)) e.strafe *= -1;
    } else face = this.follow(e, dt, e.cfg.speed);
    const off = this.turn(e, face, dt, 6);
    e.fireT -= dt;
    if (e.los && dist < 34 && off < 0.4 && e.fireT <= 0 && e.spawnT <= 0) {
      if (!e.burst) e.burst = 3 + ((Math.random() * 2) | 0);
      e.nodes.armR.updateWorldMatrix(true, false);
      A.set(0, -0.15, 0.78).applyMatrix4(e.nodes.armR.matrixWorld);
      this.shoot(A.clone(), 0.055, 8);
      e.recoil = 1;
      e.burst -= 1;
      e.fireT = e.burst ? 0.13 : 1.5 + Math.random() * 1.5;
    }
    e.recoil = Math.max(0, (e.recoil || 0) - dt * 8);
    const lift = this.gait(e, 170, 0.62);
    const n = e.nodes;
    n.body.position.y = lift * 0.03;
    n.body.rotation.x = Math.min(0.14, e.speed * 0.03) - e.flinch * 0.22;
    n.head.rotation.y = Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw))));
    n.head.rotation.x = -e.flinch * 0.35;
    n.armR.rotation.x = -0.1 - e.recoil * 0.12;
    n.armL.rotation.set(-0.12, 0, 0.2);
  }

  mouse(e, dt, dist) {
    const near = dist < 5 && e.los;
    const face = this.follow(e, dt, e.cfg.speed * (near ? 1.2 : 1) * (e.spawnT > 0 ? 0 : 1));
    this.turn(e, face, dt, 9);
    e.beep -= dt;
    if (e.beep <= 0) {
      e.beep = Math.max(0.08, Math.min(0.8, dist * 0.05));
      if (dist < 16) this.g.sound('beep', e.pos, 0.7);
    }
    for (const k of ['wheelFL', 'wheelFR', 'wheelBL', 'wheelBR']) e.nodes[k].rotation.x += e.speed * dt * 9;
    e.nodes.body.position.y = Math.abs(Math.sin(e.phase * 21)) * 0.02;
    e.nodes.body.rotation.z = Math.sin(e.phase * 15) * 0.03;
    if (dist < 1.35 && Math.abs(this.g.player.pos.y - e.pos.y) < 1.6) {
      A.copy(e.pos).setY(0.4);
      const c = A.clone();
      this.g.hurt(26, c);
      e.suicide = true;
      this.kill(e);
      this.g.fx.shake = 1.1;
      this.g.fx.shock = 0.9;
    }
  }

  drone(e, dt, dist, ux, uz, want) {
    this.turn(e, want, dt, 4);
    e.strafeT -= dt;
    if (e.strafeT <= 0) {
      e.strafeT = 1.4 + Math.random() * 2;
      e.strafe = Math.random() < 0.5 ? -1 : 1;
    }
    const f = dist > 13 ? 1 : dist < 7 ? -1 : 0;
    D.set(ux * f - uz * e.strafe * 0.8, 0, uz * f + ux * e.strafe * 0.8);
    const y = this.g.player.pos.y + e.alt + (e.los ? 0 : 1.9);
    D.y = Math.max(-1, Math.min(1, y - e.pos.y));
    e.vel.lerp(D.multiplyScalar(e.cfg.speed), 1 - Math.exp(-2.2 * dt));
    const b = this.g.world.phys.bounds;
    const r = this.g.world.phys.move(e.pos, 0.45, 0.5, e.vel.x * dt, e.vel.y * dt, e.vel.z * dt);
    if (r.wall) {
      e.strafe *= -1;
      e.vel.y = 3;
    }
    e.pos.x = Math.max(b.minX + 1.5, Math.min(b.maxX - 1.5, e.pos.x));
    e.pos.z = Math.max(b.minZ + 1.5, Math.min(b.maxZ - 1.5, e.pos.z));
    e.pos.y = Math.max(1.4, e.pos.y);
    e.nodes.body.position.y = Math.sin(e.phase * 2.6) * 0.09;
    e.nodes.body.rotation.set(0.16 + e.flinch * 0.4, 0, Math.sin(e.phase * 1.9) * 0.08 - e.strafe * 0.12);
    for (let i = 0; i < 4; i++) e.nodes[`rotor${i}`].rotation.y += dt * 42;
    e.fireT -= dt;
    if (e.los && dist < 30 && e.fireT <= 0 && e.spawnT <= 0) {
      if (!e.burst) e.burst = 4;
      const c = Math.cos(e.yaw);
      const s = Math.sin(e.yaw);
      const side = e.burst % 2 ? 0.09 : -0.09;
      this.shoot(new THREE.Vector3(e.pos.x + side * c + 0.42 * s, e.pos.y - 0.13, e.pos.z - side * s + 0.42 * c), 0.075, 5);
      e.burst -= 1;
      e.fireT = e.burst ? 0.11 : 1.9 + Math.random() * 1.3;
    }
  }

  boss(e, dt, dist, ux, uz, want) {
    const g = this.g;
    const n = e.nodes;
    const rage = e.enraged ? 1.4 : 1;
    let moving = 0;
    e.attackT -= dt * rage;
    if (!e.attack && e.attackT <= 0 && e.spawnT <= 0) {
      const pick = dist < 5.5 ? 'stomp' : e.last === 'gun' || !e.los ? 'missile' : 'gun';
      e.attack = e.last = pick;
      e.t = 0;
      e.shot = 0;
      g.sound('warn', e.pos, 1);
    }
    if (e.attack) {
      e.t += dt;
      if (e.attack === 'gun') {
        this.turn(e, want, dt, 0.9 * rage);
        if (e.t > 0.9 && e.t < 3.5) {
          e.shot -= dt;
          if (e.shot <= 0) {
            e.shot = 0.1;
            e.side = -(e.side || 1);
            const arm = n[e.side > 0 ? 'armL' : 'armR'];
            arm.updateWorldMatrix(true, false);
            A.set(0, -0.68, 1.5).applyMatrix4(arm.matrixWorld);
            this.shoot(A.clone(), 0.13, 5, 30);
          }
        }
        if (e.t > 3.9) this.endAttack(e, 1.6);
      } else if (e.attack === 'missile') {
        this.turn(e, want, dt, 1.5);
        const total = e.enraged ? 10 : 7;
        if (e.t > 0.7 && e.shot < total && e.t > 0.7 + e.shot * 0.17) {
          const p = g.player.pos;
          const lead = e.shot % 3 === 0 ? 0.9 : 0;
          const j = e.shot % 3 === 0 ? 0.5 : 5.5;
          this.mark(p.x + g.player.vel.x * lead + (Math.random() - 0.5) * 2 * j, p.z + g.player.vel.z * lead + (Math.random() - 0.5) * 2 * j, 2.3, 1.45, 18);
          n.body.updateWorldMatrix(true, false);
          A.set(e.shot % 2 ? 0.62 : -0.62, 3.9, 0.3).applyMatrix4(n.body.matrixWorld);
          g.fx.puff(A, { size: 0.7, grow: 1.6, life: 0.9, color: 0x8a8f96, opacity: 0.6, vel: UP });
          g.fx.sparks(A, 12, UP, 9, [7, 3, 0.8], 0.4, 0.5);
          g.sound('whoosh', e.pos, 0.9);
          e.shot += 1;
        }
        if (e.t > 3.2) {
          if (e.enraged) for (let i = 0; i < 2; i++) this.spawn('mouse', e.pos.x + (i ? 2.4 : -2.4), e.pos.z + 1.5);
          this.endAttack(e, 2);
        }
      } else {
        n.body.position.y = e.t < 0.75 ? -0.35 * (e.t / 0.75) : 0;
        if (e.t > 0.75 && !e.shot) {
          e.shot = 1;
          A.copy(e.pos).setY(0.3);
          const c = A.clone();
          g.fx.explosion(c, 3);
          g.fx.shake = 1.5;
          g.sound('stomp', c, 1.4);
          if (dist < 6 && g.player.pos.y < 0.9) {
            g.hurt(22, c);
            g.player.vel.y = 5;
            g.player.push.set(ux * 11, 0, uz * 11);
          }
        }
        if (e.t > 1.4) this.endAttack(e, 1.4);
      }
      e.speed = 0;
    } else {
      const face = dist > 4.5 ? this.follow(e, dt, e.cfg.speed * rage, true) : want;
      this.turn(e, e.los ? want : face, dt, 1.4);
      moving = 1;
    }
    const before = Math.sin(e.step);
    this.gait(e, 62, 0.42);
    if (moving && before * Math.sin(e.step) < 0) {
      g.sound('stomp', e.pos, 0.7);
      g.fx.shake = Math.max(g.fx.shake, Math.max(0, 0.5 - dist / 45));
    }
    if (e.attack !== 'stomp') n.body.position.y = Math.abs(Math.cos(e.step)) * 0.09 * moving;
    const aim = e.attack === 'gun' ? Math.atan2(1.3, Math.max(3, dist)) : 0.12 * Math.sin(e.phase);
    n.armL.rotation.x = n.armR.rotation.x = aim;
    n.head.rotation.y = Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw))));
    n.head.rotation.x = 0.16;
    if (e.enraged && Math.random() < dt * 9) {
      A.set((Math.random() - 0.5) * 1.6, 2.4 + Math.random() * 1.6, (Math.random() - 0.5) * 1.2).applyMatrix4(e.obj.matrixWorld);
      g.fx.puff(A, { size: 0.4, grow: 1.4, life: 1.1, color: 0x1c1f23, opacity: 0.6, vel: UP });
      g.fx.sparks(A, 5, null, 3, [6, 2.6, 0.8], 1, 0.4);
    }
  }

  endAttack(e, wait) {
    e.attack = null;
    e.attackT = wait + Math.random();
  }
}
