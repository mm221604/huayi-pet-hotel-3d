export const ITEM_DEFS = {
  fish: {
    id: 'fish',
    icon: '🐟',
    name: '大魚乾火箭',
    desc: '瞬間暴衝 2.2 秒，無視草地減速！'
  },
  yarn: {
    id: 'yarn',
    icon: '🧶',
    name: '毛線球陷阱',
    desc: '丟在身後讓踩到的對手打滑轉圈！'
  },
  bone: {
    id: 'bone',
    icon: '🦴',
    name: '追蹤骨頭飛彈',
    desc: '自動沿跑道追擊前方的對手！'
  },
  shield: {
    id: 'shield',
    icon: '🫧',
    name: '無敵泡泡護盾',
    desc: '防護 6.5 秒，擋下一次道具攻擊！'
  }
};

export class ItemManager {
  constructor(THREE, scene, track, toon, audio) {
    this.THREE = THREE;
    this.scene = scene;
    this.track = track;
    this.toon = toon;
    this.audio = audio;
    this.yarns = [];
    this.bones = [];
  }

  rollItemForRank(rank) {
    const r = Math.random();
    if (rank === 1) {
      return r < 0.48 ? 'shield' : r < 0.88 ? 'yarn' : 'fish';
    }
    if (rank === 2) {
      return r < 0.34 ? 'bone' : r < 0.62 ? 'yarn' : r < 0.85 ? 'fish' : 'shield';
    }
    // 第 3～4 名更容易拿到強力翻盤推進／追擊道具
    return r < 0.48 ? 'fish' : r < 0.88 ? 'bone' : 'shield';
  }

  _makeYarnMesh() {
    const THREE = this.THREE;
    const grp = new THREE.Group();
    const cols = ['#f43f5e', '#fb923c', '#a855f7', '#38bdf8'];
    const col = cols[Math.floor(Math.random() * cols.length)];
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 12, 10),
      this.toon.makeToonMat({ color: col })
    );
    ball.position.y = 0.68;
    ball.castShadow = true;
    const ol = new THREE.Mesh(ball.geometry, this.toon.outlineMat);
    ball.add(ol);
    grp.add(ball);

    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.08, 6, 16),
      this.toon.makeToonMat({ color: '#fef3c7' })
    );
    stripe.position.y = 0.68;
    stripe.rotation.x = 0.6;
    grp.add(stripe);
    return grp;
  }

  _makeBoneMissileMesh() {
    const THREE = this.THREE;
    const grp = new THREE.Group();
    const mat = this.toon.makeToonMat({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 0.45
    });
    const cream = this.toon.makeToonMat({ color: '#fffbeb' });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 1.3), mat);
    shaft.position.y = 0.72;
    grp.add(shaft);
    for (const z of [-0.62, 0.62]) {
      for (const x of [-0.22, 0.22]) {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 6), cream);
        knob.position.set(x, 0.72, z);
        grp.add(knob);
      }
    }
    return grp;
  }

  useItem(kart, allKarts, onToast) {
    const itemId = kart.heldItem;
    if (!itemId) return false;
    kart.heldItem = null;
    if (kart.isPlayer && this.audio) this.audio.playItemUse(itemId);

    if (itemId === 'fish') {
      kart.boostTimer = Math.max(kart.boostTimer, 2.2);
      kart.speed = Math.max(kart.speed, kart.racer.maxSpeed * 1.44);
      if (kart.isPlayer && onToast) onToast('🐟 大魚乾火箭爆發！極速衝刺！');
    } else if (itemId === 'shield') {
      kart.shieldTimer = 6.5;
      if (kart.isPlayer && onToast) onToast('🫧 開啟無敵泡泡護盾！');
    } else if (itemId === 'yarn') {
      const fwdX = -Math.sin(kart.yaw);
      const fwdZ = -Math.cos(kart.yaw);
      const x = kart.x - fwdX * 3.0;
      const z = kart.z - fwdZ * 3.0;
      const proj = this.track.projectToTrack(x, z, kart.trackIdx);
      const mesh = this._makeYarnMesh();
      mesh.position.set(x, proj.groundY, z);
      this.scene.add(mesh);
      this.yarns.push({ mesh, x, z, life: 28, owner: kart, grace: 0.55 });
      if (kart.isPlayer && onToast) onToast('🧶 在後方放下了毛線球陷阱！');
    } else if (itemId === 'bone') {
      const fwdX = -Math.sin(kart.yaw);
      const fwdZ = -Math.cos(kart.yaw);
      const x = kart.x + fwdX * 2.4;
      const z = kart.z + fwdZ * 2.4;
      const proj = this.track.projectToTrack(x, z, kart.trackIdx);
      const mesh = this._makeBoneMissileMesh();
      mesh.position.set(x, proj.groundY, z);
      mesh.rotation.y = kart.yaw;
      this.scene.add(mesh);
      this.bones.push({
        mesh,
        x,
        z,
        yaw: kart.yaw,
        trackIdx: kart.trackIdx,
        owner: kart,
        grace: 0.45,
        life: 8.5
      });
      if (kart.isPlayer && onToast) onToast('🦴 追蹤骨頭飛彈發射！');
    }
    return true;
  }

  _hitKart(victim, msg, onToast) {
    if (victim.shieldTimer > 0) {
      victim.shieldTimer = 0;
      victim.boostTimer = Math.max(victim.boostTimer, 0.9);
      if (victim.isPlayer) {
        if (this.audio) this.audio.playShieldBlock();
        if (onToast) onToast('🫧 泡泡護盾成功擋下攻擊，順便小加速！');
      }
      return;
    }
    victim.spinTimer = 1.25;
    victim.speed *= 0.42;
    if (victim.isPlayer) {
      if (this.audio) this.audio.playSpinOut();
      if (onToast) onToast(msg);
    }
  }

  update(dt, allKarts, onToast) {
    // 1. 更新毛線球陷阱
    for (let i = this.yarns.length - 1; i >= 0; i--) {
      const y = this.yarns[i];
      y.life -= dt;
      y.grace = Math.max(0, y.grace - dt);
      y.mesh.rotation.y += dt * 1.4;
      let hit = false;
      for (const k of allKarts) {
        if (k === y.owner && y.grace > 0) continue;
        if (Math.hypot(k.x - y.x, k.z - y.z) < 1.85) {
          this._hitKart(k, '🧶 哎呀！踩到毛線球打滑轉圈了！', onToast);
          hit = true;
          break;
        }
      }
      if (hit || y.life <= 0) {
        this.scene.remove(y.mesh);
        this.yarns.splice(i, 1);
      }
    }

    // 2. 更新追蹤骨頭飛彈
    const samples = this.track.samples;
    const n = samples.length;
    for (let i = this.bones.length - 1; i >= 0; i--) {
      const b = this.bones[i];
      b.life -= dt;
      b.grace = Math.max(0, b.grace - dt);

      // 優先鎖定近距離對手，否則沿賽道前進
      let target = null;
      let bestDist = 34;
      for (const k of allKarts) {
        if (k === b.owner && b.grace > 0) continue;
        const d = Math.hypot(k.x - b.x, k.z - b.z);
        if (d < bestDist) {
          bestDist = d;
          target = k;
        }
      }

      if (target) {
        b.yaw = Math.atan2(-(target.x - b.x), -(target.z - b.z));
      } else {
        const proj = this.track.projectToTrack(b.x, b.z, b.trackIdx);
        b.trackIdx = proj.idx;
        const nextS = samples[(b.trackIdx + 6) % n];
        b.yaw = Math.atan2(-(nextS.pos.x - b.x), -(nextS.pos.z - b.z));
      }

      const speed = 64;
      b.x += -Math.sin(b.yaw) * speed * dt;
      b.z += -Math.cos(b.yaw) * speed * dt;
      const bProj = this.track.projectToTrack(b.x, b.z, b.trackIdx);
      b.trackIdx = bProj.idx;
      b.mesh.position.set(b.x, bProj.groundY, b.z);
      b.mesh.rotation.y = b.yaw;
      b.mesh.rotation.z += dt * 10;

      let hit = false;
      for (const k of allKarts) {
        if (k === b.owner && b.grace > 0) continue;
        if (Math.hypot(k.x - b.x, k.z - b.z) < 2.15) {
          this._hitKart(k, '🦴 被追蹤骨頭飛彈命中轉圈了！', onToast);
          if (b.owner.isPlayer && k !== b.owner && onToast) {
            onToast(`🎯 骨頭飛彈成功擊中「${k.racer.name}」！`);
          }
          hit = true;
          break;
        }
      }
      if (hit || b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bones.splice(i, 1);
      }
    }
  }

  dispose() {
    for (const y of this.yarns) this.scene.remove(y.mesh);
    for (const b of this.bones) this.scene.remove(b.mesh);
    this.yarns = [];
    this.bones = [];
  }
}
