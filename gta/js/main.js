import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TIME_PRESETS } from './config.js';
import { loadGtaAssets } from './assets.js';
import { createSkySystem, createPostProcessing } from './graphics.js';
import { buildCity } from './city.js';
import { VehicleManager } from './vehicles.js';
import { PlayerController } from './player.js';
import { HUD } from './hud.js';

const canvas = document.getElementById('gta-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 520);
const hud = new HUD();

let presetIndex = 0;
let timeHours = TIME_PRESETS[0].hour;

const skySystem = createSkySystem(THREE, scene, renderer);
let post = null;
try {
  post = createPostProcessing(THREE, renderer, scene, camera, EffectComposer, RenderPass, UnrealBloomPass, OutputPass);
} catch (err) {
  console.warn('[GTA Graphics] PostProcessing fallback to standard renderer', err);
}

const assets = await loadGtaAssets(THREE, GLTFLoader);
const city = buildCity(THREE, scene, assets, skySystem);
const vehicles = new VehicleManager(THREE, scene, city, assets);
const player = new PlayerController(THREE, scene, camera, city, vehicles, assets);

// 初始更新天空與金屬車漆環境貼圖
skySystem.update(timeHours, player);
skySystem.updateEnvironment(true, timeHours);

const enterBtnInit = document.getElementById('btn-enter-city');
if (enterBtnInit) {
  enterBtnInit.disabled = false;
  enterBtnInit.textContent = '🌴 進入華醫罪惡海灘';
}

const keys = new Set();
let pointerLocked = false;
let mouseDragging = false;

const tryRequestPointerLock = () => {
  if (document.pointerLockElement === canvas || !canvas.requestPointerLock) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (err) {
    // ignore
  }
};

const getInput = () => ({
  forward: keys.has('KeyW') || keys.has('ArrowUp'),
  backward: keys.has('KeyS') || keys.has('ArrowDown'),
  left: keys.has('KeyA') || keys.has('ArrowLeft'),
  right: keys.has('KeyD') || keys.has('ArrowRight'),
  shift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  space: keys.has('Space'),
  lookLeft: keys.has('KeyQ'),
  lookRight: keys.has('KeyE'),
  pointerLocked
});

const cycleTimePreset = () => {
  presetIndex = (presetIndex + 1) % TIME_PRESETS.length;
  timeHours = TIME_PRESETS[presetIndex].hour;
  skySystem.update(timeHours, player);
  skySystem.updateEnvironment(true, timeHours);
  hud.showToast(`🕒 切換時段：${TIME_PRESETS[presetIndex].label}`);
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (post) post.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);

  if (e.code === 'KeyF') {
    const res = player.tryToggleVehicle();
    if (res && res.action === 'enter') {
      hud.showToast(`🚗 已上車：${res.car.def.name}`);
    } else if (res && res.action === 'exit') {
      hud.showToast('🚶 已下車');
    } else {
      hud.showToast('⚠️ 附近沒有車輛，請靠近車子再按 F');
    }
  } else if (e.code === 'KeyV') {
    const fps = player.toggleView();
    hud.showToast(fps ? '👁️ 第一人稱視角' : '🎥 第三人稱視角');
  } else if (e.code === 'KeyT') {
    cycleTimePreset();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
});

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
});

canvas.addEventListener('mousedown', () => {
  mouseDragging = true;
});

window.addEventListener('mouseup', () => {
  mouseDragging = false;
});

document.addEventListener('mousemove', (e) => {
  if (!pointerLocked && !mouseDragging) return;
  player.applyLookDelta(e.movementX, e.movementY);
});

canvas.addEventListener('click', () => {
  tryRequestPointerLock();
});

const enterBtn = document.getElementById('btn-enter-city');
if (enterBtn) {
  enterBtn.addEventListener('click', () => {
    hud.hideStartOverlay();
    tryRequestPointerLock();
  });
}

const viewBtn = document.getElementById('btn-toggle-view');
if (viewBtn) {
  viewBtn.addEventListener('click', () => {
    const fps = player.toggleView();
    hud.showToast(fps ? '👁️ 第一人稱視角' : '🎥 第三人稱視角');
  });
}

const timeBtn = document.getElementById('btn-cycle-time');
if (timeBtn) {
  timeBtn.addEventListener('click', cycleTimePreset);
}

window.__GTA_DEBUG__ = {
  getState: () => ({
    x: Number(player.x.toFixed(2)),
    y: Number(player.y.toFixed(2)),
    z: Number(player.z.toFixed(2)),
    firstPerson: player.firstPerson,
    inCar: Boolean(player.currentCar),
    carName: player.currentCar ? player.currentCar.def.name : null,
    speedKmh: player.currentCar ? Math.round(Math.abs(player.currentCar.speed) * 3.6) : 0,
    timeHours: Number(timeHours.toFixed(2)),
    vehicleCount: vehicles.vehicles.length
  })
};

let lastTs = performance.now();
function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  timeHours = (timeHours + dt * (24 / 360)) % 24;

  const input = getInput();
  vehicles.update(dt, player.currentCar, input, player.firstPerson);
  player.update(dt, input);
  const skyState = city.updateSky(timeHours, dt, player);
  if (post && skyState) {
    post.setNightFactor(skyState.nightMix, skyState.sunsetMix);
  }
  hud.update({ player, vehicles, city, timeHours, presetIndex, pointerLocked });

  if (post) {
    post.composer.render();
  } else {
    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
