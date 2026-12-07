(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  global.addEventListener('DOMContentLoaded', () => {
    const canvas3D = document.getElementById('game-canvas-3d');
    const btnResetCam = document.getElementById('btn-reset-cam');

    const sim = new PetShop.GameSimulation();
    global.__petShopSim = sim;
    const loaded = sim.loadFromStorage();
    if (!loaded) {
      sim.initNewGame();
    }

    let renderer3D = null;
    const hud = new PetShop.HudController(sim, null);
    sim.onNotify = (msg, type) => hud.showToast(msg, type);
    sim.onStateChange = () => hud.refresh();

    function init3DRenderer() {
      if (renderer3D || !PetShop.THREE_LIB) return;
      renderer3D = new PetShop.ThreeRenderer(canvas3D, sim, PetShop.THREE_LIB);
      renderer3D.setActive(true);
      renderer3D.setStyle('3d-figurine');
      hud.setRenderer(renderer3D);
    }

    if (PetShop.THREE_LIB) {
      init3DRenderer();
    } else {
      global.addEventListener('petshop-three-ready', () => init3DRenderer());
    }

    btnResetCam.addEventListener('click', () => {
      if (renderer3D) renderer3D.resetCamera();
    });

    // === 3D 畫布滑鼠互動（旋轉縮放由 OrbitControls 負責，這裡只管點擊選取與預覽） ===
    let downX3D = 0;
    let downY3D = 0;
    let pointerDown3D = false;

    canvas3D.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas3D.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      pointerDown3D = true;
      downX3D = e.clientX;
      downY3D = e.clientY;
    });

    canvas3D.addEventListener('pointermove', (e) => {
      if (!renderer3D) return;
      const rect = canvas3D.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const g = renderer3D.screenToGrid(sx, sy);
      hud.updateHover(g.x, g.y);
    });

    canvas3D.addEventListener('pointerup', (e) => {
      if (!pointerDown3D || e.button !== 0 || !renderer3D) return;
      pointerDown3D = false;
      const dist = Math.hypot(e.clientX - downX3D, e.clientY - downY3D);
      if (dist < 6) {
        const rect = canvas3D.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const g = renderer3D.screenToGrid(sx, sy);
        if (sim.grid.isInside(g.x, g.y)) {
          hud.handleCanvasClick(g.x, g.y);
        } else {
          hud.selectFacility(null);
        }
      }
    });

    // 主迴圈
    let lastTime = performance.now();
    let hudTick = 0;

    function loop(now) {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      sim.update(dt);
      if (renderer3D) renderer3D.render();

      hudTick += dt;
      if (hudTick >= 0.2) {
        hudTick = 0;
        hud.refresh();
      }

      global.requestAnimationFrame(loop);
    }

    global.requestAnimationFrame(loop);
  });
})(window);
