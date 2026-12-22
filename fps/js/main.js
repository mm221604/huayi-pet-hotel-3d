import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DIFFICULTIES, ENEMIES, PLAYER, QUALITY, STAGES, WEAPONS } from './config.js';
import { finalScore, loadSave, rankOf, recordWin, writeSave } from './storage.js';
import { World, SPAWNS } from './world.js';
import { Post } from './post.js';
import { Fx } from './fx.js';
import { ViewModel } from './viewmodel.js';
import { Enemies } from './enemies.js';
import { GameAudio } from './audio.js';
import { Hud } from './hud.js';

const $ = (id) => document.getElementById(id);
const DEBUG = new URLSearchParams(window.location.search).has('debug');
const O = new THREE.Vector3();
const D = new THREE.Vector3();
const T = new THREE.Vector3();
const R = new THREE.Vector3();
const U = new THREE.Vector3(0, 1, 0);

class Game {
  constructor() {
    this.save = loadSave();
    if (!DIFFICULTIES[this.save.difficulty]) this.save.difficulty = 'normal';
    if (!QUALITY[this.save.quality]) this.save.quality = 'medium';
    this.q = QUALITY[this.save.quality];
    this.audio = new GameAudio();
    this.audio.musicOn = this.save.music;
    this.hud = new Hud();
    this.state = 'loading';
    this.keys = {};
    this.time = 0;
    this.scent = 0;
    this.spreadNow = 0.02;
    this.slow = 1;
    this.scale = 1;
    this.frames = [];
    this.player = { pos: new THREE.Vector3(0, 0, 56), vel: new THREE.Vector3(), push: new THREE.Vector3(), yaw: 0, pitch: 0, hp: 100, bones: 2, reload: 0, scentCd: 0, pounceCd: 0, ground: true, sprinting: false, sinceHurt: 9, hurt: 0 };
    this.recoil = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.grenades = [];
    this.pickups = [];
    this.weapon = WEAPONS.rifle;
    this.diff = DIFFICULTIES[this.save.difficulty];
    this.resetAmmo();
    this.buildMenu();
    this.bindInput();
  }

  async init() {
    const canvas = $('view');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;
    this.applyRatio();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.02, 420);
    this.camera.rotation.order = 'YXZ';
    this.camera.layers.enable(1);
    this.camera.userData.main = true;
    this.scene.add(this.camera);

    const files = { ...Object.fromEntries(Object.values(WEAPONS).map((w) => [w.id, w.file])), ...Object.fromEntries(Object.entries(ENEMIES).map(([k, v]) => [k, v.file])), snout: 'snout.glb', bone: 'grenade_bone.glb' };
    const loader = new GLTFLoader();
    const names = Object.keys(files);
    let done = 0;
    const assets = {};
    await Promise.all(names.map(async (n) => {
      assets[n] = await loader.loadAsync(`./fps/assets/${files[n]}`);
      $('start').textContent = `載入中 ${Math.round((++done / names.length) * 80)}%`;
    }));
    await new Promise((r) => setTimeout(r, 30));
    this.scene.environment = this.makeEnvironment();
    this.scene.environmentIntensity = 1.1;
    this.world = new World(this.scene, this.q);
    this.fx = new Fx(this.scene, this.world.phys);
    this.vm = new ViewModel(this.camera, assets, this.world.tex.metal, this.q.fur);
    this.vm.root.traverse((o) => {
      if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
      o.material.envMap = this.scene.environment;
      o.material.envMapIntensity = 2.4;
    });
    this.vm.setWeapon('rifle');
    this.enemies = new Enemies(this, assets, this.world.tex.metal);
    this.boneModel = assets.bone.scene;
    this.boneModel.traverse((o) => { if (o.isMesh && o.material.name.startsWith('glow')) o.material.emissiveIntensity = 5; });
    this.flash = new THREE.PointLight(0xffb060, 0, 15, 1.6);
    this.scene.add(this.flash);
    this.post = new Post(this.renderer, this.scene, this.camera, this.q);
    window.addEventListener('resize', () => this.resize());
    this.state = 'menu';
    this.menuCamera(0);
    $('start').disabled = false;
    $('start').textContent = '開始任務';
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  makeEnvironment() {
    const s = new THREE.Scene();
    const add = (c, i, x, y, z, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    s.background = new THREE.Color(0x0a0f17);
    add(0x86a8dc, 1.5, -4, 9, -5, 12, 7);
    add(0xffa452, 5, 9, 3, 3, 2, 3);
    add(0x4cd4ff, 4.5, -9, 2, 4, 1.4, 5);
    add(0xffb066, 3.5, 2, 5, 9, 4, 0.7);
    add(0xff4f8f, 2.4, 8, 1.5, -7, 1, 4);
    add(0x1c1712, 1, 0, -6, 0, 30, 30);
    const p = new THREE.PMREMGenerator(this.renderer);
    const t = p.fromScene(s, 0.03).texture;
    p.dispose();
    return t;
  }

  applyRatio() {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.ratio) * this.scale);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  resize() {
    this.applyRatio();
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.post.resize(this.renderer);
  }

  buildMenu() {
    const group = (id, items, key, after) => {
      const box = $(id);
      const draw = () => {
        box.textContent = '';
        for (const [k, v] of Object.entries(items)) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = this.save[key] === k ? 'on' : '';
          const n = document.createElement('b');
          n.textContent = v.name;
          b.append(n);
          if (v.desc) {
            const s = document.createElement('span');
            s.textContent = v.desc;
            b.append(s);
          }
          const best = key === 'difficulty' && this.save.best[k];
          if (best) {
            const e = document.createElement('em');
            e.textContent = `最佳 ${best.rank}・${best.score}`;
            b.append(e);
          }
          b.addEventListener('click', () => {
            this.save[key] = k;
            writeSave(this.save);
            draw();
            after?.();
          });
          box.append(b);
        }
      };
      draw();
      return draw;
    };
    this.drawDiffs = group('diffs', DIFFICULTIES, 'difficulty');
    group('quals', QUALITY, 'quality', () => {
      if (QUALITY[this.save.quality] !== this.q) window.location.reload();
    });
    const sens = $('sens');
    const show = () => { $('sens-num').textContent = Number(this.save.sens).toFixed(1); };
    sens.value = this.save.sens;
    show();
    sens.addEventListener('input', () => {
      this.save.sens = Number(sens.value);
      show();
      writeSave(this.save);
    });
    const music = $('music');
    const label = () => { music.textContent = this.save.music ? '音樂：開' : '音樂：關'; };
    label();
    music.addEventListener('click', () => {
      this.save.music = !this.save.music;
      this.audio.setMusic(this.save.music);
      writeSave(this.save);
      label();
    });
    $('start').addEventListener('click', () => this.startCampaign());
    $('resume').addEventListener('click', () => this.resume());
    $('restart').addEventListener('click', () => this.startStage(this.stage, true));
    $('quit').addEventListener('click', () => this.toMenu());
    $('to-menu').addEventListener('click', () => this.toMenu());
    $('again').addEventListener('click', () => (this.lost ? this.startStage(this.stage, true) : this.startCampaign()));
    $('skip').addEventListener('click', () => this.endCinematic());
  }

  bindInput() {
    const c = $('view');
    document.addEventListener('keydown', (e) => {
      if (this.state === 'play' || this.state === 'cine') {
        if (['Space', 'Tab', 'KeyQ', 'KeyE', 'KeyR', 'KeyG', 'KeyV'].includes(e.code)) e.preventDefault();
      }
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (this.state === 'cine' && e.code === 'Space') {
        this.keys.Space = false;
        this.endCinematic();
        return;
      }
      if (this.state !== 'play') return;
      const act = { KeyR: 'reload', KeyG: 'throwBone', KeyQ: 'useScent', KeyV: 'usePounce' }[e.code];
      if (act) this[act]();
      if (e.code === 'Digit1') this.switchTo('rifle');
      if (e.code === 'Digit2') this.switchTo('shotgun');
    });
    document.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    document.addEventListener('mousedown', (e) => {
      if (this.state !== 'play') return;
      if (!DEBUG && document.pointerLockElement !== c) return this.lock();
      if (e.button === 0) {
        this.keys.fire = true;
        this.keys.fireNew = true;
      }
      if (e.button === 2) this.keys.ads = true;
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.keys.fire = false;
      if (e.button === 2) this.keys.ads = false;
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('wheel', () => { if (this.state === 'play') this.switchTo(this.weapon.id === 'rifle' ? 'shotgun' : 'rifle'); }, { passive: true });
    document.addEventListener('mousemove', (e) => {
      if (this.state !== 'play' || document.pointerLockElement !== c) return;
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      const k = 0.0021 * this.save.sens * (this.camera.fov / 74);
      this.player.yaw -= e.movementX * k;
      this.player.pitch = Math.max(-1.45, Math.min(1.45, this.player.pitch - e.movementY * k));
      this.look.x += e.movementX;
      this.look.y += e.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== c && (this.state === 'play' || this.state === 'cine') && !DEBUG) this.pause();
    });
    window.addEventListener('blur', () => {
      this.keys = {};
      if (!DEBUG && this.state === 'play') this.pause();
    });
  }

  lock() {
    if (DEBUG) return;
    const p = $('view').requestPointerLock?.();
    p?.catch?.(() => this.hud.say(['瀏覽器還沒讓遊戲抓住滑鼠，請再點一下畫面。']));
  }

  screen(id) {
    ['menu', 'pause', 'result'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
  }

  pause() {
    this.resumeTo = this.state;
    this.state = 'pause';
    this.keys = {};
    this.screen('pause');
    this.audio.suspend();
  }

  resume() {
    this.audio.unlock();
    this.lock();
    this.screen(null);
    this.state = this.resumeTo || 'play';
  }

  toMenu() {
    this.state = 'menu';
    document.exitPointerLock?.();
    this.clearField();
    this.hud.show(false);
    this.hud.bars(false);
    this.hud.stopSay();
    this.hud.hideTitle();
    this.audio.unlock();
    this.audio.intensity = 0;
    this.drawDiffs();
    this.screen('menu');
  }

  resetAmmo() {
    this.ammo = Object.fromEntries(Object.values(WEAPONS).map((w) => [w.id, { mag: w.mag, reserve: w.reserve }]));
  }

  startCampaign() {
    this.audio.unlock();
    this.diff = DIFFICULTIES[this.save.difficulty];
    this.stats = { points: 0, shots: 0, hits: 0, kills: 0, crits: 0, seconds: 0, deaths: 0 };
    this.startStage(0);
  }

  clearField() {
    this.enemies.clear();
    this.fx.clear();
    this.grenades.forEach((g) => this.scene.remove(g.o));
    this.pickups.forEach((p) => this.scene.remove(p.o));
    this.grenades = [];
    this.pickups = [];
    this.queue = [];
    this.hud.reset();
    this.hud.stopSay();
  }

  startStage(i, retry) {
    const s = STAGES[i];
    const p = this.player;
    this.stage = i;
    this.lost = false;
    this.clearField();
    [0, 1].forEach((g) => (g < i ? this.world.openGate(g, true) : this.world.closeGate(g)));
    this.world.terminals.forEach((t) => this.world.setTerminal(t, i > 1));
    this.world.supplies.forEach((q) => { q.cooldown = 0; });
    p.pos.set(...s.start);
    p.vel.set(0, 0, 0);
    p.push.set(0, 0, 0);
    p.yaw = s.yaw;
    p.pitch = 0;
    this.revive();
    p.bones = 2;
    this.resetAmmo();
    this.switchTo('rifle', true);
    this.wave = -1;
    this.waveT = 1.5;
    this.bossT = 2.6;
    this.phase = 'fight';
    this.keys = {};
    this.slow = 1;
    this.audio.unlock();
    this.lock();
    this.screen(null);
    this.hud.show(true);
    if (retry) {
      this.state = 'play';
      this.hud.bars(false);
      this.hud.title('重新部署', s.title.split('　')[1]);
      this.setObjective();
    } else this.cinematic(i);
  }

  revive() {
    Object.assign(this.player, { hp: PLAYER.maxHp, reload: 0, scentCd: 0, pounceCd: 0, sinceHurt: 9, hurt: 0, dash: 0 });
    this.scentT = 0;
    this.scent = 0;
  }

  cinematic(i) {
    const s = STAGES[i];
    this.state = 'cine';
    this.cineT = 0;
    this.cinePath = [
      { len: 8.5, pts: [[-20, 15, 60], [-8, 9, 44], [5, 4, 50], [0, PLAYER.eye, 56]], look: [[0, 2, 20], [0, 1, 28], [0, 2, 20], [0, PLAYER.eye, 30]] }
    ][i];
    this.hud.show(false);
    this.hud.bars(true);
    this.hud.title(s.title.split('　')[0], s.title.split('　')[1]);
    this.hud.say(s.radio);
    this.audio.play('howl', 0.7);
  }

  endCinematic() {
    if (this.state !== 'cine') return;
    this.state = 'play';
    this.hud.bars(false);
    this.hud.show(true);
    this.setObjective();
  }

  enterStage(i) {
    const s = STAGES[i];
    this.stage = i;
    this.wave = -1;
    this.waveT = 1.2;
    this.phase = 'fight';
    this.hud.title(s.title.split('　')[0], s.title.split('　')[1]);
    this.hud.say(s.radio);
    this.audio.play('objective', 0.8);
    this.world.closeGate(i - 1);
    this.bossT = 2.6;
    if (i === 2) this.audio.play('warn', 1);
    this.setObjective();
  }

  setObjective() {
    const s = STAGES[this.stage];
    const [a] = s.title.split('　');
    if (this.phase === 'advance') return this.hud.objective(a, this.stage === 0 ? '通過閘門，前往內區' : '通過閘門，前往停機坪');
    if (this.stage === 0) this.hud.objective(a, s.objective, `第 ${Math.max(1, this.wave + 1)} / ${s.waves.length} 波　剩 ${this.enemies.list.length + this.queue.length}`);
    if (this.stage === 1) {
      const n = this.world.terminals.filter((t) => t.done).length;
      this.hud.objective(a, n === 3 ? '清除剩下的敵人' : s.objective, n === 3 ? `剩 ${this.enemies.list.length + this.queue.length}` : `${n} / 3`);
    }
    if (this.stage === 2) this.hud.objective(a, s.objective);
  }

  spawnSquad(squad) {
    const zone = STAGES[this.stage].id;
    const P = this.player.pos;
    const eye = { x: P.x, y: 1.2, z: P.z };
    const spots = SPAWNS[zone].map(([x, z]) => ({ x, z, d: Math.hypot(x - P.x, z - P.z), seen: this.world.phys.clear({ x, y: 1.2, z }, eye) }))
      .filter((s) => s.d > 11).sort((a, b) => a.seen - b.seen || a.d - b.d);
    const use = spots.slice(0, 5);
    let n = 0;
    for (const [type, count] of Object.entries(squad)) {
      for (let i = 0; i < count; i++) {
        const s = use[n % use.length];
        this.queue.push({ type, x: s.x + (Math.random() - 0.5) * 1.4, z: s.z + (Math.random() - 0.5) * 1.4, t: n * 0.35 });
        n += 1;
      }
    }
    this.audio.play('warn', 0.7);
  }

  updateMission(dt) {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.t -= dt;
      if (q.t <= 0) {
        this.enemies.spawn(q.type, q.x, q.z);
        this.queue.splice(i, 1);
      }
    }
    const clear = !this.enemies.list.length && !this.queue.length;
    const s = STAGES[this.stage];
    const P = this.player.pos;
    if (this.phase === 'advance') {
      if (P.z < this.world.gates[this.stage].z - 2.2) this.enterStage(this.stage + 1);
    } else if (this.stage === 0 && clear) {
      this.waveT -= dt;
      if (this.waveT <= 0) {
        this.wave += 1;
        this.waveT = 2.2;
        if (this.wave < s.waves.length) this.spawnSquad(s.waves[this.wave]);
        else this.advance('總部：碼頭清空！閘門正在打開。');
      }
    } else if (this.stage === 1 && clear && this.world.terminals.every((t) => t.done)) {
      this.advance('總部：中繼站全部上線，好狗狗！停機坪的閘門打開了。');
    } else if (this.stage === 2 && this.bossT > 0) {
      this.bossT -= dt;
      if (this.bossT <= 0) {
        this.enemies.spawn('boss', 0, -47);
        this.fx.shake = 1.5;
        this.audio.play('boom', 1);
      }
    }
    this.audio.intensity = this.stage === 2 && this.bossT <= 0 ? 2 : clear ? 0 : 1;
    this.setObjective();
  }

  advance(line) {
    this.phase = 'advance';
    this.world.openGate(this.stage);
    this.audio.play('gate', 0.8);
    this.audio.play('objective', 0.8);
    this.hud.say([line]);
  }

  onBossRage(e) {
    this.hud.say(['總部：牠過熱了！小心，攻擊會變快！']);
    this.audio.play('warn', 1);
    this.fx.explosion(T.copy(e.pos).setY(3.4).clone(), 2.5);
  }

  onKill(e, at) {
    this.stats.points += e.suicide ? 0 : e.cfg.score;
    if (!e.suicide) {
      this.stats.kills += 1;
      this.hud.hit('kill');
      this.audio.play('kill', 0.7);
      this.hud.feed(`擊毀 ${e.cfg.name}`, `+${e.cfg.score}`);
    }
    if (e.type === 'boss') return this.win(at);
    if (Math.random() < 0.38) this.dropPickup(at);
  }

  dropPickup(at) {
    const heal = this.player.hp < 60 ? Math.random() < 0.65 : Math.random() < 0.25;
    const o = new THREE.Group();
    const c = heal ? new THREE.Color(0.8, 5, 1.8) : new THREE.Color(5, 2.6, 0.5);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.24), new THREE.MeshStandardMaterial({ color: heal ? 0xdfe8e2 : 0x5e4a26, roughness: 0.5, metalness: 0.3 }));
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.26), new THREE.MeshBasicMaterial({ color: c }));
    box.castShadow = true;
    o.add(box, strip);
    o.position.set(at.x, 0.4, at.z);
    this.scene.add(o);
    this.pickups.push({ o, heal, t: 25 });
  }

  updatePickups(dt) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const q = this.pickups[i];
      q.t -= dt;
      q.o.rotation.y += dt * 1.6;
      q.o.position.y = 0.4 + Math.sin(this.time * 3 + i) * 0.06;
      const near = Math.hypot(q.o.position.x - p.pos.x, q.o.position.z - p.pos.z) < 1.3 && p.pos.y < 1.5;
      if (near) {
        if (q.heal) p.hp = Math.min(PLAYER.maxHp, p.hp + 40);
        else {
          for (const w of Object.values(WEAPONS)) this.ammo[w.id].reserve = Math.min(w.reserve, this.ammo[w.id].reserve + w.mag);
          p.bones = Math.min(3, p.bones + 1);
        }
        this.hud.feed(q.heal ? '撿到急救包' : '撿到彈藥', q.heal ? '+40' : '');
        this.audio.play('pickup', 0.8);
      }
      if (near || q.t <= 0) {
        this.scene.remove(q.o);
        this.pickups.splice(i, 1);
      }
    }
  }

  updateInteract(dt) {
    const p = this.player;
    const P = T.copy(p.pos).setY(p.pos.y + 1);
    if (this.stage === 1 && this.phase === 'fight') {
      const t = this.world.terminals.find((q) => !q.done && q.pos.distanceTo(P) < 2.4);
      if (t) {
        if (this.keys.KeyE) {
          t.progress += dt / 2.6;
          if (Math.floor(t.progress * 8) !== Math.floor((t.progress - dt / 2.6) * 8)) this.audio.play('beep', 0.5);
          if (t.progress >= 1) {
            this.world.setTerminal(t, true);
            const n = this.world.terminals.filter((q) => q.done).length;
            this.stats.points += 300;
            this.audio.play('objective', 0.9);
            this.hud.feed('中繼站上線', '+300');
            this.spawnSquad(STAGES[1].squads[n - 1]);
            this.hud.say([['總部：第一座上線了，牠們過來了！'], ['總部：第二座完成，小心天上的無人機！'], ['總部：三座都好了！撐住這一波！']][n - 1]);
          }
        } else t.progress = Math.max(0, t.progress - dt);
        return this.hud.interact('按住重啟中繼站', t.progress);
      }
    }
    const s = this.world.supplies.find((q) => q.cooldown <= 0 && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 1.7);
    if (s) {
      if (this.keys.KeyE) {
        s.cooldown = 22;
        for (const w of Object.values(WEAPONS)) this.ammo[w.id].reserve = w.reserve;
        p.bones = 3;
        p.hp = Math.min(PLAYER.maxHp, p.hp + 30);
        this.audio.play('magIn', 0.9);
        this.audio.play('pickup', 0.8);
        this.hud.feed('補給完成', '彈藥全滿');
      }
      return this.hud.interact('補給彈藥和體力', 0);
    }
    return this.hud.interact('');
  }

  sound(name, pos, vol = 1) {
    const P = this.camera.position;
    const dx = pos.x - P.x;
    const dz = pos.z - P.z;
    const d = Math.hypot(dx, dz, pos.y - P.y);
    const pan = (dx * Math.cos(this.player.yaw) - dz * Math.sin(this.player.yaw)) / (d + 2);
    this.audio.play(name, vol / (1 + (d * d) / 190), pan * 0.8);
  }

  hurt(amount, from) {
    const p = this.player;
    if (this.state !== 'play' || p.dash > 0) return;
    p.hp -= amount * this.diff.dmg;
    p.sinceHurt = 0;
    p.hurt = Math.min(1, p.hurt + amount / 26);
    this.fx.shake = Math.min(1.5, this.fx.shake + amount / 45);
    this.hud.damageFrom(from);
    this.audio.play('hurt', 0.7);
    if (p.hp <= 0) {
      p.hp = 0;
      this.die();
    }
  }

  die() {
    this.stats.deaths += 1;
    this.state = 'dying';
    this.dieT = 2.2;
    this.keys = {};
    this.slow = 0.3;
  }

  win() {
    this.enemies.shots.forEach((s) => { s.life = 0; });
    this.enemies.marks.forEach((m) => this.scene.remove(m.o));
    this.enemies.marks = [];
    this.queue = [];
    [...this.enemies.list].forEach((e) => { if (e.type !== 'boss') this.enemies.kill(e); });
    this.state = 'winning';
    this.slow = 0.22;
    this.winT = 6.2;
    this.fx.shake = 1.6;
    this.keys = {};
    this.audio.intensity = 0;
    this.hud.say(['總部：目標擊毀！七號港安全了。', '總部：幹得好，影犬。回家吃罐頭。']);
    this.audio.play('howl', 1);
  }

  showResult(won) {
    this.state = 'result';
    this.lost = !won;
    this.slow = 1;
    document.exitPointerLock?.();
    this.hud.show(false);
    this.hud.stopSay();
    this.hud.hideTitle();
    const s = this.stats;
    const score = finalScore(s);
    let best = false;
    if (won) best = recordWin(this.save, this.diff.id, score);
    $('res-eyebrow').textContent = won ? `難度：${this.diff.name}${best ? '　新紀錄！' : ''}` : STAGES[this.stage].title;
    $('res-title').textContent = won ? '任務完成' : '影犬倒下';
    $('res-rank').textContent = won ? rankOf(score) : '';
    const time = `${Math.floor(s.seconds / 60)} 分 ${Math.floor(s.seconds % 60)} 秒`;
    const rows = [['擊毀', s.kills], ['核心命中', s.crits], ['命中率', `${s.shots ? Math.round((s.hits / s.shots) * 100) : 0}%`], ['時間', time], ['倒下次數', s.deaths]];
    if (won) rows.unshift(['總分', score]);
    const ul = $('res-stats');
    ul.textContent = '';
    for (const [a, b] of rows) {
      const li = document.createElement('li');
      const x = document.createElement('span');
      const y = document.createElement('b');
      x.textContent = a;
      y.textContent = b;
      li.append(x, y);
      ul.append(li);
    }
    $('again').textContent = won ? '再玩一次' : '從本章重來';
    this.screen('result');
  }

  switchTo(id, instant) {
    if (this.weapon.id === id && !instant) return;
    this.player.reload = 0;
    this.nextGun = id;
    this.swapT = instant ? 0 : 0.24;
    if (instant) {
      this.weapon = WEAPONS[id];
      this.vm.setWeapon(id);
      this.nextGun = null;
    } else this.audio.play('magOut', 0.4);
  }

  reload() {
    const a = this.ammo[this.weapon.id];
    if (this.player.reload > 0 || a.mag >= this.weapon.mag || a.reserve <= 0 || this.nextGun) return;
    this.player.reload = 0.0001;
    this.reloadCue = 0;
  }

  updateReload(dt) {
    const p = this.player;
    if (p.reload <= 0) return;
    const w = this.weapon;
    p.reload += dt / w.reload;
    const cues = w.id === 'rifle' ? [[0.16, 'magOut'], [0.6, 'magIn'], [0.84, 'bolt']] : [[0.2, 'magIn'], [0.36, 'magIn'], [0.52, 'magIn'], [0.84, 'bolt']];
    while (this.reloadCue < cues.length && p.reload > cues[this.reloadCue][0]) this.audio.play(cues[this.reloadCue++][1], 0.75);
    if (p.reload >= 1) {
      const a = this.ammo[w.id];
      const n = Math.min(w.mag - a.mag, a.reserve);
      a.mag += n;
      a.reserve -= n;
      p.reload = 0;
    }
  }

  useScent() {
    const p = this.player;
    if (p.scentCd > 0) return;
    p.scentCd = 14;
    this.scentT = 5.5;
    this.audio.play('sniff', 1);
  }

  usePounce() {
    const p = this.player;
    if (p.pounceCd > 0) return;
    p.pounceCd = 3.5;
    p.dash = 0.3;
    p.reload = 0;
    this.pounced = new Set();
    this.vm.pounce = 0.42;
    this.audio.play('bark', 0.9);
    this.audio.play('whoosh', 0.8);
  }

  throwBone() {
    const p = this.player;
    if (p.bones <= 0 || this.vm.throwT > 0) return;
    p.bones -= 1;
    p.reload = 0;
    this.vm.throwT = 0.45;
    this.camera.getWorldDirection(D);
    const o = this.boneModel.clone(true);
    o.scale.setScalar(1.6);
    o.position.copy(this.camera.position).addScaledVector(D, 0.5);
    this.scene.add(o);
    this.grenades.push({ o, v: D.clone().multiplyScalar(15).add(T.set(0, 3.4, 0)).addScaledVector(p.vel, 0.4), t: 1.7, beep: 0 });
    this.audio.play('whoosh', 0.6);
  }

  updateGrenades(dt) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.t -= dt;
      g.v.y -= 15 * dt;
      const p = g.o.position;
      const fall = g.v.y;
      const x = p.x;
      const z = p.z;
      const r = this.world.phys.move(p, 0.09, 0.16, g.v.x * dt, g.v.y * dt, g.v.z * dt);
      if (r.wall) {
        if (Math.abs(p.x - x - g.v.x * dt) > 0.001) g.v.x *= -0.45;
        if (Math.abs(p.z - z - g.v.z * dt) > 0.001) g.v.z *= -0.45;
      }
      if (r.ground) {
        if (fall < -2) this.sound('metal', p, 0.8);
        g.v.set(g.v.x * 0.6, Math.abs(fall) * 0.38, g.v.z * 0.6);
        if (g.v.y < 1) g.v.y = 0;
      }
      g.o.rotation.x += dt * (4 + g.v.length());
      g.o.rotation.z += dt * 5;
      g.beep -= dt;
      if (g.beep <= 0) {
        g.beep = 0.22;
        this.sound('beep', p, 0.7);
      }
      const touch = this.enemies.list.some((e) => !e.dead && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < e.cfg.radius + 0.2 && p.y < e.pos.y + e.cfg.eye + 0.4 && p.y > e.pos.y - 0.5);
      if (g.t <= 0 || touch) {
        const at = p.clone().setY(p.y + 0.25);
        this.scene.remove(g.o);
        this.grenades.splice(i, 1);
        this.fx.explosion(at, 3.4);
        this.sound('boom', at, 1.3);
        this.enemies.blast(at, 5.6, 170, true, false);
      }
    }
  }

  fire() {
    const w = this.weapon;
    const a = this.ammo[w.id];
    if (this.cool > 0 || this.nextGun || this.player.dash > 0) return;
    if (a.mag <= 0) {
      if (this.keys.fireNew) this.audio.play('empty', 0.8);
      this.keys.fireNew = false;
      this.reload();
      return;
    }
    if (!w.auto && !this.keys.fireNew) return;
    if (this.player.reload > 0) {
      if (w.id !== 'shotgun') return;
      this.player.reload = 0;
    }
    this.keys.fireNew = false;
    this.cool += 60 / w.rpm;
    a.mag -= 1;
    this.stats.shots += 1;
    this.heat = Math.min(1, (this.heat || 0) + 0.13);
    this.camera.updateMatrixWorld();
    O.copy(this.camera.position);
    this.vm.point('muzzle', R);
    const muzzle = R.clone();
    let hit = false;
    let crit = false;
    let killed = false;
    let sounded = false;
    for (let i = 0; i < w.pellets; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * this.spreadNow;
      D.set(Math.cos(ang) * rad, Math.sin(ang) * rad, -1).normalize().applyQuaternion(this.camera.quaternion);
      const wall = this.world.phys.ray(O, D, w.range);
      const h = this.enemies.rayHit(O, D, wall ? wall.t : w.range);
      const dist = h ? h.t : wall ? wall.t : w.range;
      const end = O.clone().addScaledVector(D, dist);
      if (h) {
        hit = true;
        crit ||= h.crit;
        const fall = Math.max(0.35, 1 - Math.max(0, dist - w.falloff) / (w.falloff * 1.6));
        killed = this.enemies.damage(h.e, w.damage * fall * (h.crit ? 2 : 1), end, h.crit, D) || killed;
      } else if (wall) {
        const metal = wall.box && wall.box.tag !== 'concrete' && !wall.box.tag?.startsWith('facade');
        this.fx.impact(end, wall.n, metal);
        if (!sounded) this.sound('metal', end, metal ? 0.5 : 0.2);
        sounded = true;
      }
      if (i < 5) this.fx.tracer(muzzle, end);
    }
    if (hit) {
      this.stats.hits += 1;
      if (crit) this.stats.crits += 1;
      if (!killed) {
        this.hud.hit(crit ? 'crit' : 'hit');
        this.audio.play(crit ? 'crit' : 'hit', 0.8);
      }
    }
    this.vm.fire();
    this.audio.play(w.id, 0.85, 0.08);
    this.flash.position.copy(O).addScaledVector(T.set(0, 0, -1).applyQuaternion(this.camera.quaternion), 0.9);
    this.flashT = 0.055;
    this.fx.puff(muzzle, { size: 0.02, grow: 0.16, life: 0.35, color: 0x9aa0a6, opacity: 0.16 });
    const k = this.vm.ads > 0.5 ? 0.75 : 1;
    this.recoil.y += w.recoil * k * (0.8 + Math.random() * 0.4);
    this.recoil.x += w.recoil * k * (Math.random() - 0.5) * 0.8;
    this.fx.shake = Math.min(1.2, this.fx.shake + (w.id === 'shotgun' ? 0.32 : 0.07));
    T.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.vm.point('eject', R);
    this.fx.shell(R.addScaledVector(T, 0.03), T, U, w.id === 'shotgun');
  }

  updatePlayer(dt) {
    const p = this.player;
    const k = this.keys;
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const l = Math.hypot(f, s) || 1;
    const sprint = (k.ShiftLeft || k.ShiftRight) && f > 0 && !k.ads && !k.fire && p.reload <= 0;
    p.sprinting = !!sprint && p.ground;
    const speed = k.ads ? PLAYER.ads : sprint ? PLAYER.sprint : PLAYER.walk;
    const sin = Math.sin(p.yaw);
    const cos = Math.cos(p.yaw);
    let tx = ((-sin * f + cos * s) / l) * speed;
    let tz = ((-cos * f - sin * s) / l) * speed;
    if (p.dash > 0) {
      p.dash -= dt;
      tx = -sin * 17;
      tz = -cos * 17;
      for (const e of [...this.enemies.list]) {
        if (this.pounced.has(e) || Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > e.cfg.radius + 1.3 || Math.abs(e.pos.y - p.pos.y) > 2.6) continue;
        this.pounced.add(e);
        T.copy(e.pos).setY(p.pos.y + 0.9);
        this.fx.sparks(T, 24, null, 7, [6, 3.4, 1.2], 1, 0.4);
        this.sound('metal', T, 1.4);
        this.fx.shake = 0.8;
        if (!this.enemies.damage(e, 110, null, false)) {
          this.hud.hit('hit');
          if (e.type === 'boss') p.dash = 0;
        }
      }
    }
    const a = 1 - Math.exp(-(p.dash > 0 ? 40 : p.ground ? 13 : 3.5) * dt);
    p.vel.x += (tx - p.vel.x) * a;
    p.vel.z += (tz - p.vel.z) * a;
    p.push.multiplyScalar(Math.exp(-5 * dt));
    if (k.Space && p.ground) {
      p.vel.y = PLAYER.jump;
      p.ground = false;
      this.audio.play('step', 1);
    }
    p.vel.y -= PLAYER.gravity * dt;
    const ox = p.pos.x;
    const oz = p.pos.z;
    const falling = p.vel.y;
    const was = p.ground;
    const r = this.world.phys.move(p.pos, PLAYER.radius, PLAYER.height, (p.vel.x + p.push.x) * dt, p.vel.y * dt, (p.vel.z + p.push.z) * dt, p.ground ? 0.4 : 0);
    p.ground = r.ground;
    if (r.ground) {
      if (!was && falling < -4) {
        this.vm.land = 1;
        this.audio.play('step', 1.6);
      }
      p.vel.y = Math.max(0, p.vel.y);
    }
    if (r.ceiling) p.vel.y = Math.min(0, p.vel.y);
    p.speed = Math.hypot(p.pos.x - ox, p.pos.z - oz) / Math.max(dt, 1e-4);
    this.stepD = (this.stepD || 0) + (p.ground ? p.speed * dt : 0);
    if (this.stepD > (p.sprinting ? 2.5 : 1.85)) {
      this.stepD = 0;
      this.audio.play('step', p.sprinting ? 1.1 : 0.7);
    }
    p.sinceHurt += dt;
    if (p.sinceHurt > 4.5 && p.hp < PLAYER.maxHp) p.hp = Math.min(PLAYER.maxHp, p.hp + this.diff.regen * dt);
    if (p.hp < 35) {
      this.pantT = (this.pantT || 0) - dt;
      if (this.pantT <= 0) {
        this.pantT = 0.42;
        this.audio.play('pant', 1);
      }
    }
    p.scentCd -= dt;
    p.pounceCd -= dt;
    this.cool = Math.max(k.fire ? -dt : 0, (this.cool || 0) - dt);
    if (this.swapT > 0) {
      this.swapT -= dt;
      if (this.swapT <= 0 && this.nextGun) {
        this.weapon = WEAPONS[this.nextGun];
        this.vm.setWeapon(this.nextGun);
        this.nextGun = null;
        this.audio.play('bolt', 0.5);
      }
    }
    this.updateReload(dt);
    if (k.fire || k.fireNew) this.fire();
    this.heat = Math.max(0, (this.heat || 0) - dt * 1.7);
    const w = this.weapon;
    const base = w.spread + (w.adsSpread - w.spread) * this.vm.ads;
    this.spreadNow = base * (1 + this.heat * 0.9 + Math.min(1, p.speed / 6) * 0.6 * (1 - this.vm.ads) + (p.ground ? 0 : 0.8));
  }

  updateCamera(dt) {
    const p = this.player;
    const c = this.camera;
    const take = 1 - Math.exp(-24 * dt);
    const dy = this.recoil.y * take;
    const dx = this.recoil.x * take;
    this.recoil.y -= dy;
    this.recoil.x -= dx;
    p.pitch = Math.min(1.45, p.pitch + dy);
    p.yaw += dx;
    this.kickBack = (this.kickBack || 0) + dy * 0.55;
    const back = this.kickBack * (1 - Math.exp(-6 * dt));
    this.kickBack -= back;
    p.pitch -= back;
    p.hurt = Math.max(0, p.hurt - dt * 2.2);
    const sh = this.fx.shake ** 2 * 0.03;
    const n = (o) => Math.sin(this.time * 47 + o) * 0.6 + Math.sin(this.time * 83 + o * 2.3) * 0.4;
    const bob = this.vm.bob;
    const amp = Math.min(1, (p.speed || 0) / 6) * (p.ground ? 1 : 0) * (1 - this.vm.ads * 0.8);
    c.position.set(p.pos.x, p.pos.y + PLAYER.eye + Math.abs(Math.cos(bob)) * 0.035 * amp - this.vm.land * 0.09 - (p.dash > 0 ? 0.2 : 0), p.pos.z);
    const roll = -((p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw)) / PLAYER.walk) * 0.011 + Math.sin(bob) * 0.0035 * amp;
    c.rotation.set(p.pitch + n(1) * sh, p.yaw + n(5) * sh, roll + n(9) * sh);
    if (this.state === 'dying') {
      const t = 1 - Math.max(0, this.dieT) / 2.2;
      c.position.y -= 0.85 * Math.min(1, t * 1.6);
      c.rotation.z += 0.75 * Math.min(1, t * 1.6);
    }
    const fov = 74 + (this.weapon.adsFov - 74) * this.vm.ads + this.vm.sprint * 7 + (p.dash > 0 ? 12 : 0);
    if (Math.abs(c.fov - fov) > 0.02) {
      c.fov += (fov - c.fov) * (1 - Math.exp(-18 * dt));
      c.updateProjectionMatrix();
    }
  }

  menuCamera(dt) {
    this.menuT = (this.menuT || 0) + dt;
    const t = this.menuT * 0.09;
    this.camera.position.set(Math.sin(t) * 5 - 2, 2.1 + Math.sin(t * 1.7) * 0.4, 37 + Math.cos(t) * 5);
    this.camera.lookAt(6 + Math.sin(t * 0.7) * 4, 2.6, 18);
    this.vm.root.visible = false;
  }

  cineCamera(dt) {
    const c = this.cinePath;
    this.cineT += dt;
    const x = Math.min(1, this.cineT / c.len);
    const t = x * x * (3 - 2 * x);
    const curve = (pts, out) => new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))).getPoint(t, out);
    curve(c.pts, this.camera.position);
    this.camera.lookAt(curve(c.look, T));
    this.vm.root.visible = false;
    if (x >= 1) this.endCinematic();
  }

  points() {
    const out = [];
    if (this.phase === 'advance') out.push({ id: 'gate', main: true, label: '閘門', pos: new THREE.Vector3(0, 3, this.world.gates[this.stage].z) });
    else if (this.stage === 1) {
      const P = this.player.pos;
      const left = this.world.terminals.filter((t) => !t.done).sort((a, b) => a.pos.distanceToSquared(P) - b.pos.distanceToSquared(P));
      left.forEach((t, i) => out.push({ id: `t${t.i}`, main: true, order: i, label: '中繼站', pos: O.copy(t.pos).setY(2.6).clone() }));
    }
    const a = this.ammo[this.weapon.id];
    if (a.reserve < this.weapon.mag || this.player.hp < 30) {
      const near = this.world.supplies.filter((s) => s.cooldown <= 0 && this.world.phys.clear(this.camera.position, { x: s.pos.x, y: 1.3, z: s.pos.z }));
      near.slice(0, 2).forEach((s) => out.push({ id: `s${s.pos.x},${s.pos.z}`, label: '補給', pos: O.copy(s.pos).setY(1.5).clone() }));
    }
    return out;
  }

  step(real) {
    const dt = real * this.slow;
    this.time += dt;
    const live = this.state === 'play' || this.state === 'dying' || this.state === 'winning';
    if (this.state === 'play') {
      this.stats.seconds += dt;
      this.updatePlayer(dt);
    } else if (live) this.player.speed = 0;
    if (live) {
      this.enemies.update(dt);
      this.updateGrenades(dt);
      this.updatePickups(dt);
      if (this.state === 'play') {
        this.updateMission(dt);
        this.updateInteract(dt);
      }
      this.vm.root.visible = true;
      this.vm.update(dt, { ads: this.keys.ads && this.player.reload <= 0, sprinting: this.player.sprinting, lower: !!this.nextGun || this.state === 'dying', lookX: this.look.x, lookY: this.look.y, speed: this.player.speed || 0, ground: this.player.ground, reload: this.player.reload, time: this.time, low: this.player.hp < 35 });
      this.updateCamera(dt);
      this.hud.update(real, this, this.camera, this.points());
    } else if (this.state === 'cine') this.cineCamera(real);
    else if (this.state === 'menu') this.menuCamera(real);
    this.look.x = this.look.y = 0;
    if (this.state === 'dying') {
      this.dieT -= real;
      if (this.dieT <= 0) this.showResult(false);
    }
    if (this.state === 'winning') {
      this.winT -= real;
      if (this.winT < 4) this.slow = Math.min(1, this.slow + real * 0.6);
      if (this.winT <= 0) this.showResult(true);
    }
    this.fx.update(dt);
    if (this.state !== 'pause') this.hud.updateSubs(real);
    this.flashT = (this.flashT || 0) - dt;
    this.flash.intensity = this.flashT > 0 ? 46 * (this.flashT / 0.055) : 0;
    this.scentT = (this.scentT || 0) - dt;
    this.scent += ((this.scentT > 0 ? 1 : 0) - this.scent) * (1 - Math.exp(-7 * dt));
    if (this.world.update(dt, this.camera)) setTimeout(() => this.audio.play('thunder', 0.6), 500);
    this.audio.update();
    const u = this.post.u;
    u.uTime.value = this.time % 100;
    u.uHurt.value = live ? this.player.hurt : 0;
    u.uLow.value = live ? Math.max(0, 1 - this.player.hp / 40) : 0;
    u.uScent.value = live ? this.scent : 0;
    u.uShock.value = this.fx.shock;
    u.uAds.value = live ? this.vm.ads : 0;
  }

  adapt(ms) {
    if (document.hidden || this.state !== 'play') {
      this.frames.length = 0;
      return;
    }
    this.frames.push(ms);
    if (this.frames.length < 90) return;
    const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
    this.frames.length = 0;
    this.hud.set('fps-meter', `${Math.round(1000 / avg)} FPS`);
    const next = avg > 27 ? Math.max(0.5, this.scale - 0.12) : avg < 17.5 ? Math.min(1, this.scale + 0.06) : this.scale;
    if (Math.abs(next - this.scale) > 0.01) {
      this.scale = next;
      this.resize();
    }
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const ms = now - this.last;
    this.last = now;
    if (this.state === 'pause') return;
    this.adapt(ms);
    this.step(Math.min(0.05, Math.max(0.001, ms / 1000)));
    this.renderer.info.reset();
    this.post.render(ms / 1000);
  }
}

const game = new Game();
if (DEBUG) window.__game = game;
game.init().catch((err) => {
  console.error(err);
  $('start').textContent = '載入失敗，請重新整理。需要支援 WebGL 2 的瀏覽器';
});
