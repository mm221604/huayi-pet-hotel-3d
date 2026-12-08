import { RACERS, KARTS } from './config.js';

function createNameplateSprite(THREE, text, dotColor) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 68;
  const ctx = c.getContext('2d');

  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 52, 26);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = dotColor;
  ctx.beginPath();
  ctx.arc(38, 34, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '800 28px "Nunito", "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 60, 35);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.62, 1);
  sprite.position.set(0, 2.38, 0);
  sprite.renderOrder = 10;
  return sprite;
}

export class KartManager {
  constructor(THREE, scene, track, assets, toon, itemMgr, audio, playerRacerId = 'shiba', playerKartId = 'classic', effects = null, onCallout = null) {
    this.THREE = THREE;
    this.scene = scene;
    this.track = track;
    this.assets = assets;
    this.toon = toon;
    this.itemMgr = itemMgr;
    this.audio = audio;
    this.effects = effects;
    this.onCallout = onCallout;
    this.karts = [];
    this.playerKart = null;

    this._spawnGrid(playerRacerId, playerKartId);
  }

  _emitCallout(text, color = '#fbbf24') {
    if (this.onCallout) this.onCallout(text, color);
  }

  _wrapWheels(kartBody) {
    const THREE = this.THREE;
    const wheels = [];
    const steerPivots = [];
    if (!kartBody) return { wheels, steerPivots };

    const targets = [];
    kartBody.traverse((ch) => {
      if (ch.name && ch.name.startsWith('Wheel')) {
        targets.push(ch);
      }
    });

    for (const w of targets) {
      const isFront = w.name.startsWith('WheelFL') || w.name.startsWith('WheelFR');
      if (isFront && w.parent) {
        const pivot = new THREE.Group();
        pivot.name = `${w.name}_Steer`;
        pivot.position.copy(w.position);
        w.parent.add(pivot);
        w.position.set(0, 0, 0);
        pivot.add(w);
        steerPivots.push(pivot);
      }
      wheels.push(w);
    }
    return { wheels, steerPivots };
  }

  _buildKartEntity(racerDef, kartDef, isPlayer, startIdx, latOffset) {
    const THREE = this.THREE;
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';

    const kartBody = this.assets ? this.assets.clone(kartDef.glbKey) : null;
    if (kartBody) {
      if (kartDef.id === 'classic') {
        kartBody.traverse((ch) => {
          if (ch.isMesh && ch.material && (ch.material.name || '').includes('BodyPaint')) {
            ch.material = ch.material.clone();
            ch.material.color.set(racerDef.kartColor);
          }
        });
      }
      root.add(kartBody);
    }
    const { wheels, steerPivots } = this._wrapWheels(kartBody);

    const driver = this.assets ? this.assets.clone(`driver_${racerDef.id}`) : null;
    if (driver) {
      driver.scale.setScalar(racerDef.scale);
      driver.rotation.y = Math.PI;
      const seatLift = kartDef.id === 'tub' ? 0.28 : kartDef.id === 'bone' ? 0.14 : 0;
      driver.position.set(0, racerDef.seatY + seatLift, kartDef.id === 'tub' ? -0.02 : -0.14);
      root.add(driver);
    }

    // 對手頭頂跑跑風銘牌
    let nameplate = null;
    if (!isPlayer) {
      nameplate = createNameplateSprite(THREE, racerDef.name, racerDef.dotColor);
      root.add(nameplate);
    }

    // 甩尾集氣火花球（藍火 -> 橘火）
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const sparkL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), sparkMat);
    const sparkR = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), sparkMat);
    sparkL.position.set(-0.92, 0.25, 1.05);
    sparkR.position.set(0.92, 0.25, 1.05);
    sparkL.visible = false;
    sparkR.visible = false;
    root.add(sparkL, sparkR);

    // 渦輪加速中央尾焰 + N2O 雙藍火焰噴射口
    const flameMat = new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.9 });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4, 8), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(0, 0.45, 1.65);
    flame.visible = false;
    root.add(flame);

    const n2oMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 });
    const n2oFlameL = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.65, 8), n2oMat);
    const n2oFlameR = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.65, 8), n2oMat);
    n2oFlameL.rotation.x = Math.PI / 2;
    n2oFlameR.rotation.x = Math.PI / 2;
    n2oFlameL.position.set(-0.34, 0.46, 1.72);
    n2oFlameR.position.set(0.34, 0.46, 1.72);
    n2oFlameL.visible = false;
    n2oFlameR.visible = false;
    root.add(n2oFlameL, n2oFlameR);

    // 無敵泡泡護盾球體
    const shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.58, 16, 12),
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    );
    shieldMesh.position.y = 0.85;
    shieldMesh.visible = false;
    root.add(shieldMesh);

    // 泡泡浴缸車專屬可愛泡泡粒子
    const bubbles = [];
    if (kartDef.bubbles) {
      const bMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.8 });
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 2) * 0.04, 8, 6), bMat);
        b.position.set((Math.random() - 0.5) * 1.1, 0.8 + Math.random() * 0.6, 0.9 + i * 0.25);
        root.add(b);
        bubbles.push({ mesh: b, phase: i * 1.1 });
      }
    }

    const s = this.track.samples[startIdx];
    const startPos = s.pos.clone().addScaledVector(s.right, latOffset);
    const startYaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    root.position.set(startPos.x, startPos.y, startPos.z);
    root.rotation.y = startYaw;
    root.rotation.x = s.slopePitch;
    this.scene.add(root);

    const kart = {
      racer: racerDef,
      kartDef,
      isPlayer,
      root,
      kartBody,
      driver,
      wheels,
      steerPivots,
      nameplate,
      sparkL,
      sparkR,
      sparkMat,
      flame,
      n2oFlameL,
      n2oFlameR,
      shieldMesh,
      bubbles,
      x: startPos.x,
      y: startPos.y,
      groundY: startPos.y,
      slopePitch: s.slopePitch,
      vy: 0,
      z: startPos.z,
      yaw: startYaw,
      visualTiltY: 0,
      visualSpinY: 0,
      steerAngle: 0,
      speed: 0,
      vx: 0,
      vz: 0,
      obstacleGrace: 0,
      coins: 0,
      boostTimer: 0,
      nitroTimer: 0,
      nitroCharge: 0,
      nitroCards: isPlayer ? 1 : 0,
      shieldTimer: 0,
      spinTimer: 0,
      heldItem: null,
      itemRollTimer: 0,
      itemTickAccum: 0,
      aiItemCooldown: 0,
      drifting: false,
      driftDir: 0,
      driftTime: 0,
      driftTier: 0,
      skidAccum: 0,
      smokeAccum: 0,
      trackIdx: startIdx,
      progress: s.t,
      prevProgress: s.t,
      checkpointMask: 0,
      lap: 1,
      rank: 1,
      finished: false,
      finishTime: 0,
      aiOffset: Math.max(-(this.track.trackDef.roadWidth * 0.24), Math.min(this.track.trackDef.roadWidth * 0.24, latOffset)),
      aiStuckTimer: 0,
      aiLastIdx: startIdx,
      aiSkill: 0.94 + Math.random() * 0.08
    };
    this.karts.push(kart);
    if (isPlayer) this.playerKart = kart;
    return kart;
  }

  _spawnGrid(playerRacerId, playerKartId) {
    const n = this.track.samples.length;
    const pRacer = RACERS.find((r) => r.id === playerRacerId) || RACERS[0];
    const pKart = KARTS.find((k) => k.id === playerKartId) || KARTS[0];
    const aiRacers = RACERS.filter((r) => r.id !== pRacer.id);

    const slots = [
      { racer: aiRacers[0], kart: KARTS[0], isPlayer: false, idx: (n - 5) % n, lat: -4.2 },
      { racer: aiRacers[1], kart: KARTS[1], isPlayer: false, idx: (n - 10) % n, lat: 4.2 },
      { racer: aiRacers[2], kart: KARTS[2], isPlayer: false, idx: (n - 15) % n, lat: -4.2 },
      { racer: pRacer, kart: pKart, isPlayer: true, idx: (n - 20) % n, lat: 4.2 }
    ];
    for (const sl of slots) {
      this._buildKartEntity(sl.racer, sl.kart, sl.isPlayer, sl.idx, sl.lat);
    }
  }

  resetPlayerToTrack() {
    const k = this.playerKart;
    if (!k) return;
    const proj = this.track.projectToTrack(k.x, k.z, k.trackIdx);
    k.x = proj.center.x;
    k.z = proj.center.z;
    k.y = proj.groundY;
    k.groundY = proj.groundY;
    k.slopePitch = proj.slopePitch;
    k.vy = 0;
    k.vx = 0;
    k.vz = 0;
    k.speed = 0;
    k.obstacleGrace = 0;
    k.spinTimer = 0;
    k.visualSpinY = 0;
    k.yaw = Math.atan2(-proj.tangent.x, -proj.tangent.z);
  }

  triggerPlayerItem(onToast) {
    if (!this.playerKart || !this.itemMgr) return false;
    if (!this.playerKart.heldItem || this.playerKart.spinTimer > 0) return false;
    return this.itemMgr.useItem(this.playerKart, this.karts, onToast);
  }

  triggerPlayerNitro() {
    const k = this.playerKart;
    if (!k || k.finished || k.spinTimer > 0) return false;
    if (k.nitroCards <= 0) return false;
    k.nitroCards -= 1;
    k.nitroTimer = 2.6;
    k.boostTimer = Math.max(k.boostTimer, 2.6);
    k.speed = Math.max(k.speed, k.racer.maxSpeed * 1.48);
    if (this.audio) this.audio.playNitroBoost();
    this._emitCallout('⚡ N2O BOOSTER!', '#38bdf8');
    return true;
  }

  update(dt, raceActive, raceTime, input, onToast) {
    const tNow = performance.now() * 0.004;

    for (const k of this.karts) {
      if (k.bubbles.length) {
        for (const b of k.bubbles) {
          b.phase += dt * 3.2;
          const p = b.phase % 1.4;
          b.mesh.position.y = 0.75 + p * 1.1;
          b.mesh.position.z = 0.8 + p * 1.4;
          b.mesh.scale.setScalar(0.8 + Math.sin(p * 3) * 0.35);
        }
      }

      if (k.shieldTimer > 0) {
        k.shieldTimer = Math.max(0, k.shieldTimer - dt);
        k.shieldMesh.visible = true;
        k.shieldMesh.scale.setScalar(1 + Math.sin(tNow * 6) * 0.05);
      } else {
        k.shieldMesh.visible = false;
      }

      if (!raceActive) {
        k.root.position.set(k.x, k.y, k.z);
        k.root.rotation.y = k.yaw;
        k.root.rotation.x = k.slopePitch;
        continue;
      }

      if (k.nitroTimer > 0) {
        k.nitroTimer = Math.max(0, k.nitroTimer - dt);
        k.n2oFlameL.visible = true;
        k.n2oFlameR.visible = true;
        const nScale = 0.9 + Math.random() * 0.38;
        k.n2oFlameL.scale.setScalar(nScale);
        k.n2oFlameR.scale.setScalar(nScale);
      } else {
        k.n2oFlameL.visible = false;
        k.n2oFlameR.visible = false;
      }

      if (k.boostTimer > 0) {
        k.boostTimer = Math.max(0, k.boostTimer - dt);
        k.flame.visible = true;
        k.flame.scale.setScalar(0.85 + Math.random() * 0.35);
      } else {
        k.flame.visible = false;
      }

      if (k.itemRollTimer > 0) {
        k.itemRollTimer -= dt;
        if (k.isPlayer && this.audio) {
          k.itemTickAccum += dt;
          if (k.itemTickAccum >= 0.14) {
            k.itemTickAccum = 0;
            this.audio.playItemTick();
          }
        }
        if (k.itemRollTimer <= 0) {
          k.itemRollTimer = 0;
          k.heldItem = this.itemMgr ? this.itemMgr.rollItemForRank(k.rank) : null;
          if (k.isPlayer && this.audio) this.audio.playItemReady();
          if (!k.isPlayer) k.aiItemCooldown = 1.4 + Math.random() * 1.8;
        }
      }

      if (!k.isPlayer && k.heldItem && !k.finished) {
        k.aiItemCooldown -= dt;
        if (k.aiItemCooldown <= 0 && this.itemMgr) {
          this.itemMgr.useItem(k, this.karts, onToast);
        }
      }

      if (k.spinTimer > 0) {
        k.spinTimer = Math.max(0, k.spinTimer - dt);
        k.visualSpinY += dt * 13;
        k.speed *= Math.pow(0.25, dt);
        k.drifting = false;
        k.sparkL.visible = k.sparkR.visible = false;
        k.x += -Math.sin(k.yaw) * k.speed * dt;
        k.z += -Math.cos(k.yaw) * k.speed * dt;
      } else {
        k.visualSpinY = 0;
        if (k.isPlayer && !k.finished) {
          this._stepPlayer(k, dt, input);
        } else {
          this._stepAI(k, dt);
        }
      }

      this._stepWorldAndProgress(k, dt, raceTime, tNow);
    }

    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 2.15) {
          const push = (2.15 - d) * 0.5;
          a.x -= (dx / d) * push;
          a.z -= (dz / d) * push;
          b.x += (dx / d) * push;
          b.z += (dz / d) * push;
        }
      }
    }

    const sorted = [...this.karts].sort((a, b) => this._scoreKart(b) - this._scoreKart(a));
    sorted.forEach((k, idx) => {
      k.rank = idx + 1;
    });
  }

  _scoreKart(k) {
    if (k.finished) return 10000 - k.finishTime;
    const preStartOffset = k.lap === 1 && k.checkpointMask === 0 && k.progress > 0.8 ? -1 : 0;
    return k.lap + preStartOffset + k.progress;
  }

  _stepPlayer(k, dt, input) {
    const proj = this.track.projectToTrack(k.x, k.z, k.trackIdx);
    const coinMult = 1 + Math.min(10, k.coins) * 0.015;
    const offRoadMult = proj.onRoad || k.boostTimer > 0 ? 1.0 : 0.72;
    const boostMult = k.nitroTimer > 0 ? 1.50 : k.boostTimer > 0 ? 1.40 : 1.0;
    const topSpeed = k.racer.maxSpeed * k.kartDef.speedBonus * coinMult * offRoadMult * boostMult;

    const throttle = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);

    if (throttle > 0 || k.boostTimer > 0) {
      const accel = k.racer.accel * (k.boostTimer > 0 ? 1.95 : 1.0);
      k.speed += accel * dt;
    } else if (throttle < 0) {
      k.speed -= (k.speed > 1 ? 36 : 18) * dt;
    } else {
      k.speed *= Math.pow(0.35, dt);
    }
    k.speed = Math.max(-14, Math.min(topSpeed, k.speed));

    if (input.drift && k.speed > 10) {
      if (!k.drifting && steer !== 0) {
        k.drifting = true;
        k.driftDir = steer;
        k.driftTime = 0;
        k.driftTier = 0;
        if (k.y <= proj.groundY + 0.08) k.vy = 4.2;
      }
      if (k.drifting) {
        k.driftTime += dt * k.kartDef.driftChargeBonus;
        const turnBoost = k.driftDir * 0.58 + steer * 0.44;
        k.yaw += turnBoost * k.racer.turnRate * 0.72 * dt;

        // 集 N2O 氣槽（最多存 2 張加速卡）
        if (k.nitroCards < 2) {
          k.nitroCharge += dt * 0.55 * k.kartDef.driftChargeBonus;
          if (k.nitroCharge >= 1) {
            k.nitroCharge -= 1;
            k.nitroCards = Math.min(2, k.nitroCards + 1);
            if (k.nitroCards >= 2) k.nitroCharge = 0;
            if (this.audio) this.audio.playNitroReady();
            this._emitCallout('⚡ N2O READY! [Q / Z]', '#38bdf8');
          }
        } else {
          k.nitroCharge = 0;
        }

        if (k.driftTime >= 1.35) {
          k.driftTier = 2;
          k.sparkMat.color.set('#f97316');
          k.sparkL.visible = k.sparkR.visible = true;
        } else if (k.driftTime >= 0.55) {
          k.driftTier = 1;
          k.sparkMat.color.set('#38bdf8');
          k.sparkL.visible = k.sparkR.visible = true;
        } else {
          k.sparkL.visible = k.sparkR.visible = false;
        }
      } else {
        k.yaw += steer * k.racer.turnRate * Math.min(1, Math.abs(k.speed) / 8) * dt;
      }
    } else {
      if (k.drifting) {
        if (k.driftTier === 2) {
          k.boostTimer = Math.max(k.boostTimer, 1.6 * k.racer.driftBoostBonus);
          k.speed = Math.max(k.speed, k.racer.maxSpeed * 1.38);
          if (this.audio) this.audio.playBoost();
          this._emitCallout('🔥 SUPER DRIFT!', '#f97316');
        } else if (k.driftTier === 1) {
          k.boostTimer = Math.max(k.boostTimer, 1.0 * k.racer.driftBoostBonus);
          k.speed = Math.max(k.speed, k.racer.maxSpeed * 1.24);
          if (this.audio) this.audio.playBoost();
          this._emitCallout('💨 DRIFT BOOST!', '#fbbf24');
        }
      }
      k.drifting = false;
      k.driftDir = 0;
      k.driftTime = 0;
      k.driftTier = 0;
      k.sparkL.visible = k.sparkR.visible = false;

      const speedFac = Math.min(1, Math.abs(k.speed) / 7);
      const dirSign = k.speed >= -0.2 ? 1 : -1;
      k.yaw += steer * k.racer.turnRate * speedFac * dirSign * dt;
    }

    const targetSteer = k.drifting ? k.driftDir * 0.32 + steer * 0.14 : steer * 0.36;
    k.steerAngle += (targetSteer - k.steerAngle) * Math.min(1, 12 * dt);

    const targetTilt = k.drifting ? k.driftDir * 0.28 : steer * 0.08;
    k.visualTiltY += (targetTilt - k.visualTiltY) * Math.min(1, 10 * dt);
    if (k.driver) {
      k.driver.rotation.z = -steer * 0.14;
      k.driver.rotation.x = k.boostTimer > 0 ? -0.18 : 0;
    }

    const grip = this.track.trackDef.grip ?? 1.0;
    const baseVx = -Math.sin(k.yaw) * k.speed;
    const baseVz = -Math.cos(k.yaw) * k.speed;
    const slide = k.drifting ? k.speed * 0.22 * k.driftDir : 0;
    const desVx = baseVx + Math.cos(k.yaw) * slide;
    const desVz = baseVz - Math.sin(k.yaw) * slide;
    if (grip < 0.99) {
      const blend = Math.min(1, grip * 7.2 * dt);
      k.vx += (desVx - k.vx) * blend;
      k.vz += (desVz - k.vz) * blend;
    } else {
      k.vx = desVx;
      k.vz = desVz;
    }
    k.x += k.vx * dt;
    k.z += k.vz * dt;
  }

  _stepAI(k, dt) {
    const samples = this.track.samples;
    const n = samples.length;
    const halfW = this.track.trackDef.roadWidth * 0.5;
    const lookIdx = (k.trackIdx + 7) % n;
    const targetS = samples[lookIdx];

    let targetOffset = k.aiOffset;
    if (this.track.obstacles && this.track.obstacles.length) {
      const dodgeLat = Math.min(4.2, halfW * 0.45);
      for (const ob of this.track.obstacles) {
        const dx = ob.x - k.x;
        const dz = ob.z - k.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < 900) {
          const curS = samples[k.trackIdx];
          const forwardDot = dx * curS.tangent.x + dz * curS.tangent.z;
          if (forwardDot > -1 && Math.abs(ob.lat - targetOffset) < 3.6) {
            targetOffset = ob.lat > 0 ? -dodgeLat : dodgeLat;
            break;
          }
        }
      }
    }

    const tx = targetS.pos.x + targetS.right.x * targetOffset;
    const tz = targetS.pos.z + targetS.right.z * targetOffset;

    const desiredYaw = Math.atan2(-(tx - k.x), -(tz - k.z));
    let diff = desiredYaw - k.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    k.yaw += Math.max(-4.8 * dt, Math.min(4.8 * dt, diff * 6.5 * dt));

    k.steerAngle += (Math.max(-0.34, Math.min(0.34, diff * 0.7)) - k.steerAngle) * Math.min(1, 10 * dt);
    if (k.driver) {
      k.driver.rotation.x = k.boostTimer > 0 ? -0.16 : 0;
    }

    let rubber = 1.0;
    if (this.playerKart && !this.playerKart.finished) {
      const gap = this._scoreKart(k) - this._scoreKart(this.playerKart);
      if (gap > 0.18) rubber = 0.88;
      else if (gap < -0.18) rubber = 1.12;
    }
    const turnSharpness = 1 - Math.max(0, samples[k.trackIdx].tangent.dot(samples[(k.trackIdx + 12) % n].tangent));
    const cornerMult = Math.max(0.52, 1 - Math.abs(diff) * 0.42 - turnSharpness * 0.46);
    const boostMult = k.boostTimer > 0 ? 1.30 : 1.0;
    const aiMult = this.track.trackDef.aiSpeedMult || 1.0;
    const targetSpeed = k.racer.maxSpeed * k.aiSkill * aiMult * rubber * boostMult * cornerMult;
    k.speed += (targetSpeed - k.speed) * Math.min(1, 3.8 * dt);

    k.x += -Math.sin(k.yaw) * k.speed * dt;
    k.z += -Math.cos(k.yaw) * k.speed * dt;

    if (k.trackIdx === k.aiLastIdx || k.speed < 8) {
      k.aiStuckTimer += dt;
      if (k.aiStuckTimer > 1.4) {
        k.aiStuckTimer = 0;
        const curS = samples[k.trackIdx];
        k.x += (curS.pos.x - k.x) * 0.4;
        k.z += (curS.pos.z - k.z) * 0.4;
        const trackYaw = Math.atan2(-curS.tangent.x, -curS.tangent.z);
        let yDiff = trackYaw - k.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        k.yaw += yDiff * 0.65;
        k.speed = Math.max(k.speed, 18);
      }
    } else {
      k.aiStuckTimer = 0;
      k.aiLastIdx = k.trackIdx;
    }
  }

  _stepWorldAndProgress(k, dt, raceTime, tNow) {
    k.obstacleGrace = Math.max(0, k.obstacleGrace - dt);
    const proj = this.track.projectToTrack(k.x, k.z, k.trackIdx);
    k.trackIdx = proj.idx;
    k.groundY = proj.groundY;
    k.slopePitch += (proj.slopePitch - k.slopePitch) * Math.min(1, 10 * dt);

    if (Math.abs(proj.signedOffset) > proj.maxBound) {
      const bound = k.isPlayer ? proj.maxBound : proj.maxBound * 0.90;
      const clamped = Math.sign(proj.signedOffset) * bound;
      k.x = proj.center.x + proj.right.x * clamped;
      k.z = proj.center.z + proj.right.z * clamped;
      k.speed *= 0.82;
      if (!k.isPlayer) {
        const trackYaw = Math.atan2(-proj.tangent.x, -proj.tangent.z);
        let yDiff = trackYaw - k.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        k.yaw += yDiff * 0.35;
      }
    }

    for (const pad of this.track.boostPads) {
      if (Math.hypot(k.x - pad.x, k.z - pad.z) < pad.radius) {
        if (k.isPlayer && k.boostTimer <= 0.1) {
          if (this.audio) this.audio.playBoost();
          this._emitCallout('🌈 TURBO PAD!', '#ec4899');
        }
        k.boostTimer = Math.max(k.boostTimer, 1.25);
        k.speed = Math.max(k.speed, k.racer.maxSpeed * 1.34);
      }
    }

    for (const rp of this.track.ramps) {
      if (Math.hypot(k.x - rp.x, k.z - rp.z) < rp.radius && k.y <= k.groundY + 0.45 && k.speed > 15) {
        k.vy = 11.2;
        k.boostTimer = Math.max(k.boostTimer, 0.9);
        if (k.isPlayer) {
          if (this.audio) this.audio.playBoost();
          this._emitCallout('🚀 AIR JUMP!', '#fbbf24');
        }
      }
    }

    if (this.track.obstacles && k.obstacleGrace <= 0) {
      for (const ob of this.track.obstacles) {
        const dx = k.x - ob.x;
        const dz = k.z - ob.z;
        const d = Math.hypot(dx, dz);
        if (d < ob.radius) {
          k.obstacleGrace = 0.95;
          const nx = d > 0.01 ? dx / d : 1;
          const nz = d > 0.01 ? dz / d : 0;
          k.x = ob.x + nx * (ob.radius + 0.5);
          k.z = ob.z + nz * (ob.radius + 0.5);
          if (k.shieldTimer > 0) {
            k.shieldTimer = 0;
            if (k.isPlayer) {
              if (this.audio) this.audio.playShieldBlock();
              this._emitCallout('🫧 護盾擋下路障！', '#38bdf8');
            }
          } else {
            k.speed *= 0.35;
            k.vx *= 0.35;
            k.vz *= 0.35;
            k.vy = 5.5;
            if (k.isPlayer) {
              k.spinTimer = 0.65;
              if (this.audio) this.audio.playSpinOut();
              this._emitCallout('💥 撞到障礙物！', '#f43f5e');
            }
          }
          break;
        }
      }
    }

    for (const c of this.track.coins) {
      if (c.active && Math.hypot(k.x - c.x, k.z - c.z) < 2.2) {
        c.active = false;
        c.timer = 6;
        c.mesh.visible = false;
        k.coins += 1;
        if (k.isPlayer && this.audio) this.audio.playCoin();
      }
    }

    for (const b of this.track.itemBoxes) {
      if (b.active && Math.hypot(k.x - b.x, k.z - b.z) < 2.4) {
        b.active = false;
        b.timer = 5;
        b.mesh.visible = false;
        if (!k.heldItem && k.itemRollTimer <= 0) {
          k.itemRollTimer = 1.05;
          k.itemTickAccum = 0;
        }
      }
    }

    if (k.y > k.groundY + 0.08 || k.vy > 0.1) {
      k.vy -= 24 * dt;
      k.y += k.vy * dt;
      if (k.y <= k.groundY) {
        k.y = k.groundY;
        k.vy = 0;
      }
    } else {
      k.y = k.groundY;
      k.vy = 0;
    }

    // 4 輪獨立旋轉＋前輪轉向
    const spinDelta = (k.speed / 0.34) * dt;
    for (const w of k.wheels) {
      w.rotation.x -= spinDelta;
    }
    for (const sp of k.steerPivots) {
      sp.rotation.y = k.steerAngle;
    }

    // 甩尾輪胎痕、白煙火花與 N2O 殘影煙霧
    if (this.effects && k.y <= k.groundY + 0.16) {
      const totalYaw = k.yaw + k.visualTiltY;
      const cosY = Math.cos(totalYaw);
      const sinY = Math.sin(totalYaw);
      // 後輪位置在本地 (±0.92, +0.88)
      const rearDist = 0.88;
      const rearHalf = 0.90;
      const rxBase = k.x + sinY * rearDist;
      const rzBase = k.z + cosY * rearDist;
      const lx = rxBase - cosY * rearHalf;
      const lz = rzBase + sinY * rearHalf;
      const rx = rxBase + cosY * rearHalf;
      const rz = rzBase - sinY * rearHalf;

      if (k.drifting) {
        k.skidAccum += dt;
        k.smokeAccum += dt;
        if (k.skidAccum >= 0.035) {
          k.skidAccum = 0;
          const skidColor = k.driftTier >= 2 ? 0xf97316 : k.driftTier >= 1 ? 0x38bdf8 : 0x1b1e26;
          this.effects.addSkidmark(lx, k.groundY, lz, totalYaw, k.slopePitch, skidColor, 0.56);
          this.effects.addSkidmark(rx, k.groundY, rz, totalYaw, k.slopePitch, skidColor, 0.56);
        }
        if (k.smokeAccum >= 0.055) {
          k.smokeAccum = 0;
          const smokeCol = k.driftTier >= 2 ? 0xfdba74 : k.driftTier >= 1 ? 0xbae6fd : 0xf4f7fb;
          this.effects.spawnSmoke(lx, k.groundY + 0.22, lz, (Math.random() - 0.5) * 1.4, 1.5, (Math.random() - 0.5) * 1.4, smokeCol, 0.55, 0.42);
          this.effects.spawnSmoke(rx, k.groundY + 0.22, rz, (Math.random() - 0.5) * 1.4, 1.5, (Math.random() - 0.5) * 1.4, smokeCol, 0.55, 0.42);
        }
      } else if (k.nitroTimer > 0) {
        k.smokeAccum += dt;
        if (k.smokeAccum >= 0.045) {
          k.smokeAccum = 0;
          this.effects.spawnSmoke(rxBase, k.y + 0.45, rzBase, sinY * 2.2, 1.0, cosY * 2.2, 0x38bdf8, 0.52, 0.34, 0.62);
        }
      }
    }

    k.prevProgress = k.progress;
    k.progress = proj.progress;
    if (k.progress > 0.18 && k.progress < 0.45) k.checkpointMask |= 1;
    else if (k.progress >= 0.45 && k.progress < 0.72) k.checkpointMask |= 2;
    else if (k.progress >= 0.72 && k.progress < 0.93) k.checkpointMask |= 4;

    if (k.prevProgress > 0.85 && k.progress < 0.15 && k.checkpointMask === 7 && !k.finished) {
      k.checkpointMask = 0;
      if (k.lap >= this.track.trackDef.totalLaps) {
        k.finished = true;
        k.finishTime = raceTime;
      } else {
        k.lap += 1;
      }
    }

    const bob = k.y <= k.groundY + 0.05 && Math.abs(k.speed) > 4 ? Math.sin(tNow * 6 + k.x) * 0.02 : 0;
    k.root.position.set(k.x, k.y + bob, k.z);
    k.root.rotation.y = k.yaw + k.visualTiltY + k.visualSpinY;
    k.root.rotation.x = k.slopePitch;
  }

  dispose() {
    for (const k of this.karts) {
      this.scene.remove(k.root);
    }
    this.karts = [];
  }
}
