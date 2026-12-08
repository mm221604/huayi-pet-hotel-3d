import { CITY_CONFIG, VEHICLE_DEFS } from './config.js';
import { createLiveCockpitGauge, createCenterInfotainmentTexture } from './textures.js';

const MODEL_KEY_MAP = {
  neon_viper: 'car_viper',
  palm_muscle: 'car_muscle',
  sun_suv: 'car_suv',
  vice_cruiser: 'car_police',
  turbo_moto: 'moto_turbo'
};

function createVehicleMesh(THREE, def, assets) {
  const root = new THREE.Group();
  const tpl = assets ? assets.clone(MODEL_KEY_MAP[def.id] || 'car_viper') : null;

  let roofGroup = null;
  if (tpl) {
    roofGroup = tpl.getObjectByName('Roof') || null;
    if (def.isPolice) {
      tpl.traverse((ch) => {
        if (ch.isMesh && ch.material) {
          const nm = ch.material.name || '';
          if (nm.includes('SirenRed')) {
            ch.material = ch.material.clone();
            root.userData.policeRed = ch.material;
          } else if (nm.includes('SirenBlue')) {
            ch.material = ch.material.clone();
            root.userData.policeBlue = ch.material;
          }
        }
      });
    }
    root.add(tpl);
  } else {
    const fallback = new THREE.Mesh(
      new THREE.BoxGeometry(def.width, def.height * 0.6, def.length),
      new THREE.MeshStandardMaterial({ color: def.bodyColor })
    );
    fallback.position.y = def.height * 0.4;
    root.add(fallback);
  }

  // 車底霓虹光暈
  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(def.width * 1.15, def.length * 0.94),
    new THREE.MeshBasicMaterial({
      color: def.underglow,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    })
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.05;
  root.add(underglow);

  // 氮氣噴射藍火
  const nitroFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 1.15, 10),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.9 })
  );
  nitroFlame.rotation.x = Math.PI / 2;
  nitroFlame.position.set(0, 0.36, def.length * 0.5 + 0.52);
  nitroFlame.visible = false;
  root.add(nitroFlame);

  root.userData.roofGroup = roofGroup;
  root.userData.nitroFlame = nitroFlame;
  root.userData.modelRoot = tpl;
  return root;
}

export class VehicleManager {
  constructor(THREE, scene, city, assets) {
    this.THREE = THREE;
    this.scene = scene;
    this.city = city;
    this.assets = assets;
    this.vehicles = [];
    this.liveGauge = createLiveCockpitGauge(THREE);
    this.centerScreenTex = createCenterInfotainmentTexture(THREE);
    this.cockpit = this._buildCockpitRig();
    this._spawnInitialFleet();
  }

  _buildCockpitRig() {
    const THREE = this.THREE;
    const rig = new THREE.Group();

    const dashModel = this.assets ? this.assets.clone('cockpit_dash') : null;
    if (dashModel) {
      dashModel.position.set(0.05, -0.23, -0.36);

      // 替動態儀表螢幕與中控導航螢幕綁上高解析即時貼圖（color 微降避免 Bloom 過亮）
      const speedoMesh = dashModel.getObjectByName('SpeedoScreen');
      if (speedoMesh) {
        speedoMesh.material = new THREE.MeshBasicMaterial({ map: this.liveGauge.texture, color: '#cbd5e1' });
      }
      const centerMesh = dashModel.getObjectByName('CenterScreen');
      if (centerMesh) {
        centerMesh.material = new THREE.MeshBasicMaterial({ map: this.centerScreenTex, color: '#cbd5e1' });
      }
      rig.add(dashModel);
    }

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-0.04, -0.135, -0.29);
    wheelGroup.rotation.x = 0.24;

    const wheelModel = this.assets ? this.assets.clone('cockpit_wheel') : null;
    if (wheelModel) {
      wheelModel.scale.setScalar(0.92);
      wheelGroup.add(wheelModel);
    } else {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.085, 0.011, 10, 24),
        new THREE.MeshStandardMaterial({ color: '#1e293b' })
      );
      wheelGroup.add(rim);
    }

    rig.add(wheelGroup);
    rig.visible = false;
    rig.userData.wheelGroup = wheelGroup;
    return rig;
  }

  _spawnVehicle(defId, x, z, yaw, isTraffic = true) {
    const def = VEHICLE_DEFS[defId] || VEHICLE_DEFS.palm_muscle;
    const mesh = createVehicleMesh(this.THREE, def, this.assets);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);

    const car = {
      id: this.vehicles.length + 1,
      def,
      mesh,
      x,
      y: 0,
      vy: 0,
      z,
      yaw,
      speed: isTraffic ? 14 : 0,
      prevSpeed: 0,
      steerAngle: 0,
      nitro: 100,
      hp: 100,
      drifting: false,
      isTraffic,
      occupied: false,
      sirenOn: false
    };
    this.vehicles.push(car);
    return car;
  }

  _spawnInitialFleet() {
    this._spawnVehicle('neon_viper', 123.5, 13, 0, false);
    this._spawnVehicle('palm_muscle', 123.5, -12, Math.PI, false);
    this._spawnVehicle('turbo_moto', 44, -22, 0, false);
    this._spawnVehicle('sun_suv', -62, -62, Math.PI / 2, false);

    const trafficPool = ['palm_muscle', 'sun_suv', 'neon_viper', 'vice_cruiser', 'turbo_moto'];
    const avs = CITY_CONFIG.avenues;
    const off = CITY_CONFIG.laneOffset;
    let idx = 0;
    for (const av of avs) {
      this._spawnVehicle(trafficPool[idx++ % trafficPool.length], av + off, 75, 0, true);
      this._spawnVehicle(trafficPool[idx++ % trafficPool.length], av - off, -75, Math.PI, true);
      this._spawnVehicle(trafficPool[idx++ % trafficPool.length], -75, av + off, -Math.PI / 2, true);
    }
  }

  findNearestEnterable(px, pz, maxDist = 4.6) {
    let best = null;
    let bestD = maxDist;
    for (const c of this.vehicles) {
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  _resolveCollisions(car) {
    const r = car.def.width * 0.55;
    const lim = CITY_CONFIG.beachOuter;
    if (car.x < -lim) { car.x = -lim; car.speed *= 0.4; }
    if (car.x > lim + 8) { car.x = lim + 8; car.speed *= 0.4; }
    if (car.z < -lim) { car.z = -lim; car.speed *= 0.4; }
    if (car.z > lim) { car.z = lim; car.speed *= 0.4; }

    for (const b of this.city.colliders) {
      const cx = Math.max(b.minX, Math.min(car.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(car.z, b.maxZ));
      const dx = car.x - cx;
      const dz = car.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = r - dist;
        car.x += (dx / dist) * overlap;
        car.z += (dz / dist) * overlap;
        car.speed *= 0.55;
      }
    }
  }

  update(dt, playerCar, input, firstPerson) {
    const now = performance.now() * 0.008;

    for (const car of this.vehicles) {
      if (car.mesh.userData.roofGroup) {
        car.mesh.userData.roofGroup.visible = !(car === playerCar && firstPerson);
      }

      if (car.def.isPolice && car.mesh.userData.policeRed) {
        const active = car.sirenOn || car.isTraffic;
        const flash = active && Math.sin(now * 2.2) > 0;
        car.mesh.userData.policeRed.emissiveIntensity = flash ? 3.2 : 0.25;
        car.mesh.userData.policeBlue.emissiveIntensity = active && !flash ? 3.2 : 0.25;
      }

      if (car === playerCar) {
        this._updatePlayerCar(car, dt, input, firstPerson);
      } else if (car.isTraffic) {
        this._updateTrafficCar(car, dt, playerCar);
      }

      car.mesh.position.set(car.x, car.y, car.z);
      car.mesh.rotation.y = car.yaw;
    }
  }

  _updatePlayerCar(car, dt, input, firstPerson) {
    const def = car.def;
    const throttle = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const handbrake = input.space;
    const usingNitro = input.shift && input.forward && car.nitro > 1;

    if (usingNitro) {
      car.nitro = Math.max(0, car.nitro - 28 * dt);
    } else {
      car.nitro = Math.min(100, car.nitro + 9 * dt);
    }
    if (car.mesh.userData.nitroFlame) {
      car.mesh.userData.nitroFlame.visible = usingNitro;
      if (usingNitro) {
        car.mesh.userData.nitroFlame.scale.setScalar(0.9 + Math.random() * 0.35);
      }
    }

    const maxFwd = def.topSpeed * (usingNitro ? 1.32 : 1.0);
    const accelBoost = usingNitro ? 1.55 : 1.0;

    car.prevSpeed = car.speed;
    if (throttle > 0) {
      car.speed += def.accel * accelBoost * dt;
    } else if (throttle < 0) {
      if (car.speed > 1.5) {
        car.speed -= def.brake * dt;
      } else {
        car.speed -= def.accel * 0.65 * dt;
      }
    } else {
      car.speed *= Math.pow(0.28, dt);
      if (Math.abs(car.speed) < 0.08) car.speed = 0;
    }

    if (handbrake && Math.abs(car.speed) > 4) {
      car.drifting = true;
      car.speed *= Math.pow(0.65, dt);
    } else {
      car.drifting = false;
    }

    car.speed = Math.max(-def.reverseSpeed, Math.min(maxFwd, car.speed));

    const speedFactor = Math.min(1, Math.abs(car.speed) / 8);
    const dirSign = car.speed >= -0.2 ? 1 : -1;
    const driftTurnMul = car.drifting ? 1.42 : 1.0;
    car.yaw += steerInput * def.turnRate * driftTurnMul * speedFactor * dirSign * dt;

    car.steerAngle += (steerInput * 0.7 - car.steerAngle) * Math.min(1, 10 * dt);
    if (this.cockpit.userData.wheelGroup) {
      this.cockpit.userData.wheelGroup.rotation.z = car.steerAngle * 0.95;
    }

    // 車身懸吊感（起步微抬頭、煞車微點頭、轉彎微側傾）
    if (car.mesh.userData.modelRoot) {
      const accelDelta = Math.max(-25, Math.min(25, (car.speed - car.prevSpeed) / Math.max(0.01, dt)));
      const targetPitch = accelDelta * 0.0014;
      const targetRoll = (def.isMoto ? -0.35 : -0.045) * car.steerAngle * speedFactor;
      car.mesh.userData.modelRoot.rotation.x += (targetPitch - car.mesh.userData.modelRoot.rotation.x) * Math.min(1, 8 * dt);
      car.mesh.userData.modelRoot.rotation.z += (targetRoll - car.mesh.userData.modelRoot.rotation.z) * Math.min(1, 8 * dt);
    }

    // 更新 3D 駕駛艙即時儀表盤貼圖
    if (firstPerson) {
      const kmh = Math.abs(car.speed) * 3.6;
      const gear = car.speed < -0.5 ? 'R' : Math.abs(car.speed) < 0.4 ? 'P' : 'D';
      this.liveGauge.update(kmh, car.nitro, gear);
    }

    const fwdX = -Math.sin(car.yaw);
    const fwdZ = -Math.cos(car.yaw);
    car.x += fwdX * car.speed * dt;
    car.z += fwdZ * car.speed * dt;

    this._resolveCollisions(car);

    const targetGround = this.city.getGroundHeight(car.x, car.z);
    if (car.y > targetGround + 0.08 || car.vy > 0.5) {
      car.vy -= 22 * dt;
      car.y += car.vy * dt;
      if (car.y <= targetGround) {
        car.y = targetGround;
        car.vy = 0;
      }
    } else {
      const prevY = car.y;
      car.y = targetGround;
      if (targetGround > prevY && car.speed > 16) {
        car.vy = Math.min(11, (targetGround - prevY) / Math.max(0.01, dt) * 0.72);
      }
    }
  }

  _updateTrafficCar(car, dt, playerCar) {
    let targetSpeed = 13.5;
    if (playerCar) {
      const d = Math.hypot(car.x - playerCar.x, car.z - playerCar.z);
      if (d < 8) targetSpeed = 2;
    }
    car.speed += (targetSpeed - car.speed) * Math.min(1, 3 * dt);

    const fwdX = -Math.sin(car.yaw);
    const fwdZ = -Math.cos(car.yaw);
    car.x += fwdX * car.speed * dt;
    car.z += fwdZ * car.speed * dt;

    const lim = CITY_CONFIG.islandLimit - 6;
    if (car.x > lim || car.x < -lim || car.z > lim || car.z < -lim) {
      car.yaw += Math.PI;
      car.x = Math.max(-lim + 2, Math.min(lim - 2, car.x));
      car.z = Math.max(-lim + 2, Math.min(lim - 2, car.z));
    }
  }
}
