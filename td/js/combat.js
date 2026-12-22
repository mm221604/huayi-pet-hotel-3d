import { TOWERS, ENEMIES } from './config.js';
import { createShadowBlobTexture, createRuneTexture } from './textures.js';

export class CombatController {
  constructor(THREE, scene, mapCtrl, mapDef, heroDef, assets, upgrades, audio) {
    this.THREE = THREE;
    this.scene = scene;
    this.mapCtrl = mapCtrl;
    this.mapDef = mapDef;
    this.heroDef = heroDef;
    this.assets = assets;
    this.upgrades = upgrades || { treasury: 0, smithy: 0, crest: 0 };
    this.audio = audio;

    this.shadowTex = createShadowBlobTexture(THREE);
    this.runeGoldTex = createRuneTexture(THREE, '#facc15');
    this.runeFrostTex = createRuneTexture(THREE, '#38bdf8');
    this.particles = [];

    this.towerDamageMult = 1 + (this.upgrades.smithy || 0) * 0.08;
    this.cooldownMult = Math.max(0.55, 1 - (this.upgrades.crest || 0) * 0.08);

    this.gold = mapDef.startGold + (this.upgrades.treasury || 0) * 25;
    this.lives = mapDef.castleLives;
    this.maxLives = mapDef.castleLives;
    this.kills = 0;
    this.scoreEarnedGold = 0;
    this.gameOver = false;
    this.won = false;

    this.waveIndex = 0;
    this.totalWaves = mapDef.waves.length;
    this.waveState = 'pre_wave'; // pre_wave | spawning | fighting | finished
    this.nextWaveTimer = 10.0;
    this.waveElapsed = 0;
    this.spawnEntries = [];

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.vfx = [];
    this.popups = [];
    this.screenShake = 0;

    // 3D 射程預覽環
    this.rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    this.rangeFill = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 48),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
    );
    this.rangeGroup = new THREE.Group();
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeFill.rotation.x = -Math.PI / 2;
    this.rangeGroup.add(this.rangeRing, this.rangeFill);
    this.rangeGroup.position.y = 0.05;
    this.rangeGroup.visible = false;
    scene.add(this.rangeGroup);

    // 建立可操控英雄
    this._initHero();
  }

  _initHero() {
    const THREE = this.THREE;
    const [hx, hz] = this.mapDef.heroStart || [0, 0];
    const heroRoot = new THREE.Group();
    const model = this.assets.heroes[this.heroDef.id].clone(true);
    model.scale.setScalar(1.15);
    this._enhanceModelLook(model);
    heroRoot.add(model);
    this._attachBlobShadow(heroRoot, 1.35);

    // 英雄腳底光環（方便在戰場中一眼識別主角）
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.58, 28),
      new THREE.MeshBasicMaterial({ color: this.heroDef.accent, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.04;
    heroRoot.add(baseRing);

    heroRoot.position.set(hx, 0.02, hz);
    this.scene.add(heroRoot);

    const wpRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 24),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    wpRing.rotation.x = -Math.PI / 2;
    wpRing.position.set(hx, 0.04, hz);
    wpRing.visible = false;
    this.scene.add(wpRing);

    this.hero = {
      root: heroRoot,
      model,
      baseRing,
      wpRing,
      x: hx,
      z: hz,
      angle: 0,
      hp: this.heroDef.maxHp,
      maxHp: this.heroDef.maxHp,
      alive: true,
      respawnTimer: 0,
      atkTimer: 0,
      qCd: 0,
      eCd: 0,
      moveTarget: null,
      swingAnim: 0
    };
  }

  setHeroMoveTarget(x, z) {
    if (!this.hero || this.gameOver) return;
    const cx = Math.max(-11.2, Math.min(11.2, x));
    const cz = Math.max(-7.8, Math.min(7.8, z));
    this.hero.moveTarget = { x: cx, z: cz };
    this.hero.wpRing.position.set(cx, 0.045, cz);
    this.hero.wpRing.visible = true;
  }

  showRange(padIndex, radius, color = '#38bdf8') {
    const pad = this.mapCtrl.pads[padIndex];
    if (!pad) {
      this.rangeGroup.visible = false;
      return;
    }
    this.rangeGroup.visible = true;
    this.rangeGroup.position.set(pad.x, 0.055, pad.z);
    this.rangeGroup.scale.setScalar(radius);
    this.rangeRing.material.color.set(color);
    this.rangeFill.material.color.set(color);
  }

  hideRange() {
    this.rangeGroup.visible = false;
  }

  buildTower(padIndex, towerId) {
    const pad = this.mapCtrl.pads[padIndex];
    const def = TOWERS[towerId];
    if (!pad || !def || pad.occupiedTower) return { ok: false, reason: 'occupied' };
    const lvlDef = def.levels[0];
    if (this.gold < lvlDef.cost) return { ok: false, reason: 'gold', need: lvlDef.cost - this.gold };

    this.gold -= lvlDef.cost;
    const root = new this.THREE.Group();
    const model = this.assets.towers[towerId].clone(true);
    this._enhanceModelLook(model);
    const turret = model.getObjectByName('Turret') || model;
    root.add(model);
    this._attachBlobShadow(root, 1.75, 0.025);

    // 升級等級星環與鼓舞光環
    const buffRing = new this.THREE.Mesh(
      new this.THREE.RingGeometry(0.68, 0.78, 24),
      new this.THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.85, side: this.THREE.DoubleSide })
    );
    buffRing.rotation.x = -Math.PI / 2;
    buffRing.position.y = 0.06;
    buffRing.visible = false;
    root.add(buffRing);

    root.position.set(pad.x, 0.15, pad.z);
    this.scene.add(root);

    const towerObj = {
      padIndex,
      id: towerId,
      def,
      level: 0,
      investedGold: lvlDef.cost,
      x: pad.x,
      z: pad.z,
      root,
      model,
      turret,
      buffRing,
      cooldown: 0,
      buffTimer: 0,
      buffMult: 1.0,
      popScale: 0.25,
      recoil: 0,
      tierMeshes: []
    };
    pad.occupiedTower = towerObj;
    this.towers.push(towerObj);
    this.audio.playBuild();
    this._spawnShockwave(pad.x, 0.2, pad.z, 1.4, def.color, 0.38);
    this._spawnParticles(pad.x, 0.8, pad.z, def.color, 12, 3.2, 0.09);
    return { ok: true, tower: towerObj };
  }

  upgradeTower(padIndex) {
    const pad = this.mapCtrl.pads[padIndex];
    const tower = pad?.occupiedTower;
    if (!tower) return { ok: false, reason: 'none' };
    if (tower.level >= 2) return { ok: false, reason: 'max' };
    const nextLvl = tower.level + 1;
    const cost = tower.def.levels[nextLvl].cost;
    if (this.gold < cost) return { ok: false, reason: 'gold', need: cost - this.gold };

    this.gold -= cost;
    tower.level = nextLvl;
    tower.investedGold += cost;
    tower.popScale = 0.78;
    tower.model.scale.setScalar(1 + nextLvl * 0.11);

    // 加上金色等級環標記
    const tierRing = new this.THREE.Mesh(
      new this.THREE.TorusGeometry(0.42 - nextLvl * 0.06, 0.035, 8, 18),
      new this.THREE.MeshStandardMaterial({ color: nextLvl === 2 ? '#facc15' : '#cbd5e1', metalness: 0.85, roughness: 0.25 })
    );
    tierRing.rotation.x = Math.PI / 2;
    tierRing.position.y = 0.08 + nextLvl * 0.14;
    tower.root.add(tierRing);
    tower.tierMeshes.push(tierRing);

    this.audio.playBuild();
    this._spawnShockwave(tower.x, 0.3, tower.z, 1.75, '#facc15', 0.45);
    this._spawnParticles(tower.x, 1.1, tower.z, '#fde047', 16, 3.6, 0.1);
    return { ok: true, tower };
  }

  sellTower(padIndex) {
    const pad = this.mapCtrl.pads[padIndex];
    const tower = pad?.occupiedTower;
    if (!tower) return { ok: false };
    const refund = Math.round(tower.investedGold * 0.75);
    this.gold += refund;
    this.scene.remove(tower.root);
    this.towers = this.towers.filter((t) => t !== tower);
    pad.occupiedTower = null;
    this.audio.playSell();
    this._addPopup(tower.x, 1.1, tower.z, `+${refund}G`, '#fde047');
    return { ok: true, refund };
  }

  startNextWaveEarly() {
    if (this.gameOver || this.waveIndex >= this.totalWaves) return 0;
    if (this.waveState !== 'pre_wave') return 0;
    const bonus = this.waveIndex === 0 ? 0 : Math.min(30, Math.round(this.nextWaveTimer * 2));
    if (bonus > 0) {
      this.gold += bonus;
      this.audio.playCoin();
      this._addPopup(this.hero.x, 1.4, this.hero.z, `提前出波 +${bonus}G`, '#fde047');
    }
    this._beginWave();
    return bonus;
  }

  _beginWave() {
    if (this.waveIndex >= this.totalWaves) return;
    const waveDef = this.mapDef.waves[this.waveIndex];
    this.spawnEntries = [];
    for (const grp of waveDef) {
      for (let i = 0; i < grp.count; i++) {
        this.spawnEntries.push({
          type: grp.type,
          spawnAt: (grp.delay || 0) + i * grp.interval,
          spawned: false
        });
      }
    }
    this.waveElapsed = 0;
    this.waveState = 'spawning';
    this.audio.playWaveHorn();
  }

  _spawnEnemy(typeId) {
    const def = ENEMIES[typeId];
    if (!def) return;
    const model = this.assets.enemies[typeId].clone(true);
    model.scale.setScalar(def.scale);
    this._enhanceModelLook(model);
    this._attachBlobShadow(model, def.isBoss ? 1.85 : 1.05, 0.01);
    const start = this.mapCtrl.sampler.sample(0);
    model.position.set(start.x, 0.03, start.z);
    model.rotation.y = start.angle;
    this.scene.add(model);

    // 隨波次微幅強化血量，讓中後期依然有挑戰性
    const waveScale = 1 + this.waveIndex * 0.11;
    const maxHp = Math.round(def.hp * waveScale);
    this.enemies.push({
      id: typeId,
      def,
      model,
      dist: 0,
      x: start.x,
      z: start.z,
      hp: maxHp,
      maxHp,
      armor: def.armor,
      speed: def.speed,
      slowFactor: 1.0,
      slowTimer: 0,
      freezeTimer: 0,
      dead: false,
      wobblePhase: Math.random() * Math.PI * 2,
      hitFlash: 0
    });
  }

  castHeroSkill(slot) {
    const h = this.hero;
    if (!h || !h.alive || this.gameOver) return { ok: false, reason: 'down' };
    const skill = this.heroDef.skills[slot];
    if (!skill) return { ok: false };
    const cdField = slot === 'q' ? 'qCd' : 'eCd';
    if (h[cdField] > 0) return { ok: false, reason: 'cooldown', left: h[cdField] };

    h[cdField] = skill.cooldown * this.cooldownMult;
    h.swingAnim = 0.45;
    this.audio.playSkill();

    if (this.heroDef.id === 'shiba_knight') {
      if (slot === 'q') {
        // 旋風骨頭斬
        this._spawnRuneBurst(h.x, 0.07, h.z, skill.radius, this.runeGoldTex, 0.65);
        this._spawnShockwave(h.x, 0.25, h.z, skill.radius, '#f59e0b', 0.45);
        this._spawnParticles(h.x, 0.6, h.z, '#fbbf24', 18, 4.8, 0.11);
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - h.x, e.z - h.z);
          if (d <= skill.radius) {
            this._damageEnemy(e, skill.damage, false, '#f59e0b');
            e.dist = Math.max(0, e.dist - 0.85);
            e.slowFactor = Math.min(e.slowFactor, skill.slowFactor);
            e.slowTimer = Math.max(e.slowTimer, skill.slowDur);
          }
        }
      } else {
        // 王者號角：鼓舞附近防禦塔
        this._spawnRuneBurst(h.x, 0.07, h.z, skill.radius * 0.72, this.runeGoldTex, 0.85);
        this._spawnShockwave(h.x, 0.25, h.z, skill.radius, '#fde047', 0.55);
        this._spawnParticles(h.x, 0.9, h.z, '#fde047', 16, 4.0, 0.1);
        for (const t of this.towers) {
          if (Math.hypot(t.x - h.x, t.z - h.z) <= skill.radius) {
            t.buffTimer = skill.duration;
            t.buffMult = skill.buffMult;
          }
        }
        this._addPopup(h.x, 1.6, h.z, '📯 攻速 +48%!', '#fde047');
      }
    } else {
      // 大魔導師阿橘
      if (slot === 'q') {
        // 星落流星雨
        const target = this._findNearestEnemy(h.x, h.z, 9.0) || { x: h.x, z: h.z };
        this._spawnRuneBurst(target.x, 0.07, target.z, 3.6, this.runeGoldTex, 0.9);
        for (let i = 0; i < 5; i++) {
          const ox = target.x + (Math.random() - 0.5) * 3.2;
          const oz = target.z + (Math.random() - 0.5) * 3.2;
          const sphere = new this.THREE.Mesh(
            new this.THREE.SphereGeometry(0.32, 10, 8),
            new this.THREE.MeshBasicMaterial({ color: '#fb923c' })
          );
          sphere.position.set(ox, 9 + i * 1.4, oz);
          this.scene.add(sphere);
          this.vfx.push({
            kind: 'meteor',
            mesh: sphere,
            tx: ox,
            tz: oz,
            vy: -16,
            radius: 2.3,
            damage: Math.round(skill.damage * 0.45),
            life: 1.5
          });
        }
      } else {
        // 寒冰時間場
        this._spawnRuneBurst(h.x, 0.07, h.z, skill.radius * 0.85, this.runeFrostTex, 1.15);
        this._spawnShockwave(h.x, 0.22, h.z, skill.radius, '#38bdf8', 0.65);
        this._spawnParticles(h.x, 0.6, h.z, '#7dd3fc', 20, 4.5, 0.1);
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - h.x, e.z - h.z) <= skill.radius) {
            this._damageEnemy(e, skill.damage, true, '#38bdf8');
            e.freezeTimer = Math.max(e.freezeTimer, skill.freezeDur);
          }
        }
        this._addPopup(h.x, 1.6, h.z, '🧊 冰封全場!', '#38bdf8');
      }
    }
    return { ok: true, skill };
  }

  _findNearestEnemy(x, z, range) {
    let best = null;
    let bestScore = -Infinity;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.z - z) <= range) {
        // 優先鎖定走得最遠、最靠近城堡的敵人
        if (e.dist > bestScore) {
          bestScore = e.dist;
          best = e;
        }
      }
    }
    return best;
  }

  _damageEnemy(enemy, rawDamage, ignoreArmor = false, popupColor = '#ffffff') {
    if (!enemy || enemy.dead) return;
    const mult = ignoreArmor ? 1.0 : 1.0 - enemy.armor;
    const dmg = Math.max(4, Math.round(rawDamage * mult));
    enemy.hp -= dmg;
    enemy.hitFlash = 0.12;
    this._addPopup(enemy.x, 1.25, enemy.z, `-${dmg}`, popupColor);

    if (enemy.hp <= 0) {
      enemy.dead = true;
      this.kills += 1;
      this.gold += enemy.def.reward;
      this.scoreEarnedGold += enemy.def.reward;
      this.audio.playCoin();
      this._addPopup(enemy.x, 1.55, enemy.z, `+${enemy.def.reward}G`, '#facc15');
      this._spawnShockwave(enemy.x, 0.3, enemy.z, enemy.def.isBoss ? 2.6 : 1.05, '#fbbf24', 0.35);
      this._spawnParticles(enemy.x, 0.5, enemy.z, '#facc15', enemy.def.isBoss ? 22 : 9, 3.8, 0.085);
      this.scene.remove(enemy.model);
    }
  }

  _enhanceModelLook(obj) {
    obj.traverse((n) => {
      if (!n.isMesh) return;
      n.castShadow = true;
      n.receiveShadow = true;
      if (n.material && n.material.isMeshStandardMaterial) {
        n.material = n.material.clone();
        n.material.roughness = Math.min(0.88, Math.max(0.35, n.material.roughness));
        n.material.envMapIntensity = 0.35;
      }
    });
  }

  _attachBlobShadow(parent, size, y = 0.02) {
    const sh = new this.THREE.Mesh(
      new this.THREE.PlaneGeometry(size, size),
      new this.THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = y;
    parent.add(sh);
  }

  _spawnRuneBurst(x, y, z, radius, tex, duration = 0.7) {
    const mesh = new this.THREE.Mesh(
      new this.THREE.PlaneGeometry(radius * 2, radius * 2),
      new this.THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9, side: this.THREE.DoubleSide, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.vfx.push({ kind: 'rune', mesh, age: 0, duration });
  }

  _spawnParticles(x, y, z, color, count = 10, speed = 3.2, size = 0.08) {
    const geom = new this.THREE.BoxGeometry(size, size, size);
    const mat = new this.THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.75);
      const mesh = new this.THREE.Mesh(geom, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: speed * (0.65 + Math.random() * 0.8),
        vz: Math.sin(ang) * spd,
        age: 0,
        maxAge: 0.42 + Math.random() * 0.25
      });
    }
  }

  _spawnProjectile(kind, sx, sy, sz, target, damage, opts = {}) {
    const colorMap = {
      arrow: '#fef08a',
      magic: '#c084fc',
      bomb: '#f97316',
      frost: '#38bdf8'
    };
    const geom =
      kind === 'arrow'
        ? new this.THREE.CylinderGeometry(0.03, 0.04, 0.48, 6)
        : kind === 'bomb'
        ? new this.THREE.SphereGeometry(0.18, 10, 8)
        : new this.THREE.SphereGeometry(0.12, 8, 6);
    if (kind === 'arrow') geom.rotateX(Math.PI / 2);

    const hdrColor = new this.THREE.Color(colorMap[kind] || '#ffffff').multiplyScalar(1.65);
    const mesh = new this.THREE.Mesh(
      geom,
      new this.THREE.MeshBasicMaterial({ color: hdrColor, toneMapped: false })
    );
    mesh.position.set(sx, sy, sz);
    this.scene.add(mesh);

    this.projectiles.push({
      kind,
      mesh,
      x: sx,
      y: sy,
      z: sz,
      startX: sx,
      startY: sy,
      startZ: sz,
      target,
      tx: target.x,
      tz: target.z,
      progress: 0,
      duration: kind === 'bomb' ? 0.65 : kind === 'arrow' ? 0.24 : 0.32,
      damage,
      opts
    });
  }

  _spawnMuzzleFlash(x, y, z, color) {
    const hdrCol = new this.THREE.Color(color).multiplyScalar(2.2);
    const flash = new this.THREE.Mesh(
      new this.THREE.SphereGeometry(0.22, 8, 6),
      new this.THREE.MeshBasicMaterial({ color: hdrCol, transparent: true, opacity: 0.95, toneMapped: false })
    );
    flash.position.set(x, y, z);
    this.scene.add(flash);
    this.vfx.push({ kind: 'flash', mesh: flash, age: 0, duration: 0.12 });
  }

  _spawnShockwave(x, y, z, maxRadius, color, duration = 0.4) {
    const hdrCol = new this.THREE.Color(color).multiplyScalar(1.55);
    const mesh = new this.THREE.Mesh(
      new this.THREE.RingGeometry(0.35, 0.55, 28),
      new this.THREE.MeshBasicMaterial({ color: hdrCol, transparent: true, opacity: 0.88, side: this.THREE.DoubleSide, toneMapped: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.vfx.push({
      kind: 'ring',
      mesh,
      age: 0,
      duration,
      maxRadius
    });
  }

  _addPopup(x, y, z, text, color) {
    this.popups.push({ x, y, z, text, color, age: 0, maxAge: 0.85 });
  }

  update(dt, heroInput) {
    if (this.gameOver) return;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 2.5);

    // 1. 波次生成控制
    if (this.waveState === 'pre_wave') {
      if (this.waveIndex > 0) {
        this.nextWaveTimer -= dt;
        if (this.nextWaveTimer <= 0) {
          this._beginWave();
        }
      }
    } else if (this.waveState === 'spawning') {
      this.waveElapsed += dt;
      let allSpawned = true;
      for (const entry of this.spawnEntries) {
        if (!entry.spawned) {
          if (this.waveElapsed >= entry.spawnAt) {
            entry.spawned = true;
            this._spawnEnemy(entry.type);
          } else {
            allSpawned = false;
          }
        }
      }
      if (allSpawned) this.waveState = 'fighting';
    } else if (this.waveState === 'fighting') {
      if (this.enemies.length === 0) {
        this.waveIndex += 1;
        if (this.waveIndex >= this.totalWaves) {
          this.waveState = 'finished';
          this.gameOver = true;
          this.won = true;
          this.audio.playVictory();
          return;
        }
        this.waveState = 'pre_wave';
        this.nextWaveTimer = 11.0;
        const clearBonus = 30 + this.waveIndex * 6;
        this.gold += clearBonus;
        this.audio.playCoin();
        this._addPopup(this.hero.x, 1.8, this.hero.z, `過波獎勵 +${clearBonus}G`, '#4ade80');
      }
    }

    // 2. 更新所有怪物沿路移動
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowFactor = 1.0;
      }
      if (e.freezeTimer > 0) {
        e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      }

      const spdMult = e.freezeTimer > 0 ? 0.04 : e.slowFactor;
      e.dist += e.speed * spdMult * dt;
      const sample = this.mapCtrl.sampler.sample(e.dist);
      e.x = sample.x;
      e.z = sample.z;

      e.wobblePhase += dt * e.def.wobbleFreq * (e.freezeTimer > 0 ? 0.1 : 1);
      const bob = Math.abs(Math.sin(e.wobblePhase)) * 0.07;
      e.model.position.set(e.x, 0.03 + bob, e.z);
      e.model.rotation.y = sample.angle;
      e.model.rotation.z = Math.sin(e.wobblePhase) * e.def.wobbleAmp;

      if (e.dist >= this.mapCtrl.sampler.totalLength - 0.15) {
        // 機械敵軍衝進毛孩主堡
        this.lives = Math.max(0, this.lives - e.def.castleDamage);
        this.screenShake = 0.6;
        this.audio.playHitCastle();
        this.scene.remove(e.model);
        this.enemies.splice(i, 1);
        if (this.lives <= 0) {
          this.gameOver = true;
          this.won = false;
          this.waveState = 'finished';
          this.audio.playDefeat();
          return;
        }
      }
    }

    // 3. 防禦塔索敵、轉向與射擊
    for (const t of this.towers) {
      if (t.popScale < 1.0) {
        t.popScale = Math.min(1.0, t.popScale + dt * 4.5);
        t.root.scale.setScalar(t.popScale);
      }
      if (t.recoil > 0) {
        t.recoil = Math.max(0, t.recoil - dt * 5.2);
        const squeeze = t.recoil * 0.15;
        t.turret.scale.set(1 + squeeze * 0.6, 1 - squeeze, 1 + squeeze * 0.6);
      } else {
        t.turret.scale.set(1, 1, 1);
      }
      if (t.buffTimer > 0) {
        t.buffTimer = Math.max(0, t.buffTimer - dt);
        t.buffRing.visible = true;
        t.buffRing.rotation.z += dt * 2.2;
      } else {
        t.buffTimer = 0;
        t.buffMult = 1.0;
        t.buffRing.visible = false;
      }

      const lvl = t.def.levels[t.level];
      t.cooldown = Math.max(0, t.cooldown - dt * t.buffMult);
      const target = this._findNearestEnemy(t.x, t.z, lvl.range);
      if (target) {
        const ang = Math.atan2(target.x - t.x, target.z - t.z);
        t.turret.rotation.y = ang;
        if (t.cooldown <= 0) {
          t.cooldown = lvl.cooldown;
          t.recoil = 1.0;
          const dmg = lvl.damage * this.towerDamageMult;
          const mx = t.x + Math.sin(ang) * 0.35;
          const mz = t.z + Math.cos(ang) * 0.35;
          this._spawnMuzzleFlash(mx, 1.32, mz, t.def.color);
          this._spawnProjectile(t.def.projectileType, mx, 1.32, mz, target, dmg, {
            ignoreArmor: !!t.def.ignoreArmor,
            splash: lvl.splash || 0,
            slowFactor: lvl.slowFactor || 1.0,
            slowDur: lvl.slowDur || 0,
            pierce: lvl.pierce || 1
          });
          this.audio.playShot(t.def.projectileType);
        }
      }
    }

    // 4. 更新可操控英雄（WASD/方向鍵 + 右鍵派遣雙模式）
    this._updateHero(dt, heroInput);

    // 5. 更新彈道
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.kind !== 'bomb' && p.target && !p.target.dead) {
        p.tx = p.target.x;
        p.tz = p.target.z;
      }
      p.progress += dt / p.duration;
      if (p.progress >= 1) {
        this._resolveProjectileHit(p);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      } else {
        const u = p.progress;
        p.x = p.startX + (p.tx - p.startX) * u;
        p.z = p.startZ + (p.tz - p.startZ) * u;
        const arc = p.kind === 'bomb' ? Math.sin(u * Math.PI) * 3.1 : Math.sin(u * Math.PI) * 0.25;
        p.y = p.startY + (0.45 - p.startY) * u + arc;
        p.mesh.position.set(p.x, p.y, p.z);
        if (p.kind === 'arrow') {
          p.mesh.lookAt(p.tx, 0.45, p.tz);
        }
      }
    }

    // 6. 更新視覺特效與飄字
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const v = this.vfx[i];
      if (v.kind === 'flash') {
        v.age += dt;
        const u = v.age / v.duration;
        if (u >= 1) {
          this.scene.remove(v.mesh);
          this.vfx.splice(i, 1);
        } else {
          v.mesh.scale.setScalar(1 + u * 1.4);
          v.mesh.material.opacity = 1 - u;
        }
      } else if (v.kind === 'ring') {
        v.age += dt;
        const u = v.age / v.duration;
        if (u >= 1) {
          this.scene.remove(v.mesh);
          this.vfx.splice(i, 1);
        } else {
          const s = 0.4 + u * (v.maxRadius / 0.48);
          v.mesh.scale.setScalar(s);
          v.mesh.material.opacity = (1 - u) * 0.85;
        }
      } else if (v.kind === 'rune') {
        v.age += dt;
        const u = v.age / v.duration;
        if (u >= 1) {
          this.scene.remove(v.mesh);
          this.vfx.splice(i, 1);
        } else {
          v.mesh.rotation.z += dt * 1.4;
          v.mesh.material.opacity = (1 - u) * 0.9;
        }
      } else if (v.kind === 'meteor') {
        v.mesh.position.y += v.vy * dt;
        if (v.mesh.position.y <= 0.2) {
          this.audio.playExplosion();
          this._spawnShockwave(v.tx, 0.2, v.tz, v.radius, '#f97316', 0.42);
          this._spawnParticles(v.tx, 0.4, v.tz, '#fb923c', 12, 4.4, 0.1);
          for (const e of this.enemies) {
            if (!e.dead && Math.hypot(e.x - v.tx, e.z - v.tz) <= v.radius) {
              this._damageEnemy(e, v.damage, true, '#fb923c');
            }
          }
          this.scene.remove(v.mesh);
          this.vfx.splice(i, 1);
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.maxAge) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 12 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += dt * 6;
      pt.mesh.rotation.y += dt * 5;
      const s = 1 - pt.age / pt.maxAge;
      pt.mesh.scale.setScalar(s);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      pop.y += dt * 0.9;
      if (pop.age >= pop.maxAge) this.popups.splice(i, 1);
    }
  }

  _updateHero(dt, heroInput) {
    const h = this.hero;
    if (!h) return;
    if (h.qCd > 0) h.qCd = Math.max(0, h.qCd - dt);
    if (h.eCd > 0) h.eCd = Math.max(0, h.eCd - dt);
    if (h.atkTimer > 0) h.atkTimer = Math.max(0, h.atkTimer - dt);
    if (h.swingAnim > 0) h.swingAnim = Math.max(0, h.swingAnim - dt);

    if (!h.alive) {
      h.respawnTimer -= dt;
      h.root.visible = false;
      if (h.respawnTimer <= 0) {
        h.alive = true;
        h.hp = h.maxHp;
        h.root.visible = true;
        this._spawnShockwave(h.x, 0.2, h.z, 1.8, '#fde047', 0.45);
      }
      return;
    }

    let vx = (heroInput.right ? 1 : 0) - (heroInput.left ? 1 : 0);
    let vz = (heroInput.down ? 1 : 0) - (heroInput.up ? 1 : 0);
    const keyLen = Math.hypot(vx, vz);
    let moving = false;

    if (keyLen > 0) {
      vx /= keyLen;
      vz /= keyLen;
      h.moveTarget = null;
      h.wpRing.visible = false;
      moving = true;
    } else if (h.moveTarget) {
      const dx = h.moveTarget.x - h.x;
      const dz = h.moveTarget.z - h.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.16) {
        vx = dx / d;
        vz = dz / d;
        moving = true;
      } else {
        h.moveTarget = null;
        h.wpRing.visible = false;
      }
    }

    if (moving) {
      h.x = Math.max(-11.2, Math.min(11.2, h.x + vx * this.heroDef.moveSpeed * dt));
      h.z = Math.max(-7.8, Math.min(7.8, h.z + vz * this.heroDef.moveSpeed * dt));
      h.angle = Math.atan2(vx, vz);
    }

    // 接觸敵人扣血與平時回血
    let touchingEnemy = false;
    for (const e of this.enemies) {
      if (!e.dead && Math.hypot(e.x - h.x, e.z - h.z) < 0.9) {
        touchingEnemy = true;
        const dps = e.def.isBoss ? 36 : 16;
        h.hp = Math.max(0, h.hp - dps * dt);
      }
    }
    if (!touchingEnemy && h.hp < h.maxHp) {
      h.hp = Math.min(h.maxHp, h.hp + 14 * dt);
    }
    if (h.hp <= 0) {
      h.alive = false;
      h.respawnTimer = 4.5;
      this._addPopup(h.x, 1.4, h.z, '💫 英雄休整 4.5s', '#f87171');
      return;
    }

    // 英雄自動攻擊射程內敵人
    const target = this._findNearestEnemy(h.x, h.z, this.heroDef.range);
    if (target) {
      h.angle = Math.atan2(target.x - h.x, target.z - h.z);
      if (h.atkTimer <= 0) {
        h.atkTimer = this.heroDef.cooldown;
        h.swingAnim = 0.25;
        if (this.heroDef.attackType === 'melee') {
          this.audio.playShot('melee');
          this._spawnShockwave(target.x, 0.25, target.z, 1.25, '#fbbf24', 0.25);
          for (const e of this.enemies) {
            if (!e.dead && (e === target || Math.hypot(e.x - target.x, e.z - target.z) <= 1.15)) {
              this._damageEnemy(e, e === target ? this.heroDef.damage : this.heroDef.damage * 0.55, false, '#fde047');
            }
          }
        } else {
          this.audio.playShot('magic');
          this._spawnProjectile('magic', h.x, 0.95, h.z, target, this.heroDef.damage, { ignoreArmor: true });
        }
      }
    }

    const walkBob = moving ? Math.abs(Math.sin(performance.now() * 0.015)) * 0.12 : 0;
    const slashJump = h.swingAnim > 0 ? Math.sin((h.swingAnim / 0.25) * Math.PI) * 0.16 : 0;
    h.root.position.set(h.x, 0.02 + walkBob + slashJump, h.z);
    h.model.rotation.y = h.angle;
  }

  _resolveProjectileHit(p) {
    if (p.kind === 'bomb') {
      this.audio.playExplosion();
      const splash = p.opts.splash || 2.0;
      this._spawnShockwave(p.tx, 0.22, p.tz, splash, '#f97316', 0.45);
      this._spawnParticles(p.tx, 0.4, p.tz, '#fb923c', 12, 4.2, 0.11);
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - p.tx, e.z - p.tz) <= splash) {
          this._damageEnemy(e, p.damage, false, '#fb923c');
        }
      }
      return;
    }

    if (p.kind === 'frost') {
      const splash = p.opts.splash || 1.8;
      this._spawnShockwave(p.tx, 0.22, p.tz, splash, '#38bdf8', 0.38);
      this._spawnParticles(p.tx, 0.45, p.tz, '#bae6fd', 8, 2.8, 0.08);
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - p.tx, e.z - p.tz) <= splash) {
          this._damageEnemy(e, p.damage, true, '#7dd3fc');
          e.slowFactor = Math.min(e.slowFactor, p.opts.slowFactor || 0.5);
          e.slowTimer = Math.max(e.slowTimer, p.opts.slowDur || 2.2);
        }
      }
      return;
    }

    if (p.target && !p.target.dead) {
      this._damageEnemy(p.target, p.damage, !!p.opts.ignoreArmor, p.kind === 'magic' ? '#d8b4fe' : '#fef08a');
    }

    if (p.kind === 'arrow' && (p.opts.pierce || 1) > 1) {
      for (const e of this.enemies) {
        if (!e.dead && e !== p.target && Math.hypot(e.x - p.tx, e.z - p.tz) <= 1.2) {
          this._damageEnemy(e, Math.round(p.damage * 0.7), false, '#fef08a');
          break;
        }
      }
    }
  }

  dispose() {
    this.scene.remove(this.rangeGroup);
    if (this.hero) {
      this.scene.remove(this.hero.root);
      this.scene.remove(this.hero.wpRing);
    }
    this.towers.forEach((t) => this.scene.remove(t.root));
    this.enemies.forEach((e) => this.scene.remove(e.model));
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.vfx.forEach((v) => this.scene.remove(v.mesh));
    this.particles.forEach((pt) => this.scene.remove(pt.mesh));
  }
}
