import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MAPS, HERO_LIST, KINGDOM_UPGRADES } from './config.js';
import { loadTdSave, recordTdOutcome, buyKingdomUpgrade } from './storage.js';
import { TowerDefenseAudio } from './audio.js';
import { buildTdMap } from './mapBuilder.js';
import { CombatController } from './combat.js';
import { TdHUD } from './hud.js';

const canvas = document.getElementById('td-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;

const pmrem = new THREE.PMREMGenerator(renderer);
const scene = new THREE.Scene();
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.28;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 160);

// Three.js 後處理泛光管線 (EffectComposer + UnrealBloomPass + OutputPass)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34,
  0.35,
  0.84
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// 無衝突 3D 自由旋轉攝影機：左鍵拖曳旋轉、左鍵輕點蓋塔、右鍵派遣英雄
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 10;
controls.maxDistance = 30;
controls.minPolarAngle = 0.34;
controls.maxPolarAngle = 1.18;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: null };
controls.enabled = false;

const CAM_PRESETS = [
  { label: '🎥 微縮斜角', pos: [0, 12.8, 17.6], target: [0, 0.1, 0.4] },
  { label: '🎥 低空特寫', pos: [6.5, 8.4, 13.8], target: [0, 0.45, 0.0] },
  { label: '🎥 戰術俯視', pos: [0, 20.5, 11.8], target: [0, -0.2, 0.2] }
];
let camPresetIdx = 0;

function applyCameraPreset(idx) {
  const p = CAM_PRESETS[idx] || CAM_PRESETS[0];
  camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
  controls.target.set(p.target[0], p.target[1], p.target[2]);
  controls.update();
  const btn = document.getElementById('btn-td-cam');
  if (btn) btn.textContent = p.label;
}

const audio = new TowerDefenseAudio();
const hud = new TdHUD();
let saveData = loadTdSave();

const state = {
  mapId: 'meadow',
  heroId: 'shiba_knight',
  inGame: false,
  speedMult: 1,
  selectedPad: -1,
  outcomeRecorded: false
};

const loader = new GLTFLoader();
async function loadGLB(url) {
  return new Promise((resolve) => {
    loader.load(url, (gltf) => resolve(gltf.scene), undefined, () => resolve(null));
  });
}

const assets = {
  castleKeep: null,
  enemyPortal: null,
  towers: {},
  heroes: {},
  enemies: {}
};

let mapCtrl = null;
let combat = null;

function getCurrentDefs() {
  const mapDef = MAPS.find((m) => m.id === state.mapId) || MAPS[0];
  const heroDef = HERO_LIST.find((h) => h.id === state.heroId) || HERO_LIST[0];
  return { mapDef, heroDef };
}

function refreshLobby() {
  hud.renderLobby(MAPS, HERO_LIST, state, saveData, {
    onPick: (kind, id) => {
      if (kind === 'map') state.mapId = id;
      else if (kind === 'hero') state.heroId = id;
      refreshLobby();
      rebuildScene(false);
    },
    onUpgrade: (upgradeId) => {
      const def = KINGDOM_UPGRADES.find((u) => u.id === upgradeId);
      if (!def) return;
      const res = buyKingdomUpgrade(def);
      saveData = res.save;
      if (res.ok) {
        audio.playBuild();
        hud.showToast(`💎 「${def.name}」升級至 Lv.${res.newLevel}！`);
      } else if (res.reason === 'max') {
        hud.showToast(`✅ 「${def.name}」已經滿級囉！`);
      } else {
        hud.showToast(`💎 寶石不足，還差 ${res.need} 顆！`);
      }
      refreshLobby();
    }
  });
}

function closeSelection() {
  state.selectedPad = -1;
  if (mapCtrl) mapCtrl.setSelectedPad(-1);
  if (combat) combat.hideRange();
  hud.hideBuildCard();
}

function openPadPanel(padIndex, clientX, clientY) {
  if (!combat || !mapCtrl) return;
  const pad = mapCtrl.pads[padIndex];
  if (!pad) return;
  state.selectedPad = padIndex;
  mapCtrl.setSelectedPad(padIndex);

  if (pad.occupiedTower) {
    const t = pad.occupiedTower;
    combat.showRange(padIndex, t.def.levels[t.level].range, t.def.color);
  } else {
    combat.showRange(padIndex, 4.4, '#38bdf8');
  }

  hud.showBuildCard(padIndex, pad.occupiedTower, combat.gold, clientX, clientY, {
    onBuild: (pIdx, towerId) => {
      const res = combat.buildTower(pIdx, towerId);
      if (!res.ok) {
        hud.showToast(res.reason === 'gold' ? `🪙 金幣不足，還差 ${res.need}G！` : '無法建造在此地基');
        return;
      }
      closeSelection();
    },
    onPreviewTower: (pIdx, range, color) => {
      combat.showRange(pIdx, range, color);
    },
    onUpgradeTower: (pIdx) => {
      const res = combat.upgradeTower(pIdx);
      if (!res.ok) {
        if (res.reason === 'gold') hud.showToast(`🪙 金幣不足，還差 ${res.need}G！`);
        return;
      }
      openPadPanel(pIdx, clientX, clientY);
    },
    onSellTower: (pIdx) => {
      combat.sellTower(pIdx);
      closeSelection();
    }
  });
}

function rebuildScene(startMatch = false) {
  if (combat) combat.dispose();
  if (mapCtrl) mapCtrl.dispose();

  const { mapDef, heroDef } = getCurrentDefs();
  mapCtrl = buildTdMap(THREE, scene, mapDef, assets);
  combat = new CombatController(THREE, scene, mapCtrl, mapDef, heroDef, assets, saveData.upgrades, audio);

  state.inGame = startMatch;
  state.selectedPad = -1;
  state.speedMult = 1;
  state.outcomeRecorded = false;
  controls.enabled = startMatch;
  if (startMatch) {
    camPresetIdx = 0;
    applyCameraPreset(0);
  }
  hud.hideFinishModal();
  hud.setLobbyVisible(!startMatch);
  hud.updateInGameHUD(combat, heroDef, state.speedMult);
}

// 載入全部 12 個 Blender 微縮 .glb 模型
const startBtn = document.getElementById('btn-td-start');
refreshLobby();

const [
  castleKeep,
  enemyPortal,
  tArcher,
  tMage,
  tMortar,
  tFrost,
  hShiba,
  hCat,
  eMouse,
  eHound,
  eTank,
  eBoss
] = await Promise.all([
  loadGLB('./td/assets/castle_keep.glb'),
  loadGLB('./td/assets/enemy_portal.glb'),
  loadGLB('./td/assets/tower_shiba_archer.glb'),
  loadGLB('./td/assets/tower_cat_mage.glb'),
  loadGLB('./td/assets/tower_bone_mortar.glb'),
  loadGLB('./td/assets/tower_poodle_frost.glb'),
  loadGLB('./td/assets/hero_shiba_knight.glb'),
  loadGLB('./td/assets/hero_cat_wizard.glb'),
  loadGLB('./td/assets/enemy_robo_mouse.glb'),
  loadGLB('./td/assets/enemy_tin_hound.glb'),
  loadGLB('./td/assets/enemy_vacuum_tank.glb'),
  loadGLB('./td/assets/enemy_mecha_cat_boss.glb')
]);

assets.castleKeep = castleKeep;
assets.enemyPortal = enemyPortal;
assets.towers = { archer: tArcher, mage: tMage, mortar: tMortar, frost: tFrost };
assets.heroes = { shiba_knight: hShiba, cat_wizard: hCat };
assets.enemies = {
  robo_mouse: eMouse,
  tin_hound: eHound,
  vacuum_tank: eTank,
  mecha_cat_boss: eBoss
};

rebuildScene(false);
if (startBtn) {
  startBtn.disabled = false;
  startBtn.textContent = '⚔️ 進入王國戰場開戰！';
}

// 射線點擊（左鍵點地基／防禦塔、右鍵移動英雄）
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPt = new THREE.Vector3();

function updateNdc(e) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointermove', (e) => {
  if (!state.inGame || !mapCtrl) return;
  updateNdc(e);
  const hits = raycaster.intersectObjects(mapCtrl.padMeshes, false);
  const idx = hits.length > 0 ? hits[0].object.userData.padIndex : -1;
  mapCtrl.setHoverPad(idx);
  canvas.style.cursor = idx >= 0 ? 'pointer' : 'default';
});

let downPt = null;

canvas.addEventListener('pointerdown', (e) => {
  if (!state.inGame || !mapCtrl || !combat) return;
  if (e.button === 2) {
    updateNdc(e);
    if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
      combat.setHeroMoveTarget(hitPt.x, hitPt.z);
    }
    return;
  }
  if (e.button === 0) {
    downPt = { x: e.clientX, y: e.clientY };
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!state.inGame || !mapCtrl || !combat || e.button !== 0 || !downPt) return;
  const moveDist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
  downPt = null;
  if (moveDist >= 6) return; // 左鍵拖曳旋轉 3D 鏡頭，不觸發點擊塔基

  updateNdc(e);
  const padHits = raycaster.intersectObjects(mapCtrl.padMeshes, false);
  if (padHits.length > 0) {
    const idx = padHits[0].object.userData.padIndex;
    openPadPanel(idx, e.clientX, e.clientY);
    return;
  }
  const towerMeshes = combat.towers.map((t) => t.root);
  const towerHits = raycaster.intersectObjects(towerMeshes, true);
  if (towerHits.length > 0) {
    const hitRoot = towerHits[0].object;
    const found = combat.towers.find((t) => {
      let cur = hitRoot;
      while (cur) {
        if (cur === t.root) return true;
        cur = cur.parent;
      }
      return false;
    });
    if (found) {
      openPadPanel(found.padIndex, e.clientX, e.clientY);
      return;
    }
  }
  closeSelection();
});

// 鍵盤雙重比對（相容 Windows 中文輸入法開啟時）
const heldActions = new Set();
function mapKeyToAction(e) {
  const c = e.code;
  const kc = e.keyCode;
  if (c === 'KeyW' || c === 'ArrowUp' || kc === 87 || kc === 38) return 'up';
  if (c === 'KeyS' || c === 'ArrowDown' || kc === 83 || kc === 40) return 'down';
  if (c === 'KeyA' || c === 'ArrowLeft' || kc === 65 || kc === 37) return 'left';
  if (c === 'KeyD' || c === 'ArrowRight' || kc === 68 || kc === 39) return 'right';
  if (c === 'KeyQ' || kc === 81) return 'q';
  if (c === 'KeyE' || kc === 69) return 'e';
  if (c === 'Space' || kc === 32) return 'space';
  return null;
}

window.addEventListener('keydown', (e) => {
  const act = mapKeyToAction(e);
  if (!act) return;
  if (state.inGame && (act === 'up' || act === 'down' || act === 'left' || act === 'right' || act === 'space')) {
    e.preventDefault();
  }
  heldActions.add(act);

  if (!state.inGame || !combat || e.repeat) return;
  if (act === 'q' || act === 'e') {
    const res = combat.castHeroSkill(act);
    if (!res.ok && res.reason === 'cooldown') {
      hud.showToast(`⏳ 技能冷卻中（剩 ${res.left.toFixed(1)} 秒）`);
    }
  } else if (act === 'space') {
    combat.startNextWaveEarly();
  }
});

window.addEventListener('keyup', (e) => {
  const act = mapKeyToAction(e);
  if (act) heldActions.delete(act);
});
window.addEventListener('blur', () => heldActions.clear());

// 按鈕綁定
startBtn?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  rebuildScene(true);
});

document.getElementById('btn-td-lobby')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  rebuildScene(false);
});
document.getElementById('btn-td-rematch')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  rebuildScene(true);
});
document.getElementById('btn-td-back-lobby')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  rebuildScene(false);
});

document.getElementById('btn-td-next-wave')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  if (combat) combat.startNextWaveEarly();
});

document.getElementById('btn-td-speed')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  state.speedMult = state.speedMult === 1 ? 2 : 1;
});

document.getElementById('btn-td-cam')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  camPresetIdx = (camPresetIdx + 1) % CAM_PRESETS.length;
  applyCameraPreset(camPresetIdx);
});

document.getElementById('btn-td-skill-q')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  if (!combat) return;
  const res = combat.castHeroSkill('q');
  if (!res.ok && res.reason === 'cooldown') hud.showToast(`⏳ 技能冷卻中（剩 ${res.left.toFixed(1)} 秒）`);
});

document.getElementById('btn-td-skill-e')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  if (!combat) return;
  const res = combat.castHeroSkill('e');
  if (!res.ok && res.reason === 'cooldown') hud.showToast(`⏳ 技能冷卻中（剩 ${res.left.toFixed(1)} 秒）`);
});

const bgmBtn = document.getElementById('btn-td-bgm');
const sfxBtn = document.getElementById('btn-td-sfx');
bgmBtn?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  const on = audio.toggleBgm();
  bgmBtn.textContent = on ? '🎵 音樂開' : '🔇 音樂關';
});
sfxBtn?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  const on = audio.toggleSfx();
  sfxBtn.textContent = on ? '🔊 音效開' : '🔇 靜音';
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

let lastTs = performance.now();
function tick(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  const dt = rawDt * (state.inGame ? state.speedMult : 1);

  if (mapCtrl) mapCtrl.update(rawDt);

  if (state.inGame && combat) {
    const heroInput = {
      up: heldActions.has('up'),
      down: heldActions.has('down'),
      left: heldActions.has('left'),
      right: heldActions.has('right')
    };
    combat.update(dt, heroInput);

    const { mapDef, heroDef } = getCurrentDefs();
    hud.updateInGameHUD(combat, heroDef, state.speedMult);

    if (combat.gameOver && !state.outcomeRecorded) {
      state.outcomeRecorded = true;
      closeSelection();
      const ratio = combat.lives / combat.maxLives;
      const stars = !combat.won ? 0 : ratio >= 0.8 ? 3 : ratio >= 0.45 ? 2 : 1;
      const rewardInfo = recordTdOutcome(mapDef.id, combat.won, stars, combat.kills, mapDef.gemReward);
      saveData = rewardInfo.save;
      refreshLobby();
      hud.showFinishModal(combat.won, mapDef.name, stars, combat.kills, combat.lives, combat.maxLives, rewardInfo);
    }

    if (mapCtrl) {
      const shakeX = combat.screenShake > 0 ? (Math.random() - 0.5) * combat.screenShake * 0.35 : 0;
      const shakeY = combat.screenShake > 0 ? (Math.random() - 0.5) * combat.screenShake * 0.25 : 0;
      mapCtrl.root.position.set(shakeX, shakeY, 0);
    }

    controls.update();
    hud.draw2DOverlay(combat, camera, THREE);
  } else {
    // 大廳緩慢繞島展示 3D 微縮地形
    const ang = now * 0.00022;
    camera.position.set(Math.sin(ang) * 18.5, 11.8, Math.cos(ang) * 18.5);
    camera.lookAt(0, 0.2, 0);
  }

  composer.render();
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
