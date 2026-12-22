import { COURT } from './config.js';

const DRAG_H = 1.25;
const GRAVITY = 11.4;

export class ShuttleManager {
  constructor(THREE, scene, shuttleModel) {
    this.THREE = THREE;
    this.scene = scene;

    this.root = new THREE.Group();
    if (shuttleModel) {
      const m = shuttleModel.clone(true);
      m.scale.setScalar(2.4);
      this.root.add(m);
    } else {
      const cork = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 8),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
      );
      this.root.add(cork);
    }
    this.root.visible = false;
    this.scene.add(this.root);

    // 地面落點光圈
    this.ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.27, 28),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.014;
    this.ringMesh.visible = false;
    this.scene.add(this.ringMesh);

    this.innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.07, 18),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.innerDot.rotation.x = -Math.PI / 2;
    this.innerDot.position.y = 0.015;
    this.innerDot.visible = false;
    this.scene.add(this.innerDot);

    // 漸層漸粗 3D 鷹眼飛行光帶（取代細 1px 折線）
    this._trailMax = 28;
    this._trailPts = [];
    this._ribbonGeo = new THREE.BufferGeometry();
    this._ribbonPos = new Float32Array(this._trailMax * 2 * 3);
    this._ribbonCols = new Float32Array(this._trailMax * 2 * 3);
    const indices = [];
    for (let i = 0; i < this._trailMax - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this._ribbonGeo.setAttribute('position', new THREE.BufferAttribute(this._ribbonPos, 3));
    this._ribbonGeo.setAttribute('color', new THREE.BufferAttribute(this._ribbonCols, 3));
    this._ribbonGeo.setIndex(indices);
    this._ribbonMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.trailRibbon = new THREE.Mesh(this._ribbonGeo, this._ribbonMat);
    this.trailRibbon.frustumCulled = false;
    this.trailRibbon.visible = false;
    this.scene.add(this.trailRibbon);

    // 擊球瞬間空氣衝擊波＋火花
    this._impacts = [];
    this._shockGeo = new THREE.RingGeometry(0.08, 0.22, 24);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#fb923c',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const m = new THREE.Mesh(this._shockGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this._impacts.push({ mesh: m, mat, life: 0, maxLife: 0.25, isSmash: false });
    }
    this._impactCursor = 0;

    this.pos = new THREE.Vector3(0, 1.3, 4.5);
    this.vel = new THREE.Vector3();
    this.active = false;
    this.lastHitter = 'player';
    this.lastShotType = 'clear';
    this.predLand = new THREE.Vector3(0, 0, -4);
    this.predTime = 0.8;
    this.hitSpeedKmh = 0;
    this._fwdAxis = new THREE.Vector3(0, 0, 1);
    this._tmpDir = new THREE.Vector3();
    this._crossedNet = false;
    this._trailColor = new THREE.Color('#e2e8f0');
  }

  triggerImpact(pos, shotType = 'clear') {
    const slot = this._impacts[this._impactCursor];
    this._impactCursor = (this._impactCursor + 1) % this._impacts.length;
    const isSmash = shotType === 'smash';
    slot.mesh.position.copy(pos);
    slot.mesh.lookAt(pos.x, pos.y, pos.z + (this.lastHitter === 'player' ? -1 : 1));
    slot.mesh.scale.setScalar(1);
    slot.mat.color.set(isSmash ? '#fb923c' : shotType === 'drop' ? '#38bdf8' : '#e2e8f0');
    slot.mat.opacity = isSmash ? 0.92 : 0.55;
    slot.maxLife = isSmash ? 0.28 : 0.16;
    slot.life = slot.maxLife;
    slot.isSmash = isSmash;
    slot.mesh.visible = true;
  }

  updateEffects(dt) {
    for (const s of this._impacts) {
      if (!s.mesh.visible) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        continue;
      }
      const u = 1 - s.life / s.maxLife;
      const maxSc = s.isSmash ? 4.2 : 2.2;
      s.mesh.scale.setScalar(1 + u * maxSc);
      s.mat.opacity = (s.isSmash ? 0.92 : 0.55) * (1 - u);
    }
  }

  holdForServe(serverSide, holderPos) {
    this.active = false;
    this._crossedNet = false;
    this._trailPts.length = 0;
    this.trailRibbon.visible = false;
    this.ringMesh.visible = false;
    this.innerDot.visible = false;

    const sideZ = serverSide === 'player' ? -0.35 : 0.35;
    this.pos.set(holderPos.x + (serverSide === 'player' ? 0.25 : -0.25), 1.15, holderPos.z + sideZ);
    this.root.position.copy(this.pos);
    this.root.quaternion.setFromUnitVectors(this._fwdAxis, new this.THREE.Vector3(0, 0.4, serverSide === 'player' ? -1 : 1).normalize());
    this.root.visible = true;
  }

  launchTo(targetX, targetZ, hitterSide, shotType = 'clear', smashMult = 1.0) {
    const x0 = this.pos.x;
    const y0 = Math.max(0.55, this.pos.y);
    const z0 = this.pos.z;

    let T = 1.05;
    if (shotType === 'smash') T = Math.max(0.28, 0.36 / smashMult);
    else if (shotType === 'drop') T = 0.86;
    else if (shotType === 'serve') T = 1.08;
    else if (shotType === 'drive') T = 0.56;
    else T = 1.18;

    const minNetClear = shotType === 'smash' ? 1.56 : shotType === 'drop' ? 1.62 : 1.72;
    const fracNet = Math.abs(z0) / Math.max(0.5, Math.abs(targetZ - z0));

    for (let attempt = 0; attempt < 8; attempt++) {
      const vy0 = (-y0 + 0.5 * GRAVITY * T * T) / T;
      const tNet = this._solveTimeForFrac(fracNet, T);
      const yAtNet = y0 + vy0 * tNet - 0.5 * GRAVITY * tNet * tNet;
      if (yAtNet >= minNetClear || shotType === 'smash') break;
      T += 0.12;
    }

    const dHoriz = (1 - Math.exp(-DRAG_H * T)) / DRAG_H;
    const vx0 = (targetX - x0) / dHoriz;
    const vz0 = (targetZ - z0) / dHoriz;
    const vy0 = (-y0 + 0.5 * GRAVITY * T * T) / T;

    this.vel.set(vx0, vy0, vz0);
    this.active = true;
    this._crossedNet = false;
    this.lastHitter = hitterSide;
    this.lastShotType = shotType;
    this.predLand.set(targetX, 0, targetZ);
    this.predTime = T;

    const rawSpeed = this.vel.length();
    const scaleRadar = shotType === 'smash' ? 7.6 : shotType === 'drive' ? 6.8 : 5.6;
    this.hitSpeedKmh = Math.round(rawSpeed * scaleRadar * (shotType === 'smash' ? smashMult : 1));

    this._trailPts.length = 0;
    this._trailPts.push(this.pos.clone());
    this._trailColor.set(shotType === 'smash' ? '#fb923c' : shotType === 'drop' ? '#38bdf8' : '#e2e8f0');
    this.trailRibbon.visible = true;

    this.ringMesh.material.color.set(shotType === 'smash' ? '#f97316' : hitterSide === 'ai' ? '#38bdf8' : '#22c55e');
    this.ringMesh.position.set(targetX, 0.015, targetZ);
    this.innerDot.position.set(targetX, 0.016, targetZ);
    this.ringMesh.visible = true;
    this.innerDot.visible = true;
    this.root.visible = true;

    return this.hitSpeedKmh;
  }

  _solveTimeForFrac(frac, T) {
    const target = Math.max(0.02, Math.min(0.98, frac)) * (1 - Math.exp(-DRAG_H * T));
    return -Math.log(Math.max(0.01, 1 - target)) / DRAG_H;
  }

  _updateRibbon() {
    const n = this._trailPts.length;
    if (n < 2) {
      this._ribbonGeo.setDrawRange(0, 0);
      return;
    }
    const maxW = this.lastShotType === 'smash' ? 0.11 : 0.065;
    for (let i = 0; i < n; i++) {
      const p = this._trailPts[i];
      const u = i / (n - 1); // 0 tail -> 1 head
      const halfW = (0.005 + u * maxW);
      const fade = u * u;
      const r = this._trailColor.r * fade;
      const g = this._trailColor.g * fade;
      const b = this._trailColor.b * fade;

      const idx = i * 6;
      this._ribbonPos[idx] = p.x - halfW;
      this._ribbonPos[idx + 1] = p.y;
      this._ribbonPos[idx + 2] = p.z;
      this._ribbonPos[idx + 3] = p.x + halfW;
      this._ribbonPos[idx + 4] = p.y;
      this._ribbonPos[idx + 5] = p.z;

      this._ribbonCols[idx] = r;
      this._ribbonCols[idx + 1] = g;
      this._ribbonCols[idx + 2] = b;
      this._ribbonCols[idx + 3] = r;
      this._ribbonCols[idx + 4] = g;
      this._ribbonCols[idx + 5] = b;
    }
    this._ribbonGeo.setDrawRange(0, (n - 1) * 6);
    this._ribbonGeo.attributes.position.needsUpdate = true;
    this._ribbonGeo.attributes.color.needsUpdate = true;
  }

  update(dt, onNetHit, onGroundHit) {
    if (!this.active) return;

    const prevZ = this.pos.z;
    const damp = Math.exp(-DRAG_H * dt);
    const avgVx = this.vel.x * (1 - damp) / Math.max(1e-5, DRAG_H * dt);
    const avgVz = this.vel.z * (1 - damp) / Math.max(1e-5, DRAG_H * dt);

    this.pos.x += avgVx * dt;
    this.pos.z += avgVz * dt;
    this.pos.y += this.vel.y * dt - 0.5 * GRAVITY * dt * dt;

    this.vel.x *= damp;
    this.vel.z *= damp;
    this.vel.y -= GRAVITY * dt;

    this.predTime = Math.max(0, this.predTime - dt);

    if (!this._crossedNet && ((prevZ > 0 && this.pos.z <= 0) || (prevZ < 0 && this.pos.z >= 0))) {
      this._crossedNet = true;
      if (this.pos.y < COURT.NET_H - 0.02 && Math.abs(this.pos.x) <= COURT.HALF_DOUBLES_W + 0.15) {
        if (this.pos.y >= COURT.NET_H - 0.05 && Math.random() < 0.45) {
          this.vel.x *= 0.25;
          this.vel.z *= 0.22;
          this.vel.y = -1.2;
          this.predLand.set(this.pos.x, 0, this.pos.z + Math.sign(this.vel.z) * 0.55);
          this.ringMesh.position.set(this.predLand.x, 0.015, this.predLand.z);
          this.innerDot.position.set(this.predLand.x, 0.016, this.predLand.z);
          if (onNetHit) onNetHit('dribble');
        } else {
          this.pos.z = prevZ > 0 ? 0.06 : -0.06;
          this.vel.z = -this.vel.z * 0.15;
          this.vel.x *= 0.2;
          this.vel.y = -1.5;
          this.predLand.set(this.pos.x, 0, this.pos.z + Math.sign(this.pos.z) * 0.35);
          this.ringMesh.position.set(this.predLand.x, 0.015, this.predLand.z);
          this.innerDot.position.set(this.predLand.x, 0.016, this.predLand.z);
          if (onNetHit) onNetHit('fault');
        }
      }
    }

    if (this.vel.lengthSq() > 0.01) {
      this._tmpDir.copy(this.vel).normalize();
      this.root.quaternion.setFromUnitVectors(this._fwdAxis, this._tmpDir);
    }
    this.root.position.copy(this.pos);

    const pulse = 0.85 + Math.sin(performance.now() * 0.015) * 0.15;
    this.ringMesh.scale.setScalar(pulse);

    this._trailPts.push(this.pos.clone());
    if (this._trailPts.length > this._trailMax) this._trailPts.shift();
    this._updateRibbon();

    if (this.pos.y <= 0.04) {
      this.pos.y = 0.04;
      this.root.position.copy(this.pos);
      this.active = false;
      this.ringMesh.visible = false;
      this.innerDot.visible = false;
      if (onGroundHit) onGroundHit(this.pos.x, this.pos.z, this.lastHitter);
    }
  }
}
