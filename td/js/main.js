import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MAPS, TOWERS, TOWER_LIST, UPGRADES, DIFFS } from './config.js';
import { loadTdSave, saveTdData, recordOutcome, buyUpgrade } from './storage.js';
import { TdAudio } from './audio.js';
import { Kit, shared } from './kit.js';
import { buildMap } from './mapBuilder.js';
import { Fx } from './fx.js';
import { Battle } from './combat.js';
import { Hud, ico } from './hud.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.84;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 260);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 1.0);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(bloom);
composer.addPass(new OutputPass());

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.enablePan = false;
controls.minPolarAngle = 0.2;
controls.maxPolarAngle = 1.22;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: null };
const VIEWS = [[0, 0.84, 27], [0.5, 1.02, 21], [0, 0.32, 30]];
let view = 0;

const save = loadTdSave();
const sel = { map: MAPS[0].id, hero: save.prefs.hero, diff: save.prefs.diff };
const audio = new TdAudio(save.prefs);
const kit = new Kit();
const fx = new Fx(scene);
const ui = { inGame: false, paused: false, speed: 1, pad: null, aimGuard: false, endless: false };
let map = null;
let battle = null;
let hud = null;
let quality = 2;

function fit() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality === 2 ? 1.75 : quality === 1 ? 1 : 0.8));
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

// 直式畫面改從側面看，讓地圖的長邊對齊螢幕長邊
function spread() {
  return camera.aspect > 1 ? Math.max(1, 1.68 / camera.aspect) : Math.max(1, 0.94 / camera.aspect);
}

function setView(i) {
  view = i;
  const [turn, pitch, d] = VIEWS[i];
  const yaw = camera.aspect > 1 ? turn : turn + Math.PI / 2;
  const r = d * spread();
  controls.minDistance = 9;
  controls.maxDistance = 42 * spread();
  controls.target.set(camera.aspect > 1 ? 0.9 : 1.2, 0, camera.aspect > 1 ? -0.7 : 0);
  camera.position.set(Math.sin(yaw) * Math.sin(pitch) * r, Math.cos(pitch) * r, Math.cos(yaw) * Math.sin(pitch) * r).add(controls.target);
  controls.update();
}

function loadMap() {
  if (map?.def.id === sel.map) return;
  map?.dispose();
  fx.clear();
  map = buildMap(scene, MAPS.find((m) => m.id === sel.map), kit);
  bloom.strength = map.theme.bloom;
  audio.theme = map.def.theme;
}

function closeCard() {
  ui.pad = null;
  battle?.hideRange();
  hud.closeCard();
}

function endBattle() {
  battle?.dispose();
  battle = null;
  fx.clear();
  for (const p of map.pads) p.mesh.visible = true;
}

function start(endless) {
  if (battle) endBattle();
  loadMap();
  Object.assign(ui, { inGame: true, paused: false, speed: 1, pad: null, aimGuard: false, endless });
  $('#btn-speed').textContent = '1×';
  Object.assign(save.prefs, { hero: sel.hero, diff: sel.diff });
  saveTdData(save);
  battle = new Battle({ scene, kit, map, fx, audio, heroId: sel.hero, diffId: sel.diff, upgrades: save.upgrades, endless, onEvent });
  hud.enter(battle);
  controls.enabled = true;
  setView(0);
  hud.banner({ title: map.def.name, sub: endless ? '無盡模式：看你能撐幾波' : '點發亮的骨頭地基，先蓋一座塔' });
}

function toLobby() {
  if (battle) endBattle();
  ui.inGame = false;
  audio.battle = false;
  controls.enabled = false;
  hud.leave();
  hud.lobby(save, sel);
}

function onEvent(type, d) {
  if (type === 'toast') hud.toast(d);
  else if (type === 'banner') hud.banner(d);
  else if (type === 'leak') hud.hurt();
  else if (type === 'wave') {
    const last = d.n === d.total;
    hud.banner({ title: last ? '最後一波！' : `第 ${d.n} 波`, sub: d.bonus ? `提前出戰獎勵 ${d.bonus} 金幣` : '', bad: last });
    const fresh = [...new Set(d.def.map((g) => g.type))].filter((t) => !save.seen[t]);
    if (fresh.length) {
      for (const t of fresh) save.seen[t] = true;
      saveTdData(save);
      hud.introduce(fresh);
    }
  } else if (type === 'boss') {
    audio.play('boss');
    fx.shake = 0.5;
    hud.banner({ title: d.def.name, sub: d.def.trait, bad: true });
  } else if (type === 'end') {
    closeCard();
    const k = battle.lives / battle.maxLives;
    const stars = !battle.won ? 0 : k >= 0.85 ? 3 : k >= 0.45 ? 2 : 1;
    const gems = recordOutcome(save, { mapDef: map.def, diff: DIFFS[sel.diff], diffId: sel.diff, won: battle.won, stars, kills: battle.kills, endlessWave: battle.endless ? battle.wave - 1 : null });
    const i = MAPS.indexOf(map.def);
    const b = battle;
    setTimeout(() => {
      if (battle === b) hud.showEnd(b, { stars, gems, next: b.won && MAPS[i + 1] ? MAPS[i + 1].id : null });
    }, 1300);
  }
}

function pause(on) {
  if (!ui.inGame || !battle || battle.over) return;
  ui.paused = on;
  if (on) hud.showPause();
  else hud.closeModal();
}

function screenOf(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
}

function openPad(pad) {
  ui.pad = pad;
  const [x, y] = screenOf(pad.x, 0.6, pad.z);
  if (pad.tower) {
    act.previewUpgrade(pad.tower, battle.stats(pad.tower));
    hud.openTower(battle, pad.tower, x, y);
  } else {
    battle.showRange(pad.x, pad.z, 0.95, '#ffe27a');
    hud.openBuild(battle, pad, x, y);
  }
}

const act = {
  click: () => audio.play('click'),
  select(key, id) {
    sel[key] = id;
    if (key === 'map') loadMap();
    hud.lobby(save, sel);
  },
  buy(id) {
    const def = UPGRADES.find((u) => u.id === id);
    const r = buyUpgrade(save, def);
    if (r.ok) audio.play('upgrade');
    hud.toast(r.ok ? `${def.name}升到 ${save.upgrades[id]} 級` : r.reason);
    hud.lobby(save, sel);
  },
  preview: (pad, def) => battle.showRange(pad.x, pad.z, battle.rangeOf(def.levels[0]), def.color),
  previewUpgrade: (t, st) => battle.showRange(t.x, t.z, battle.rangeOf(st), t.def.color),
  build(pad, id) {
    const why = battle.canBuild(id);
    if (why) {
      hud.toast(why);
      return;
    }
    if (battle.build(pad.i, id)) closeCard();
  },
  upgrade(t, k) {
    if (battle.upgrade(t, k)) openPad(t.pad);
  },
  sell(t) {
    battle.sell(t);
    closeCard();
  },
  skill(slot) {
    if (!battle || ui.paused || battle.over) return;
    if (!battle.skillReady(slot)) {
      hud.toast(battle.hero.alive || slot === 'r' ? '技能還在冷卻' : '英雄正在休息');
      return;
    }
    if (slot === 'r') {
      ui.aimGuard = !ui.aimGuard;
      if (ui.aimGuard) hud.toast('點一下道路，柯基衛隊會在那裡擋住敵人');
      return;
    }
    battle.castSkill(slot);
  },
  resume: () => pause(false),
  restart: () => start(ui.endless),
  quit: toLobby,
  next(id) {
    endBattle();
    sel.map = id;
    start(false);
  }
};

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
function aim(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  ray.setFromCamera(ndc, camera);
}
function padAt() {
  const t = battle.towers.map((x) => x.root);
  const a = ray.intersectObjects(map.pads.map((p) => p.hit))[0];
  const b = ray.intersectObjects(t, true)[0];
  if (b && (!a || b.distance < a.distance)) {
    let o = b.object;
    while (o && !t.includes(o)) o = o.parent;
    return battle.towers[t.indexOf(o)].pad;
  }
  return a ? map.pads[a.object.userData.pad] : null;
}

let down = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  down = e.isPrimary ? { x: e.clientX, y: e.clientY, b: e.button } : null;
});
canvas.addEventListener('pointermove', (e) => {
  if (!battle || e.pointerType !== 'mouse' || e.buttons) return;
  aim(e);
  const p = padAt();
  for (const q of map.pads) q.hover = q === p;
  canvas.style.cursor = p ? 'pointer' : ui.aimGuard ? 'crosshair' : 'default';
});
canvas.addEventListener('pointerup', (e) => {
  const d = down;
  down = null;
  if (!battle || battle.over || ui.paused || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9) return;
  aim(e);
  const ground = ray.ray.intersectPlane(plane, hitPoint);
  if (ui.aimGuard && d.b === 0) {
    if (ground && battle.callGuards(hitPoint.x, hitPoint.z)) ui.aimGuard = false;
    else hud.toast('要點在道路上');
    return;
  }
  if (d.b === 0) {
    const p = padAt();
    if (p) {
      openPad(p);
      return;
    }
    if (ui.pad) {
      closeCard();
      return;
    }
  }
  if (ground) battle.moveHero(hitPoint.x, hitPoint.z);
});

const held = new Set();
const MOVE = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
addEventListener('keydown', (e) => {
  if (!ui.inGame || e.ctrlKey || e.metaKey || e.altKey) return;
  if (MOVE[e.code]) {
    held.add(MOVE[e.code]);
    e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if (e.code === 'Escape' && (ui.pad || ui.aimGuard)) {
    ui.aimGuard = false;
    closeCard();
  } else if (e.code === 'KeyP' || e.code === 'Escape') pause(!ui.paused);
  else if (ui.paused || !battle) return;
  else if (e.code === 'KeyQ') act.skill('q');
  else if (e.code === 'KeyE') act.skill('e');
  else if (e.code === 'KeyR') act.skill('r');
  else if (e.code === 'KeyF') $('#btn-speed').click();
  else if (e.code === 'Space') {
    e.preventDefault();
    battle.callWave();
  } else if (/^Digit[1-6]$/.test(e.code) && ui.pad && !ui.pad.tower) act.build(ui.pad, TOWER_LIST[+e.code[5] - 1].id);
});
addEventListener('keyup', (e) => held.delete(MOVE[e.code]));
addEventListener('blur', () => held.clear());
document.addEventListener('visibilitychange', () => document.hidden && !ui.paused && pause(true));

$('#btn-start').onclick = () => start(false);
$('#btn-endless').onclick = () => start(true);
$('#btn-wave').onclick = (e) => { e.currentTarget.blur(); battle?.callWave(); };
$('#btn-pause').onclick = () => pause(true);
$('#btn-cam').onclick = () => setView((view + 1) % VIEWS.length);
$('#btn-speed').onclick = (e) => {
  ui.speed = ui.speed === 3 ? 1 : ui.speed + 1;
  e.currentTarget.textContent = `${ui.speed}×`;
  e.currentTarget.blur();
};
$('#hero-face').onclick = () => {
  const h = battle.hero;
  const off = camera.position.clone().sub(controls.target).setLength(15 * spread());
  controls.target.set(h.x * 0.8, 0, h.z * 0.8);
  camera.position.copy(controls.target).add(off);
};
for (const [id, key, fn] of [['#btn-music', 'music', 'setMusic'], ['#btn-sfx', 'sfx', 'setSfx']]) {
  $(id).classList.toggle('off', !save.prefs[key]);
  $(id).onclick = () => {
    save.prefs[key] = !save.prefs[key];
    audio[fn](save.prefs[key]);
    $(id).classList.toggle('off', !save.prefs[key]);
    saveTdData(save);
  };
}
addEventListener('resize', () => {
  const old = spread();
  const wide = camera.aspect > 1;
  fit();
  if (hud && ui.inGame && wide !== camera.aspect > 1) setView(view);
  else if (hud) camera.position.sub(controls.target).multiplyScalar(spread() / old).add(controls.target);
});

function input() {
  const x = held.has('right') - held.has('left');
  const z = held.has('down') - held.has('up');
  const a = controls.getAzimuthalAngle();
  return { x: x * Math.cos(a) + z * Math.sin(a), z: -x * Math.sin(a) + z * Math.cos(a) };
}

function step(dt) {
  const run = ui.paused ? 0 : dt;
  shared.uTime.value += run;
  map.update(run);
  if (battle && !ui.paused) {
    const n = Math.ceil((dt * ui.speed) / 0.034);
    for (let i = 0; i < n && battle; i++) battle.update((dt * ui.speed) / n, input());
    audio.battle = battle.active();
  }
  fx.eye.copy(camera.position);
  fx.update(run * (battle ? ui.speed : 1));
}

const shakeOff = new THREE.Vector3();
let lobbyAngle = 0.5;
function draw(dt) {
  if (ui.inGame) controls.update();
  else {
    lobbyAngle += dt * 0.07;
    const wide = camera.aspect > 1;
    const r = wide ? 35 : 50;
    camera.position.set(Math.sin(lobbyAngle) * r, wide ? 19 : 28, Math.cos(lobbyAngle) * r);
    camera.lookAt(0, -1.2, 0);
    if (wide) camera.translateX(-5.6);
    else camera.translateY(-9);
  }
  const away = Math.max(0, camera.position.length() - 32);
  scene.fog.near = 46 + away;
  scene.fog.far = 130 + away * 1.5;
  const s = fx.shake * 0.35;
  shakeOff.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 0);
  camera.position.add(shakeOff);
  camera.updateMatrixWorld();
  const px = (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
  fx.glow.mat.uniforms.px.value = fx.soft.mat.uniforms.px.value = px;
  if (quality) composer.render(dt);
  else renderer.render(scene, camera);
  if (battle) {
    hud.update(battle, ui);
    hud.draw(battle, camera, innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
  }
  camera.position.sub(shakeOff);
}

// 連續三秒低於約 32fps 就降一級畫質
let slow = 0;
function adapt(raw) {
  slow = raw > 0.031 && raw < 0.2 ? slow + raw : Math.max(0, slow - raw * 2);
  if (slow > 3 && quality > 0) {
    quality -= 1;
    slow = 0;
    if (quality === 0) renderer.shadowMap.type = THREE.PCFShadowMap;
    fit();
  }
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.06, raw);
  if (!document.hidden && document.hasFocus()) adapt(raw);
  step(dt);
  draw(dt);
}

try {
  await kit.load((k) => { $('#load-bar').style.width = `${k * 100}%`; });
  const faces = kit.portraits(renderer);
  fit();
  hud = new Hud(faces, act);
  loadMap();
  hud.lobby(save, sel);
  setView(0);
  controls.enabled = false;
  $('#lobby').hidden = false;
  document.body.classList.remove('loading');
  $('#loader').classList.add('done');
  if (new URLSearchParams(location.search).has('debug')) {
    window.__td = { step, draw, start, toLobby, setView, act, ui, sel, save, renderer, camera, controls, fx, hud, TOWERS, MAPS, loadMap, get battle() { return battle; }, get map() { return map; } };
  }
  requestAnimationFrame(frame);
} catch (err) {
  console.error(err);
  $('#load-text').innerHTML = `${ico('close')} 載入失敗：${err.message}。請重新整理頁面。`;
}
