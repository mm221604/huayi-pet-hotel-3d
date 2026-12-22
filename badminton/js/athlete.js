import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { COURT } from './config.js';

function matchBone(name, candidates) {
  if (!name) return false;
  const clean = name.replace(/^mixamorig:?/i, '').toLowerCase();
  return candidates.some((c) => clean === c.toLowerCase());
}

export function buildRealisticAthlete(THREE, athleteDef, racketModel, humanModels = {}) {
  const src = athleteDef.gender === 'female' ? humanModels.female : humanModels.male;
  if (!src) {
    const dummy = new THREE.Group();
    return {
      root: dummy,
      inner: dummy,
      bones: {},
      setRacket: () => {},
      aimBone: () => {},
      resetBone: () => {}
    };
  }

  const root = new THREE.Group();
  const inner = SkeletonUtils.clone(src);
  root.add(inner);

  // 標準化高度：男選手 ~1.76m、女選手 ~1.67m，腳底嚴格落地 y = 0
  inner.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(inner);
  const rawH = Math.max(0.1, rawBox.max.y - rawBox.min.y);
  const targetH = athleteDef.gender === 'female' ? 1.67 : 1.76;
  const normScale = targetH / rawH;
  inner.scale.multiplyScalar(normScale);
  inner.rotation.y = Math.PI; // 模型預設面向 +Z，轉 180° 面向網子 (-Z)
  inner.updateMatrixWorld(true);
  const alignedBox = new THREE.Box3().setFromObject(inner);
  inner.position.y -= alignedBox.min.y;
  inner.updateMatrixWorld(true);

  // 換色材質（保留寫實皮膚／眼睛／頭髮貼圖，僅對 ReadyPlayerMe 球衣上色以區分兩位男選手）
  inner.traverse((ch) => {
    if (ch.isSkinnedMesh || ch.isMesh) {
      ch.castShadow = true;
      ch.receiveShadow = true;
      ch.frustumCulled = false;
      if (athleteDef.gender === 'male' && ch.material) {
        const tint = (m) => {
          const nm = m.clone();
          const mn = nm.name || '';
          if (mn.includes('Outfit_Top')) {
            nm.color.set(athleteDef.shirtColor);
          } else if (mn.includes('Outfit_Bottom')) {
            nm.color.set(athleteDef.shortColor);
          } else if (mn.includes('Outfit_Footwear')) {
            nm.color.set(athleteDef.shoeColor);
          }
          return nm;
        };
        ch.material = Array.isArray(ch.material) ? ch.material.map(tint) : tint(ch.material);
      }
    }
  });

  // 收集標準人體骨骼並記錄初始休息姿態
  const bones = {};
  const restData = {};
  const boneSpecs = {
    hips: ['Hips'],
    spine: ['Spine'],
    spine1: ['Spine1'],
    spine2: ['Spine2'],
    head: ['Head'],
    leftArm: ['LeftArm'],
    leftForeArm: ['LeftForeArm'],
    rightArm: ['RightArm'],
    rightForeArm: ['RightForeArm'],
    rightHand: ['RightHand'],
    leftUpLeg: ['LeftUpLeg'],
    leftLeg: ['LeftLeg'],
    rightUpLeg: ['RightUpLeg'],
    rightLeg: ['RightLeg']
  };

  inner.traverse((obj) => {
    if (!obj.isBone && obj.type !== 'Bone') return;
    for (const [key, names] of Object.entries(boneSpecs)) {
      if (!bones[key] && matchBone(obj.name, names)) {
        bones[key] = obj;
      }
    }
  });

  // 在人物自身區域空間（面對 -Z，頭頂 +Y）記錄每根骨頭 Rest 方向
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const unitY = new THREE.Vector3(0, 1, 0);

  for (const [key, b] of Object.entries(bones)) {
    tmpMat.multiplyMatrices(rootInv, b.matrixWorld);
    tmpMat.decompose(tmpPos, tmpQuat, tmpScale);
    const restDir = unitY.clone().applyQuaternion(tmpQuat).normalize();
    restData[key] = {
      localQuat: b.quaternion.clone(),
      localPos: b.position.clone(),
      charWorldQuat: tmpQuat.clone(),
      restDir
    };
  }

  // 在右手掌掛上真實 Blender 羽球拍（自動抵銷骨架縮放比例維持真拍尺寸）
  let currentRacket = null;
  const handBone = bones.rightHand || bones.rightForeArm || root;
  const handWorldScale = new THREE.Vector3();
  handBone.getWorldScale(handWorldScale);
  const compScale = 1.05 / Math.max(0.001, handWorldScale.y);

  const setRacket = (model) => {
    if (currentRacket) handBone.remove(currentRacket);
    if (model) {
      currentRacket = model.clone(true);
      currentRacket.scale.setScalar(compScale);
      currentRacket.position.set(0, 0.05 * compScale, 0);
      currentRacket.rotation.set(0, 0, 0);
      currentRacket.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.frustumCulled = false;
        }
      });
      handBone.add(currentRacket);
    }
  };
  setRacket(racketModel);

  const _pWorldQ = new THREE.Quaternion();
  const _targetWorldQ = new THREE.Quaternion();
  const _deltaQ = new THREE.Quaternion();
  const _dirVec = new THREE.Vector3();

  // 用人物區域方向直接瞄準任何一根骨頭，完全相容 T-Pose 與 A-Pose
  const aimBone = (key, dx, dy, dz, twistRad = 0) => {
    const b = bones[key];
    const rd = restData[key];
    if (!b || !rd || !b.parent) return;

    root.updateMatrixWorld(true);
    tmpMat.multiplyMatrices(new THREE.Matrix4().copy(root.matrixWorld).invert(), b.parent.matrixWorld);
    tmpMat.decompose(tmpPos, _pWorldQ, tmpScale);

    _dirVec.set(dx, dy, dz).normalize();
    _deltaQ.setFromUnitVectors(rd.restDir, _dirVec);
    _targetWorldQ.copy(_deltaQ).multiply(rd.charWorldQuat);

    if (Math.abs(twistRad) > 0.001) {
      const twistQ = new THREE.Quaternion().setFromAxisAngle(_dirVec, twistRad);
      _targetWorldQ.premultiply(twistQ);
    }

    b.quaternion.copy(_pWorldQ).invert().multiply(_targetWorldQ);
  };

  const resetBone = (key) => {
    const b = bones[key];
    const rd = restData[key];
    if (b && rd) b.quaternion.copy(rd.localQuat);
  };

  return {
    root,
    inner,
    bones,
    restData,
    setRacket,
    aimBone,
    resetBone
  };
}

export class MatchActorController {
  constructor(THREE, scene, playerDef, aiDef, racketModel, difficultyDef, humanModels = {}) {
    this.THREE = THREE;
    this.scene = scene;
    this.playerDef = playerDef;
    this.aiDef = aiDef;
    this.difficulty = difficultyDef;

    this.playerRig = buildRealisticAthlete(THREE, playerDef, racketModel, humanModels);
    this.aiRig = buildRealisticAthlete(THREE, aiDef, racketModel, humanModels);
    this.aiRig.root.rotation.y = Math.PI;
    this.scene.add(this.playerRig.root, this.aiRig.root);

    // 地面雙環雷射瞄準準星
    this.aimGroup = new THREE.Group();
    this.aimOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.28, 32),
      new THREE.MeshBasicMaterial({
        color: '#34d399',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.aimOuter.rotation.x = -Math.PI / 2;
    this.aimInner = new THREE.Mesh(
      new THREE.CircleGeometry(0.06, 20),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.aimInner.rotation.x = -Math.PI / 2;
    this.aimInner.position.y = 0.001;
    this.aimGroup.add(this.aimOuter, this.aimInner);
    this.aimGroup.position.set(0, 0.016, -4.2);
    this.scene.add(this.aimGroup);

    this.player = {
      x: 0,
      y: 0,
      z: 4.3,
      vx: 0,
      vz: 0,
      vy: 0,
      swingTimer: 0,
      swingDur: 0.32,
      swingType: 'clear',
      smashCharge: 100,
      queuedShot: null,
      queuedTimer: 0,
      squeakCooldown: 0,
      jumpCooldown: 0
    };

    this.ai = {
      x: 0,
      y: 0,
      z: -4.4,
      vx: 0,
      vz: 0,
      vy: 0,
      swingTimer: 0,
      swingDur: 0.32,
      swingType: 'clear',
      reactionLeft: 0,
      hitDoneForFlight: false,
      jumpCooldown: 0
    };

    this.aimPoint = new THREE.Vector3(0, 0, -4.2);
  }

  setPlayerRacket(racketModel) {
    this.playerRig.setRacket(racketModel);
  }

  setDifficulty(diffDef) {
    this.difficulty = diffDef;
  }

  resetPositions(serverSide, rightBox = true) {
    const sx = rightBox ? 1.25 : -1.25;
    this.player.x = serverSide === 'player' ? sx : 0;
    this.player.z = serverSide === 'player' ? 3.5 : 4.2;
    this.player.y = 0;
    this.player.vy = 0;
    this.player.vx = 0;
    this.player.vz = 0;
    this.player.swingTimer = 0;
    this.player.queuedShot = null;
    this.player.jumpCooldown = 0;

    this.ai.x = serverSide === 'ai' ? -sx : 0;
    this.ai.z = serverSide === 'ai' ? -3.5 : -4.2;
    this.ai.y = 0;
    this.ai.vy = 0;
    this.ai.vx = 0;
    this.ai.vz = 0;
    this.ai.swingTimer = 0;
    this.ai.hitDoneForFlight = false;
    this.ai.jumpCooldown = 0;
  }

  setAimPoint(x, z) {
    const cx = Math.max(-COURT.HALF_SINGLES_W - 0.15, Math.min(COURT.HALF_SINGLES_W + 0.15, x));
    const cz = Math.max(-COURT.HALF_L - 0.1, Math.min(-0.65, z));
    this.aimPoint.set(cx, 0, cz);
    this.aimGroup.position.set(cx, 0.016, cz);
  }

  computeSmartAim(input, shotType = 'clear') {
    let tx;
    if (input && input.left && !input.right) {
      tx = -(COURT.HALF_SINGLES_W - 0.52);
    } else if (input && input.right && !input.left) {
      tx = COURT.HALF_SINGLES_W - 0.52;
    } else if (shotType === 'serve') {
      tx = this.player.x >= 0 ? -1.45 : 1.45;
    } else if (this.ai.x > 0.25) {
      tx = -Math.min(2.05, 1.45 + Math.abs(this.ai.x) * 0.25);
    } else if (this.ai.x < -0.25) {
      tx = Math.min(2.05, 1.45 + Math.abs(this.ai.x) * 0.25);
    } else {
      tx = this.player.x >= 0 ? -1.65 : 1.65;
    }

    let tz;
    if (shotType === 'serve') {
      tz = -4.2;
    } else if (shotType === 'drop') {
      tz = input?.up ? -1.15 : input?.down ? -1.95 : -1.45;
    } else if (shotType === 'smash') {
      tz = this.ai.z > -3.2 ? -5.1 : -3.9;
    } else {
      tz = input?.up ? -4.3 : input?.down ? -6.0 : -5.45;
    }

    return {
      x: Math.max(-COURT.HALF_SINGLES_W + 0.32, Math.min(COURT.HALF_SINGLES_W - 0.32, tx)),
      z: Math.max(-COURT.HALF_L + 0.45, Math.min(-0.9, tz))
    };
  }

  queuePlayerShot(type) {
    const p = this.player;
    const isGrounded = p.y <= 0.001 && Math.abs(p.vy) < 0.01;
    let resolved = type;
    let fallback = false;
    if (type === 'smash') {
      if (p.smashCharge < 35) {
        resolved = 'clear';
        fallback = true;
      } else if (isGrounded && p.jumpCooldown <= 0) {
        p.vy = 4.65;
        p.y = 0.001;
        p.smashCharge = Math.max(0, p.smashCharge - 12);
      } else if (isGrounded) {
        resolved = 'clear';
      }
      // 已在空中 (!isGrounded) 絕不再疊加 vy，僅維持空中揮拍重殺判定
    }
    p.queuedShot = resolved;
    p.queuedTimer = 0.36;
    p.swingType = resolved;
    if (p.swingTimer <= 0.08) {
      p.swingTimer = p.swingDur;
    }
    return fallback ? 'fallback_clear' : resolved;
  }

  onShuttleLaunchedToAI() {
    this.ai.hitDoneForFlight = false;
    this.ai.reactionLeft = this.difficulty.reactionDelay;
  }

  update(dt, mode, input, shuttle, audio, racketDef, callbacks) {
    const p = this.player;
    p.jumpCooldown = Math.max(0, p.jumpCooldown - dt);
    const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const iz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(ix, iz);
    const canMove = mode === 'rally' || mode === 'point_pause';
    const spd = this.playerDef.moveSpeed;
    const airborne = p.y > 0.02;
    const accelRate = airborne ? 2.5 : 14;

    if (canMove && len > 0) {
      const tx = (ix / len) * spd;
      const tz = (iz / len) * spd;
      p.vx += (tx - p.vx) * Math.min(1, accelRate * dt);
      p.vz += (tz - p.vz) * Math.min(1, accelRate * dt);
      p.squeakCooldown -= dt;
      if (!airborne && p.squeakCooldown <= 0 && Math.hypot(p.vx, p.vz) > 5.2 && Math.random() < 0.35) {
        p.squeakCooldown = 0.55;
        if (audio) audio.playSqueak();
      }
    } else if (!airborne) {
      p.vx *= Math.pow(0.001, dt);
      p.vz *= Math.pow(0.001, dt);
    }

    p.x = Math.max(-3.35, Math.min(3.35, p.x + p.vx * dt));
    p.z = Math.max(0.45, Math.min(7.25, p.z + p.vz * dt));

    if (p.y > 0 || p.vy > 0) {
      p.vy -= 16.5 * dt;
      p.y = Math.min(0.85, p.y + p.vy * dt);
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.jumpCooldown = 0.30;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
    }

    const chargeRate = 14 * (racketDef ? racketDef.precisionBonus : 1);
    p.smashCharge = Math.min(100, p.smashCharge + chargeRate * dt);

    if (mode === 'rally' && shuttle.active && shuttle.lastHitter === 'ai' && p.queuedTimer > 0) {
      p.queuedTimer = Math.max(0, p.queuedTimer - dt);
      const distHoriz = Math.hypot(shuttle.pos.x - p.x, shuttle.pos.z - p.z);
      const reachable = shuttle.pos.z >= -0.25 && shuttle.pos.y <= 3.9 && distHoriz <= 2.75;
      if (reachable) {
        let shot = p.queuedShot;
        p.queuedShot = null;
        p.queuedTimer = 0;

        if (shot === 'smash') {
          if (shuttle.pos.y < 1.35) shot = 'drive';
          else p.smashCharge = Math.max(0, p.smashCharge - 33);
        }

        const smart = this.computeSmartAim(input, shot);
        const spread = (1 - Math.min(1, 0.72 * this.playerDef.controlBonus)) * 0.35;
        const tx = Math.max(
          -COURT.HALF_SINGLES_W + 0.25,
          Math.min(COURT.HALF_SINGLES_W - 0.25, smart.x + (Math.random() - 0.5) * spread)
        );
        let tz = smart.z + (Math.random() - 0.5) * spread;
        if (shot === 'drop') tz = Math.max(-2.5, Math.min(-0.9, tz));
        else if (shot === 'smash') tz = Math.max(-6.0, Math.min(-2.2, tz));
        else tz = Math.max(-COURT.HALF_L + 0.4, Math.min(-2.6, tz));

        const smMult = (racketDef ? racketDef.smashMult : 1) * this.playerDef.powerBonus;
        const kmh = shuttle.launchTo(tx, tz, 'player', shot, smMult);
        this.onShuttleLaunchedToAI();
        if (audio) audio.playHit(shot);
        if (callbacks && callbacks.onPlayerHit) callbacks.onPlayerHit(shot, kmh);
      }
    } else if (p.queuedTimer > 0) {
      p.queuedTimer = Math.max(0, p.queuedTimer - dt);
    }

    const ai = this.ai;
    ai.jumpCooldown = Math.max(0, ai.jumpCooldown - dt);
    if (mode === 'rally') {
      let targetX = 0;
      let targetZ = -4.2;
      if (shuttle.active && shuttle.lastHitter === 'player') {
        ai.reactionLeft = Math.max(0, ai.reactionLeft - dt);
        if (ai.reactionLeft <= 0) {
          targetX = Math.max(-3.1, Math.min(3.1, shuttle.predLand.x));
          targetZ = Math.max(-7.0, Math.min(-0.55, shuttle.predLand.z));
        }
      }
      const dx = targetX - ai.x;
      const dz = targetZ - ai.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.12) {
        const s = Math.min(this.difficulty.aiSpeed, d * 6);
        ai.vx = (dx / d) * s;
        ai.vz = (dz / d) * s;
      } else {
        ai.vx *= 0.8;
        ai.vz *= 0.8;
      }
      ai.x += ai.vx * dt;
      ai.z += ai.vz * dt;

      if (ai.y > 0 || ai.vy > 0) {
        ai.vy -= 16.5 * dt;
        ai.y = Math.min(0.85, ai.y + ai.vy * dt);
        if (ai.y <= 0) {
          ai.y = 0;
          ai.vy = 0;
          ai.jumpCooldown = 0.35;
        }
      }

      if (shuttle.active && shuttle.lastHitter === 'player' && !ai.hitDoneForFlight) {
        const distAi = Math.hypot(shuttle.pos.x - ai.x, shuttle.pos.z - ai.z);
        if (shuttle.pos.z <= 0.15 && shuttle.pos.y >= 0.48 && shuttle.pos.y <= 3.7 && distAi <= 1.95) {
          ai.hitDoneForFlight = true;
          let aiShot = 'clear';
          if (shuttle.pos.y > 1.9 && shuttle.pos.z > -4.8 && ai.y <= 0.001 && ai.jumpCooldown <= 0 && Math.random() < this.difficulty.smashChance) {
            aiShot = 'smash';
            ai.vy = 4.1;
            ai.y = 0.001;
          } else if (Math.abs(shuttle.pos.z) < 2.6 && Math.random() < 0.45) {
            aiShot = 'drop';
          }
          ai.swingType = aiShot;
          ai.swingTimer = ai.swingDur;

          const pickSide = p.x > 0.35 ? -1 : p.x < -0.35 ? 1 : (Math.random() < 0.5 ? -1 : 1);
          const aimX = pickSide * (1.2 + Math.random() * 1.15) + (Math.random() - 0.5) * this.difficulty.errorSpread;
          let aimZ = 4.6 + Math.random() * 1.65;
          if (aiShot === 'drop') aimZ = 1.05 + Math.random() * 1.25;
          else if (aiShot === 'smash') aimZ = 2.8 + Math.random() * 2.4;

          const clampedX = Math.max(-COURT.HALF_SINGLES_W - 0.2, Math.min(COURT.HALF_SINGLES_W + 0.2, aimX));
          const clampedZ = Math.max(0.9, Math.min(COURT.HALF_L + 0.15, aimZ));
          const kmh = shuttle.launchTo(clampedX, clampedZ, 'ai', aiShot, 1.0);
          if (audio) audio.playHit(aiShot);
          if (callbacks && callbacks.onAiHit) callbacks.onAiHit(aiShot, kmh);
        }
      }
    } else {
      ai.vx *= 0.85;
      ai.vz *= 0.85;
    }

    const showAim = mode === 'rally' || mode === 'serve';
    this.aimGroup.visible = showAim;
    if (showAim) {
      const smartPreview = this.computeSmartAim(input, mode === 'serve' ? 'serve' : 'clear');
      const lerpAlpha = Math.min(1, 9 * dt);
      this.aimPoint.x += (smartPreview.x - this.aimPoint.x) * lerpAlpha;
      this.aimPoint.z += (smartPreview.z - this.aimPoint.z) * lerpAlpha;
      this.aimGroup.position.set(this.aimPoint.x, 0.016, this.aimPoint.z);
    }

    const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.08;
    this.aimOuter.scale.setScalar(pulse);

    this._animateRig(this.playerRig, p, dt);
    this._animateRig(this.aiRig, ai, dt);
  }

  _animateRig(rig, state, dt) {
    rig.root.position.set(state.x, state.y, state.z);
    if (!rig.bones || !rig.bones.hips) return;

    const speed = Math.hypot(state.vx, state.vz);
    const t = performance.now() * 0.013;

    // 1. 下半身跑動跨步／滯空收腿（目標方向位於人物面向 -Z 空間：腿往下 -Y、往前 -Z）
    if (state.y > 0.08) {
      // 真實跳殺滯空收腿：大腿微向前屈、小腿向後折收，身體微後仰拉弓
      rig.aimBone('leftUpLeg', -0.08, -0.86, -0.44);
      rig.aimBone('rightUpLeg', 0.08, -0.88, -0.34);
      rig.aimBone('leftLeg', -0.04, -0.48, 0.86);
      rig.aimBone('rightLeg', 0.04, -0.52, 0.82);
      rig.aimBone('spine', 0, 0.96, 0.14);
      rig.aimBone('leftArm', -0.36, -0.25, -0.78);
      rig.aimBone('leftForeArm', -0.10, 0.15, -0.92);
    } else if (speed > 0.35) {
      const stride = Math.sin(t) * Math.min(0.55, speed * 0.075);
      rig.aimBone('leftUpLeg', -0.05, -1.0, stride);
      rig.aimBone('rightUpLeg', 0.05, -1.0, -stride);
      rig.aimBone('leftLeg', -0.03, -0.92, 0.28 + Math.max(0, -stride * 0.5));
      rig.aimBone('rightLeg', 0.03, -0.92, 0.28 + Math.max(0, stride * 0.5));
      rig.aimBone('spine', 0, 0.96, -0.22); // 跑動微前傾
      rig.aimBone('leftArm', -0.28, -0.72, -stride * 0.65 - 0.18);
      rig.aimBone('leftForeArm', -0.10, -0.35, -0.88);
    } else {
      // 真實羽球預備蹲姿：雙腳微張、膝微屈、身體前傾重心壓低
      rig.aimBone('leftUpLeg', -0.09, -0.95, -0.14);
      rig.aimBone('rightUpLeg', 0.09, -0.95, -0.04);
      rig.aimBone('leftLeg', -0.05, -0.94, 0.26);
      rig.aimBone('rightLeg', 0.05, -0.94, 0.24);
      rig.aimBone('spine', 0, 0.97, -0.18);
      rig.aimBone('leftArm', -0.34, -0.68, -0.45);
      rig.aimBone('leftForeArm', -0.10, -0.25, -0.90);
    }

    // 2. 右手持拍揮拍／扣殺／預備姿勢（世界方向完全精準鎖定）
    if (state.swingTimer > 0) {
      state.swingTimer = Math.max(0, state.swingTimer - dt);
      const u = 1 - state.swingTimer / state.swingDur;
      if (state.swingType === 'drop') {
        const lift = Math.sin(u * Math.PI);
        rig.aimBone('rightArm', 0.24, -0.45 + lift * 0.35, -0.82);
        rig.aimBone('rightForeArm', 0.08, 0.22 + lift * 0.30, -0.94);
        rig.aimBone('rightHand', 0.05, 0.50 + lift * 0.25, -0.84);
      } else {
        // 舉拍拉弓 (u=0: 高舉向後) -> 過頭鞭打擊球 (u=0.55: 前上方) -> 隨揮 (u=1: 前下方)
        const armY = 0.88 - u * 1.25;
        const armZ = 0.30 - u * 1.15;
        rig.aimBone('rightArm', 0.26 - u * 0.12, armY, armZ);
        rig.aimBone('rightForeArm', 0.10 - u * 0.06, 0.92 - u * 1.15, 0.12 - u * 1.05);
        rig.aimBone('rightHand', 0.08, 0.85 - u * 0.95, 0.05 - u * 0.95);
        rig.aimBone('spine', 0, 0.96, state.swingType === 'smash' ? 0.16 - u * 0.45 : -0.16);
      }
    } else {
      // 真實預備持拍：右上臂自然垂放微前、前臂平穩前伸、球拍朝前上方舉在胸前視野清晰處
      rig.aimBone('rightArm', 0.30, -0.78, -0.55);
      rig.aimBone('rightForeArm', 0.12, 0.20, -0.97);
      rig.aimBone('rightHand', 0.06, 0.56, -0.82);
    }
  }

  dispose() {
    this.scene.remove(this.playerRig.root);
    this.scene.remove(this.aiRig.root);
    this.scene.remove(this.aimGroup);
  }
}
