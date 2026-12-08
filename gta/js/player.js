import { CITY_CONFIG } from './config.js';

function createPlayerAvatar(THREE) {
  const grp = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#ec4899', roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#fed7aa', roughness: 0.65 });
  const shadesMat = new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.2 });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.76, 0.24), pantsMat);
  legs.position.y = 0.38;
  legs.castShadow = true;
  grp.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.64, 0.28), shirtMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  grp.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), skinMat);
  head.position.y = 1.58;
  head.castShadow = true;
  grp.add(head);

  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.06), shadesMat);
  shades.position.set(0, 1.60, -0.16);
  grp.add(shades);

  return grp;
}

export class PlayerController {
  constructor(THREE, scene, camera, city, vehicles, assets) {
    this.THREE = THREE;
    this.scene = scene;
    this.camera = camera;
    this.city = city;
    this.vehicles = vehicles;

    // 初始位置在海濱棕櫚大道人行道，面向停好的霓虹毒蛇超跑與市中心天際線
    this.x = 128;
    this.y = 0;
    this.vy = 0;
    this.z = 11;
    this.yaw = Math.PI * 0.42;
    this.pitch = -0.04;
    this.walkBob = 0;

    this.firstPerson = true;
    this.currentCar = null;
    this.health = 100;
    this.armor = 50;
    this.cash = 500;
    this.wantedStars = 0;

    this.avatar = (assets && assets.clone('player_avatar')) || createPlayerAvatar(THREE);
    this.avatar.visible = false;
    scene.add(this.avatar);

    // 確保相機內掛載第一人稱駕駛艙
    camera.rotation.order = 'YXZ';
    camera.add(vehicles.cockpit);
    scene.add(camera);
  }

  toggleView() {
    this.firstPerson = !this.firstPerson;
    return this.firstPerson;
  }

  tryToggleVehicle() {
    if (this.currentCar) {
      // 下車：安全停在駕駛座左側車門旁
      const car = this.currentCar;
      car.occupied = false;
      const leftX = -Math.cos(car.yaw);
      const leftZ = Math.sin(car.yaw);
      this.x = car.x + leftX * (car.def.width * 0.8 + 0.9);
      this.z = car.z + leftZ * (car.def.width * 0.8 + 0.9);
      this.y = Math.max(0, this.city.getGroundHeight(this.x, this.z));
      this.vy = 0;
      this.yaw = car.yaw;
      this.pitch = 0;
      this.currentCar = null;
      return { action: 'exit', car };
    }

    const near = this.vehicles.findNearestEnterable(this.x, this.z, 5.0);
    if (!near) return null;
    near.occupied = true;
    near.isTraffic = false;
    this.currentCar = near;
    this.yaw = near.yaw;
    this.pitch = -0.04;
    return { action: 'enter', car: near };
  }

  applyLookDelta(dx, dy) {
    const sens = 0.0022;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.15, Math.min(1.05, this.pitch - dy * sens));
  }

  update(dt, input) {
    // 支援鍵盤 Q / E 微調左右轉頭（沒鎖定滑鼠時也很順手）
    if (input.lookLeft) this.yaw += 1.9 * dt;
    if (input.lookRight) this.yaw -= 1.9 * dt;

    if (this.currentCar) {
      const car = this.currentCar;
      this.x = car.x;
      this.y = car.y;
      this.z = car.z;
      this.avatar.visible = false;

      if (this.firstPerson) {
        this.vehicles.cockpit.visible = true;
        const fwdX = -Math.sin(car.yaw);
        const fwdZ = -Math.cos(car.yaw);
        const seatZ = car.def.cockpitSeatZ || -0.15;
        this.camera.position.set(
          car.x + fwdX * (-seatZ),
          car.y + car.def.cockpitEyeY,
          car.z + fwdZ * (-seatZ)
        );
        // 駕駛座視線隨車身旋轉，並允許自由轉頭微窺左右
        this.camera.rotation.set(this.pitch, car.yaw + (input.pointerLocked ? this._relCarYaw(car.yaw) : 0), 0);
        const targetFov = 68 + Math.min(16, Math.abs(car.speed) * 0.25);
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 8 * dt);
        this.camera.updateProjectionMatrix();
      } else {
        this.vehicles.cockpit.visible = false;
        const fwdX = -Math.sin(car.yaw);
        const fwdZ = -Math.cos(car.yaw);
        const dist = car.def.length * 1.45 + 1.8;
        const targetCamX = car.x - fwdX * dist;
        const targetCamY = car.y + car.def.height * 1.8 + 1.1;
        const targetCamZ = car.z - fwdZ * dist;
        this.camera.position.lerp(new this.THREE.Vector3(targetCamX, targetCamY, targetCamZ), Math.min(1, 9 * dt));
        this.camera.lookAt(car.x + fwdX * 4, car.y + 1.0, car.z + fwdZ * 4);
      }
      return;
    }

    // 步行模式
    this.vehicles.cockpit.visible = false;
    const moveFwd = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const moveSide = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    const speed = input.shift ? 11.5 : 6.4;
    if (moveFwd !== 0 || moveSide !== 0) {
      const len = Math.hypot(moveFwd, moveSide) || 1;
      const mf = moveFwd / len;
      const ms = moveSide / len;
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      this.x += (fwdX * mf + rightX * ms) * speed * dt;
      this.z += (fwdZ * mf + rightZ * ms) * speed * dt;
      this.walkBob += dt * (input.shift ? 14 : 9.5);
    } else {
      this.walkBob = 0;
    }

    // 島嶼邊界與建築物碰撞
    const lim = CITY_CONFIG.beachOuter;
    this.x = Math.max(-lim, Math.min(lim + 8, this.x));
    this.z = Math.max(-lim, Math.min(lim, this.z));

    const r = 0.55;
    for (const b of this.city.colliders) {
      const cx = Math.max(b.minX, Math.min(this.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(this.z, b.maxZ));
      const dx = this.x - cx;
      const dz = this.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < r * r) {
        const d = Math.sqrt(dSq) || 0.001;
        this.x += (dx / d) * (r - d);
        this.z += (dz / d) * (r - d);
      }
    }

    const groundY = this.city.getGroundHeight(this.x, this.z);
    if (input.space && this.y <= groundY + 0.05) {
      this.vy = 7.6;
    }
    this.vy -= 21 * dt;
    this.y += this.vy * dt;
    if (this.y < groundY) {
      this.y = groundY;
      this.vy = 0;
    }

    if (this.firstPerson) {
      this.avatar.visible = false;
      const bobOffset = Math.sin(this.walkBob) * 0.055;
      this.camera.position.set(this.x, this.y + 1.62 + bobOffset, this.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      if (Math.abs(this.camera.fov - 72) > 0.2) {
        this.camera.fov += (72 - this.camera.fov) * Math.min(1, 8 * dt);
        this.camera.updateProjectionMatrix();
      }
    } else {
      this.avatar.visible = true;
      this.avatar.position.set(this.x, this.y, this.z);
      this.avatar.rotation.y = this.yaw;
      const camDist = 4.6;
      const camX = this.x + Math.sin(this.yaw) * camDist;
      const camZ = this.z + Math.cos(this.yaw) * camDist;
      this.camera.position.set(camX, this.y + 2.35, camZ);
      this.camera.lookAt(this.x, this.y + 1.25, this.z);
    }
  }

  _relCarYaw(carYaw) {
    // 轉向汽車時只保留小範圍自由轉頭偏移，維持正前方駕駛體驗
    let diff = this.yaw - carYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const clamped = Math.max(-1.0, Math.min(1.0, diff));
    this.yaw = carYaw + clamped;
    return clamped;
  }
}
