import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const V = new THREE.Vector3();
const DIRS = [['北', 0], ['東北', 45], ['東', 90], ['東南', 135], ['南', 180], ['西南', 225], ['西', 270], ['西北', 315]];

export class Hud {
  constructor() {
    this.hitT = 0;
    this.dirs = [];
    this.markers = new Map();
    this.subs = [];
    this.strip = DIRS.map(([t, a]) => {
      const s = document.createElement('span');
      s.textContent = t;
      if (t.length === 1) s.className = 'main';
      $('compass-strip').append(s);
      return { s, a };
    });
    this.objMark = document.createElement('span');
    this.objMark.className = 'obj';
    this.objMark.textContent = '◆';
    $('compass-strip').append(this.objMark);
    this.cache = {};
  }

  set(id, text) {
    if (this.cache[id] === text) return;
    this.cache[id] = text;
    $(id).textContent = text;
  }

  show(on) {
    $('hud').classList.toggle('hidden', !on);
  }

  objective(stage, text, count = '') {
    this.set('obj-stage', stage);
    this.set('obj-text', text);
    this.set('obj-count', count);
  }

  hit(kind) {
    const h = $('hitmark');
    h.style.color = kind === 'kill' ? '#ff4a35' : kind === 'crit' ? '#ffc14a' : '#fff';
    h.style.scale = kind === 'kill' ? 1.45 : 1;
    this.hitT = kind === 'kill' ? 0.3 : 0.16;
  }

  feed(text, extra) {
    const p = document.createElement('p');
    p.textContent = text + ' ';
    if (extra) {
      const b = document.createElement('b');
      b.textContent = extra;
      p.append(b);
    }
    const f = $('feed');
    f.append(p);
    while (f.children.length > 5) f.firstChild.remove();
    p.addEventListener('animationend', () => p.remove());
  }

  damageFrom(pos) {
    const i = document.createElement('i');
    $('damage-dirs').append(i);
    this.dirs.push({ i, pos: pos.clone(), t: 1.1 });
  }

  say(lines) {
    this.subs = lines.map((t) => ({ t, d: 1.7 + t.length * 0.11 }));
    this.subT = 0;
  }

  stopSay() {
    this.subs = [];
    this.subT = 0;
    $('subtitle').classList.remove('on');
  }

  title(small, big) {
    const c = $('title-card');
    c.children[0].textContent = small;
    c.children[1].textContent = big;
    c.classList.add('on');
    clearTimeout(this.titleTimer);
    this.titleTimer = setTimeout(() => c.classList.remove('on'), 3600);
  }

  hideTitle() {
    clearTimeout(this.titleTimer);
    $('title-card').classList.remove('on');
  }

  bars(on) {
    $('bars').classList.toggle('on', on);
    $('skip').classList.toggle('hidden', !on);
  }

  updateSubs(dt) {
    if (!this.subs.length && !(this.subT > 0)) return;
    this.subT -= dt;
    if (this.subT > 0) return;
    const next = this.subs.shift();
    const el = $('subtitle');
    if (next) {
      el.textContent = next.t;
      el.classList.add('on');
      this.subT = next.d;
    } else el.classList.remove('on');
  }

  update(dt, g, camera, points) {
    const p = g.player;
    const w = g.weapon;
    this.set('hp-num', String(Math.ceil(p.hp)));
    const hp = $('hp-fill');
    hp.style.width = `${p.hp}%`;
    hp.style.background = p.hp < 35 ? 'var(--bad)' : '';
    this.set('mag', String(g.ammo[w.id].mag));
    $('mag').classList.toggle('low', g.ammo[w.id].mag <= w.mag * 0.25);
    this.set('reserve', `/ ${g.ammo[w.id].reserve}`);
    this.set('gun-name', w.name);
    this.set('reload-tip', p.reload > 0 ? '換彈中' : g.ammo[w.id].mag === 0 ? (g.ammo[w.id].reserve ? '按 R 換彈' : '沒子彈了，找橘色補給箱') : '');
    this.set('bones', String(p.bones));
    $('sk-bone').classList.toggle('off', p.bones === 0);
    for (const [id, cd, max] of [['sk-scent', p.scentCd, 14], ['sk-pounce', p.pounceCd, 3.5]]) {
      const el = $(id);
      el.classList.toggle('off', cd > 0);
      el.querySelector('i').style.transform = `scaleX(${1 - Math.max(0, cd) / max})`;
    }
    const cross = $('cross');
    cross.style.opacity = g.vm.ads > 0.4 || p.sprinting ? 0 : 1;
    cross.style.setProperty('--gap', `${6 + g.spreadNow * 420}px`);
    this.hitT -= dt;
    $('hitmark').style.opacity = Math.max(0, Math.min(1, this.hitT * 9));

    const deg = ((-p.yaw * 180) / Math.PI + 3600) % 360;
    const place = (el, a) => {
      const d = ((a - deg + 540) % 360) - 180;
      el.style.left = `${210 + d * 2.9}px`;
      el.style.visibility = Math.abs(d) < 78 ? '' : 'hidden';
    };
    this.strip.forEach(({ s, a }) => place(s, a));
    const main = points.find((q) => q.main);
    this.objMark.style.display = main ? '' : 'none';
    if (main) place(this.objMark, ((Math.atan2(main.pos.x - p.pos.x, -(main.pos.z - p.pos.z)) * 180) / Math.PI + 360) % 360);

    for (let i = this.dirs.length - 1; i >= 0; i--) {
      const d = this.dirs[i];
      d.t -= dt;
      if (d.t <= 0) {
        d.i.remove();
        this.dirs.splice(i, 1);
        continue;
      }
      const a = Math.atan2(d.pos.x - p.pos.x, -(d.pos.z - p.pos.z)) + p.yaw;
      d.i.style.transform = `rotate(${a}rad)`;
      d.i.style.opacity = Math.min(1, d.t * 1.6);
    }

    const seen = new Set();
    const W = window.innerWidth;
    const H = window.innerHeight;
    for (const q of points) {
      seen.add(q.id);
      let el = this.markers.get(q.id);
      if (!el) {
        el = document.createElement('div');
        if (!q.main) el.className = 'sup';
        $('markers').append(el);
        this.markers.set(q.id, el);
      }
      V.copy(q.pos).project(camera);
      let x = V.x;
      let y = V.y;
      if (V.z > 1) {
        x = -x;
        y = -0.8;
      }
      x = Math.max(-0.9, Math.min(0.9, x));
      y = Math.max(-0.7, Math.min(0.74, y));
      el.style.left = `${(x * 0.5 + 0.5) * W}px`;
      el.style.top = `${(-y * 0.5 + 0.5) * H}px`;
      const t = `${q.label} ${Math.round(q.pos.distanceTo(p.pos))}m`;
      if (el.textContent !== t) el.textContent = t;
    }
    for (const [id, el] of this.markers) {
      if (!seen.has(id)) {
        el.remove();
        this.markers.delete(id);
      }
    }
    const boss = g.enemies.list.find((e) => e.type === 'boss');
    $('bossbar').classList.toggle('hidden', !boss);
    if (boss) $('boss-fill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  }

  interact(text, progress) {
    $('interact').classList.toggle('hidden', !text);
    if (!text) return;
    this.set('interact-text', text);
    $('interact-fill').style.width = `${progress * 100}%`;
  }

  reset() {
    this.dirs.forEach((d) => d.i.remove());
    this.dirs = [];
    this.markers.forEach((el) => el.remove());
    this.markers.clear();
    $('feed').textContent = '';
    this.interact('');
    $('bossbar').classList.add('hidden');
  }
}
