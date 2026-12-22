import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COURT, ATHLETES, RACKETS, ARENAS, DIFFICULTIES } from './config.js?v=7';
import { loadSave, unlockRacket, recordMatchResult } from './storage.js?v=7';
import { BadmintonAudio } from './audio.js?v=7';
import { buildStadium } from './stadium.js?v=7';
import { ShuttleManager } from './shuttle.js?v=7';
import { MatchActorController } from './athlete.js?v=7';
import { BadmintonHUD } from './hud.js?v=7';

const canvas = document.getElementById('bm-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const pmrem = new THREE.PMREMGenerator(renderer);
const scene = new THREE.Scene();
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 120);

const audio = new BadmintonAudio();
const hud = new BadmintonHUD();
let saveData = loadSave();

const state = {
  athleteId: 'lin',
  racketId: 'carbon',
  arenaId: 'huayi_arena',
  diffId: 'varsity',
  targetPoints: 11,
  mode: 'lobby', // lobby | serve | rally | point_pause | match_end
  pScore: 0,
  aScore: 0,
  serverSide: 'player',
  pointPauseTimer: 0,
  aiServeTimer: 0,
  peakSmashKmh: 0,
  slowMoTimer: 0
};

const loadedAssets = {};
const loader = new GLTFLoader();
async function loadGLB(url) {
  return new Promise((resolve) => {
    loader.load(url, (gltf) => resolve(gltf.scene), undefined, () => resolve(null));
  });
}

let stadium = null;
let shuttleMgr = null;
let actors = null;

function getAiOpponentDef() {
  const idx = ATHLETES.findIndex((a) => a.id === state.athleteId);
  return ATHLETES[(idx + 1) % ATHLETES.length];
}

function getCurrentDefs() {
  const athlete = ATHLETES.find((a) => a.id === state.athleteId) || ATHLETES[0];
  const racket = RACKETS.find((r) => r.id === state.racketId) || RACKETS[0];
  const arena = ARENAS.find((ar) => ar.id === state.arenaId) || ARENAS[0];
  const diff = DIFFICULTIES.find((d) => d.id === state.diffId) || DIFFICULTIES[1];
  return { athlete, aiAthlete: getAiOpponentDef(), racket, arena, diff };
}

function refreshLobby() {
  saveData = loadSave();
  hud.renderLobby(ATHLETES, RACKETS, ARENAS, DIFFICULTIES, state, saveData, handleLobbyPick);
}

function handleLobbyPick(pick, id) {
  if (pick === 'athlete') state.athleteId = id;
  else if (pick === 'arena') state.arenaId = id;
  else if (pick === 'diff') state.diffId = id;
  else if (pick === 'racket') {
    const rDef = RACKETS.find((r) => r.id === id);
    if (!rDef) return;
    if (!saveData.unlockedRackets.includes(id)) {
      const res = unlockRacket(id, rDef.price);
      if (!res.ok) {
        hud.showToast(`🔒 還差 ${res.need} 金幣才能解鎖「${rDef.name}」！`);
        return;
      }
      audio.playUnlock();
      hud.showToast(`🎉 已解鎖並裝備「${rDef.name}」！`);
      saveData = res.save;
    }
    state.racketId = id;
  }
  refreshLobby();
  rebuildScene(false);
}

function prepareServe() {
  const totalPts = state.pScore + state.aScore;
  const rightBox = totalPts % 2 === 0;
  actors.resetPositions(state.serverSide, rightBox);
  const holder = state.serverSide === 'player' ? actors.player : actors.ai;
  shuttleMgr.holdForServe(state.serverSide, holder);
  state.mode = 'serve';
  if (state.serverSide === 'player') {
    hud.setServeHint('🏸 按「J／Q／空白鍵」或滑鼠左鍵發球！（系統自動瞄準空檔，按 A／D 微調左右）');
  } else {
    state.aiServeTimer = 0.85;
    hud.setServeHint('對手準備發球中...');
  }
}

function rebuildScene(startMatch = false) {
  if (stadium) stadium.dispose();
  if (actors) actors.dispose();

  const { athlete, aiAthlete, racket, arena, diff } = getCurrentDefs();
  stadium = buildStadium(THREE, scene, arena);

  if (!shuttleMgr) {
    shuttleMgr = new ShuttleManager(THREE, scene, loadedAssets.shuttlecock);
  }
  const racketModel = loadedAssets[racket.id] || loadedAssets.carbon;
  actors = new MatchActorController(THREE, scene, athlete, aiAthlete, racketModel, diff, {
    male: loadedAssets.humanMale,
    female: loadedAssets.humanFemale
  });

  state.pScore = 0;
  state.aScore = 0;
  state.serverSide = 'player';
  state.peakSmashKmh = 0;
  state.slowMoTimer = 0;
  hud.hideFinishModal();

  if (startMatch) {
    hud.setLobbyVisible(false);
    audio.setBgm('match');
    audio.playWhistle(false);
    prepareServe();
    focusGameCanvas();
  } else {
    hud.setLobbyVisible(true);
    state.mode = 'lobby';
    audio.setBgm('lobby');
    actors.resetPositions('player', true);
    shuttleMgr.holdForServe('player', actors.player);
  }
  hud.updateScoreboard(athlete.name, aiAthlete.name, state.pScore, state.aScore, state.serverSide, state.targetPoints, 100);
}

// 載入 Blender PBR 羽球拍與羽球（提前註冊鍵盤與焦點控制，不等待模型載入）
const startBtn = document.getElementById('btn-start-match');
refreshLobby();

const activeDirs = new Set();
const keyPillTimers = {};

function focusGameCanvas() {
  if (document.activeElement && document.activeElement !== canvas && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  try {
    canvas.focus({ preventScroll: true });
  } catch {
    canvas.focus();
  }
}

function flashKeyPill(kind) {
  const pill = document.querySelector(`[data-key-pill="${kind}"]`);
  if (!pill) return;
  pill.classList.add('active');
  clearTimeout(keyPillTimers[kind]);
  keyPillTimers[kind] = setTimeout(() => pill.classList.remove('active'), 180);
}

function classifyKey(e) {
  const code = e.code || '';
  const key = (e.key || '').toLowerCase();
  const kc = e.keyCode || e.which || 0;

  if (code === 'KeyW' || code === 'ArrowUp' || kc === 87 || kc === 38 || key === 'w' || key === 'ㄊ') return { dir: 'up' };
  if (code === 'KeyS' || code === 'ArrowDown' || kc === 83 || kc === 40 || key === 's' || key === 'ㄋ') return { dir: 'down' };
  if (code === 'KeyA' || code === 'ArrowLeft' || kc === 65 || kc === 37 || key === 'a' || key === 'ㄇ') return { dir: 'left' };
  if (code === 'KeyD' || code === 'ArrowRight' || kc === 68 || kc === 39 || key === 'd' || key === 'ㄎ') return { dir: 'right' };

  if (
    code === 'KeyJ' || code === 'KeyQ' || code === 'KeyZ' || code === 'Digit1' || code === 'Numpad1' ||
    kc === 74 || kc === 81 || kc === 90 || key === 'j' || key === 'q' || key === 'z' ||
    key === 'ㄨ' || key === 'ㄆ' || key === 'ㄈ'
  ) {
    return { shot: 'clear' };
  }
  if (
    code === 'KeyK' || code === 'KeyE' || code === 'KeyX' || code === 'Digit2' || code === 'Numpad2' ||
    kc === 75 || kc === 69 || kc === 88 || key === 'k' || key === 'e' || key === 'x' ||
    key === 'ㄜ' || key === 'ㄍ' || key === 'ㄌ'
  ) {
    return { shot: 'drop' };
  }
  if (
    code === 'Space' || code === 'KeyL' || code === 'KeyC' || code === 'Digit3' || code === 'Numpad3' ||
    kc === 32 || kc === 76 || kc === 67 || key === ' ' || key === 'l' || key === 'c' ||
    key === 'ㄠ' || key === 'ㄏ'
  ) {
    return { shot: 'smash' };
  }
  if (code === 'Enter' || kc === 13 || key === 'enter') return { confirm: true };
  return null;
}

const getInput = () => ({
  up: activeDirs.has('up'),
  down: activeDirs.has('down'),
  left: activeDirs.has('left'),
  right: activeDirs.has('right')
});

function triggerPlayerServe() {
  if (!actors || state.mode !== 'serve' || state.serverSide !== 'player') return;
  hud.setServeHint('');
  state.mode = 'rally';
  const rDef = RACKETS.find((r) => r.id === state.racketId);
  const target = actors.computeSmartAim(getInput(), 'serve');
  const tx = Math.max(-COURT.HALF_SINGLES_W + 0.35, Math.min(COURT.HALF_SINGLES_W - 0.35, target.x));
  const tz = Math.max(-COURT.HALF_L + 0.45, Math.min(-2.15, target.z));
  shuttleMgr.launchTo(tx, tz, 'player', 'serve', rDef ? rDef.smashMult : 1);
  actors.onShuttleLaunchedToAI();
  actors.player.swingType = 'drop';
  actors.player.swingTimer = actors.player.swingDur;
  audio.playHit('clear');
}

function onKeyDown(e) {
  const mapped = classifyKey(e);
  if (!mapped) return;

  if (mapped.dir) {
    if (state.mode === 'rally' || state.mode === 'serve' || state.mode === 'point_pause') {
      e.preventDefault();
    }
    activeDirs.add(mapped.dir);
    return;
  }

  if (state.mode === 'lobby') {
    if ((mapped.confirm || mapped.shot === 'smash') && startBtn && !startBtn.disabled) {
      e.preventDefault();
      rebuildScene(true);
    }
    return;
  }

  if (state.mode === 'match_end') {
    if (mapped.confirm || mapped.shot === 'smash') {
      e.preventDefault();
      rebuildScene(true);
    }
    return;
  }

  if (state.mode === 'serve' || state.mode === 'rally') {
    e.preventDefault();
  }

  if (e.repeat || !actors) return;

  if (state.mode === 'serve' && state.serverSide === 'player') {
    if (mapped.shot || mapped.confirm) {
      flashKeyPill(mapped.shot || 'clear');
      triggerPlayerServe();
    }
    return;
  }

  if (state.mode === 'rally' && mapped.shot) {
    flashKeyPill(mapped.shot);
    const result = actors.queuePlayerShot(mapped.shot);
    if (result === 'fallback_clear') {
      hud.showToast('⚡ 重殺氣槽未滿，改以高遠球回擊！');
    }
  }
}

function onKeyUp(e) {
  const mapped = classifyKey(e);
  if (mapped && mapped.dir) {
    activeDirs.delete(mapped.dir);
  }
}

window.addEventListener('keydown', onKeyDown, { capture: true });
window.addEventListener('keyup', onKeyUp, { capture: true });
window.addEventListener('blur', () => activeDirs.clear());

const [shModel, rCarb, rAero, rGold, maleModel, femaleModel] = await Promise.all([
  loadGLB('./badminton/assets/shuttlecock.glb'),
  loadGLB('./badminton/assets/racket_carbon.glb'),
  loadGLB('./badminton/assets/racket_aero_blue.glb'),
  loadGLB('./badminton/assets/racket_pro_gold.glb'),
  loadGLB('./badminton/assets/human_male.glb'),
  loadGLB('./badminton/assets/human_female.glb')
]);
loadedAssets.shuttlecock = shModel;
loadedAssets.carbon = rCarb;
loadedAssets.aero_blue = rAero;
loadedAssets.pro_gold = rGold;
loadedAssets.humanMale = maleModel;
loadedAssets.humanFemale = femaleModel;

rebuildScene(false);
if (startBtn) {
  startBtn.disabled = false;
  startBtn.textContent = '🏸 進入場館開賽！';
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  focusGameCanvas();
  if (!actors) return;
  if (state.mode === 'serve' && state.serverSide === 'player' && e.button === 0) {
    flashKeyPill('clear');
    triggerPlayerServe();
    return;
  }

  if (state.mode === 'rally') {
    if (e.button === 2) {
      flashKeyPill('drop');
      actors.queuePlayerShot('drop');
    } else if (e.button === 0) {
      flashKeyPill('clear');
      actors.queuePlayerShot('clear');
    }
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// UI 按鈕綁定
document.getElementById('bm-points-bar')?.querySelectorAll('[data-pts]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.targetPoints = Number(btn.dataset.pts) || 11;
    refreshLobby();
  });
});

startBtn?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  rebuildScene(true);
});
document.getElementById('btn-bm-lobby')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  rebuildScene(false);
});
document.getElementById('btn-bm-rematch')?.addEventListener('click', (e) => {
  e.currentTarget.blur();
  rebuildScene(true);
});
document.getElementById('btn-bm-back-lobby')?.addEventListener('click', () => rebuildScene(false));

const bgmBtn = document.getElementById('btn-bm-bgm');
const sfxBtn = document.getElementById('btn-bm-sfx');
if (bgmBtn) {
  bgmBtn.textContent = audio.bgmEnabled ? '🎵 音樂開' : '🔇 音樂關';
  bgmBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const on = audio.toggleBgm();
    bgmBtn.textContent = on ? '🎵 音樂開' : '🔇 音樂關';
  });
}
if (sfxBtn) {
  sfxBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const on = audio.toggleSfx();
    sfxBtn.textContent = on ? '🔊 音效開' : '🔇 靜音';
  });
}

function awardPoint(winnerSide, reasonText) {
  if (winnerSide === 'player') state.pScore += 1;
  else state.aScore += 1;
  state.serverSide = winnerSide;

  const { athlete, aiAthlete, diff } = getCurrentDefs();
  hud.updateScoreboard(athlete.name, aiAthlete.name, state.pScore, state.aScore, state.serverSide, state.targetPoints, actors.player.smashCharge);

  const reachedEnd =
    (state.pScore >= state.targetPoints || state.aScore >= state.targetPoints) &&
    Math.abs(state.pScore - state.aScore) >= 1;

  const prefix = winnerSide === 'player' ? '得分！' : '對手得分！';
  hud.showCallout(`${reasonText} ${prefix}`, winnerSide === 'player' ? '#4ade80' : '#f87171');
  if (stadium) stadium.triggerCheer();
  audio.playApplause();

  if (reachedEnd) {
    state.mode = 'match_end';
    audio.playWhistle(true);
    const won = state.pScore > state.aScore;
    const rewardInfo = recordMatchResult(won, diff.rewardCoins, state.peakSmashKmh);
    hud.showFinishModal(won, athlete.name, aiAthlete.name, state.pScore, state.aScore, state.peakSmashKmh, rewardInfo);
    return;
  }

  state.mode = 'point_pause';
  state.pointPauseTimer = 1.45;
}

const camPos = new THREE.Vector3(0, 4.6, 11.4);
const camLook = new THREE.Vector3(0, 1.0, -1.5);

let lastTs = performance.now();
function tick(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  let dt = rawDt;
  if (state.slowMoTimer > 0) {
    state.slowMoTimer = Math.max(0, state.slowMoTimer - rawDt);
    dt = rawDt * 0.35;
    hud.setSpeedLines(true);
  } else {
    hud.setSpeedLines(false);
  }

  if (stadium) stadium.update(rawDt);
  if (shuttleMgr) shuttleMgr.updateEffects(rawDt);

  const { athlete, aiAthlete, racket } = getCurrentDefs();

  if (state.mode === 'serve' && state.serverSide === 'ai') {
    state.aiServeTimer -= rawDt;
    if (state.aiServeTimer <= 0) {
      hud.setServeHint('');
      state.mode = 'rally';
      const tx = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.1);
      const tz = 3.2 + Math.random() * 2.2;
      shuttleMgr.launchTo(tx, tz, 'ai', 'serve', 1.0);
      actors.ai.swingType = 'drop';
      actors.ai.swingTimer = actors.ai.swingDur;
      audio.playHit('clear');
    }
  } else if (state.mode === 'point_pause') {
    state.pointPauseTimer -= rawDt;
    if (state.pointPauseTimer <= 0) {
      prepareServe();
    }
  }

  if (actors && shuttleMgr) {
    actors.update(dt, state.mode, getInput(), shuttleMgr, audio, racket, {
      onPlayerHit: (shot, kmh) => {
        shuttleMgr.triggerImpact(shuttleMgr.pos, shot);
        if (shot === 'smash') {
          state.slowMoTimer = 0.22;
          if (kmh > state.peakSmashKmh) state.peakSmashKmh = kmh;
          hud.showCallout(`⚡ JUMP SMASH!!`, '#f97316');
          hud.showRadar(kmh, true);
        } else if (shot === 'drop') {
          hud.showCallout('🪶 NET DROP!', '#38bdf8');
          hud.showRadar(kmh, false);
        } else {
          hud.showRadar(kmh, false);
        }
      },
      onAiHit: (shot, kmh) => {
        shuttleMgr.triggerImpact(shuttleMgr.pos, shot);
        if (shot === 'smash') {
          hud.showCallout('⚠️ 對手重殺！', '#f43f5e');
          hud.showRadar(kmh, true);
        }
      }
    });

    if (state.mode === 'rally') {
      shuttleMgr.update(
        dt,
        (netKind) => {
          audio.playNetHit();
          if (netKind === 'dribble') {
            hud.showCallout('✨ 擦網急墜球！', '#fbbf24');
          } else {
            hud.showCallout('🚫 掛網！', '#f87171');
          }
        },
        (lx, lz, lastHitter) => {
          // BWF 單打邊界：寬 ±2.59m、長 ±6.70m（容許 6cm 壓線寬度）
          const inBounds = Math.abs(lx) <= COURT.HALF_SINGLES_W + 0.06 && Math.abs(lz) <= COURT.HALF_L + 0.06;
          // 落點在對手場 (z < 0) 或玩家場 (z > 0)
          if (!inBounds) {
            // 出界：由最後擊球者的對手得分
            const winner = lastHitter === 'player' ? 'ai' : 'player';
            awardPoint(winner, 'OUT! 出界');
          } else if (lz < 0) {
            // 落在 AI 場內 -> 玩家得分
            awardPoint('player', 'IN! 壓線好球');
          } else {
            // 落在玩家場內 -> AI 得分
            awardPoint('ai', '對手落點得分');
          }
        }
      );
    }

    hud.updateScoreboard(
      athlete.name,
      aiAthlete.name,
      state.pScore,
      state.aScore,
      state.serverSide,
      state.targetPoints,
      actors.player.smashCharge
    );

    // 寫實轉播攝影機平滑跟隨（大廳緩慢繞場巡禮）
    if (state.mode === 'lobby') {
      const a = now * 0.00025;
      camera.position.set(Math.sin(a) * 10.5, 4.8, Math.cos(a) * 11.2);
      camera.lookAt(0, 1.1, 0);
    } else {
      const p = actors.player;
      const targetCam = new THREE.Vector3(
        p.x * 0.44,
        3.65 + (state.slowMoTimer > 0 ? -0.35 : 0),
        10.25 + (p.z - 4.3) * 0.26
      );
      camPos.lerp(targetCam, Math.min(1, 6.8 * rawDt));
      camera.position.copy(camPos);
      camLook.set(p.x * 0.28, 1.25, -2.0);
      camera.lookAt(camLook);
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
