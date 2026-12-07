(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  class ThreeRenderer {
    constructor(canvas, sim, threeLib) {
      this.canvas = canvas;
      this.sim = sim;
      this.THREE = threeLib.THREE;
      this.OrbitControls = threeLib.OrbitControls;
      this.GLTFLoader = threeLib.GLTFLoader;

      this.styleMode = '3d-figurine'; // '3d-figurine' | '3d-billboard'
      this.ready = false;
      this.active = false;

      this.hoverTile = null;
      this.buildPreview = null;
      this.selectedFacilityId = null;
      this.selectedStaffId = null;

      this.templates = {};
      this.billboardTextures = {};
      this.labelCache = new Map();

      this.facilityEntries = new Map();
      this.customerEntries = new Map();
      this.staffEntries = new Map();
      this.messEntries = new Map();
      this.groomPetEntries = new Map();
      this.hotelPetEntries = new Map();
      this.floatEntries = new Map();
      this.mascotEntry = null;

      this.roomGroup = null;
      this.roomCols = 0;
      this.roomRows = 0;
      this.roomThemeId = null;

      this._initScene();
      this._rebuildRoom();
      this._loadAssets();
      global.addEventListener('resize', () => this._resize());
    }

    _initScene() {
      const THREE = this.THREE;
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
      this.renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#faefd9');

      this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
      this.controls = new this.OrbitControls(this.camera, this.canvas);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 4.8;
      this.controls.maxDistance = 30;
      this.controls.maxPolarAngle = Math.PI * 0.46;
      this.controls.minPolarAngle = 0.25;

      this.raycaster = new THREE.Raycaster();
      this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

      const hemi = new THREE.HemisphereLight('#fffaf0', '#e3c89c', 1.15);
      this.scene.add(hemi);

      this.sunLight = new THREE.DirectionalLight('#fff5e0', 1.85);
      this.sunLight.position.set(8.5, 14.0, 9.5);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 1;
      this.sunLight.shadow.camera.far = 45;
      this.scene.add(this.sunLight);

      const fill = new THREE.DirectionalLight('#e0f2fe', 0.55);
      fill.position.set(-8, 6, -7);
      this.scene.add(fill);

      this._resize();
    }

    resetCamera() {
      const span = Math.max(this.sim.grid.cols, this.sim.grid.rows);
      const scale = span / 10;
      this.camera.position.set(8.6 * scale, 8.4 * scale, 9.6 * scale);
      this.controls.target.set(0, 0.45, 0);
      this.controls.update();
    }

    _resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const w = Math.max(1, parent.clientWidth);
      const h = Math.max(1, parent.clientHeight);
      this.viewW = w;
      this.viewH = h;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    setActive(flag) {
      this.active = flag;
      if (flag) this._resize();
    }

    setStyle(mode) {
      if (this.styleMode === mode) return;
      this.styleMode = mode;
      for (const [id, entry] of this.customerEntries) {
        this.scene.remove(entry.group);
        if (entry.petGroup) this.scene.remove(entry.petGroup);
        this.customerEntries.delete(id);
      }
      for (const [id, entry] of this.staffEntries) {
        this.scene.remove(entry.group);
        this.staffEntries.delete(id);
      }
      if (this.mascotEntry) {
        this.scene.remove(this.mascotEntry.group);
        this.mascotEntry = null;
      }
    }

    _gridToWorld(gx, gy) {
      const cols = this.sim.grid.cols;
      const rows = this.sim.grid.rows;
      return {
        x: gx - (cols - 1) * 0.5,
        z: gy - (rows - 1) * 0.5
      };
    }

    screenToGrid(sx, sy) {
      const ndc = new this.THREE.Vector2(
        (sx / this.viewW) * 2 - 1,
        -(sy / this.viewH) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = new this.THREE.Vector3();
      const ok = this.raycaster.ray.intersectPlane(this.floorPlane, hit);
      if (!ok) return { x: -1, y: -1, rawX: -1, rawY: -1 };
      const cols = this.sim.grid.cols;
      const rows = this.sim.grid.rows;
      return {
        x: Math.floor(hit.x + cols * 0.5),
        y: Math.floor(hit.z + rows * 0.5),
        rawX: hit.x + (cols - 1) * 0.5,
        rawY: hit.z + (rows - 1) * 0.5
      };
    }

    _rebuildRoom() {
      const THREE = this.THREE;
      const cols = this.sim.grid.cols;
      const rows = this.sim.grid.rows;
      const themeId = this.sim.decorTheme || 'warm_wood';
      const theme = PetShop.CONFIG.DECOR_THEMES[themeId] || PetShop.CONFIG.DECOR_THEMES.warm_wood;
      const tc = theme.colors;
      const sizeChanged = this.roomCols !== cols || this.roomRows !== rows;
      if (!sizeChanged && this.roomThemeId === themeId && this.roomGroup) return;

      if (this.roomGroup) {
        this.scene.remove(this.roomGroup);
      }
      this.roomCols = cols;
      this.roomRows = rows;
      this.roomThemeId = themeId;
      this.scene.background = new THREE.Color(tc.bg);
      const roomGroup = new THREE.Group();

      // 更新陰影覆蓋範圍
      const halfSpan = Math.max(cols, rows) * 0.65;
      this.sunLight.shadow.camera.left = -halfSpan;
      this.sunLight.shadow.camera.right = halfSpan;
      this.sunLight.shadow.camera.top = halfSpan;
      this.sunLight.shadow.camera.bottom = -halfSpan;
      this.sunLight.shadow.camera.updateProjectionMatrix();

      // 地基底座
      const baseGeo = new THREE.BoxGeometry(cols + 0.36, 0.28, rows + 0.36);
      const baseMat = new THREE.MeshStandardMaterial({ color: tc.base, roughness: 0.8 });
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.position.set(0, -0.15, 0);
      baseMesh.receiveShadow = true;
      roomGroup.add(baseMesh);

      // 地板磁磚
      const tileGeo = new THREE.BoxGeometry(0.985, 0.06, 0.985);
      const matEven = new THREE.MeshStandardMaterial({ color: tc.tileEven, roughness: 0.78 });
      const matOdd = new THREE.MeshStandardMaterial({ color: tc.tileOdd, roughness: 0.78 });
      const matEnt = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.65 });

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const isEnt = this.sim.grid.isEntranceTile(x, y);
          const m = isEnt ? matEnt : (x + y) % 2 === 0 ? matEven : matOdd;
          const tile = new THREE.Mesh(tileGeo, m);
          const wpos = this._gridToWorld(x, y);
          tile.position.set(wpos.x, isEnt ? -0.02 : -0.03, wpos.z);
          tile.receiveShadow = true;
          roomGroup.add(tile);
        }
      }

      // 門口標示
      const entCenter = this._gridToWorld((this.sim.grid.entranceTiles[0].x + this.sim.grid.entranceTiles[1].x) * 0.5, rows - 1);
      const entTex = this._makeTextTexture('入口 / 出口', {
        bg: '#ef4444', border: '#ffffff', color: '#ffffff', width: 256, height: 80, fontSize: 38
      });
      const entLabel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 0.55),
        new THREE.MeshBasicMaterial({ map: entTex, transparent: true })
      );
      entLabel.rotation.x = -Math.PI / 2;
      entLabel.position.set(entCenter.x, 0.015, entCenter.z);
      roomGroup.add(entLabel);

      // 兩面後牆
      const wallLeftMat = new THREE.MeshStandardMaterial({ color: tc.wallLeft, roughness: 0.8 });
      const wallRightMat = new THREE.MeshStandardMaterial({ color: tc.wallRight, roughness: 0.8 });

      const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, rows + 0.36), wallLeftMat);
      wallLeft.position.set(-cols * 0.5 - 0.09, 1.22, 0);
      wallLeft.receiveShadow = true;
      roomGroup.add(wallLeft);

      const wallRight = new THREE.Mesh(new THREE.BoxGeometry(cols + 0.36, 2.5, 0.18), wallRightMat);
      wallRight.position.set(0, 1.22, -rows * 0.5 - 0.09);
      wallRight.receiveShadow = true;
      roomGroup.add(wallRight);

      // 招牌與海報
      const signTex = this._makeShopSignTexture(theme);
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 0.88, 0.08),
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
      );
      signBoard.position.set(0.2, 1.55, -rows * 0.5 + 0.04);
      roomGroup.add(signBoard);

      const posterTex = this._makeTextTexture('用品・美容・毛孩住宿', {
        bg: '#ecfeff', border: '#0891b2', color: '#0e7490', width: 420, height: 110, fontSize: 30
      });
      const poster = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.72, 2.6),
        new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.5 })
      );
      poster.position.set(-cols * 0.5 + 0.04, 1.52, -0.3);
      roomGroup.add(poster);

      this.hoverMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.04, 0.96),
        new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.45 })
      );
      this.hoverMesh.visible = false;
      roomGroup.add(this.hoverMesh);

      this.previewMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.9, 1),
        new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.48 })
      );
      this.previewMesh.visible = false;
      roomGroup.add(this.previewMesh);

      this.previewArrow = new THREE.Group();
      const arrowCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.42, 12),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#92400e', emissiveIntensity: 0.35 })
      );
      arrowCone.rotation.x = Math.PI / 2;
      arrowCone.position.set(0, 0, 0.36);
      this.previewArrow.add(arrowCone);
      this.previewArrow.visible = false;
      roomGroup.add(this.previewArrow);

      this.selectMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.08, 1),
        new THREE.MeshBasicMaterial({ color: '#2563eb', transparent: true, opacity: 0.45 })
      );
      this.selectMesh.visible = false;
      roomGroup.add(this.selectMesh);

      this.staffSelectRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.46, 24),
        new THREE.MeshBasicMaterial({ color: '#0ea5e9', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      this.staffSelectRing.rotation.x = -Math.PI / 2;
      this.staffSelectRing.visible = false;
      roomGroup.add(this.staffSelectRing);

      this.roomGroup = roomGroup;
      this.scene.add(roomGroup);

      // 重建設施座標對齊新房間中心
      if (sizeChanged) {
        for (const [, entry] of this.facilityEntries) {
          this.scene.remove(entry.group);
        }
        this.facilityEntries.clear();
        this.resetCamera();
      }
    }

    _makeShopSignTexture(theme) {
      const tc = (theme && theme.colors) || PetShop.CONFIG.DECOR_THEMES.warm_wood.colors;
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = tc.signBg;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = tc.signBorder;
      ctx.lineWidth = 10;
      ctx.strokeRect(6, 6, c.width - 12, c.height - 12);

      ctx.fillStyle = tc.signBorder;
      ctx.beginPath();
      ctx.ellipse(94, 70, 18, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [dx, dy] of [[-18, -16], [-6, -24], [6, -24], [18, -16]]) {
        ctx.beginPath();
        ctx.arc(94 + dx, 70 + dy, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 54px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('華醫寵物旅館店', 360, 66);

      const tex = new this.THREE.CanvasTexture(c);
      tex.colorSpace = this.THREE.SRGBColorSpace;
      return tex;
    }

    _makeTextTexture(text, opts) {
      const c = document.createElement('canvas');
      c.width = opts.width || 256;
      c.height = opts.height || 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = opts.bg || '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      if (opts.border) {
        ctx.strokeStyle = opts.border;
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
      }
      ctx.fillStyle = opts.color || '#1e293b';
      ctx.font = `bold ${opts.fontSize || 28}px "Microsoft JhengHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, c.width * 0.5, c.height * 0.52);
      const tex = new this.THREE.CanvasTexture(c);
      tex.colorSpace = this.THREE.SRGBColorSpace;
      return tex;
    }

    _getCachedBadgeTexture(key, text, bg, border, fg) {
      if (this.labelCache.has(key)) return this.labelCache.get(key);
      const c = document.createElement('canvas');
      c.width = 280;
      c.height = 64;
      const ctx = c.getContext('2d');
      ctx.font = 'bold 26px "Microsoft JhengHei", sans-serif';
      const w = Math.min(268, Math.max(108, ctx.measureText(text).width + 36));
      const x = (c.width - w) * 0.5;

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(x, 8, w, 48, 16);
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, c.width * 0.5, 33);

      const tex = new this.THREE.CanvasTexture(c);
      tex.colorSpace = this.THREE.SRGBColorSpace;
      this.labelCache.set(key, tex);
      return tex;
    }

    _loadAssets() {
      const modelsData = global.PETSHOP_3D_MODELS || {};
      const loader = new this.GLTFLoader();
      const keys = Object.keys(modelsData);
      const tasks = keys.map((key) => {
        return new Promise((resolve) => {
          const bin = global.atob(modelsData[key]);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          loader.parse(
            bytes.buffer,
            '',
            (gltf) => {
              gltf.scene.traverse((ch) => {
                if (ch.isMesh) {
                  ch.castShadow = true;
                  ch.receiveShadow = true;
                }
              });
              this.templates[key] = gltf.scene;
              resolve();
            },
            () => resolve()
          );
        });
      });

      Promise.all(tasks).then(() => {
        this.ready = true;
      });
    }

    _createBillboardCharacter(texKey, height, shadowRadius) {
      const THREE = this.THREE;
      const wrap = new THREE.Group();

      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(shadowRadius, 18),
        new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.2 })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.015;
      wrap.add(shadow);

      const tex = this.billboardTextures[texKey] || this.billboardTextures.office;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.1 });
      const sp = new THREE.Sprite(mat);
      const img = tex && tex.image;
      const ratio = img && img.height ? img.width / img.height : 0.45;
      sp.scale.set(height * ratio, height, 1);
      sp.position.y = height * 0.5;
      wrap.add(sp);
      return wrap;
    }

    _rebuildCheckoutStaff(entry) {
      if (entry.staffNode) {
        entry.group.remove(entry.staffNode);
        entry.staffNode = null;
      }
      if (this.styleMode === '3d-billboard') {
        entry.staffNode = this._createBillboardCharacter('staff_manager', 1.12, 0.25);
        entry.staffNode.position.set(0, 0, -0.58);
      } else if (this.templates.char_manager) {
        entry.staffNode = this.templates.char_manager.clone();
        entry.staffNode.scale.setScalar(0.95);
        entry.staffNode.position.set(0, 0, -0.58);
      }
      if (entry.staffNode) entry.group.add(entry.staffNode);
      entry.staffStyle = this.styleMode;
    }

    _syncFacilities() {
      const THREE = this.THREE;
      const activeIds = new Set();

      for (const fac of this.sim.grid.facilities) {
        activeIds.add(fac.id);
        const def = PetShop.CONFIG.FACILITIES[fac.type];
        const sig = `${fac.type}_${fac.x}_${fac.y}_${fac.rotation}`;
        let entry = this.facilityEntries.get(fac.id);

        if (!entry || entry.sig !== sig) {
          if (entry) this.scene.remove(entry.group);
          const group = new THREE.Group();
          const wpos = this._gridToWorld(fac.x + (fac.w - 1) * 0.5, fac.y + (fac.h - 1) * 0.5);
          group.position.set(wpos.x, 0, wpos.z);
          group.rotation.y = (fac.rotation || 0) * (Math.PI / 2);

          const tpl = def && this.templates[def.glb];
          if (tpl) group.add(tpl.clone());

          entry = {
            id: fac.id,
            type: fac.type,
            sig,
            group,
            stockSprite: null,
            stockKey: null,
            progressSprite: null,
            progressKey: null
          };

          this.scene.add(group);
          this.facilityEntries.set(fac.id, entry);
        }

        if (fac.broken) {
          const sKey = 'fac_broken';
          if (entry.stockKey !== sKey) {
            entry.stockKey = sKey;
            const tex = this._getCachedBadgeTexture(sKey, '🔧 故障！點我修', '#dc2626', '#fef2f2', '#ffffff');
            if (!entry.stockSprite) {
              entry.stockSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
              entry.stockSprite.scale.set(1.28, 0.3, 1);
              entry.stockSprite.position.set(0, 1.7, 0);
              entry.group.add(entry.stockSprite);
            } else {
              entry.stockSprite.material.map = tex;
              entry.stockSprite.material.needsUpdate = true;
            }
          }
          entry.stockSprite.visible = true;
        } else if (fac.productId) {
          const prod = PetShop.CONFIG.PRODUCTS[fac.productId];
          const maxS = this.sim.grid.getFacilityMaxStock(fac);
          const lvlTag = (fac.level || 1) > 1 ? `★Lv.${fac.level} ` : '';
          const sKey = `${prod.id}_${fac.level || 1}_${fac.stock}/${maxS}`;
          if (entry.stockKey !== sKey) {
            entry.stockKey = sKey;
            const isOut = fac.stock === 0;
            const labelTxt = isOut ? '缺貨!點我' : `${lvlTag}${fac.stock}/${maxS}`;
            const tex = this._getCachedBadgeTexture(
              isOut ? 'stock_out' : `stock_${lvlTag}_${fac.stock}_${maxS}`,
              labelTxt,
              isOut ? '#dc2626' : (fac.level || 1) > 1 ? '#fef3c7' : 'rgba(255,255,255,0.92)',
              isOut ? '#ffffff' : (fac.level || 1) > 1 ? '#f59e0b' : '#d4a373',
              isOut ? '#ffffff' : '#334155'
            );
            if (!entry.stockSprite) {
              entry.stockSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
              entry.stockSprite.scale.set(1.18, 0.28, 1);
              entry.stockSprite.position.set(0, 1.66, 0);
              entry.group.add(entry.stockSprite);
            } else {
              entry.stockSprite.material.map = tex;
              entry.stockSprite.material.needsUpdate = true;
            }
          }
          entry.stockSprite.visible = true;
        } else if ((fac.level || 1) > 1) {
          const sKey = `fac_lv_${fac.level}`;
          if (entry.stockKey !== sKey) {
            entry.stockKey = sKey;
            const tex = this._getCachedBadgeTexture(sKey, `⚡ Lv.${fac.level}`, '#fef3c7', '#f59e0b', '#92400e');
            if (!entry.stockSprite) {
              entry.stockSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
              entry.stockSprite.scale.set(0.9, 0.24, 1);
              entry.stockSprite.position.set(0, 1.62, 0);
              entry.group.add(entry.stockSprite);
            } else {
              entry.stockSprite.material.map = tex;
              entry.stockSprite.material.needsUpdate = true;
            }
          }
          entry.stockSprite.visible = true;
        } else if (entry.stockSprite) {
          entry.stockSprite.visible = false;
          entry.stockKey = null;
        }

        if (fac.type === 'checkout') {
          const st = this.sim.checkoutStates[fac.id];
          const hasHelper = this.sim.staff.some((s) => s.state === 'AT_CHECKOUT' && s.targetFacilityId === fac.id);
          const working = st && st.progress > 0;
          const waitingManual = st && st.queue.length > 0 && !hasHelper && !working;
          const nextKey = working ? 'busy' : waitingManual ? 'wait' : '';
          if (nextKey) {
            if (entry.progressKey !== nextKey) {
              entry.progressKey = nextKey;
              const tex =
                nextKey === 'busy'
                  ? this._getCachedBadgeTexture('checkout_busy', '💵 結帳中...', '#dcfce7', '#16a34a', '#166534')
                  : this._getCachedBadgeTexture('checkout_wait', '💵 有人結帳!點我', '#fef3c7', '#d97706', '#92400e');
              if (!entry.progressSprite) {
                entry.progressSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
                entry.progressSprite.scale.set(1.22, 0.28, 1);
                entry.progressSprite.position.set(0, 1.48, 0);
                entry.group.add(entry.progressSprite);
              } else {
                entry.progressSprite.material.map = tex;
                entry.progressSprite.material.needsUpdate = true;
              }
            }
            entry.progressSprite.visible = true;
          } else if (entry.progressSprite) {
            entry.progressSprite.visible = false;
          }
        }
      }

      for (const [id, entry] of this.facilityEntries) {
        if (!activeIds.has(id)) {
          this.scene.remove(entry.group);
          this.facilityEntries.delete(id);
        }
      }
    }

    _syncCustomers() {
      const THREE = this.THREE;
      const activeIds = new Set();
      const petGlbMap = { dog: 'shiba_dog', cat: 'orange_cat', poodle: 'poodle_dog' };

      for (const c of this.sim.customers) {
        activeIds.add(c.id);
        let entry = this.customerEntries.get(c.id);
        if (!entry) {
          const group = new THREE.Group();
          let bodyNode = null;
          let bagMesh = null;

          if (this.styleMode === '3d-billboard') {
            bodyNode = this._createBillboardCharacter(c.archetypeId === 'vip' ? 'cat_lover' : c.archetypeId, 1.15, 0.24);
            group.add(bodyNode);
          } else {
            const tpl = this.templates[c.glb || 'char_office'];
            if (tpl) {
              bodyNode = tpl.clone();
              bodyNode.scale.setScalar(0.95);
              group.add(bodyNode);
            }
            bagMesh = new THREE.Mesh(
              new THREE.BoxGeometry(0.14, 0.16, 0.10),
              new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5 })
            );
            bagMesh.position.set(0.24, 0.26, 0);
            bagMesh.visible = false;
            group.add(bagMesh);
          }

          let petGroup = null;
          if (c.petType) {
            petGroup = new THREE.Group();
            if (this.styleMode === '3d-billboard') {
              petGroup.add(this._createBillboardCharacter(c.petType === 'cat' ? 'cat' : 'dog', 0.58, 0.16));
            } else {
              const pTpl = this.templates[petGlbMap[c.petType] || 'shiba_dog'];
              if (pTpl) {
                const pm = pTpl.clone();
                pm.scale.setScalar(0.78);
                petGroup.add(pm);
              }
            }
            this.scene.add(petGroup);
          }

          let roleSprite = null;
          if (c.specialRole) {
            const isInsp = c.specialRole === 'inspector';
            const rTex = this._getCachedBadgeTexture(
              `spec_${c.specialRole}`,
              isInsp ? '🕵️ 衛生稽查員' : '📸 雜誌記者',
              isInsp ? '#0f766e' : '#6d28d9',
              '#fde047',
              '#ffffff'
            );
            roleSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: rTex, transparent: true }));
            roleSprite.scale.set(1.3, 0.3, 1);
            roleSprite.position.set(0, 1.34, 0);
            group.add(roleSprite);
          }

          this.scene.add(group);
          entry = {
            group, bodyNode, bagMesh, petGroup, roleSprite,
            bubbleSprite: null, bubbleKey: null,
            lastX: c.x, lastY: c.y, yaw: 0
          };
          this.customerEntries.set(c.id, entry);
        }

        const wpos = this._gridToWorld(c.x, c.y);
        const moving = c.path && c.path.length > 0;
        const bob = moving ? Math.abs(Math.sin(c.walkPhase)) * 0.07 : 0;

        const dx = c.x - entry.lastX;
        const dz = c.y - entry.lastY;
        if (Math.hypot(dx, dz) > 0.002) {
          entry.yaw = Math.atan2(dx, dz);
          entry.lastX = c.x;
          entry.lastY = c.y;
        }

        entry.group.position.set(wpos.x, bob, wpos.z);
        if (this.styleMode === '3d-figurine' && entry.bodyNode) {
          entry.bodyNode.rotation.y = entry.yaw;
          if (entry.bagMesh) entry.bagMesh.visible = c.cart.length > 0;
        }

        if (entry.petGroup) {
          entry.petGroup.visible = Boolean(c.petActive);
          if (c.petActive) {
            const ppos = this._gridToWorld(c.petX, c.petY);
            const pBob = moving ? Math.abs(Math.sin(c.walkPhase + 1.2)) * 0.05 : 0;
            entry.petGroup.position.set(ppos.x, pBob, ppos.z);
            if (this.styleMode === '3d-figurine') entry.petGroup.rotation.y = entry.yaw;
          }
        }

        if (c.bubble) {
          const bKey = `b_${c.bubble.icon}_${c.bubble.text}_${c.bubble.tone}`;
          if (entry.bubbleKey !== bKey) {
            entry.bubbleKey = bKey;
            const bg = c.bubble.tone === 'bad' ? '#fee2e2' : c.bubble.tone === 'good' ? '#dcfce7' : c.bubble.tone === 'warn' ? '#fef3c7' : '#ffffff';
            const border = c.bubble.tone === 'bad' ? '#ef4444' : c.bubble.tone === 'good' ? '#22c55e' : '#d97706';
            const tex = this._getCachedBadgeTexture(bKey, `${c.bubble.icon} ${c.bubble.text}`, bg, border, '#1e293b');
            if (!entry.bubbleSprite) {
              entry.bubbleSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
              entry.bubbleSprite.scale.set(1.4, 0.34, 1);
              entry.bubbleSprite.position.set(0, c.specialRole ? 1.68 : 1.44, 0);
              entry.group.add(entry.bubbleSprite);
            } else {
              entry.bubbleSprite.material.map = tex;
              entry.bubbleSprite.material.needsUpdate = true;
            }
          }
          entry.bubbleSprite.visible = true;
        } else if (entry.bubbleSprite) {
          entry.bubbleSprite.visible = false;
        }
      }

      for (const [id, entry] of this.customerEntries) {
        if (!activeIds.has(id)) {
          this.scene.remove(entry.group);
          if (entry.petGroup) this.scene.remove(entry.petGroup);
          this.customerEntries.delete(id);
        }
      }
    }

    _syncStaff() {
      const THREE = this.THREE;
      const activeIds = new Set();

      for (const s of this.sim.staff) {
        activeIds.add(s.id);
        let entry = this.staffEntries.get(s.id);
        if (!entry) {
          const group = new THREE.Group();
          let bodyNode = null;
          if (this.styleMode === '3d-billboard') {
            bodyNode = this._createBillboardCharacter('staff_manager', 1.12, 0.24);
            group.add(bodyNode);
          } else {
            const tplKey = s.role === 'groomer' ? 'char_groomer' : 'char_staff';
            const tpl = this.templates[tplKey];
            if (tpl) {
              bodyNode = tpl.clone();
              bodyNode.scale.setScalar(0.95);
              group.add(bodyNode);
            }
          }

          const tagTex = this._getCachedBadgeTexture(
            `staff_${s.role}`,
            s.role === 'groomer' ? '美容師' : s.role === 'cashier' ? '收銀員' : s.role === 'stocker' ? '理貨員' : '工讀生',
            '#7c2d12', '#fbbf24', '#ffffff'
          );
          const tagSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, transparent: true }));
          tagSprite.scale.set(0.9, 0.22, 1);
          tagSprite.position.set(0, 1.32, 0);
          group.add(tagSprite);

          const boxMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.24, 0.28),
            new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.65 })
          );
          boxMesh.position.set(0, 0.48, 0.22);
          boxMesh.visible = false;
          group.add(boxMesh);

          // 掃把道具（清掃地板時拿在手上）
          const broomGroup = new THREE.Group();
          const stick = new THREE.Mesh(
            new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8),
            new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.6 })
          );
          stick.position.set(0, 0.36, 0);
          broomGroup.add(stick);
          const brush = new THREE.Mesh(
            new THREE.ConeGeometry(0.11, 0.16, 10),
            new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.8 })
          );
          brush.position.set(0, 0.06, 0);
          broomGroup.add(brush);
          broomGroup.position.set(0.24, 0.05, 0.24);
          broomGroup.rotation.x = 0.42;
          broomGroup.visible = false;
          group.add(broomGroup);

          const actionSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
          actionSprite.scale.set(1.25, 0.28, 1);
          actionSprite.position.set(0, 1.62, 0);
          actionSprite.visible = false;
          group.add(actionSprite);

          this.scene.add(group);
          entry = {
            group, bodyNode, boxMesh, broomGroup, actionSprite, actionKey: '',
            lastX: s.x, lastY: s.y, yaw: 0
          };
          this.staffEntries.set(s.id, entry);
        }

        const wpos = this._gridToWorld(s.x, s.y);
        const moving = s.path && s.path.length > 0;
        const bob =
          moving || s.state === 'GROOMING' ? Math.abs(Math.sin(s.walkPhase)) * 0.06 : 0;

        const dx = s.x - entry.lastX;
        const dz = s.y - entry.lastY;
        if (Math.hypot(dx, dz) > 0.002) {
          entry.yaw = Math.atan2(dx, dz);
          entry.lastX = s.x;
          entry.lastY = s.y;
        }

        const sway = s.state === 'GROOMING' ? Math.sin(performance.now() * 0.01) * 0.05 : 0;
        entry.group.position.set(wpos.x + sway, bob, wpos.z);
        if (this.styleMode === '3d-figurine' && entry.bodyNode) {
          entry.bodyNode.rotation.y = entry.yaw;
        }
        if (entry.boxMesh) {
          entry.boxMesh.visible = s.state === 'TO_RESTOCK';
        }
        if (entry.broomGroup) {
          const isClean = s.state === 'TO_CLEAN' || s.state === 'CLEANING';
          entry.broomGroup.visible = isClean;
          if (s.state === 'CLEANING') {
            entry.broomGroup.rotation.z = Math.sin(performance.now() * 0.015) * 0.45;
          } else {
            entry.broomGroup.rotation.z = 0;
          }
        }
        if (entry.actionSprite) {
          const txt = s.actionText || '';
          if (txt) {
            if (entry.actionKey !== txt) {
              entry.actionKey = txt;
              const tex = this._getCachedBadgeTexture(`act_${txt}`, txt, '#eff6ff', '#3b82f6', '#1e3a8a');
              entry.actionSprite.material.map = tex;
              entry.actionSprite.material.needsUpdate = true;
            }
            entry.actionSprite.visible = true;
          } else {
            entry.actionSprite.visible = false;
          }
        }
      }

      for (const [id, entry] of this.staffEntries) {
        if (!activeIds.has(id)) {
          this.scene.remove(entry.group);
          this.staffEntries.delete(id);
        }
      }
    }

    _syncMessesAndSpecialPets() {
      const THREE = this.THREE;
      // 1. 地面髒污（泥巴腳印／掉落毛球／水漬）
      const messIds = new Set();
      for (const m of this.sim.messes) {
        messIds.add(m.id);
        if (!this.messEntries.has(m.id)) {
          const g = new THREE.Group();
          const kind = m.kind || 'pawprints';
          if (kind === 'puddle') {
            const pud = new THREE.Mesh(
              new THREE.CircleGeometry(0.32, 16),
              new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.15, transparent: true, opacity: 0.72 })
            );
            pud.rotation.x = -Math.PI / 2;
            pud.position.y = 0.02;
            g.add(pud);
          } else if (kind === 'furball') {
            for (const [fx, fz, r] of [[-0.08, 0, 0.11], [0.09, 0.06, 0.09], [0.02, -0.09, 0.08]]) {
              const fb = new THREE.Mesh(
                new THREE.SphereGeometry(r, 8, 6),
                new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.9 })
              );
              fb.scale.set(1.1, 0.65, 1.1);
              fb.position.set(fx, r * 0.5, fz);
              g.add(fb);
            }
          } else {
            for (const [px, pz] of [[-0.14, -0.10], [0.06, -0.02], [-0.04, 0.12], [0.16, 0.14]]) {
              const spot = new THREE.Mesh(
                new THREE.CircleGeometry(0.11, 10),
                new THREE.MeshBasicMaterial({ color: '#78350f', transparent: true, opacity: 0.75 })
              );
              spot.rotation.x = -Math.PI / 2;
              spot.position.set(px, 0.02, pz);
              g.add(spot);
            }
          }

          const lbl = kind === 'puddle' ? '💧 水漬' : kind === 'furball' ? '🧶 毛球' : '🐾 腳印';
          const bg = kind === 'puddle' ? '#e0f2fe' : '#fef3c7';
          const bd = kind === 'puddle' ? '#0284c7' : '#b45309';
          const tex = this._getCachedBadgeTexture(`mess_${kind}`, lbl, bg, bd, '#1e293b');
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
          sp.scale.set(0.85, 0.22, 1);
          sp.position.set(0, 0.36, 0);
          g.add(sp);

          const wpos = this._gridToWorld(m.x, m.y);
          g.position.set(wpos.x, 0, wpos.z);
          this.scene.add(g);
          this.messEntries.set(m.id, g);
        }
      }
      for (const [id, g] of this.messEntries) {
        if (!messIds.has(id)) {
          this.scene.remove(g);
          this.messEntries.delete(id);
        }
      }

      // 2. 美容檯／吹剪桌上的毛孩
      const petGlbMap = { dog: 'shiba_dog', cat: 'orange_cat', poodle: 'poodle_dog' };
      const groomIds = new Set();
      const nowMs = performance.now();
      for (const job of this.sim.groomJobs) {
        if (job.stage !== 'BATHING' && job.stage !== 'TRIMMING') continue;
        const facId = job.stage === 'BATHING' ? job.tubId : job.tableId;
        const fac = this.sim.grid.getFacilityById(facId);
        if (!fac) continue;

        groomIds.add(job.id);
        let entry = this.groomPetEntries.get(job.id);
        if (!entry) {
          const group = new THREE.Group();
          const pTpl = this.templates[petGlbMap[job.petType] || 'shiba_dog'];
          if (pTpl) {
            const pm = pTpl.clone();
            pm.scale.setScalar(0.88);
            group.add(pm);
          }

          // 洗澡時可愛泡泡環繞效果
          const foamGroup = new THREE.Group();
          const foamMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, transparent: true, opacity: 0.9 });
          for (const [fx, fy, fz, r] of [
            [-0.22, 0.28, 0.14, 0.11],
            [0.24, 0.32, -0.1, 0.10],
            [0.05, 0.45, 0.22, 0.09],
            [-0.14, 0.18, -0.2, 0.12]
          ]) {
            const sph = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), foamMat);
            sph.position.set(fx, fy, fz);
            foamGroup.add(sph);
          }
          group.add(foamGroup);

          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
          sp.scale.set(1.36, 0.32, 1);
          sp.position.set(0, 1.15, 0);
          group.add(sp);

          this.scene.add(group);
          entry = { group, foamGroup, sp, badgeKey: '' };
          this.groomPetEntries.set(job.id, entry);
        }

        const pct = Math.min(99, Math.round((job.timer / Math.max(0.1, job.duration)) * 100));
        const bKey = `g_${job.stage}_${Math.floor(pct / 10) * 10}`;
        if (entry.badgeKey !== bKey) {
          entry.badgeKey = bKey;
          const lbl = job.stage === 'BATHING' ? `🫧 泡泡浴 ${pct}%` : `✂️ 吹剪造型 ${pct}%`;
          const tex = this._getCachedBadgeTexture(bKey, lbl, '#fdf2f8', '#ec4899', '#9d174d');
          entry.sp.material.map = tex;
          entry.sp.material.needsUpdate = true;
        }
        entry.foamGroup.visible = job.stage === 'BATHING';
        if (entry.foamGroup.visible) {
          entry.foamGroup.rotation.y = nowMs * 0.002;
        }
        const wpos = this._gridToWorld(fac.x + (fac.w - 1) * 0.5, fac.y + (fac.h - 1) * 0.5);
        const bounce = Math.abs(Math.sin(nowMs * 0.008)) * 0.06;
        entry.group.position.set(wpos.x, (job.stage === 'BATHING' ? 0.72 : 0.78) + bounce, wpos.z);
      }
      for (const [id, entry] of this.groomPetEntries) {
        if (!groomIds.has(id)) {
          this.scene.remove(entry.group);
          this.groomPetEntries.delete(id);
        }
      }

      // 3. 寵物住宿套房裡的毛孩
      const hotelIds = new Set();
      for (const stay of this.sim.hotelStays) {
        const room = this.sim.grid.getFacilityById(stay.roomId);
        if (!room) continue;
        hotelIds.add(stay.id);
        let entry = this.hotelPetEntries.get(stay.id);
        if (!entry) {
          const group = new THREE.Group();
          const pTpl = this.templates[petGlbMap[stay.petType] || 'shiba_dog'];
          if (pTpl) {
            const pm = pTpl.clone();
            pm.scale.setScalar(0.86);
            group.add(pm);
          }
          const feeLbl = stay.fee ? `🏨 入住中 +$${stay.fee}` : '🏨 舒適入住中';
          const tex = this._getCachedBadgeTexture(`hotel_${stay.fee || 600}`, feeLbl, '#fef3c7', '#d97706', '#92400e');
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
          sp.scale.set(1.36, 0.32, 1);
          sp.position.set(0, 1.48, 0);
          group.add(sp);
          const wpos = this._gridToWorld(room.x + (room.w - 1) * 0.5, room.y + (room.h - 1) * 0.5);
          const ang = (room.rotation || 0) * (Math.PI / 2);
          const offX = -0.26 * Math.cos(ang);
          const offZ = 0.26 * Math.sin(ang);
          group.position.set(wpos.x + offX, 0.24, wpos.z + offZ);
          group.rotation.y = ang;
          this.scene.add(group);
          entry = { group, baseX: wpos.x + offX, baseZ: wpos.z + offZ };
          this.hotelPetEntries.set(stay.id, entry);
        }
        entry.group.position.y = 0.24 + Math.abs(Math.sin(nowMs * 0.004 + stay.id)) * 0.03;
      }
      for (const [id, entry] of this.hotelPetEntries) {
        if (!hotelIds.has(id)) {
          this.scene.remove(entry.group);
          this.hotelPetEntries.delete(id);
        }
      }
    }

    _syncFloatingTexts() {
      const THREE = this.THREE;
      const activeIds = new Set();
      for (const ft of this.sim.floatingTexts) {
        activeIds.add(ft.id);
        let sp = this.floatEntries.get(ft.id);
        if (!sp) {
          const tex = this._getCachedBadgeTexture(
            `ft_${ft.text}_${ft.color}`,
            ft.text,
            'rgba(255,255,255,0.9)',
            ft.color,
            ft.color
          );
          sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
          sp.scale.set(1.3, 0.32, 1);
          this.scene.add(sp);
          this.floatEntries.set(ft.id, sp);
        }
        const progress = 1 - ft.life / ft.maxLife;
        const wpos = this._gridToWorld(ft.gx, ft.gy);
        sp.position.set(wpos.x, 1.55 + progress * 0.9, wpos.z);
        sp.material.opacity = Math.max(0, 1 - progress * 0.9);
      }

      for (const [id, sp] of this.floatEntries) {
        if (!activeIds.has(id)) {
          this.scene.remove(sp);
          sp.material.dispose();
          this.floatEntries.delete(id);
        }
      }
    }

    _syncHelpers() {
      const selStaff = this.selectedStaffId ? this.sim.staff.find((s) => s.id === this.selectedStaffId) : null;

      if (this.hoverTile && this.sim.grid.isInside(this.hoverTile.x, this.hoverTile.y)) {
        const wpos = this._gridToWorld(this.hoverTile.x, this.hoverTile.y);
        this.hoverMesh.visible = true;
        this.hoverMesh.position.set(wpos.x, 0.025, wpos.z);
        if (selStaff) {
          const ok = this.sim.grid.isWalkable(this.hoverTile.x, this.hoverTile.y);
          this.hoverMesh.material.color.set(ok ? '#22c55e' : '#ef4444');
        } else {
          this.hoverMesh.material.color.set('#f59e0b');
        }
      } else {
        this.hoverMesh.visible = false;
      }

      if (this.staffSelectRing) {
        if (selStaff) {
          const wpos = this._gridToWorld(selStaff.x, selStaff.y);
          const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.08;
          this.staffSelectRing.visible = true;
          this.staffSelectRing.position.set(wpos.x, 0.035, wpos.z);
          this.staffSelectRing.scale.set(pulse, pulse, 1);
        } else {
          this.staffSelectRing.visible = false;
        }
      }

      if (this.buildPreview) {
        const { w, h } = this.sim.grid.getDimensions(this.buildPreview.type, this.buildPreview.rotation);
        const wpos = this._gridToWorld(this.buildPreview.x + (w - 1) * 0.5, this.buildPreview.y + (h - 1) * 0.5);
        this.previewMesh.visible = true;
        this.previewMesh.scale.set(w * 0.94, 0.95, h * 0.94);
        this.previewMesh.position.set(wpos.x, 0.48, wpos.z);
        this.previewMesh.material.color.set(this.buildPreview.valid ? '#22c55e' : '#ef4444');
        if (this.previewArrow) {
          this.previewArrow.visible = true;
          this.previewArrow.position.set(wpos.x, 1.15, wpos.z);
          this.previewArrow.rotation.y = (this.buildPreview.rotation || 0) * (Math.PI / 2);
        }
      } else {
        this.previewMesh.visible = false;
        if (this.previewArrow) this.previewArrow.visible = false;
      }

      const sel = this.selectedFacilityId ? this.sim.grid.getFacilityById(this.selectedFacilityId) : null;
      if (sel) {
        const wpos = this._gridToWorld(sel.x + (sel.w - 1) * 0.5, sel.y + (sel.h - 1) * 0.5);
        this.selectMesh.visible = true;
        this.selectMesh.scale.set(sel.w * 1.02, 0.06, sel.h * 1.02);
        this.selectMesh.position.set(wpos.x, 0.03, wpos.z);
      } else {
        this.selectMesh.visible = false;
      }
    }

    _syncMascot() {
      const THREE = this.THREE;
      const m = this.sim.mascot;
      const breedDef = PetShop.CONFIG.MASCOT.breeds[m.breed] || PetShop.CONFIG.MASCOT.breeds.dog;
      const sig = `${this.styleMode}_${m.breed}`;

      if (!this.mascotEntry || this.mascotEntry.sig !== sig) {
        if (this.mascotEntry) this.scene.remove(this.mascotEntry.group);
        const group = new THREE.Group();
        let bodyNode = null;
        if (this.styleMode === '3d-billboard') {
          bodyNode = this._createBillboardCharacter(breedDef.sprite, 0.68, 0.2);
          group.add(bodyNode);
        } else {
          const tpl = this.templates[breedDef.glb];
          if (tpl) {
            bodyNode = tpl.clone();
            bodyNode.scale.setScalar(0.92);
            group.add(bodyNode);
          }
        }
        const tagSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
        tagSprite.scale.set(1.32, 0.30, 1);
        tagSprite.position.set(0, 1.05, 0);
        group.add(tagSprite);

        const bubbleSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
        bubbleSprite.scale.set(1.35, 0.32, 1);
        bubbleSprite.position.set(0, 1.38, 0);
        bubbleSprite.visible = false;
        group.add(bubbleSprite);

        this.scene.add(group);
        this.mascotEntry = {
          sig, group, bodyNode, tagSprite, tagKey: '',
          bubbleSprite, bubbleKey: '', lastX: m.x, lastY: m.y, yaw: 0
        };
      }

      const entry = this.mascotEntry;
      const tKey = `mascot_${m.name}_${m.level}`;
      if (entry.tagKey !== tKey) {
        entry.tagKey = tKey;
        const tex = this._getCachedBadgeTexture(tKey, `🐾 ${m.name} Lv.${m.level}`, '#fef3c7', '#f59e0b', '#7c2d12');
        entry.tagSprite.material.map = tex;
        entry.tagSprite.material.needsUpdate = true;
      }

      if (m.bubble) {
        const bKey = `mb_${m.bubble.icon}_${m.bubble.text}`;
        if (entry.bubbleKey !== bKey) {
          entry.bubbleKey = bKey;
          const tex = this._getCachedBadgeTexture(bKey, `${m.bubble.icon} ${m.bubble.text}`, '#fdf2f8', '#ec4899', '#9d174d');
          entry.bubbleSprite.material.map = tex;
          entry.bubbleSprite.material.needsUpdate = true;
        }
        entry.bubbleSprite.visible = true;
      } else {
        entry.bubbleSprite.visible = false;
      }

      const wpos = this._gridToWorld(m.x, m.y);
      const moving = m.path && m.path.length > 0;
      const bob = moving ? Math.abs(Math.sin(m.walkPhase)) * 0.06 : 0;
      const dx = m.x - entry.lastX;
      const dz = m.y - entry.lastY;
      if (Math.hypot(dx, dz) > 0.002) {
        entry.yaw = Math.atan2(dx, dz);
        entry.lastX = m.x;
        entry.lastY = m.y;
      }
      entry.group.position.set(wpos.x, bob, wpos.z);
      if (this.styleMode === '3d-figurine' && entry.bodyNode) {
        entry.bodyNode.rotation.y = entry.yaw;
      }
    }

    render() {
      if (!this.active) return;
      if (this.roomCols !== this.sim.grid.cols || this.roomRows !== this.sim.grid.rows || this.roomThemeId !== this.sim.decorTheme) {
        this._rebuildRoom();
      }
      if (this.ready) {
        this._syncFacilities();
        this._syncStaff();
        this._syncMascot();
        this._syncCustomers();
        this._syncMessesAndSpecialPets();
        this._syncFloatingTexts();
      }
      this._syncHelpers();
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  }

  PetShop.ThreeRenderer = ThreeRenderer;
})(window);
