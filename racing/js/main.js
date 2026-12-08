import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RACERS, KARTS, TRACKS } from './config.js';
import { createToonHelper, loadRacingAssets } from './toon.js';
import { buildTrack } from './tracks.js';
import { KartManager } from './karts.js';
import { ItemManager } from './items.js';
import { RacingAudio } from './audio.js';
import { loadSave, unlockKart, recordRaceResult } from './storage.js';
import { RacingHUD } from './hud.js';
import { RaceEffects } from './effects.js';

const canvas = document.getElementById('race-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.1, 1200);

const toon = createToonHelper(THREE);
const audio = new RacingAudio();
const hud = new RacingHUD();

let saveData = loadSave();

const state = {
  racerId: 'shiba',
  kartId: 'classic',
  trackId: 'park',
  mode: 'lobby', // lobby | countdown | racing | finished
  countdown: 0,
  lastBeepStep: 4,
  raceTime: 0,
  finalLapTriggered: false
};

let assets = null;
let currentTrack = null;
let effects = null;
let itemMgr = null;
let kartMgr = null;

function refreshLobby() {
  saveData = loadSave();
  hud.renderLobby(RACERS, KARTS, TRACKS, state, saveData, handleLobbyPick);
}

function handleLobbyPick(pick, id) {
  if (pick === 'racer') {
    state.racerId = id;
  } else if (pick === 'track') {
    state.trackId = id;
  } else if (pick === 'kart') {
    const kartDef = KARTS.find((k) => k.id === id);
    if (!kartDef) return;
    if (!saveData.unlockedKarts.includes(id)) {
      const res = unlockKart(id, kartDef.price);
      if (!res.ok) {
        hud.showToast(`🔒 還差 ${res.need} 枚金幣才能解鎖「${kartDef.name}」喔！`);
        return;
      }
      audio.playUnlock();
      hud.showToast(`🎉 成功解鎖「${kartDef.name}」！`);
      saveData = res.save;
    }
    state.kartId = id;
  }
  refreshLobby();
  rebuildPreviewOrRace(false);
}

function rebuildPreviewOrRace(enterRace = false) {
  if (itemMgr) itemMgr.dispose();
  if (kartMgr) kartMgr.dispose();
  if (effects) effects.dispose();
  if (currentTrack) currentTrack.dispose();

  const trackDef = TRACKS.find((t) => t.id === state.trackId) || TRACKS[0];
  currentTrack = buildTrack(THREE, scene, trackDef, assets, toon);
  effects = new RaceEffects(THREE, scene);
  itemMgr = new ItemManager(THREE, scene, currentTrack, toon, audio);
  kartMgr = new KartManager(
    THREE,
    scene,
    currentTrack,
    assets,
    toon,
    itemMgr,
    audio,
    state.racerId,
    state.kartId,
    effects,
    (text, color) => hud.showCallout(text, color)
  );

  state.raceTime = 0;
  state.finalLapTriggered = false;
  audio.setFinalLap(false);
  hud.hideFinishModal();
  if (enterRace) {
    hud.setLobbyVisible(false);
    state.mode = 'countdown';
    state.countdown = 3.2;
    state.lastBeepStep = 4;
    audio.setBgm(state.trackId);
  } else {
    refreshLobby();
    hud.setLobbyVisible(true);
    state.mode = 'lobby';
    audio.setBgm('lobby');
  }
}

const startBtn = document.getElementById('btn-start-race');
refreshLobby();

assets = await loadRacingAssets(THREE, GLTFLoader, toon);
rebuildPreviewOrRace(false);
if (startBtn) {
  startBtn.disabled = false;
  startBtn.textContent = '🏁 開始比賽！';
}

const keys = new Set();
window.addEventListener('keydown', (e) => {
  if ((state.mode === 'racing' || state.mode === 'countdown') && (e.code === 'Space' || e.code.startsWith('Arrow'))) {
    e.preventDefault();
  }
  if (!e.repeat) {
    if (e.code === 'KeyR' && state.mode === 'racing' && kartMgr) {
      kartMgr.resetPlayerToTrack();
      hud.showToast('🔄 已回到最近賽道中心！');
    } else if ((e.code === 'KeyE' || e.code === 'Enter') && state.mode === 'racing' && kartMgr) {
      kartMgr.triggerPlayerItem((m) => hud.showToast(m));
    } else if ((e.code === 'KeyQ' || e.code === 'KeyZ') && state.mode === 'racing' && kartMgr) {
      kartMgr.triggerPlayerNitro();
    }
  }
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

if (startBtn) {
  startBtn.addEventListener('click', () => rebuildPreviewOrRace(true));
}
const backLobbyBtn = document.getElementById('btn-back-lobby');
if (backLobbyBtn) {
  backLobbyBtn.addEventListener('click', () => {
    hud.setCountdown('');
    rebuildPreviewOrRace(false);
  });
}
const retryBtn = document.getElementById('btn-retry-race');
if (retryBtn) {
  retryBtn.addEventListener('click', () => rebuildPreviewOrRace(true));
}
const lobbyAfterBtn = document.getElementById('btn-lobby-after');
if (lobbyAfterBtn) {
  lobbyAfterBtn.addEventListener('click', () => rebuildPreviewOrRace(false));
}
const itemBtn = document.getElementById('hud-item-btn');
if (itemBtn) {
  itemBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (state.mode === 'racing' && kartMgr) {
      kartMgr.triggerPlayerItem((m) => hud.showToast(m));
    }
  });
}
const n2oSlots = document.getElementById('hud-n2o-slots');
if (n2oSlots) {
  n2oSlots.addEventListener('click', () => {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (state.mode === 'racing' && kartMgr) {
      kartMgr.triggerPlayerNitro();
    }
  });
}
const bgmBtn = document.getElementById('btn-bgm-toggle');
const lobbyBgmBtn = document.getElementById('btn-lobby-bgm');
function syncBgmButtons() {
  const label = audio.bgmEnabled ? '🎵 音樂開' : '🔇 音樂關';
  if (bgmBtn) bgmBtn.textContent = label;
  if (lobbyBgmBtn) lobbyBgmBtn.textContent = label;
}
syncBgmButtons();
[bgmBtn, lobbyBgmBtn].forEach((btn) => {
  if (!btn) return;
  btn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    audio.toggleBgm();
    syncBgmButtons();
  });
});

const soundBtn = document.getElementById('btn-sound-toggle');
if (soundBtn) {
  soundBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const on = audio.toggle();
    soundBtn.textContent = on ? '🔊 音效開' : '🔇 靜音';
  });
}

const getInput = () => ({
  forward: keys.has('KeyW') || keys.has('ArrowUp'),
  backward: keys.has('KeyS') || keys.has('ArrowDown'),
  left: keys.has('KeyA') || keys.has('ArrowLeft'),
  right: keys.has('KeyD') || keys.has('ArrowRight'),
  drift: keys.has('Space')
});

const camPos = new THREE.Vector3(0, 6, 12);
const camLook = new THREE.Vector3();

let lastTs = performance.now();
function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  if (currentTrack) currentTrack.update(dt);
  if (effects) effects.update(dt);

  if (state.mode === 'countdown') {
    state.countdown -= dt;
    if (state.countdown > 2.2) {
      if (state.lastBeepStep > 3) { state.lastBeepStep = 3; audio.playCountdown(false); }
      hud.setCountdown('3');
    } else if (state.countdown > 1.2) {
      if (state.lastBeepStep > 2) { state.lastBeepStep = 2; audio.playCountdown(false); }
      hud.setCountdown('2');
    } else if (state.countdown > 0.2) {
      if (state.lastBeepStep > 1) { state.lastBeepStep = 1; audio.playCountdown(false); }
      hud.setCountdown('1');
    } else if (state.countdown > -0.6) {
      if (state.lastBeepStep > 0) {
        state.lastBeepStep = 0;
        audio.playCountdown(true);
        // 抓準起跑時按住油門觸發完美起跑加速！
        const inp = getInput();
        if (inp.forward && kartMgr && kartMgr.playerKart) {
          kartMgr.playerKart.boostTimer = 1.05;
          kartMgr.playerKart.speed = kartMgr.playerKart.racer.maxSpeed * 1.25;
          audio.playBoost();
          hud.showToast('⚡ 完美起跑加速！');
        }
      }
      hud.setCountdown('GO!');
      if (kartMgr) kartMgr.update(dt, true, 0, getInput(), (m) => hud.showToast(m));
    } else {
      hud.setCountdown('');
      state.mode = 'racing';
    }
  } else if (state.mode === 'racing' && kartMgr) {
    state.raceTime += dt;
    kartMgr.update(dt, true, state.raceTime, getInput(), (m) => hud.showToast(m));
    if (itemMgr) itemMgr.update(dt, kartMgr.karts, (m) => hud.showToast(m));

    if (kartMgr.playerKart && !state.finalLapTriggered && kartMgr.playerKart.lap >= currentTrack.trackDef.totalLaps) {
      state.finalLapTriggered = true;
      audio.setFinalLap(true);
      hud.showCallout('🔥 FINAL LAP!!', '#fbbf24');
    }

    if (kartMgr.playerKart && kartMgr.playerKart.finished) {
      state.mode = 'finished';
      const pk = kartMgr.playerKart;
      const rewardInfo = recordRaceResult(state.trackId, pk.rank, pk.finishTime, pk.coins);
      audio.setFinalLap(false);
      audio.setBgm('results');
      audio.playFinish(pk.rank);
      hud.showCallout('🏆 FINISH!!', '#fde047');
      if (effects) effects.spawnConfetti(pk.x, pk.y + 1.2, pk.z, 84);
      hud.showFinishModal(kartMgr.karts, pk, rewardInfo);
    }
  }

  if (kartMgr && kartMgr.playerKart) {
    const pk = kartMgr.playerKart;
    audio.updateEngine(
      Math.abs(pk.speed) / (pk.racer.maxSpeed || 40),
      pk.boostTimer > 0 || pk.nitroTimer > 0,
      state.mode === 'racing' && !pk.finished
    );
    if (state.mode === 'lobby') {
      const a = now * 0.0004;
      camera.position.set(pk.x + Math.sin(a) * 14, 7.5, pk.z + Math.cos(a) * 14);
      camera.lookAt(pk.x, 1.5, pk.z);
    } else {
      const fwdX = -Math.sin(pk.yaw);
      const fwdZ = -Math.cos(pk.yaw);
      const dist = pk.nitroTimer > 0 ? 7.9 : pk.boostTimer > 0 ? 7.4 : 6.6;
      const targetPos = new THREE.Vector3(
        pk.x - fwdX * dist,
        pk.y + 3.25,
        pk.z - fwdZ * dist
      );
      camPos.lerp(targetPos, Math.min(1, 9 * dt));
      camera.position.copy(camPos);
      camLook.set(pk.x + fwdX * 6, pk.y + 1.15, pk.z + fwdZ * 6);
      camera.lookAt(camLook);

      const targetFov = pk.nitroTimer > 0 ? 82 : pk.boostTimer > 0 ? 76 : 66 + Math.min(6, Math.abs(pk.speed) * 0.14);
      camera.fov += (targetFov - camera.fov) * Math.min(1, 8 * dt);
      camera.updateProjectionMatrix();
    }

    if (state.mode === 'racing' || state.mode === 'countdown') {
      hud.updateRace(kartMgr.karts, pk, currentTrack, state.raceTime);
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
