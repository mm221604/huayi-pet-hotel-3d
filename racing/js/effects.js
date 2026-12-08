/**
 * 跑跑卡丁車風格粒子與路面特效管理：
 * 1. 甩尾輪胎黑痕 / N2O 霓虹胎痕 (循環物件池)
 * 2. 輪胎白煙 / 甩尾火花 / 氮氣殘影粒子
 * 3. 衝線慶祝彩帶紙花噴泉
 */
export class RaceEffects {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'RaceEffects';
    this.scene.add(this.root);

    this._skidGeo = new THREE.PlaneGeometry(0.34, 1.05);
    this._skidGeo.rotateX(-Math.PI / 2);

    this._smokeGeo = new THREE.SphereGeometry(0.32, 7, 5);
    this._confettiGeo = new THREE.PlaneGeometry(0.24, 0.44);

    // 輪胎痕物件池 (150 條循環複用)
    this._skidPool = [];
    this._skidCursor = 0;
    for (let i = 0; i < 150; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x1b1e26,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
      const m = new THREE.Mesh(this._skidGeo, mat);
      m.visible = false;
      m.renderOrder = 2;
      this.root.add(m);
      this._skidPool.push({ mesh: m, mat, life: 0, maxLife: 3.4, baseOpacity: 0.56 });
    }

    // 煙霧 / 火花粒子池 (80 顆)
    this._puffs = [];
    this._puffCursor = 0;
    for (let i = 0; i < 80; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      });
      const m = new THREE.Mesh(this._smokeGeo, mat);
      m.visible = false;
      m.renderOrder = 3;
      this.root.add(m);
      this._puffs.push({
        mesh: m,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.45,
        startScale: 0.5,
        endScale: 1.45,
        startOpacity: 0.72
      });
    }

    // 彩帶紙花粒子
    this._confetti = [];
    const palette = [0xff4d6d, 0xffd166, 0x06d6a0, 0x38bdf8, 0xc084fc, 0xffffff];
    for (let i = 0; i < 90; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1
      });
      const m = new THREE.Mesh(this._confettiGeo, mat);
      m.visible = false;
      this.root.add(m);
      this._confetti.push({
        mesh: m,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        life: 0,
        maxLife: 2.8
      });
    }
  }

  addSkidmark(x, y, z, heading, pitch = 0, color = 0x1b1e26, opacity = 0.54) {
    const slot = this._skidPool[this._skidCursor];
    this._skidCursor = (this._skidCursor + 1) % this._skidPool.length;
    slot.mesh.position.set(x, y + 0.045, z);
    slot.mesh.rotation.set(pitch, heading, 0, 'YXZ');
    slot.mat.color.setHex(color);
    slot.mat.opacity = opacity;
    slot.baseOpacity = opacity;
    slot.life = slot.maxLife;
    slot.mesh.visible = true;
  }

  spawnSmoke(x, y, z, vx = 0, vy = 1.4, vz = 0, color = 0xf4f7fb, startScale = 0.55, life = 0.46, opacity = 0.72) {
    const p = this._puffs[this._puffCursor];
    this._puffCursor = (this._puffCursor + 1) % this._puffs.length;
    p.active = true;
    p.mesh.visible = true;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(startScale);
    p.mat.color.setHex(color);
    p.mat.opacity = opacity;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.startScale = startScale;
    p.endScale = startScale * 2.25;
    p.startOpacity = opacity;
  }

  spawnConfetti(x, y, z, count = 84) {
    const n = Math.min(count, this._confetti.length);
    for (let i = 0; i < n; i++) {
      const c = this._confetti[i];
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 11;
      c.active = true;
      c.mesh.visible = true;
      c.mesh.position.set(
        x + (Math.random() - 0.5) * 6,
        y + 1.5 + Math.random() * 2.5,
        z + (Math.random() - 0.5) * 4
      );
      c.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.vx = Math.cos(ang) * spd;
      c.vy = 8.5 + Math.random() * 8.5;
      c.vz = Math.sin(ang) * spd;
      c.rx = (Math.random() - 0.5) * 14;
      c.ry = (Math.random() - 0.5) * 14;
      c.rz = (Math.random() - 0.5) * 14;
      c.maxLife = 2.4 + Math.random() * 1.1;
      c.life = c.maxLife;
      c.mat.opacity = 1;
    }
  }

  update(dt) {
    const d = Math.min(dt, 0.05);

    for (let i = 0; i < this._skidPool.length; i++) {
      const s = this._skidPool[i];
      if (!s.mesh.visible) continue;
      s.life -= d;
      if (s.life <= 0) {
        s.mesh.visible = false;
      } else {
        s.mat.opacity = s.baseOpacity * (s.life / s.maxLife);
      }
    }

    for (let i = 0; i < this._puffs.length; i++) {
      const p = this._puffs[i];
      if (!p.active) continue;
      p.life -= d;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const u = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * d;
      p.mesh.position.y += p.vy * d;
      p.mesh.position.z += p.vz * d;
      p.vy *= 0.96;
      const sc = p.startScale + (p.endScale - p.startScale) * u;
      p.mesh.scale.setScalar(sc);
      p.mat.opacity = p.startOpacity * (1 - u);
    }

    for (let i = 0; i < this._confetti.length; i++) {
      const c = this._confetti[i];
      if (!c.active) continue;
      c.life -= d;
      if (c.life <= 0) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.vy -= 13.5 * d;
      c.vx *= 0.985;
      c.vz *= 0.985;
      c.mesh.position.x += c.vx * d;
      c.mesh.position.y += c.vy * d;
      c.mesh.position.z += c.vz * d;
      c.mesh.rotation.x += c.rx * d;
      c.mesh.rotation.y += c.ry * d;
      c.mesh.rotation.z += c.rz * d;
      if (c.life < 0.6) {
        c.mat.opacity = c.life / 0.6;
      }
    }
  }

  clear() {
    for (const s of this._skidPool) s.mesh.visible = false;
    for (const p of this._puffs) { p.active = false; p.mesh.visible = false; }
    for (const c of this._confetti) { c.active = false; c.mesh.visible = false; }
  }

  dispose() {
    this.scene.remove(this.root);
    this._skidGeo.dispose();
    this._smokeGeo.dispose();
    this._confettiGeo.dispose();
    for (const s of this._skidPool) s.mat.dispose();
    for (const p of this._puffs) p.mat.dispose();
    for (const c of this._confetti) c.mat.dispose();
  }
}
