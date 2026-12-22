import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LANES, GRAVITY, JUMP_V, BOSS_EVERY, SKINS, UPGRADES, THEMES, POWERUPS, HINTS } from './config.js';
import { load, store } from './storage.js';
import { Sound } from './audio.js';
import { Effects } from './fx.js';
import { World } from './world.js';
import { Track } from './track.js';
import { Dog, loadModels, collect } from './actors.js';

const $ = (id) => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hidden', !on);
const touch = window.matchMedia('(pointer: coarse)').matches;
const params = new URLSearchParams(window.location.search);
const low = params.has('low') || touch;
const save = load();
const sound = new Sound(save);
const clamp = THREE.MathUtils.clamp;
const fmt = (n) => Math.floor(n).toLocaleString();

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: low, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = !low;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let ratio = Math.min(window.devicePixelRatio, low ? 1.25 : 1.75);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);
const world = new World(scene, renderer, low);
const fx = new Effects(scene);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 0 : ratio > 1 ? 2 : 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.92);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, ab: { value: 0 }, time: { value: 0 }, asp: { value: 1 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float blur,ab,time,asp;void main(){vec2 d=u-vec2(.5,.52);float r=length(d*vec2(asp,1.));vec3 c=vec3(0.);
    float k=blur*smoothstep(.28,1.,r);for(int i=0;i<7;i++){float t=float(i)/6.;c+=texture2D(tDiffuse,u-d*k*t).rgb;}c/=7.;
    float s=ab*r;c.r=mix(c.r,texture2D(tDiffuse,u-d*s).r,step(.0001,ab));c.b=mix(c.b,texture2D(tDiffuse,u+d*s).b,step(.0001,ab));
    float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.12);c*=1.-smoothstep(.45,1.15,r)*.42;c+=(fract(sin(dot(u+time,vec2(12.98,78.23)))*43758.5)-.5)*.012;gl_FragColor=vec4(max(c,0.),1.);}`
});
composer.addPass(new RenderPass(scene, camera));
composer.addPass(bloom);
composer.addPass(grade);
composer.addPass(new OutputPass());

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(ratio);
  composer.setSize(w, h);
  camera.aspect = w / h;
  fx.points.material.uniforms.h.value = h * ratio;
  grade.uniforms.asp.value = w / h;
}
window.addEventListener('resize', resize);

let track;
let dog;
let models;
let boss = null;
let mode = 'menu';
let time = 0;
let bolts = [];
let orbs = [];
let bombs = [];
let beams = [];
let shake = 0;
let slow = 1;
let hintT = 0;
let bannerT = 0;
let cueT = 0;
let fade = 1;
const mouse = { x: 0, y: 0.1, down: false, moved: false };
const V = Array.from({ length: 6 }, () => new THREE.Vector3());
const ray = new THREE.Raycaster();
const P = {};
const camPos = new THREE.Vector3(1.9, 1.15, -3.4);
const camLook = new THREE.Vector3(0, 0.8, 0);

const lvl = (id) => save.up[id] || 0;
const persist = () => store(save);

function resetPlayer() {
  Object.assign(P, {
    d: 0, lane: 1, x: 0, y: 0, vy: 0, ground: true, jumps: 0, slide: 0, coyote: 0, buffer: 0, flip: 0, wall: null, inv: 0, speed: 0, boost: 0,
    hp: 3 + lvl('heart'), maxHp: 3 + lvl('heart'), score: 0, bones: 0, kills: 0, combo: 0, comboT: 0, best: 0, bark: 0, gun: 1, cool: 0, side: 1,
    magnet: 0, over: 0, shield: false, nextBoss: BOSS_EVERY, bosses: 0, stepT: 0, themeT: 0, roofY: 0, dead: false, deadT: 0, target: null
  });
}

function banner(t, s = 2) {
  $('banner').textContent = t;
  show('banner', false);
  void $('banner').offsetWidth;
  show('banner', true);
  bannerT = s;
}

function cue(t, s = 0.9) {
  $('cue').textContent = t;
  show('cue', true);
  cueT = s;
}

function hint(k) {
  if ((save.hints[k] || 0) >= 2 || hintT > 0.4) return false;
  save.hints[k] = (save.hints[k] || 0) + 1;
  $('hint').textContent = HINTS[k][touch ? 1 : 0];
  show('hint', true);
  hintT = 2.6;
  return true;
}

function begin() {
  sound.unlock();
  if (boss) scene.remove(boss.mesh);
  boss = null;
  clearShots();
  track.reset();
  resetPlayer();
  world.setTheme(0, true);
  world.mix = 0.999;
  track.extend(0);
  mode = 'run';
  slow = 1;
  save.runs += 1;
  for (const s of ['menu', 'over', 'pause', 'shop', 'help']) show(s, false);
  show('hud', true);
  show('boss', false);
  show('cross', !touch);
  document.body.style.cursor = touch ? '' : 'none';
  sound.play('run');
  sound.bark();
  banner('出發！', 1.3);
}

function clearShots() {
  bolts = [];
  orbs.concat(bombs, beams).forEach((o) => scene.remove(o.mesh));
  orbs = [];
  bombs = [];
  beams = [];
}

function toMenu() {
  mode = 'menu';
  if (boss) scene.remove(boss.mesh);
  boss = null;
  clearShots();
  track.reset();
  resetPlayer();
  world.setTheme(0, true);
  track.extend(0);
  dog.root.rotation.set(0, 0, 0);
  camPos.set(1.9, 1.15, -3.4);
  for (const s of ['over', 'pause', 'hud', 'cross', 'banner']) show(s, false);
  show('menu', true);
  document.body.style.cursor = '';
  sound.play('menu');
  refreshMenu();
}

function pause(on) {
  if (on && mode === 'run') {
    mode = 'pause';
    show('pause', true);
    document.body.style.cursor = '';
    sound.duck(true);
    mouse.down = false;
  } else if (!on && mode === 'pause') {
    mode = 'run';
    show('pause', false);
    document.body.style.cursor = touch ? '' : 'none';
    sound.duck(false);
  }
}

function finish() {
  mode = 'over';
  const score = Math.floor(P.score);
  const rec = score > save.best;
  save.best = Math.max(save.best, score);
  save.bestDist = Math.max(save.bestDist, Math.floor(P.d));
  save.bones += P.bones;
  save.bosses += P.bosses;
  persist();
  $('o-score').textContent = fmt(score);
  $('o-title').textContent = P.bosses ? `擊敗 ${P.bosses} 台機甲貓王！` : '跑累了，休息一下！';
  show('o-new', rec);
  $('o-stats').textContent = '';
  for (const t of [`跑了 ${fmt(P.d)} 公尺`, `擊退 ${P.kills} 台機械貓`, `最高連擊 ${P.best}`, `帶回 ${P.bones} 根骨頭`]) {
    $('o-stats').append(Object.assign(document.createElement('div'), { textContent: t }));
  }
  show('over', true);
  show('hud', false);
  show('cross', false);
  document.body.style.cursor = '';
  $('btn-again').focus();
}

function addCombo(n = 1) {
  P.combo += n;
  P.comboT = 3.2;
  P.best = Math.max(P.best, P.combo);
}
const mult = () => 1 + Math.min(4, Math.floor(P.combo / 8)) * 0.5;

function hurt(why) {
  if (P.inv > 0 || P.dead || mode !== 'run') return;
  P.inv = 1.7;
  P.combo = 0;
  shake = 0.7;
  if (P.shield) {
    P.shield = false;
    sound.power();
    fx.ring(V[0].set(P.x, P.y + 0.6, -P.d), 3, 0.5, '#39c6ff');
    return;
  }
  P.hp -= 1;
  sound.hurt();
  $('hurt').style.opacity = 1;
  setTimeout(() => { $('hurt').style.opacity = 0; }, 130);
  P.speed *= 0.72;
  if (P.hp <= 0) {
    P.dead = true;
    P.deadT = 1.5;
    slow = 0.3;
    P.vy = 8;
    P.ground = false;
    fx.burst(V[0].set(P.x, P.y + 0.7, -P.d), 26, '#ffd76a', { speed: 6, size: 0.3 });
    if (why) banner(why, 1.5);
  }
}

function fling(o) {
  o.dead = true;
  o.fling = { t: 0, x: (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 5), v: P.speed * 1.25 };
}

function kill(o) {
  if (o.dead) return;
  o.dead = true;
  const p = V[1].set(o.x, o.y + o.ty, -o.d);
  const vz = -P.speed * 0.5;
  if (o.type === 'gate') {
    fx.explode(p, 1.3, vz);
    fx.ring(p, 9, 0.6, '#ff4a30');
    banner('破門！', 0.8);
  } else {
    fx.explode(p, o.type === 'mouse' ? 0.7 : 1, vz);
  }
  sound.boom(o.type === 'mouse' ? 0.6 : 0.9);
  shake = Math.max(shake, 0.22);
  if (o.type === 'barrel') {
    fx.explode(p, 1.5, vz);
    track.obs.filter((q) => !q.dead && q !== o && !q.pickup && q.type !== 'gate' && Math.abs(q.d - o.d) < 5.5).forEach((q) => (q.hp ? kill(q) : fling(q)));
  }
  track.release(o);
  P.kills += o.enemy ? 1 : 0;
  addCombo();
  P.score += (o.max ? o.max : 15) * 1.5 * mult();
  P.bark = Math.min(100, P.bark + (o.enemy ? 13 : 5) * (1 + 0.15 * lvl('bark')));
  if (o.enemy) for (let i = 0; i < 3; i++) track.bones.push({ d: o.d + i * 1.4, x: o.x, y: o.y + 0.7, got: false });
}

function damage(o, n, p) {
  sound.hit();
  fx.burst(p, 5, '#7fe8ff', { speed: 6, size: 0.16, life: 0.25, k: 3, vz: -P.speed * 0.6 });
  o.hp -= n;
  if (o === boss) {
    $('boss-hp').style.width = `${Math.max(0, boss.hp / boss.max * 100)}%`;
    if (boss.hp <= 0 && !boss.dying) bossDown();
  } else if (o.hp <= 0) kill(o);
}

function doBark() {
  if (P.bark < 100 || mode !== 'run' || P.dead) return;
  P.bark = 0;
  sound.bark(true);
  shake = 1;
  banner('汪！！！', 0.9);
  const p = V[0].set(P.x, P.y + 0.9, -P.d);
  for (let i = 0; i < 4; i++) fx.ring(p, 14 + i * 9, 0.5 + i * 0.16, i % 2 ? '#ffd24a' : '#39d8ff', i % 2 === 0);
  for (const o of [...track.obs]) {
    if (o.dead || o.pickup || o.d < P.d - 2 || o.d > P.d + 60) continue;
    if (o.hp) kill(o);
    else fling(o);
  }
  orbs.concat(bombs, beams).forEach((o) => scene.remove(o.mesh));
  orbs = [];
  bombs = [];
  beams = [];
  if (boss && !boss.dying) damage(boss, boss.max * 0.16, V[2].copy(boss.mesh.position).setY(boss.y + 3));
}

const act = {
  left: () => move(-1),
  right: () => move(1),
  jump: () => { P.buffer = 0.16; },
  slide: () => {
    if (P.dead || P.wall) return;
    if (!P.ground) P.vy = -26;
    P.slide = 0.62;
    sound.slide();
  },
  bark: doBark
};

function move(s) {
  if (P.dead) return;
  if (P.wall) {
    if (P.wall.side !== s) leaveWall();
    else return;
  }
  const n = clamp(P.lane + s, 0, 2);
  if (n === P.lane) return;
  const block = track.obs.find((o) => o.solid && !o.dead && o.lane === n && Math.abs(o.d - P.d) < o.hd + 0.35 && P.y < o.y1 - 0.4 && P.y + 1 > o.y0);
  if (block) {
    P.x += s * 0.5;
    shake = 0.2;
    sound.land();
    return;
  }
  P.lane = n;
  sound.swish();
}

function leaveWall() {
  P.wall = null;
  P.vy = 9.5;
  P.jumps = 1;
  P.ground = false;
}

function step(dt) {
  if (P.dead) {
    P.deadT -= dt / 0.3;
    P.vy -= GRAVITY * 0.6 * dt;
    P.y += P.vy * dt;
    const r = track.roofAt(P.d);
    if (r && P.y < r.y) { P.y = r.y; P.vy = 0; }
    P.speed *= Math.exp(-3 * dt);
    P.d += P.speed * dt;
    if (P.deadT <= 0) finish();
    return;
  }
  const want = track.speedAt(P.d) * (P.over > 0 ? 1.08 : 1);
  P.speed += (want - P.speed) * (1 - Math.exp(-(P.d < 25 ? 2.2 : 1.1) * dt));
  P.d += P.speed * dt;
  P.score += P.speed * dt * mult();
  for (const k of ['inv', 'slide', 'coyote', 'buffer', 'magnet', 'over', 'comboT']) P[k] = Math.max(0, P[k] - dt);
  if (P.comboT === 0) P.combo = 0;
  P.flip = Math.max(0, P.flip - dt / 0.42);
  if (P.themeT > 0 && (P.themeT -= dt) <= 0) banner(`進入：${THEMES[world.theme].name}`, 1.8);

  P.x += clamp((P.wall ? P.wall.side * 3.35 : LANES[P.lane]) - P.x, -17 * dt, 17 * dt);

  const roof = track.roofAt(P.d);
  let floor = roof ? roof.y : -Infinity;
  for (const o of track.obs) {
    if (o.dead || o.pickup || o.fly || o.type === 'gate' || o.type === 'bar') continue;
    if (Math.abs(o.d - P.d) < o.hd + 0.2 && Math.abs(o.x - P.x) < o.hw + 0.1 && P.y >= o.y1 - 0.42) {
      if (o.type === 'mouse' && P.vy < 0 && P.y < o.y1 + 0.1) {
        kill(o);
        P.vy = 12;
        P.jumps = 1;
        continue;
      }
      if (o.type === 'low' || o.solid) floor = Math.max(floor, o.y1);
    }
  }

  if (P.wall) {
    P.y += (P.wall.y + 1.35 - P.y) * (1 - Math.exp(-14 * dt));
    P.vy = 0;
    if (Math.random() < 0.6) fx.spawn(P.wall.side * 3.9, P.y + Math.random(), -P.d + 0.5, -P.wall.side * 2, 1, 4, 0.35, 0.16, '#39d8ff', 3);
    if (P.buffer > 0 || P.d > P.wall.d1) {
      P.buffer = 0;
      leaveWall();
      sound.jump();
    }
  } else {
    if (P.buffer > 0 && (P.ground || P.coyote > 0 || P.jumps < 2)) {
      const second = !P.ground && P.coyote <= 0;
      P.vy = second ? JUMP_V * 0.92 : JUMP_V;
      P.jumps = second ? 2 : 1;
      if (second) P.flip = 1;
      P.ground = false;
      P.coyote = 0;
      P.buffer = 0;
      P.slide = 0;
      sound.jump();
      fx.burst(V[0].set(P.x, P.y + 0.1, -P.d), 7, '#cfd6e6', { speed: 3, size: 0.3, life: 0.3, k: 0.5, g: 2 });
    }
    if (!P.ground) {
      P.vy -= GRAVITY * dt;
      P.y += P.vy * dt;
      for (const r of track.roofs) for (const w of r.walls) {
        if (P.d > w.d0 && P.d < w.d1 - 1 && LANES[P.lane] * w.side > 1 && P.y > r.y - 1 && P.d > r.d1 - 1) {
          P.wall = { ...w, y: r.y };
          P.slide = 0;
          sound.swish();
        }
      }
      if (P.vy <= 0 && P.y <= floor && P.y > floor - 1.6) {
        P.y = floor;
        P.ground = true;
        P.jumps = 0;
        if (P.vy < -9) {
          sound.land();
          fx.burst(V[0].set(P.x, P.y + 0.08, -P.d), 9, '#cfd6e6', { speed: 4, size: 0.32, life: 0.35, k: 0.45, g: 2 });
        }
        P.vy = 0;
      }
    } else if (P.y > floor + 0.05) {
      P.ground = false;
      P.coyote = 0.11;
      P.vy = 0;
    } else {
      P.y = floor;
      P.stepT -= dt * P.speed;
      if (P.stepT < 0 && P.slide <= 0) { P.stepT = 3.6; sound.step(); }
    }
    if (P.y < (track.roofs[0] ? track.roofs[0].y : 0) - 9 && !roof) {
      const next = track.roofs.find((r) => r.d0 > P.d - 2) || track.roofs[track.roofs.length - 1];
      P.inv = 0;
      P.shield = false;
      hurt('掉下去了！');
      if (!P.dead) {
        P.d = Math.max(P.d, next.d0 + 1.5);
        P.y = next.y + 5;
        P.vy = 0;
        P.lane = 1;
        P.inv = 2.6;
        P.slide = 0;
        track.obs.filter((o) => o.d < P.d + 24 && o.d > P.d - 3 && !o.pickup).forEach((o) => track.release(o));
        track.obs = track.obs.filter((o) => o.mesh);
        banner('無人機把你拎回來了！', 1.4);
      }
    }
  }

  const h = P.slide > 0 && P.ground ? 0.62 : 1.02;
  for (const o of track.obs) {
    if (o.dead || o.fly) continue;
    if (Math.abs(o.d - P.d) > o.hd + 0.42 || Math.abs(o.x - P.x) > o.hw + 0.24) continue;
    if (P.y + h < o.y0 || P.y > o.y1 - 0.3) continue;
    if (o.pickup) {
      power(o);
      continue;
    }
    if (P.over > 0 || P.inv > 0) {
      if (o.hp) kill(o);
      else if (P.over > 0) { fling(o); shake = 0.3; sound.boom(0.4); }
      continue;
    }
    hurt('撞上了！');
    if (o.hp && o.type !== 'gate') kill(o);
    else if (o.type === 'gate') { o.dead = true; track.release(o); }
    else { fling(o); sound.boom(0.4); }
  }

  const reach = P.magnet > 0 ? 9 : 0;
  for (const b of track.bones) {
    if (b.got || b.d > P.d + 14 || b.d < P.d - 3) continue;
    const dy = P.y + 0.6;
    if (reach && Math.hypot(b.d - P.d, b.x - P.x) < reach) {
      const k = 1 - Math.exp(-14 * dt);
      b.x += (P.x - b.x) * k;
      b.y += (dy - b.y) * k;
      b.d += (P.d + 0.6 - b.d) * k;
    }
    if (Math.abs(b.d - P.d) < 0.95 && Math.abs(b.x - P.x) < 0.95 && Math.abs(b.y - dy) < 1.05) {
      b.got = true;
      P.bones += 1;
      addCombo();
      P.score += 5 * mult();
      P.bark = Math.min(100, P.bark + 0.55 * (1 + 0.15 * lvl('bark')));
      sound.bone(P.combo % 15);
      fx.burst(V[0].set(b.x, b.y, -b.d), 4, '#ffd24a', { speed: 3, size: 0.2, life: 0.25, vz: -P.speed * 0.8 });
    }
  }

  track.extend(P.d);
  hints();
  shoot(dt);
  enemies(dt, h);
  if (!boss && P.d >= P.nextBoss && P.ground) bossUp();
  if (boss) bossStep(dt, h);
}

function hints() {
  const o = track.obs.find((q) => !q.dead && q.d > P.d + 8 && q.d < P.d + P.speed * 1.9 && HINTS[q.type]);
  if (o) hint(o.type);
  const r = track.roofAt(P.d);
  if (r && r.gap && r.d1 - P.d < P.speed * (r.gap === 'wall' ? 2 : 1.2) && !r.hinted) {
    r.hinted = true;
    hint(r.gap);
  }
  if (P.bark >= 100) hint('bark');
}

function power(o) {
  const k = POWERUPS[o.pickup];
  const t = k.time + lvl('magnet') * 2;
  if (o.pickup === 'magnet') P.magnet = t;
  else if (o.pickup === 'over') P.over = t;
  else if (o.pickup === 'shield') P.shield = true;
  else if (o.pickup === 'heart') P.hp = Math.min(P.maxHp, P.hp + 1);
  else P.gun = Math.min(4, P.gun + 1);
  o.dead = true;
  track.release(o);
  sound.power();
  fx.ring(V[0].set(P.x, P.y + 0.6, -P.d - 1), 2.6, 0.45, k.color);
  banner(`${k.icon} ${k.name}`, 1);
}

function targetPos(o, out) {
  if (o === boss) return out.set(boss.mesh.position.x, boss.y + 3.25, boss.mesh.position.z + 0.7);
  return out.set(o.x, o.y + (o.fly ? 3.1 : o.ty), -o.d);
}

function shoot(dt) {
  P.cool -= dt;
  const list = track.obs.filter((o) => o.hp > 0 && !o.dead && o.d > P.d + 2.5 && o.d < P.d + 62);
  if (boss && !boss.dying && boss.on) list.push(boss);
  const manual = !touch && mouse.moved;
  let best = null;
  if (manual) {
    let bd = 0.13;
    for (const o of list) {
      targetPos(o, V[0]).project(camera);
      const q = Math.hypot((V[0].x - mouse.x) * camera.aspect, V[0].y - mouse.y);
      if (q < bd) { bd = q; best = o; }
    }
  }
  if (!best && !mouse.down) {
    let bs = Infinity;
    for (const o of list) {
      if (o.type === 'barrel' && !track.obs.some((q) => q.type === 'trooper' && !q.dead && Math.abs(q.d - o.d) < 5)) continue;
      const s = (o === boss ? 40 : o.d - P.d) + Math.abs((o.x || 0) - P.x) * 2 - (o.type === 'gate' ? 16 : 0);
      if (s < bs) { bs = s; best = o; }
    }
  }
  P.target = best;
  if (best) targetPos(best, V[0]);
  else {
    ray.setFromCamera(V[1].set(mouse.moved ? mouse.x : 0, mouse.moved ? mouse.y : 0.05, 0), camera);
    ray.ray.at(55, V[0]);
  }
  dog.aimAt(V[0]);
  if (P.cool > 0 || !(mouse.down || best)) return;
  const over = P.over > 0;
  P.cool = (mouse.down ? 0.095 : 0.15) * (over ? 0.6 : 1);
  dog.recoil();
  sound.shot();
  const n = P.gun + (over ? 1 : 0);
  for (let i = 0; i < n; i++) {
    P.side *= -1;
    const p = dog.muzzle(new THREE.Vector3(), P.side);
    const v = V[0].clone().sub(p).normalize();
    const sp = (i - (n - 1) / 2) * (best ? 0.022 : 0.035);
    v.applyAxisAngle(V[2].set(0, 1, 0), sp).multiplyScalar(125);
    bolts.push({ p, v, t: 0.75, target: best, big: over, dmg: 9 * (1 + 0.2 * lvl('power')) * (over ? 1.7 : 1) * (i ? 0.7 : 1) });
    if (i === 0) {
      fx.muzzle.position.copy(p);
      fx.muzzle.position.z -= 1.2;
      fx.muzzle.intensity = 5;
      fx.spawn(p.x, p.y, p.z, 0, 0, -P.speed, 0.05, 0.6, over ? '#ffc02e' : '#6fe8ff', 2);
    }
  }
}

function updateBolts(dt) {
  for (const b of bolts) {
    b.t -= dt;
    const a = V[3].copy(b.p);
    if (b.target && !b.target.dead && !b.target.dying) {
      targetPos(b.target, V[4]).sub(b.p);
      const L = V[4].length();
      if (L > 1) b.v.lerp(V[4].multiplyScalar(125 / L), Math.min(1, 14 * dt));
    }
    b.p.addScaledVector(b.v, dt);
    const seg = V[5].copy(b.p).sub(a);
    const len = seg.length() || 1;
    seg.divideScalar(len);
    const hitTest = (o, r) => {
      targetPos(o, V[4]).sub(a);
      const t = clamp(V[4].dot(seg), 0, len);
      return V[4].addScaledVector(seg, -t).length() < r;
    };
    let hit = null;
    for (const o of track.obs) if (o.hp > 0 && !o.dead && hitTest(o, o.r)) { hit = o; break; }
    if (!hit && boss && boss.on && !boss.dying && hitTest(boss, 1.7)) hit = boss;
    if (hit) {
      b.t = 0;
      damage(hit, b.dmg, targetPos(hit, new THREE.Vector3()));
    }
  }
  bolts = bolts.filter((b) => b.t > 0);
}

const orbGeo = new THREE.SphereGeometry(0.24, 16, 12);
const orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b22').multiplyScalar(4), toneMapped: false });
const warnMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a18').multiplyScalar(1.6), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3018').multiplyScalar(4), toneMapped: false });

function fire(o) {
  const mesh = new THREE.Mesh(orbGeo, orbMat);
  scene.add(mesh);
  const from = targetPos(o, new THREE.Vector3());
  orbs.push({ mesh, x: from.x, y: from.y, d: o.d, tx: LANES[P.lane], base: o.y, v: 12 });
  sound.tone(420, 0.18, { type: 'sawtooth', vol: 0.08, to: 160 });
}

function enemies(dt, h) {
  for (const o of track.obs) {
    if (!o.enemy || o.dead) continue;
    const gap = o.d - P.d;
    if (o.type === 'drone') {
      if (gap < 27 && o.life > 0) {
        o.life -= dt;
        o.d += (P.d + 24 - o.d) * Math.min(1, 4 * dt) + P.speed * dt * 0.9;
        o.x += clamp(LANES[P.lane] - o.x, -2.2 * dt, 2.2 * dt);
        o.y += (P.y > -5 ? (track.roofAt(P.d) ? track.roofAt(P.d).y : o.y) - o.y : 0) * Math.min(1, 3 * dt);
      }
    }
    if (o.cool !== undefined && gap < 42 && gap > 13) {
      o.cool -= dt;
      if (o.cool <= 0) {
        o.cool = 1.9;
        fire(o);
      }
    }
  }
  for (const b of orbs) {
    b.d -= b.v * dt;
    b.x += clamp(b.tx - b.x, -7 * dt, 7 * dt);
    b.y += (b.base + 0.72 - b.y) * Math.min(1, 5 * dt);
    b.mesh.position.set(b.x, b.y, -b.d);
    if (Math.random() < 0.5) fx.spawn(b.x, b.y, -b.d, 0, 0, 0, 0.25, 0.3, '#ff4a22', 1.5);
    if (Math.abs(b.d - P.d) < 0.7 && Math.abs(b.x - P.x) < 0.75 && b.y > P.y - 0.15 && b.y < P.y + h + 0.1) {
      hurt('被打中了！');
      b.d = -999;
    }
  }
  orbs = orbs.filter((b) => {
    if (b.d > P.d - 6) return true;
    scene.remove(b.mesh);
    return false;
  });
}

function bossUp() {
  track.boss = true;
  track.clearAhead(P.d + 34);
  track.extend(P.d);
  const mesh = models.boss.clone();
  mesh.scale.setScalar(1.15);
  mesh.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  const max = 520 * (1 + P.bosses * 0.55);
  boss = { mesh, parts: collect(mesh), max, hp: max, y: 0, gap: 70, t: 0, cool: 3, on: false, n: 0, x: 0 };
  scene.add(mesh);
  show('boss', true);
  $('boss-hp').style.width = '100%';
  banner('⚠ 機甲貓王 出現！', 2);
  sound.warn();
  sound.play('boss');
}

function bossDown() {
  boss.dying = 1.7;
  slow = 0.35;
  P.bosses += 1;
  P.kills += 1;
  P.score += 1500 * P.bosses;
  P.inv = 4;
  clearShots();
  banner('擊敗機甲貓王！', 2.2);
}

function bossStep(dt, h) {
  const b = boss;
  b.t += dt;
  const roof = track.roofAt(P.d);
  if (roof) b.y += (roof.y - b.y) * Math.min(1, 5 * dt);
  b.gap += ((b.dying ? 13 : 15) - b.gap) * (1 - Math.exp(-1.5 * dt));
  b.x += (Math.sin(b.t * 0.7) * 2 - b.x) * Math.min(1, 2 * dt);
  b.mesh.position.set(b.x, b.y + Math.abs(Math.sin(b.t * 7)) * 0.12, -(P.d + b.gap));
  const s = Math.sin(b.t * 7);
  const p = b.parts;
  p.legL.rotation.x = s * 0.55;
  p.legR.rotation.x = -s * 0.55;
  p.shinL.rotation.x = Math.max(0, -s) * 0.7;
  p.shinR.rotation.x = Math.max(0, s) * 0.7;
  p.head.rotation.y = Math.sin(b.t * 1.3) * 0.2;
  p.armL.rotation.x = Math.sin(b.t * 2) * 0.06;
  p.armR.rotation.x = -p.armL.rotation.x;
  if (Math.random() < 0.4) fx.burst(V[0].set(b.x + (Math.random() - 0.5) * 2, b.y + 0.1, -(P.d + b.gap)), 1, '#ffb45a', { speed: 4, size: 0.2 });
  if (b.dying) {
    b.dying -= dt;
    if (Math.random() < 0.35) {
      fx.explode(V[0].set(b.x + (Math.random() - 0.5) * 2.6, b.y + 1 + Math.random() * 3, -(P.d + b.gap) + 1), 0.9, -P.speed);
      sound.boom(0.5);
    }
    if (b.dying <= 0) {
      const q = V[0].set(b.x, b.y + 2.4, -(P.d + b.gap));
      fx.explode(q, 3, -P.speed);
      fx.chunks(q, 40, 16, -P.speed, 0.6);
      fx.ring(q, 26, 0.9, '#ffd24a');
      sound.boom(1.8);
      shake = 1.4;
      scene.remove(b.mesh);
      boss = null;
      slow = 1;
      show('boss', false);
      track.boss = false;
      P.nextBoss = P.d + BOSS_EVERY;
      const next = (world.theme + 1) % THEMES.length;
      world.setTheme(next);
      sound.play('run');
      const r = track.roofAt(P.d + 40) || track.roofs[track.roofs.length - 1];
      track.power(P.d + 45, 1, r.y, 'chip');
      track.power(P.d + 52, 0, r.y, 'heart');
      track.power(P.d + 52, 2, r.y, 'shield');
      for (let l = 0; l < 3; l++) track.line(P.d + 20, l, r.y, 9);
      P.themeT = 1.6;
    }
    return;
  }
  b.on = b.gap < 40;
  b.cool -= dt;
  if (b.cool <= 0 && b.on) {
    const k = b.n++ % 4;
    b.cool = Math.max(1.7, 2.7 - P.bosses * 0.25);
    if (k === 0 || k === 2) {
      const safe = Math.floor(Math.random() * 3);
      for (let l = 0; l < 3; l++) {
        if (l === safe) continue;
        const mesh = new THREE.Mesh(world.box, warnMat);
        mesh.scale.set(2.3, 0.04, 26);
        scene.add(mesh);
        bombs.push({ mesh, lane: l, t: 1.05, y: b.y });
      }
      sound.warn();
      cue(P.lane === safe ? '別動！' : '換跑道！');
    } else {
      const up = k === 3;
      const mesh = new THREE.Mesh(world.box, beamMat);
      mesh.scale.set(9, 0.16, 0.16);
      scene.add(mesh);
      beams.push({ mesh, y: up ? 1.15 : 0.42, rel: b.gap - 1.5, wait: 0.55 });
      sound.laser();
      cue(up ? '滑！' : '跳！');
    }
  }
  for (const q of bombs) {
    q.t -= dt;
    q.mesh.position.set(LANES[q.lane], b.y + 0.06, -(P.d + 6));
    q.mesh.visible = q.t > 0.35 || Math.floor(q.t * 24) % 2 === 0;
    if (q.t <= 0) {
      for (let i = 0; i < 4; i++) fx.explode(V[0].set(LANES[q.lane], b.y + 0.4, -(P.d + 0.5 + i * 4.5)), 0.95, -P.speed * 0.9);
      sound.boom();
      shake = 0.5;
      if (Math.abs(P.x - LANES[q.lane]) < 1.25) hurt('被飛彈炸到！');
      scene.remove(q.mesh);
    }
  }
  bombs = bombs.filter((q) => q.t > 0);
  for (const q of beams) {
    q.wait -= dt;
    if (q.wait < 0) q.rel -= 21 * dt;
    q.mesh.position.set(0, b.y + q.y, -(P.d + q.rel));
    q.mesh.scale.y = q.wait > 0 ? 0.05 : 0.16;
    if (!q.done && q.rel < 0.45 && q.rel > -0.5) {
      const yy = b.y + q.y;
      if (yy > P.y - 0.05 && yy < P.y + h) { hurt('被光束掃到！'); q.done = true; }
    }
  }
  beams = beams.filter((q) => {
    if (q.rel > -7) return true;
    scene.remove(q.mesh);
    return false;
  });
}

function hud() {
  const hearts = $('hearts');
  const key = `${P.hp}/${P.maxHp}`;
  if (hearts.dataset.k !== key) {
    hearts.dataset.k = key;
    hearts.textContent = '';
    for (let i = 0; i < P.maxHp; i++) hearts.append(Object.assign(document.createElement(i < P.hp ? 'span' : 'i'), { textContent: '❤️' }));
    hearts.setAttribute('aria-label', `生命 ${P.hp}，最多 ${P.maxHp}`);
  }
  $('score').textContent = fmt(P.score);
  $('dist').textContent = `${fmt(P.d)} 公尺`;
  $('bones').textContent = P.bones;
  $('gun').textContent = `砲塔 Lv.${P.gun}`;
  show('combo', P.combo >= 5);
  $('combo').textContent = `${P.combo} 連擊　×${mult()}`;
  $('bark').style.setProperty('--c', `${P.bark}%`);
  $('bark').classList.toggle('full', P.bark >= 100);
  const list = [['magnet', P.magnet], ['over', P.over], ['shield', P.shield ? 99 : 0]].filter((b) => b[1] > 0);
  const el = $('buffs');
  const k = list.map((b) => b[0]).join();
  if (el.dataset.k !== k) {
    el.dataset.k = k;
    el.textContent = '';
    for (const [id] of list) {
      const n = Object.assign(document.createElement('div'), { textContent: `${POWERUPS[id].icon} ${POWERUPS[id].name}` });
      n.append(document.createElement('i'));
      el.append(n);
    }
  }
  list.forEach(([id, t], i) => { el.children[i].lastChild.style.width = `${Math.min(100, t / (POWERUPS[id].time + lvl('magnet') * 2 || 1) * 100)}%`; });
}

function render(dt) {
  const run = mode !== 'menu';
  const air = !P.ground && !P.wall;
  dog.root.position.set(P.x, P.y, -P.d);
  const lean = clamp((LANES[P.lane] - P.x) * -0.16, -0.35, 0.35);
  const roll = P.wall ? P.wall.side * 0.95 : lean;
  const k = 1 - Math.exp(-12 * dt);
  dog.root.rotation.z += (roll - dog.root.rotation.z) * k;
  dog.root.rotation.y += ((P.wall ? 0 : lean * 1.2) - dog.root.rotation.y) * k;
  dog.root.visible = !(P.inv > 0 && !P.shield && mode === 'run' && Math.floor(time * 16) % 2 === 0 && !P.dead);
  dog.shield.visible = P.shield && run;
  if (!run) dog.aimAt(V[0].set(Math.sin(time * 0.6) * 9, 3 + Math.sin(time) * 1.5, -P.d - 16));
  dog.update(dt, { mode: !run ? 'idle' : P.wall ? 'wall' : air ? 'air' : P.slide > 0 ? 'slide' : 'run', speed: P.speed, vy: P.vy, flip: P.flip });
  if (run && P.over > 0) fx.spawn(P.x + (Math.random() - 0.5) * 0.5, P.y + 0.5 + Math.random() * 0.5, -P.d + 0.6, 0, 1, 3, 0.35, 0.4, '#ffb02e', 2);
  if (run && P.speed > 12 && Math.random() < 0.5) {
    const a = Math.random() * 6.28;
    fx.spawn(P.x + Math.cos(a) * 7, P.y + 2.4 + Math.sin(a) * 4.5, -P.d - 26, 0, 0, 22, 0.8, 0.09, '#cfe6ff', 1.3);
  }

  const portrait = camera.aspect < 1;
  if (run) {
    const under = track.roofAt(P.d);
    if (under) P.roofY = under.y;
    const base = P.wall ? P.wall.y + 1 : Math.max(P.y * 0.55 + (under ? under.y : P.y) * 0.45, P.y - 3, P.roofY - 2.5);
    const back = portrait ? 6.6 : 5.1;
    V[0].set(P.x * 0.62, Math.max(base, -20) + (portrait ? 3.5 : 2.75), -P.d + back + (P.speed - 15) * 0.045);
    V[1].set(P.x * 0.5, Math.max(base, -20) + 1.35 + (boss ? 0.9 : 0), -P.d - 9);
    if (fade < 1) fade = Math.min(1, fade + dt / 1.1);
    const e = fade < 1 ? 0.09 : 1;
    camPos.x += (V[0].x - camPos.x) * (1 - Math.exp(-9 * dt)) * e;
    camPos.y += (V[0].y - camPos.y) * (1 - Math.exp(-8 * dt)) * (fade < 1 ? 0.4 : 1);
    camPos.z += (V[0].z - camPos.z) * (fade < 1 ? 1 - Math.exp(-7 * dt) : 1);
    camLook.lerp(V[1], fade < 1 ? 1 - Math.exp(-5 * dt) : 1 - Math.exp(-14 * dt));
    camLook.z = fade < 1 ? camLook.z : V[1].z;
  } else {
    const a = Math.sin(time * 0.22) * 0.35;
    V[0].set(Math.sin(0.55 + a) * (portrait ? 4 : 3.1), 1.15, -Math.cos(0.55 + a) * (portrait ? 4 : 3.1));
    camPos.lerp(V[0], 1 - Math.exp(-3 * dt));
    camLook.set(portrait ? 0 : 0.95, portrait ? 0.95 : 0.78, portrait ? 0 : 0.35);
  }
  shake = Math.max(0, shake - dt * 2.2);
  const s = shake * shake * 0.22;
  camera.position.set(camPos.x + (Math.random() - 0.5) * s, camPos.y + (Math.random() - 0.5) * s, camPos.z);
  camera.up.set(P.wall && run ? P.wall.side * -0.16 : 0, 1, 0);
  camera.lookAt(camLook);
  const fov = (run ? 62 + (P.speed - 15) * 0.75 + (P.over > 0 ? 7 : 0) : 42) + (portrait ? 14 : 0);
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-4 * dt));
  camera.updateProjectionMatrix();
  world.update(dt, P.d, track.roofAt(P.d) ? track.roofAt(P.d).y : 0, camera, P.speed);
  renderer.toneMappingExposure = world.exposure;
  track.update(mode === 'run' ? dt : 0, time, P.d);
  fx.update(dt, bolts);
  grade.uniforms.time.value = time % 10;
  grade.uniforms.blur.value = run ? clamp((P.speed - 16) * 0.006, 0, 0.08) + (P.over > 0 ? 0.05 : 0) : 0;
  grade.uniforms.ab.value = run ? shake * 0.012 : 0;
  if (!touch && run && mode === 'run') {
    let x = mouse.x;
    let y = mouse.y;
    if (P.target) {
      targetPos(P.target, V[0]).project(camera);
      x = V[0].x;
      y = V[0].y;
    }
    $('cross').style.left = `${(x + 1) * 50}%`;
    $('cross').style.top = `${(1 - y) * 50}%`;
    $('cross').classList.toggle('lock', !!P.target);
  }
}

function tick(dt) {
  time += dt;
  for (const [t, id] of [[hintT -= dt, 'hint'], [bannerT -= dt, 'banner'], [cueT -= dt, 'cue']]) if (t <= 0) show(id, false);
  if (mode === 'run') {
    const g = dt * slow;
    const n = Math.ceil(g / 0.017);
    for (let i = 0; i < n && mode === 'run'; i++) {
      step(g / n);
      updateBolts(g / n);
    }
    if (mode === 'run') hud();
  }
  render(mode === 'pause' ? 0 : dt * (mode === 'run' ? slow : 1));
}

let last = 0;
let acc = 0;
let frames = 0;
function loop(now) {
  const raw = (now - last) / 1000;
  last = now;
  tick(Math.min(0.05, raw || 0.016));
  composer.render();
  if (mode === 'run' && raw < 0.25) {
    acc += raw;
    frames += 1;
    if (acc > 1.5) {
      if (frames / acc < 52 && ratio > 0.7) {
        ratio = Math.max(0.7, ratio * 0.85);
        resize();
      }
      acc = 0;
      frames = 0;
    }
  }
}

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide', KeyQ: 'bark' };
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    const open = ['shop', 'help'].find((id) => !$(id).classList.contains('hidden'));
    if (open) show(open, false);
    else pause(mode === 'run');
    return;
  }
  const a = KEYS[e.code];
  if (!a || mode !== 'run') return;
  e.preventDefault();
  if (!e.repeat) act[a]();
});
window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  mouse.x = e.clientX / window.innerWidth * 2 - 1;
  mouse.y = 1 - e.clientY / window.innerHeight * 2;
  mouse.moved = true;
});
let swipe = null;
$('view').addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') swipe = { x: e.clientX, y: e.clientY };
  else if (e.button === 0) mouse.down = true;
});
window.addEventListener('pointermove', (e) => {
  if (!swipe || e.pointerType !== 'touch' || mode !== 'run') return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  act[Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'slide']();
  swipe = null;
});
window.addEventListener('pointerup', () => { mouse.down = false; swipe = null; });
window.addEventListener('pointercancel', () => { mouse.down = false; swipe = null; });
window.addEventListener('blur', () => pause(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
window.addEventListener('contextmenu', (e) => { if (mode === 'run') e.preventDefault(); });

function refreshMenu() {
  $('m-best').textContent = fmt(save.best);
  $('m-dist').textContent = fmt(save.bestDist);
  $('m-bones').textContent = fmt(save.bones);
  $('btn-music').textContent = save.music ? '🎵 音樂開' : '🔇 音樂關';
  $('btn-sfx').textContent = save.sfx ? '🔊 音效開' : '🔈 音效關';
}

function item(title, sub, tag, on, disabled, cb, colors) {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: `item${on ? ' on' : ''}`, disabled });
  if (colors) {
    const s = Object.assign(document.createElement('span'), { className: 'sw' });
    s.style.background = `linear-gradient(90deg,${colors[0]} 60%,${colors[1]} 60%)`;
    b.append(s);
  }
  b.append(Object.assign(document.createElement('b'), { textContent: title }));
  if (sub) b.append(Object.assign(document.createElement('small'), { textContent: sub }));
  b.append(Object.assign(document.createElement('em'), { textContent: tag }));
  b.addEventListener('click', () => { cb(); persist(); shop(); refreshMenu(); });
  return b;
}

function shop() {
  $('s-bones').textContent = fmt(save.bones);
  $('ups').replaceChildren(...UPGRADES.map((u) => {
    const n = lvl(u.id);
    const cost = u.costs[n];
    return item(`${u.icon} ${u.name}`, `${u.desc}（${n}/${u.costs.length}）`, cost ? `🦴 ${cost}` : '已滿級', false, !cost || save.bones < cost, () => {
      save.bones -= cost;
      save.up[u.id] = n + 1;
      sound.power();
    });
  }));
  $('skins').replaceChildren(...SKINS.map((s) => {
    const own = save.skins.includes(s.id);
    const on = save.skin === s.id;
    return item(s.name, '', on ? '使用中' : own ? '換上' : `🦴 ${s.cost}`, on, !own && save.bones < s.cost, () => {
      if (!own) { save.bones -= s.cost; save.skins.push(s.id); }
      save.skin = s.id;
      dog.skin(s);
      sound.bark();
    }, [s.main, s.light]);
  }));
}

const click = (id, fn) => $(id).addEventListener('click', fn);
click('btn-start', () => { fade = 0; begin(); });
click('btn-again', begin);
click('btn-menu', toMenu);
click('btn-quit', toMenu);
click('btn-resume', () => pause(false));
click('btn-pause', () => pause(true));
click('bark', doBark);
click('btn-shop', () => { sound.unlock(); shop(); show('shop', true); });
click('btn-help', () => show('help', true));
click('btn-music', () => { save.music = !save.music; sound.setMusic(save.music); persist(); refreshMenu(); });
click('btn-sfx', () => { save.sfx = !save.sfx; sound.sfx = save.sfx; persist(); refreshMenu(); });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => show(b.closest('.modal').id, false)));

resetPlayer();
refreshMenu();
resize();
loadModels((k) => { $('btn-start').textContent = `載入中 ${Math.round(k * 100)}%`; }).then((m) => {
  models = m;
  track = new Track(scene, world, m, fx);
  dog = new Dog(m.dog, low);
  dog.skin(SKINS.find((s) => s.id === save.skin) || SKINS[0]);
  scene.add(dog.root);
  track.extend(0);
  $('btn-start').textContent = '開始奔跑';
  $('btn-start').disabled = false;
  if (params.has('debug')) window.game = { P, act, track, world, scene, tick, begin, finish, mouse, renderer, draw: () => composer.render(), get mode() { return mode; }, get boss() { return boss; }, get beams() { return beams; }, get bombs() { return bombs; }, get orbs() { return orbs; } };
  renderer.setAnimationLoop(loop);
}).catch((e) => {
  console.error(e);
  $('btn-start').textContent = '載入失敗，請重新整理';
});
