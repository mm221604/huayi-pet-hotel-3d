import * as THREE from 'three';
import { TOWERS, HEROES, ENEMIES, DIFFS, GUARD_SKILL, towerStats, endlessWave } from './config.js';
import { kitMaterial } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (from, to, k) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * Math.min(1, k);
};
const CREW = Object.fromEntries(Object.values(TOWERS).map((t) => [t.id, t.crew]));
export const HERO_XP = [90, 260, 560, 1050];
const BETWEEN = 14;

function glowMat(color, k = 1.6) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
}
const SHOT = {
  arrow: { geo: new THREE.ConeGeometry(0.035, 0.46, 6).rotateX(Math.PI / 2), mat: glowMat('#ffe9a8', 1.2), speed: 15, trail: ['#fff0c0', 0.09, 0.14] },
  snipe: { geo: new THREE.ConeGeometry(0.05, 0.9, 6).rotateX(Math.PI / 2), mat: glowMat('#8fd0ff'), speed: 30, trail: ['#9fd8ff', 0.18, 0.22] },
  orb: { geo: new THREE.SphereGeometry(0.11, 12, 8), mat: glowMat('#c79bff'), speed: 9, trail: ['#b07bff', 0.24, 0.32] },
  star: { geo: new THREE.OctahedronGeometry(0.17), mat: glowMat('#ff9be0'), speed: 9, trail: ['#ff8fe0', 0.3, 0.36] },
  curse: { geo: new THREE.OctahedronGeometry(0.15), mat: glowMat('#7dffa8'), speed: 9, trail: ['#5dff8a', 0.28, 0.36] },
  bomb: { geo: new THREE.SphereGeometry(0.15, 12, 8), mat: new THREE.MeshStandardMaterial({ color: '#2b2c34', roughness: 0.35, metalness: 0.7 }), arc: 2.4, time: 0.75, trail: ['#ffb060', 0.16, 0.25] },
  lava: { geo: new THREE.IcosahedronGeometry(0.2, 0), mat: glowMat('#ff7a2a', 1.8), arc: 2.8, time: 0.8, trail: ['#ff8a3a', 0.34, 0.4] },
  rocket: { geo: new THREE.CapsuleGeometry(0.06, 0.24, 3, 8).rotateX(Math.PI / 2), mat: glowMat('#fff3da', 1.05), speed: 8.5, lift: 1.5, trail: ['#ffa040', 0.26, 0.3] },
  ice: { geo: new THREE.OctahedronGeometry(0.13).scale(0.7, 0.7, 1.7), mat: glowMat('#9fe6ff', 1.3), speed: 10, trail: ['#a8ecff', 0.2, 0.3] },
  lance: { geo: new THREE.OctahedronGeometry(0.16).scale(0.6, 0.6, 3.4), mat: glowMat('#8fe0ff', 1.5), speed: 17, trail: ['#a8ecff', 0.28, 0.3] },
  shell: { geo: new THREE.SphereGeometry(0.2, 12, 8), mat: glowMat('#ff5a3a'), arc: 3.2, time: 1.0, trail: ['#ff7a5a', 0.3, 0.35] }
};

export class Battle {
  constructor({ scene, kit, map, fx, audio, heroId, diffId, upgrades, endless, onEvent }) {
    Object.assign(this, { scene, kit, map, fx, audio, onEvent, endless, upgrades });
    this.diff = DIFFS[diffId];
    this.gold = map.def.startGold + upgrades.treasury * 25 + (endless ? 120 : 0);
    this.maxLives = this.lives = map.def.lives + upgrades.walls * 2;
    this.dmgMult = 1 + upgrades.smithy * 0.06;
    this.rangeMult = 1 + upgrades.academy * 0.02;
    this.cdMult = 1 - upgrades.crest * 0.07;
    this.total = endless ? Infinity : map.def.waves.length;
    this.wave = 0;
    this.countdown = null;
    this.queue = [];
    this.enemies = [];
    this.towers = [];
    this.shots = [];
    this.pools = [];
    this.guards = [];
    this.later = [];
    this.popups = [];
    this.kills = 0;
    this.time = 0;
    this.over = false;
    this.won = false;
    this.guardCd = 0;
    this.enemyMats = [];
    this.root = new THREE.Group();
    scene.add(this.root);
    this.hero = this._unit(HEROES[heroId].model, { ...HEROES[heroId], block: HEROES[heroId].block }, ...map.def.heroStart, 1.22);
    Object.assign(this.hero, { isHero: true, def: HEROES[heroId], q: 0, e: 0, level: 1, xp: 0, goal: null });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: this.hero.def.accent, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.position.y = 0.05;
    this.hero.root.add(ring);

    this.range = new THREE.Group();
    const edge = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthTest: false }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.13, depthTest: false }));
    edge.renderOrder = fill.renderOrder = 3;
    this.range.add(edge, fill);
    this.range.visible = false;
    this.root.add(this.range);
  }

  // ---------- 單位 ----------
  _unit(model, st, x, z, scale) {
    const mat = kitMaterial();
    const m = this.kit.make(`c_${model}`, mat);
    m.scale.setScalar(scale);
    const root = new THREE.Group();
    root.add(m);
    root.position.set(x, this.map.height(x, z), z);
    this.root.add(root);
    return { model: m, parts: m.userData.parts, mat, root, x, z, hp: st.maxHp, maxHp: st.maxHp, damage: st.damage, range: st.range, rate: st.rate, block: st.block, melee: st.melee, cd: 0, alive: true, respawn: 0, yaw: 0, swing: 0, moving: false, phase: Math.random() * 6, holding: 0, flash: 0 };
  }

  _animateUnit(u, dt) {
    u.phase += dt * (u.moving ? 13 : 3);
    u.swing = Math.max(0, u.swing - dt * 3.6);
    u.flash = Math.max(0, u.flash - dt * 5);
    u.mat.userData.tint.value.set(1, 0.35, 0.3, u.flash * 0.7);
    const { head, armL, armR, tail } = u.parts;
    const s = Math.sin(u.phase);
    const hop = u.moving ? Math.abs(s) * 0.1 : 0;
    u.root.position.set(u.x, this.map.height(u.x, u.z) + hop, u.z);
    u.root.rotation.y = u.yaw;
    u.root.rotation.z = u.moving ? s * 0.06 : 0;
    const w = Math.sin(u.swing * Math.PI);
    armL.rotation.x = u.moving ? s * 0.8 : s * 0.05;
    armR.rotation.x = (u.moving ? -s * 0.6 : 0) - w * 2.3;
    head.rotation.z = u.moving ? -s * 0.05 : s * 0.03;
    head.rotation.x = -w * 0.15;
    tail.rotation.y = Math.sin(u.phase * 1.3) * 0.5;
  }

  moveHero(x, z) {
    if (this.over || !this.hero.alive || this.map.inside(x, z) > 0.93) return false;
    this.hero.goal = { x, z };
    this.fx.ring(x, z, 0.5, this.hero.def.accent, 0.5, 'wave');
    return true;
  }

  _damageUnit(u, amount) {
    if (!u.alive) return;
    u.hp -= amount;
    u.flash = 1;
    if (u.hp > 0) return;
    u.alive = false;
    u.root.visible = false;
    this.fx.smoke(u.x, 0.4, u.z, '#ffffff', 8, 0.5, 0.6);
    if (u.isHero) {
      u.respawn = 9;
      u.goal = null;
      this.onEvent('toast', `${u.def.name.split('・')[1]}需要休息 9 秒`);
    }
  }

  _updateHero(dt, input) {
    const h = this.hero;
    h.q = Math.max(0, h.q - dt);
    h.e = Math.max(0, h.e - dt);
    if (!h.alive) {
      h.respawn -= dt;
      if (h.respawn <= 0) {
        h.alive = true;
        h.hp = h.maxHp;
        h.root.visible = true;
        this.fx.ring(h.x, h.z, 1.4, h.def.accent, 0.6, 'wave');
        this.fx.burst(h.x, 0.5, h.z, h.def.accent, 16, 3);
      }
      return;
    }
    let vx = input.x;
    let vz = input.z;
    let len = Math.hypot(vx, vz);
    if (len > 0.1) h.goal = null;
    else if (h.goal) {
      vx = h.goal.x - h.x;
      vz = h.goal.z - h.z;
      len = Math.hypot(vx, vz);
      if (len < 0.08) {
        h.goal = null;
        len = 0;
      }
    }
    h.moving = len > 0.01;
    if (h.moving) {
      const step = Math.min(h.def.speed * dt, h.goal ? len : Infinity);
      const nx = h.x + (vx / len) * step;
      const nz = h.z + (vz / len) * step;
      if (this.map.inside(nx, nz) < 0.94) {
        h.x = nx;
        h.z = nz;
      } else h.goal = null;
      h.yaw = turn(h.yaw, Math.atan2(vx, vz), dt * 14);
    }
    this._fight(h, dt);
  }

  _fight(u, dt) {
    u.cd -= dt;
    const fighting = this.enemies.some((e) => e.blocker === u);
    if (!fighting) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.045 * dt);
    if (u.cd > 0 || (u.moving && u.melee)) return;
    let t = null;
    for (const e of this.enemies) {
      if (dist(e, u) > u.range + e.def.scale * 0.2 || (u.melee && e.fly)) continue;
      if (!t || (e.blocker === u && t.blocker !== u) || (e.blocker === u === (t.blocker === u) && e.left < t.left)) t = e;
    }
    if (!t) return;
    u.cd = u.rate;
    u.swing = 1;
    if (!u.moving) u.yaw = Math.atan2(t.x - u.x, t.z - u.z);
    if (u.melee) {
      this.audio.play('slash');
      for (const e of [...this.enemies]) {
        if (e.fly || (e !== t && (!u.isHero || dist(e, t) > 0.8))) continue;
        this.damage(e, u.damage * (e === t ? 1 : 0.5), 'phys', { by: u });
      }
      this.fx.burst(t.x, 0.5, t.z, '#ffe08a', 5, 2, 0.12);
    } else {
      this.audio.play('orb');
      this._shoot('orb', V(u.x + Math.sin(u.yaw) * 0.3, 0.95, u.z + Math.cos(u.yaw) * 0.3), t, () => {
        this.damage(t, u.damage, 'magic', { by: u });
        this.fx.burst(t.x, t.y + 0.4, t.z, '#8fd8ff', 6, 2, 0.14);
      });
    }
  }

  _heroXp(e) {
    const h = this.hero;
    if (h.level > HERO_XP.length || dist(e, h) > 5) return;
    h.xp += e.def.reward;
    if (h.xp < HERO_XP[h.level - 1]) return;
    h.level += 1;
    h.maxHp = Math.round(h.maxHp * 1.18);
    h.hp = h.maxHp;
    h.damage *= 1.22;
    this.audio.play('upgrade');
    this.fx.ring(h.x, h.z, 1.6, '#ffe27a', 0.8, 'rune', { spin: 3 });
    this.fx.burst(h.x, 0.6, h.z, '#ffe27a', 22, 3.5);
    this.popup(h.x, 1.5, h.z, `升到 Lv.${h.level}`, '#ffe27a', 1.4);
  }

  skillReady(slot) {
    if (slot === 'r') return this.guardCd <= 0;
    return this.hero.alive && this.hero[slot] <= 0;
  }

  castSkill(slot) {
    const h = this.hero;
    if (this.over || !h.alive || h[slot] > 0) return false;
    const s = h.def.skills[slot];
    const power = 1 + (h.level - 1) * 0.2;
    h[slot] = s.cooldown * this.cdMult;
    h.swing = 1;
    this.audio.play(s.icon === 'horn' ? 'horn' : 'skill');
    const near = this.enemies.filter((e) => dist(e, h) <= s.radius);
    if (s.icon === 'whirl') {
      this.fx.ring(h.x, h.z, s.radius, '#ffb84a', 0.5, 'wave');
      this.fx.ring(h.x, h.z, s.radius, '#ffd27a', 0.7, 'rune', { spin: 9 });
      for (let i = 0; i < 26; i++) this.fx.puff(h.x + Math.cos(i * 0.5) * s.radius * 0.7, 0.3 + (i % 5) * 0.12, h.z + Math.sin(i * 0.5) * s.radius * 0.7, '#ffc46a', 0.4, 0.4);
      h.spinT = 0.5;
      this.fx.shake = Math.max(this.fx.shake, 0.25);
      for (const e of near) {
        if (e.fly) continue;
        this.damage(e, s.damage * power, 'phys', { by: h, big: true });
        this._slow(e, s.slow, s.slowDur);
        if (!e.def.boss) e.d = Math.max(0, e.d - 0.7);
      }
    } else if (s.icon === 'horn') {
      this.fx.ring(h.x, h.z, s.radius, '#ffe27a', 0.8, 'wave');
      for (const t of this.towers) if (dist(t, h) <= s.radius) t.horn = s.duration;
      this.popup(h.x, 1.6, h.z, '全塔加速！', '#ffe27a', 1.3);
    } else if (s.icon === 'meteor') {
      const lead = this.enemies.reduce((a, e) => (!a || e.left < a.left ? e : a), null);
      for (let i = 0; i < 7; i++) {
        this.after(0.12 + i * 0.16, () => {
          const e = lead && !lead.dead ? lead : this.enemies.length ? pick(this.enemies) : null;
          const x = (e ? e.x : h.x) + (Math.random() - 0.5) * 2.2;
          const z = (e ? e.z : h.z) + (Math.random() - 0.5) * 2.2;
          this.fx.ring(x, z, s.radius, '#ff9a4a', 0.55, 'rune', { hold: true, spin: 4 });
          this._shoot('lava', V(x - 2.5, 9, z - 2), { x, y: 0, z }, () => this._blast(x, z, s.radius, s.damage * power, 'magic', { by: h, air: true }), { arc: 0, time: 0.5 });
        });
      }
    } else {
      this.fx.ring(h.x, h.z, s.radius, '#8fe0ff', 0.7, 'wave');
      this.fx.ring(h.x, h.z, s.radius, '#8fe0ff', s.freeze, 'rune', { hold: true, spin: 0.6, alpha: 0.6 });
      this.fx.burst(h.x, 0.5, h.z, '#c8f4ff', 36, 6, 0.2, { grav: 2 });
      for (const e of near) {
        this.damage(e, s.damage * power, 'magic', { by: h });
        e.freeze = Math.max(e.freeze, s.freeze * (e.def.boss ? 0.4 : 1));
      }
    }
    return true;
  }

  callGuards(x, z) {
    if (this.over || this.guardCd > 0) return false;
    let best = null;
    for (const p of this.map.paths) {
      const c = p.closest(x, z);
      if (!best || c.dist < best.dist) best = { ...c, p };
    }
    if (best.dist > 1.6) return false;
    this.guardCd = GUARD_SKILL.cooldown * this.cdMult;
    this.audio.play('horn');
    const q = best.p.at(best.d);
    for (const s of [-1, 1]) {
      const g = this._unit('guard', { maxHp: GUARD_SKILL.hp * (1 + this.wave * 0.09), damage: GUARD_SKILL.damage * (1 + this.wave * 0.09), range: 1.0, rate: 0.9, block: 1, melee: true }, q.x + Math.cos(q.angle) * 0.36 * s, q.z - Math.sin(q.angle) * 0.36 * s, 0.86);
      g.life = GUARD_SKILL.life;
      g.yaw = q.angle + Math.PI;
      this.guards.push(g);
      this.fx.smoke(g.x, 0.2, g.z, '#ffffff', 7, 0.5, 0.6);
    }
    this.fx.ring(q.x, q.z, 1.1, '#8fb8ff', 0.5, 'wave');
    return true;
  }

  // ---------- 防禦塔 ----------
  gardens() {
    return this.towers.filter((t) => t.def.id === 'garden').length;
  }

  canBuild(id) {
    const def = TOWERS[id];
    if (def.limit && this.gardens() >= def.limit) return `最多蓋 ${def.limit} 座`;
    return this.gold >= def.levels[0].cost ? null : `還差 ${def.levels[0].cost - this.gold} 金幣`;
  }

  stats(t) {
    return towerStats(t.def, t.level, t.branch);
  }

  rangeOf(st) {
    return st.range * this.rangeMult;
  }

  build(i, id) {
    const pad = this.map.pads[i];
    if (pad.tower || this.canBuild(id)) return false;
    const def = TOWERS[id];
    this.gold -= def.levels[0].cost;
    const t = { pad, def, level: 0, branch: 0, x: pad.x, z: pad.z, spent: def.levels[0].cost, cd: 0.3, mode: 'first', stun: 0, horn: 0, recoil: 0, pop: 0, yaw: 0, ramp: 0, dealt: 0, fresh: !this.wave, mat: kitMaterial(), root: new THREE.Group(), phase: Math.random() * 6 };
    t.root.position.set(pad.x, 0.03, pad.z);
    this.root.add(t.root);
    this._skin(t);
    pad.tower = t;
    pad.mesh.visible = false;
    this.towers.push(t);
    this.audio.play('build');
    this.fx.smoke(t.x, 0.2, t.z, '#e8dcc4', 14, 0.7, 0.6);
    this.fx.ring(t.x, t.z, 1.4, def.color, 0.5, 'wave');
    return true;
  }

  _skin(t) {
    if (t.look) t.root.remove(t.look.root);
    const stage = t.level < 3 ? t.level + 1 : 4 + t.branch;
    t.look = this.kit.tower(t.def.id, stage, CREW[t.def.id], t.mat);
    t.look.parts = t.look.crew.userData.parts;
    t.root.add(t.look.root);
    t.top = t.look.slot.getWorldPosition(V(0, 0, 0)).y + 0.55;
    t.pop = 0;
  }

  upgradeOptions(t) {
    if (t.level < 2) return [{ st: t.def.levels[t.level + 1], name: `升到 Lv.${t.level + 2}` }];
    if (t.level === 2) return t.def.branches.map((st) => ({ st, name: st.name }));
    return [];
  }

  upgrade(t, k = 0) {
    const o = this.upgradeOptions(t)[k];
    if (!o || this.gold < o.st.cost) return false;
    this.gold -= o.st.cost;
    t.spent += o.st.cost;
    t.branch = k;
    t.level += 1;
    this._skin(t);
    this.audio.play('upgrade');
    this.fx.ring(t.x, t.z, 1.7, '#ffe27a', 0.6, 'wave');
    this.fx.ring(t.x, t.z, 1.3, t.def.color, 0.9, 'rune', { spin: 4 });
    this.fx.burst(t.x, 0.9, t.z, '#ffe27a', t.level === 3 ? 34 : 20, 3.6, 0.18);
    return true;
  }

  refund(t) {
    return Math.round(t.spent * (t.fresh ? 1 : 0.7));
  }

  sell(t) {
    this.gold += this.refund(t);
    this.root.remove(t.root);
    t.mat.dispose();
    t.pad.tower = null;
    t.pad.mesh.visible = true;
    this.towers.splice(this.towers.indexOf(t), 1);
    this.audio.play('sell');
    this.fx.smoke(t.x, 0.3, t.z, '#e8dcc4', 10, 0.7, 0.5);
    this.popup(t.x, 1, t.z, `+${this.refund(t)}`, '#ffd75a');
  }

  showRange(x, z, r, color) {
    this.range.visible = true;
    this.range.position.set(x, 0.14, z);
    this.range.scale.setScalar(r);
    for (const m of this.range.children) m.material.color.set(color);
  }

  hideRange() {
    this.range.visible = false;
  }

  _targets(t, st, n = 1) {
    const R = this.rangeOf(st);
    const air = st.air ?? t.def.air;
    const list = this.enemies.filter((e) => (e.fly ? air : t.def.ground) && dist(e, t) <= R);
    const key = { first: (e) => e.left, strong: (e) => -e.hp - e.shield, near: (e) => dist(e, t) }[t.mode];
    return list.sort((a, b) => key(a) - key(b)).slice(0, n);
  }

  _updateTower(t, dt) {
    const st = this.stats(t);
    const L = t.look;
    t.phase += dt;
    t.pop = Math.min(1, t.pop + dt * 2.8);
    const b = t.pop < 1 ? 1 + Math.sin(t.pop * Math.PI * 2.2) * 0.16 * (1 - t.pop) : 1;
    t.root.scale.set(2 - b, b * Math.min(1, 0.35 + t.pop * 2), 2 - b);
    t.recoil = Math.max(0, t.recoil - dt * 4.5);
    t.horn = Math.max(0, t.horn - dt);
    if (L.spin) L.spin.rotation.y += dt * 1.1;
    if (L.float) {
      L.float.rotation.y += dt * 0.9;
      L.float.position.y = (L.floatY ??= L.float.position.y) + Math.sin(t.phase * 2) * 0.05;
    }
    const busy = this.enemies.length > 0 && t.stun <= 0;
    if (L.wheel) L.wheel.rotation.x -= dt * (busy ? 9 : 1.6);
    const r = Math.sin(t.recoil * Math.PI);
    L.parts.armR.rotation.x = -r * 2.1;
    L.parts.armL.rotation.x = t.def.id === 'archer' ? -1.1 + r * 0.3 : t.def.id === 'thunder' && busy ? Math.sin(t.phase * 16) : -r * 1.2;
    L.parts.tail.rotation.y = Math.sin(t.phase * 5) * 0.5;
    L.parts.head.rotation.z = Math.sin(t.phase * 1.7) * 0.05;
    L.crew.position.y = t.def.id === 'thunder' && busy ? Math.abs(Math.sin(t.phase * 16)) * 0.05 : t.def.id === 'garden' ? Math.abs(Math.sin(t.phase * 2.4)) * 0.07 : 0;
    if (L.barrel) L.barrel.scale.z = 1 - r * 0.22;
    for (const a of L.aim) a.rotation.y = t.yaw;

    const tint = t.mat.userData.tint.value;
    if (t.stun > 0) {
      t.stun -= dt;
      tint.set(0.1, 0.1, 0.17, 0.62);
      if (Math.random() < dt * 9) this.fx.burst(t.x, 1.1, t.z, '#ffe27a', 2, 1.5, 0.12);
      return;
    }
    const pulse = t.horn > 0 ? 0.12 + Math.sin(t.phase * 8) * 0.06 : 0;
    tint.set(1, 0.85, 0.35, pulse);
    if (t.def.id === 'garden') {
      if (this.active()) {
        t.cd -= dt;
        if (t.cd <= 0) {
          t.cd = st.every;
          const g = Math.round(st.income * this.diff.gold);
          this.gold += g;
          t.recoil = 1;
          this.fx.burst(t.x, 0.9, t.z, '#ffd75a', 9, 2.4, 0.15);
          this.popup(t.x, 1.4, t.z, `+${g}`, '#ffd75a');
          this.audio.play('coin');
        }
      }
      if (st.cheer) {
        const R = this.rangeOf(st);
        for (const o of this.towers) if (o !== t && dist(o, t) <= R) o.cheerT = 0.3;
        if (Math.random() < dt * 3) this.fx.ring(t.x, t.z, R, '#ffb84a', 0.9, 'wave', { alpha: 0.35 });
      }
      return;
    }
    t.cheerT = Math.max(0, (t.cheerT || 0) - dt);
    t.cd -= dt * (1 + (t.horn > 0 ? 0.5 : 0) + (t.cheerT > 0 ? 0.25 : 0));
    const list = this._targets(t, st, st.multi || 1);
    if (!list.length) {
      t.ramp = 0;
      t.cd = Math.max(t.cd, 0);
      return;
    }
    const e = list[0];
    t.yaw = turn(t.yaw, Math.atan2(e.x - t.x, e.z - t.z), dt * 12);
    if (t.cd <= 0) {
      t.cd += st.rate;
      if (!st.beam) t.recoil = 1;
      this._fire(t, st, list);
    }
  }

  _fire(t, st, list) {
    const e = list[0];
    const dmg = st.damage * this.dmgMult;
    const muzzle = (f = 0.35, y = t.top) => V(t.x + Math.sin(t.yaw) * f, y, t.z + Math.cos(t.yaw) * f);
    const o = { by: t };
    const id = t.def.id;
    if (id === 'archer') {
      if (st.crit) {
        this.audio.play('snipe');
        this._shoot('snipe', muzzle(), e, () => {
          const crit = Math.random() < st.crit;
          this.damage(e, dmg * (crit ? st.critMult : 1), 'pierce', { ...o, big: crit });
          this.fx.burst(e.x, e.y + 0.4, e.z, '#9fd8ff', crit ? 14 : 6, 3, 0.16);
        });
      } else {
        this.audio.play('arrow');
        for (const x of list) this._shoot('arrow', muzzle(), x, () => { this.damage(x, dmg, 'phys', o); this.fx.burst(x.x, x.y + 0.4, x.z, '#ffe9a8', 3, 1.6, 0.1); });
      }
    } else if (id === 'mage') {
      this.audio.play('orb');
      const from = muzzle(0.2, t.top + 0.25);
      this.fx.puff(from.x, from.y, from.z, t.def.color, 0.7, 0.2);
      this._shoot(st.splash ? 'star' : st.curse ? 'curse' : 'orb', from, e, () => {
        if (st.splash) {
          this.fx.ring(e.x, e.z, st.splash, '#ff9be0', 0.4, 'wave');
          this.fx.burst(e.x, e.y + 0.4, e.z, '#ffb0ea', 18, 3.6, 0.2);
          this._area(e.x, e.z, st.splash, (x) => this.damage(x, dmg * (x === e ? 1 : 0.6), 'magic', o), true);
        } else {
          if (st.curse) Object.assign(e, { curse: st.curse, curseT: st.curseDur, dot: st.dot * this.dmgMult, dotBy: t });
          this.damage(e, dmg, 'magic', o);
          this.fx.burst(e.x, e.y + 0.4, e.z, st.curse ? '#7dffa8' : '#c79bff', 9, 2.4, 0.16);
        }
      });
    } else if (id === 'mortar') {
      if (st.burst) {
        for (let i = 0; i < st.burst; i++) {
          this.after(i * 0.13, () => {
            const x = e.dead ? this._targets(t, st)[0] : e;
            if (!x) return;
            this.audio.play('rocket');
            const m = muzzle(0.4, t.top + 0.1);
            this.fx.smoke(m.x, m.y, m.z, '#d8d2c8', 2, 0.35, 0.4);
            this._shoot('rocket', m, x, (p) => this._blast(p.x, p.z, st.splash, dmg, 'phys', { ...o, air: true }));
          });
        }
      } else {
        this.audio.play('bomb');
        const kind = st.pool ? 'lava' : 'bomb';
        const lead = e.path.at(Math.min(e.path.length, e.d + this._speed(e) * SHOT[kind].time));
        const m = muzzle(0.5, t.top + 0.05);
        this.fx.puff(m.x, m.y, m.z, '#ffd08a', 0.9, 0.14);
        this.fx.smoke(m.x, m.y, m.z, '#cfc8bd', 5, 0.45, 0.5);
        this._shoot(kind, m, { x: lead.x, y: 0, z: lead.z }, (p) => {
          this._blast(p.x, p.z, st.splash, dmg, 'phys', o);
          if (st.pool) {
            this.pools.push({ x: p.x, z: p.z, r: st.splash * 0.75, dps: st.pool * this.dmgMult, t: 3.2, by: t });
            this.fx.ring(p.x, p.z, st.splash * 0.8, '#ff6a1a', 3.2, 'glow', { hold: true, spin: 0.4, alpha: 0.85 });
          }
        });
      }
    } else if (id === 'frost') {
      this.audio.play('ice');
      if (st.nova) {
        const R = this.rangeOf(st);
        this.fx.ring(t.x, t.z, R, '#8fe0ff', 0.6, 'wave');
        this.fx.burst(t.x, 1, t.z, '#c8f4ff', 20, 5, 0.18, { grav: 3 });
        this._area(t.x, t.z, R, (x) => {
          this.damage(x, dmg, 'magic', o);
          this._slow(x, st.slow, st.slowDur);
          if (!x.def.boss && Math.random() < st.freeze) x.freeze = Math.max(x.freeze, st.freezeDur);
        }, true);
      } else {
        this._shoot(st.shatter ? 'lance' : 'ice', muzzle(0.3, t.top + 0.1), e, () => {
          const slowed = e.slowT > 0 || e.freeze > 0;
          this.fx.ring(e.x, e.z, st.splash, '#8fe0ff', 0.4, 'wave');
          this.fx.burst(e.x, e.y + 0.3, e.z, '#c8f4ff', 9, 2.6, 0.16);
          this._area(e.x, e.z, st.splash, (x) => {
            this.damage(x, x === e ? dmg * (slowed && st.shatter ? 2 : 1) : dmg * 0.6, 'magic', { ...o, big: x === e && slowed && !!st.shatter });
            this._slow(x, st.slow, st.slowDur);
          }, true);
        });
      }
    } else {
      const top = V(t.x, t.top + 0.35 + Math.min(3, t.level + 1) * 0.12, t.z - 0.34);
      const at = (x) => V(x.x, x.y + 0.4, x.z);
      if (st.beam) {
        t.ramp = t.rampOn === e ? Math.min(2.5, t.ramp + 0.12) : 0;
        t.rampOn = e;
        this.audio.play('beam');
        this.fx.beam(top, at(e), '#ff7a4a', { life: 0.24, width: 0.035 + t.ramp * 0.025, jag: 0, steps: 1 });
        this.fx.burst(e.x, e.y + 0.4, e.z, '#ffb07a', 2, 2, 0.14);
        this.damage(e, dmg * (1 + t.ramp), 'elec', o);
        return;
      }
      this.audio.play('bolt');
      this.fx.puff(top.x, top.y, top.z, '#bff0ff', 0.9, 0.16);
      let from = top;
      let cur = e;
      let k = 1;
      const hit = new Set();
      for (let i = 0; i < st.chain && cur; i++) {
        const x = cur;
        this.fx.beam(from, at(x), st.stun ? '#c79bff' : '#8fe8ff', { life: 0.2 });
        this.fx.burst(x.x, x.y + 0.4, x.z, '#d8f8ff', 4, 2, 0.13);
        from = at(x);
        hit.add(x);
        this.damage(x, dmg * k, 'elec', o);
        if (st.stun && !x.def.boss && Math.random() < st.stun) x.freeze = Math.max(x.freeze, st.stunDur);
        k *= 0.86;
        cur = this.enemies.reduce((a, y) => (!hit.has(y) && dist(y, x) < 2.3 && (!a || dist(y, x) < dist(a, x)) ? y : a), null);
      }
    }
  }

  // ---------- 投射物與傷害 ----------
  _shoot(kind, from, target, onHit, opt = {}) {
    const k = SHOT[kind];
    const m = new THREE.Mesh(k.geo, k.mat);
    m.position.copy(from);
    this.root.add(m);
    const len = Math.hypot(target.x - from.x, target.z - from.z);
    this.shots.push({ m, k, from: from.clone(), target, onHit, t: 0, dur: opt.time ?? k.time ?? Math.max(0.08, len / k.speed), arc: opt.arc ?? k.arc ?? k.lift ?? 0.12, tr: 0 });
  }

  _updateShots(dt) {
    const p = V(0, 0, 0);
    this.shots = this.shots.filter((s) => {
      s.t += dt / s.dur;
      const u = Math.min(1, s.t);
      const ty = s.target.y + (s.target.def ? 0.4 : 0.1);
      p.set(s.from.x + (s.target.x - s.from.x) * u, s.from.y + (ty - s.from.y) * u + Math.sin(u * Math.PI) * s.arc, s.from.z + (s.target.z - s.from.z) * u);
      if (p.distanceToSquared(s.m.position) > 1e-6) s.m.lookAt(p.x * 2 - s.m.position.x, p.y * 2 - s.m.position.y, p.z * 2 - s.m.position.z);
      s.m.position.copy(p);
      s.tr -= dt;
      if (s.tr <= 0) {
        s.tr = 0.018;
        this.fx.puff(p.x, p.y, p.z, ...s.k.trail);
      }
      if (u < 1) return true;
      this.root.remove(s.m);
      s.onHit({ x: s.target.x, z: s.target.z });
      return false;
    });
  }

  _area(x, z, r, fn, air) {
    for (const e of [...this.enemies]) if (!e.dead && (air || !e.fly) && Math.hypot(e.x - x, e.z - z) <= r + 0.15) fn(e);
  }

  _blast(x, z, r, dmg, type, o) {
    this.audio.play('boom');
    this.fx.explosion(x, this.map.height(x, z), z, r);
    this.fx.shake = Math.max(this.fx.shake, 0.12);
    this._area(x, z, r, (e) => this.damage(e, dmg * (1 - 0.4 * (Math.hypot(e.x - x, e.z - z) / (r + 0.15))), type, o), o.air);
  }

  _slow(e, amount, dur) {
    const a = e.def.boss ? amount * 0.5 : amount;
    if (a >= e.slow || e.slowT <= 0) e.slow = a;
    e.slowT = Math.max(e.slowT, dur);
  }

  damage(e, raw, type, { by, big } = {}) {
    if (e.dead) return;
    let d = raw * (1 + (e.curseT > 0 ? e.curse : 0));
    if (type === 'phys') d *= 1 - e.def.armor;
    if (e.shell > 0) d *= 0.2;
    if (by && by.def) by.dealt = (by.dealt || 0) + Math.min(d, e.hp);
    if (e.flash <= -1) e.flash = 1;
    if (e.shield > 0) {
      const hit = type === 'elec' ? d * 3 : d;
      e.shield -= hit;
      if (e.shield > 0) return;
      d = type === 'elec' ? -e.shield / 3 : -e.shield;
      e.shield = 0;
      this.fx.burst(e.x, e.y + 0.5, e.z, '#7ff0ff', 14, 3, 0.16);
    }
    e.hp -= d;
    if (big) this.popup(e.x, e.y + 1.1, e.z, `${Math.round(d)}!`, '#ff8a5a', 1.35);
    else e.acc += d;
    if (e.hp <= 0) this._kill(e);
  }

  _kill(e) {
    e.dead = true;
    this.kills += 1;
    const g = Math.max(1, Math.round(e.def.reward * this.diff.gold * (e.summoned ? 0.4 : 1)));
    this.gold += g;
    this.popup(e.x, e.y + 0.9, e.z, `+${g}`, '#ffd75a');
    this.audio.play(e.def.boss ? 'boom' : 'die');
    this._heroXp(e);
    const n = e.def.boss ? 26 : 6;
    this.fx.debris(e.x, e.y + 0.4, e.z, ['#e9e4da', '#5a626e', '#ffc23d', '#d23b3b'], n, e.def.boss ? 0.16 : 0.075);
    this.fx.burst(e.x, e.y + 0.4, e.z, '#ffd27a', e.def.boss ? 50 : 10, e.def.boss ? 6 : 2.8, e.def.boss ? 0.3 : 0.15);
    this.fx.smoke(e.x, e.y + 0.3, e.z, '#7a7470', e.def.boss ? 20 : 4, e.def.boss ? 1.5 : 0.5, 0.45);
    if (e.def.boss) {
      this.fx.explosion(e.x, 0.3, e.z, 2.4);
      this.fx.shake = 0.8;
      this.onEvent('bossDown', e);
    }
    this._remove(e);
  }

  _remove(e) {
    e.dead = true;
    this.root.remove(e.model);
    e.bubble?.material.dispose();
    this.enemyMats.push(e.mat);
    this.enemies.splice(this.enemies.indexOf(e), 1);
  }

  // ---------- 敵人 ----------
  spawn(type, pathIndex, at = 0, summoned = false) {
    const def = ENEMIES[type];
    const path = this.map.paths[pathIndex % this.map.paths.length];
    const w = this.wave - 1;
    const scale = (1 + 0.095 * w + 0.0065 * w * w) * this.map.def.hp * this.diff.hp * (this.endless ? 1 + w * 0.02 : 1);
    const mat = this.enemyMats.pop() || kitMaterial();
    const model = this.kit.make(def.model, mat);
    model.scale.setScalar(def.scale);
    this.root.add(model);
    const s = path.at(at);
    const c = this.map.castlePos;
    const hp = Math.round(def.hp * scale);
    const e = {
      type, def, model, parts: model.userData.parts, mat, path, d: at, x: s.x, y: 0, z: s.z, off: (Math.random() - 0.5) * (def.boss ? 0 : 0.7), yaw: s.angle, hp, maxHp: hp, scaleHp: scale, shield: 0, shieldMax: 1,
      slow: 0, slowT: 0, freeze: 0, curse: 0, curseT: 0, dot: 0, flash: -1, acc: 0, accT: 0, phase: Math.random() * 6, blocker: null, atk: 0, fly: def.fly || 0, left: 0, timer: 5, shell: 0, dash: 0, step: 0, summoned,
      flyFrom: { x: s.x, z: s.z }, flyLen: Math.hypot(c.x - s.x, c.z - s.z)
    };
    if (def.fly) e.off = (Math.random() - 0.5) * 2.4;
    this.enemies.push(e);
    if (def.boss) this.onEvent('boss', e);
    return e;
  }

  _speed(e) {
    if (e.freeze > 0 || e.blocker || e.shell > 0 || e.windup > 0) return 0;
    return e.def.speed * (1 - (e.slowT > 0 ? e.slow : 0)) * (e.dash > 0 ? 2.7 : 1) * (e.airborne ? 1.7 : 1);
  }

  _updateEnemy(e, dt) {
    e.freeze -= dt;
    e.slowT -= dt;
    e.curseT -= dt;
    e.shell -= dt;
    e.dash -= dt;
    e.timer -= dt;
    e.flash = Math.max(-1, e.flash - dt * 8);
    e.accT -= dt;
    if (e.acc >= 1 && e.accT <= 0) {
      this.popup(e.x, e.y + 0.95 * e.def.scale, e.z, `${Math.round(e.acc)}`, '#ffffff', 0.85);
      e.acc = 0;
      e.accT = 0.6;
    }
    if (e.curseT > 0) {
      this.damage(e, e.dot * dt, 'magic', { by: e.dotBy });
      if (e.dead) return;
      if (Math.random() < dt * 8) this.fx.puff(e.x + (Math.random() - 0.5) * 0.5, e.y + 0.6, e.z, '#7dffa8', 0.2, 0.6, 0.9);
    }
    const active = e.freeze <= 0;
    if (active) this._ability(e, dt);
    if (e.dead) return;

    if (e.blocker && (!e.blocker.alive || dist(e, e.blocker) > 1.25 || e.fly)) e.blocker = null;
    if (!e.blocker && !e.fly && !e.def.boss && e.dash <= 0) {
      for (const u of [this.hero, ...this.guards]) {
        if (u.alive && dist(e, u) < 0.85 && this.enemies.reduce((n, x) => n + (x.blocker === u), 0) < u.block) {
          e.blocker = u;
          break;
        }
      }
    }
    if (active && e.def.dps) {
      const foe = e.blocker || (e.def.boss ? [this.hero, ...this.guards].find((u) => u.alive && dist(u, e) < 1.3) : null);
      e.atk -= dt;
      if (foe && e.atk <= 0) {
        e.atk = 0.9;
        e.lunge = 1;
        this._damageUnit(foe, e.def.dps * 0.9 * Math.sqrt(e.scaleHp));
        this.fx.burst(foe.x, 0.5, foe.z, '#ffb0a0', 5, 2, 0.12);
        this.audio.play('hit');
      }
    }

    const v = this._speed(e);
    e.d += v * dt;
    if (e.def.fly) {
      const c = this.map.castlePos;
      const u = Math.min(1, e.d / e.flyLen);
      const nx = (c.z - e.flyFrom.z) / e.flyLen;
      const nz = -(c.x - e.flyFrom.x) / e.flyLen;
      const o = Math.sin(u * Math.PI) * e.off + Math.sin(e.phase * 0.16) * 0.25;
      e.x = e.flyFrom.x + (c.x - e.flyFrom.x) * u + nx * o;
      e.z = e.flyFrom.z + (c.z - e.flyFrom.z) * u + nz * o;
      e.yaw = Math.atan2(c.x - e.flyFrom.x, c.z - e.flyFrom.z);
      e.y = e.fly + Math.sin(e.phase * 0.22) * 0.1;
      e.left = e.flyLen - e.d;
    } else {
      const s = e.path.at(e.d);
      e.x = s.x + Math.cos(s.angle) * e.off;
      e.z = s.z - Math.sin(s.angle) * e.off;
      e.yaw = turn(e.yaw, e.blocker ? Math.atan2(e.blocker.x - e.x, e.blocker.z - e.z) : s.angle, dt * 9);
      e.y += ((e.airborne ? 1.5 + Math.sin(e.phase * 0.2) * 0.12 : this.map.height(e.x, e.z)) - e.y) * Math.min(1, dt * 9);
      e.left = e.path.length - e.d;
    }
    this._animateEnemy(e, dt, v);
    if (e.left <= 0.05) this._leak(e);
  }

  _leak(e) {
    this.lives = Math.max(0, this.lives - e.def.lives);
    this._remove(e);
    this.audio.play('castle');
    this.fx.shake = 0.6;
    const c = this.map.castlePos;
    this.fx.explosion(c.x - 0.9, 0.5, c.z, 1.1, '#ff5a4a');
    this.popup(c.x, 3.2, c.z, `-${e.def.lives}`, '#ff6a5a', 1.6);
    this.onEvent('leak', e);
    if (this.lives <= 0) this._finish(false);
  }

  _ability(e, dt) {
    const D = e.def;
    if (D.heal) {
      e.healT = (e.healT || 0) - dt;
      if (e.healT <= 0) {
        e.healT = 1.2;
        let any = false;
        for (const x of this.enemies) {
          if (x.hp < x.maxHp && dist(x, e) < 2.1) {
            x.hp = Math.min(x.maxHp, x.hp + x.maxHp * (x.def.boss ? D.heal * 0.15 : D.heal) * 1.2);
            this.fx.puff(x.x, x.y + 0.8, x.z, '#7dffa0', 0.35, 0.7, 0.8);
            any = true;
          }
        }
        if (any) this.fx.ring(e.x, e.z, 2.1, '#5dff8a', 0.7, 'wave', { alpha: 0.5 });
      }
    }
    if (D.shieldAura && e.timer <= 0) {
      e.timer = 6;
      const amount = D.shieldAura * e.scaleHp;
      this.fx.ring(e.x, e.z, 2.2, '#5fe8ff', 0.7, 'wave');
      for (const x of this.enemies) if (dist(x, e) < 2.2 && !x.def.boss) x.shield = x.shieldMax = Math.max(x.shield, amount);
    } else if (D.shieldAura && !e.first) {
      e.first = true;
      e.timer = 2.2;
    }
    if (D.charge && e.timer <= 0 && !e.blocker) {
      e.timer = D.charge + 1.1;
      e.dash = 1.1;
      this.fx.smoke(e.x, 0.2, e.z, '#cfc8bd', 5, 0.4, 0.5);
    }
    if (D.boss) this._boss(e, dt);
  }

  _boss(e, dt) {
    if (e.windup > 0) {
      e.windup -= dt;
      if (e.windup <= 0) e.act();
      return;
    }
    const part = e.hp / e.maxHp;
    if (e.type === 'boss_cat') {
      if (part < 0.66 - e.step * 0.33 && e.step < 2) {
        e.step += 1;
        this.audio.play('boss');
        this.popup(e.x, 2.8, e.z, '召喚機械鼠！', '#ff8a7a', 1.3);
        const p = this.map.paths.indexOf(e.path);
        for (let i = 0; i < 6; i++) this.after(i * 0.25, () => !this.over && !e.dead && this.spawn('mouse', p, Math.max(0, e.d - 0.6), true));
      } else if (e.timer <= 0 && this.towers.some((t) => dist(t, e) < 3)) {
        e.timer = 9;
        e.windup = 0.9;
        this.fx.ring(e.x, e.z, 3, '#ff5a4a', 0.9, 'rune', { hold: true, spin: 2 });
        e.act = () => {
          this.audio.play('boom');
          this.fx.shake = 0.7;
          this.fx.ring(e.x, e.z, 3.1, '#ff8a5a', 0.5, 'wave');
          this.fx.smoke(e.x, 0.2, e.z, '#cfc8bd', 18, 0.9, 0.5);
          this._stunTowers((t) => dist(t, e) < 3, 2.6);
        };
      }
    } else if (e.type === 'boss_turtle') {
      if (part < 0.7 - e.step * 0.32 && e.step < 2) {
        e.step += 1;
        e.shell = 4.5;
        this.popup(e.x, 2.3, e.z, '縮進殼裡！', '#8fe8ff', 1.3);
      } else if (e.timer <= 0 && e.shell <= 0) {
        const t = this.towers.filter((x) => dist(x, e) < 6 && x.stun <= 0).sort((a, b) => b.spent - a.spent)[0];
        if (!t) return;
        e.timer = 7;
        this.audio.play('bomb');
        this.fx.ring(t.x, t.z, 1, '#ff5a4a', 1, 'rune', { hold: true, spin: 4 });
        this._shoot('shell', V(e.x, 1.6, e.z), { x: t.x, y: 0.4, z: t.z }, () => {
          this.audio.play('boom');
          this.fx.explosion(t.x, 0.6, t.z, 1.1, '#ff6a4a');
          this._stunTowers((x) => x === t, 4.5);
        });
      }
    } else {
      if (part < 0.5 && !e.airborne) {
        e.airborne = true;
        e.fly = 1.5;
        this.audio.play('boss');
        this.fx.smoke(e.x, 0.2, e.z, '#cfc8bd', 24, 1.1, 0.5);
        this.onEvent('banner', { title: '機械龍起飛了！', sub: '速度變快，迫擊砲打不到牠', bad: true });
      }
      if (e.breath > 0) {
        e.breath -= dt;
        for (let i = 0; i < 3; i++) {
          const a = e.aim + (Math.random() - 0.5) * 0.7;
          const s = 3 + Math.random() * 3;
          this.fx._p(this.fx.glow, { x: e.x + Math.sin(e.aim) * 0.9, y: e.y + 1.3, z: e.z + Math.cos(e.aim) * 0.9, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: -1.4, c: new THREE.Color(pick(['#ff5a1a', '#ffa03a', '#ffd86a'])).multiplyScalar(1.6), s0: 0.35, s1: 0.95, life: 0.6, drag: 0.8 });
        }
      } else if (e.timer <= 0) {
        const t = this.towers.filter((x) => dist(x, e) < 3.6).sort((a, b) => dist(a, e) - dist(b, e))[0];
        if (!t) return;
        e.timer = 8;
        e.breath = 1.3;
        e.aim = Math.atan2(t.x - e.x, t.z - e.z);
        this.audio.play('rocket');
        this.after(0.5, () => !e.dead && this._stunTowers((x) => dist(x, e) < 3.8 && Math.abs(turn(e.aim, Math.atan2(x.x - e.x, x.z - e.z), 1) - e.aim) < 0.6, 3.2));
      }
    }
  }

  _stunTowers(test, dur) {
    for (const t of this.towers) {
      if (!test(t)) continue;
      t.stun = Math.max(t.stun, dur);
      this.popup(t.x, t.top + 0.7, t.z, '癱瘓', '#ff9a8a', 1.1);
    }
  }

  _animateEnemy(e, dt, v) {
    const p = e.parts;
    const m = e.model;
    const k = e.freeze > 0 ? 0 : 1;
    e.phase += dt * 14 * k;
    const run = v > 0 ? 1 : 0;
    const s = Math.sin(e.phase * (e.def.boss ? 0.45 : 1));
    e.lunge = Math.max(0, (e.lunge || 0) - dt * 4);
    const lunge = Math.sin(e.lunge * Math.PI) * 0.22;
    m.position.set(e.x + Math.sin(e.yaw) * lunge, e.y + (run && !e.fly ? Math.abs(s) * 0.045 : 0), e.z + Math.cos(e.yaw) * lunge);
    m.rotation.set(0, e.yaw, 0);
    if (p.key) p.key.rotation.z += dt * 7 * k;
    for (let i = 0; i < 4; i++) {
      if (p[`wheel${i}`]) p[`wheel${i}`].rotation.x += v * dt * 9;
      if (p[`leg${i}`]) p[`leg${i}`].rotation.x = run && !e.airborne ? s * 0.55 * (i % 3 === 0 ? 1 : -1) : e.airborne ? 0.7 : 0;
    }
    if (p.wingL) {
      const f = e.def.fly ? Math.sin(e.phase * 4) * 0.55 : e.airborne ? Math.sin(e.phase * 0.8) * 0.7 : Math.sin(e.phase * 0.12) * 0.12 - 0.25;
      p.wingL.rotation.z = f;
      p.wingR.rotation.z = -f;
    }
    if (p.spin) p.spin.rotation[e.type === 'tank' ? 'x' : 'y'] += dt * 8 * k;
    if (e.type === 'roller') p.body.rotation.x += v * dt * 2.6;
    if (p.armL) {
      const up = e.windup > 0 ? -2.6 : 0;
      p.armL.rotation.x += (up + s * 0.5 * run - p.armL.rotation.x) * Math.min(1, dt * 10);
      p.armR.rotation.x += (up - s * 0.5 * run - p.armR.rotation.x) * Math.min(1, dt * 10);
    }
    if (e.type === 'boss_turtle') {
      const hide = e.shell > 0 ? 0.01 : 1;
      p.head.scale.setScalar(p.head.scale.x + (hide - p.head.scale.x) * Math.min(1, dt * 8));
      m.position.y -= (1 - p.head.scale.x) * 0.22;
    }
    const tint = e.mat.userData.tint.value;
    if (e.freeze > 0) tint.set(0.45, 0.8, 1, 0.6);
    else if (e.flash > 0.4) tint.set(1, 1, 1, 0.55);
    else if (e.curseT > 0) tint.set(0.35, 1, 0.55, 0.3);
    else if (e.slowT > 0) tint.set(0.4, 0.75, 1, 0.32);
    else if (e.dash > 0) tint.set(1, 0.4, 0.2, 0.3);
    else tint.w = 0;
    if (e.shield > 0 && !e.bubble) {
      e.bubble = new THREE.Mesh(this.bubbleGeo ??= new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshBasicMaterial({ color: '#5fe0ff', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
      e.bubble.position.y = 0.35;
      m.add(e.bubble);
    }
    if (e.bubble) e.bubble.visible = e.shield > 0;
  }

  // ---------- 波次 ----------
  waveDef(i) {
    if (this.endless) return endlessWave(i + 1);
    return this.map.def.waves[i] || null;
  }

  active() {
    return this.queue.length > 0 || this.enemies.length > 0;
  }

  canCall() {
    return !this.over && this.wave < this.total && this.queue.length === 0;
  }

  callBonus() {
    return this.wave === 0 || this.countdown === null ? 0 : Math.round(this.countdown * 1.5);
  }

  callWave() {
    if (!this.canCall()) return false;
    const bonus = this.callBonus();
    if (bonus) this.gold += bonus;
    const def = this.waveDef(this.wave);
    this.wave += 1;
    for (const g of def) for (let i = 0; i < g.count; i++) this.queue.push({ type: g.type, path: g.path, t: g.delay + i * g.interval });
    this.queue.sort((a, b) => a.t - b.t);
    this.waveT = 0;
    this.countdown = null;
    for (const t of this.towers) t.fresh = false;
    this.audio.play('wave');
    this.onEvent('wave', { n: this.wave, total: this.total, def, bonus });
    return true;
  }

  _updateWaves(dt) {
    if (this.queue.length) {
      this.waveT += dt;
      while (this.queue.length && this.queue[0].t <= this.waveT) {
        const q = this.queue.shift();
        const e = this.spawn(q.type, q.path);
        const p = this.map.portals[this.map.paths.indexOf(e.path)];
        p.swirl.material.uniforms.boost.value = 1.2;
        this.fx.burst(p.x, 0.8, p.z, '#ff5a7a', 5, 2, 0.16);
      }
      if (!this.queue.length && this.wave < this.total) this.countdown = 30;
      return;
    }
    if (this.wave === 0) return;
    if (this.wave >= this.total) {
      if (!this.enemies.length) this._finish(true);
      return;
    }
    if (!this.enemies.length && this.countdown > BETWEEN) {
      this.countdown = BETWEEN;
      const g = Math.round((58 + this.wave * 13) * this.diff.gold);
      this.gold += g;
      this.audio.play('coin');
      this.onEvent('toast', `第 ${this.wave} 波守住了，獎勵 ${g} 金幣`);
    }
    this.countdown -= dt;
    if (this.countdown <= 0) this.callWave();
  }

  _finish(won) {
    if (this.over) return;
    this.over = true;
    this.won = won;
    this.audio.play(won ? 'win' : 'lose');
    if (won) for (let i = 0; i < 9; i++) this.fx.burst((Math.random() - 0.5) * 12, 3 + Math.random() * 2, (Math.random() - 0.5) * 8, pick(['#ffe27a', '#ff9be0', '#8fe0ff', '#9dff9a']), 26, 5, 0.3, { life: 1.4 });
    this.onEvent('end', { won });
  }

  after(t, fn) {
    this.later.push({ t, fn });
  }

  popup(x, y, z, text, color, size = 1) {
    if (this.popups.length > 60) this.popups.shift();
    this.popups.push({ x, y, z, text, color, size, age: 0, dx: (Math.random() - 0.5) * 14 });
  }

  update(dt, input) {
    this.popups = this.popups.filter((p) => (p.age += dt) < 0.95);
    if (this.over) return;
    this.time += dt;
    this._updateWaves(dt);
    const due = this.later.filter((l) => (l.t -= dt) <= 0);
    this.later = this.later.filter((l) => l.t > 0);
    for (const l of due) l.fn();
    for (const e of [...this.enemies]) if (!e.dead && !this.over) this._updateEnemy(e, dt);
    for (const t of this.towers) this._updateTower(t, dt);
    this._updateShots(dt);
    this.pools = this.pools.filter((p) => {
      p.t -= dt;
      this._area(p.x, p.z, p.r, (e) => this.damage(e, p.dps * dt, 'magic', { by: p.by }), false);
      if (Math.random() < dt * 14) this.fx.puff(p.x + (Math.random() - 0.5) * p.r, 0.15, p.z + (Math.random() - 0.5) * p.r, '#ff8a3a', 0.3, 0.6, 1);
      return p.t > 0;
    });
    this.guardCd = Math.max(0, this.guardCd - dt);
    this._updateHero(dt, input);
    const h = this.hero;
    if (h.alive) {
      this._animateUnit(h, dt);
      if (h.spinT > 0) {
        h.spinT -= dt;
        h.root.rotation.y += h.spinT * 28;
      }
    }
    this.guards = this.guards.filter((g) => {
      g.life -= dt;
      if (g.alive && g.life > 0) {
        this._fight(g, dt);
        this._animateUnit(g, dt);
        return true;
      }
      if (g.alive) this.fx.smoke(g.x, 0.3, g.z, '#ffffff', 6, 0.5, 0.5);
      g.alive = false;
      this.root.remove(g.root);
      g.mat.dispose();
      return false;
    });
    if (this.lives < this.maxLives * 0.45 && Math.random() < dt * 5) this.fx.smoke(this.map.castlePos.x + (Math.random() - 0.5), 1.6, this.map.castlePos.z + (Math.random() - 0.5), '#5a5350', 1, 0.9, 0.45);
  }

  dispose() {
    this.scene.remove(this.root);
    for (const o of [...this.towers, ...this.enemies, ...this.guards, this.hero]) o.mat.dispose();
    for (const m of this.enemyMats) m.dispose();
    for (const p of this.map.pads) p.tower = null;
  }
}
