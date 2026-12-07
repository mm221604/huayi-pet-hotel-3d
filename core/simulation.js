(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  class GameSimulation {
    constructor() {
      const cfg = PetShop.CONFIG;
      this.grid = new PetShop.GridManager(10, 10);
      this.day = 1;
      this.minute = cfg.OPEN_MINUTE;
      this.phase = 'PREP'; // 'PREP' | 'OPEN' | 'SUMMARY'
      this.speed = 1;
      this.money = cfg.START_MONEY;
      this.reputation = cfg.START_REPUTATION;
      this.totalRevenue = 0;
      this.starLevel = 1;
      this.expansionLevel = 0;

      this.warehouseStock = Object.assign({}, cfg.INITIAL_WAREHOUSE);
      this.priceTier = {};
      for (const pid in cfg.PRODUCTS) {
        this.priceTier[pid] = 'normal';
      }

      this.staff = [];
      this.nextStaffId = 1;

      this.customers = [];
      this.nextCustomerId = 1;
      this.checkoutStates = {};
      this.messes = [];
      this.nextMessId = 1;
      this.groomJobs = [];
      this.nextGroomId = 1;
      this.hotelStays = [];
      this.nextHotelId = 1;

      this.floatingTexts = [];
      this.nextFloatId = 1;

      this.currentEvent = cfg.EVENTS[0];
      this.pendingFansEvent = false;
      this.corgiSatisfiedToday = false;

      this.decorTheme = 'warm_wood';
      this.ownedThemes = ['warm_wood'];
      this.acMode = 'comfort';
      this.activeAd = null;
      this.pendingMagazineBoost = false;
      this.magazineBoostToday = false;
      this.specialVisitsToday = { inspectorDone: false, reporterDone: false, logs: [] };
      this.breakdownTimer = 28;
      this.checkoutNoStaffNotified = false;
      this.warehouseEmptyWarnTimer = 0;

      this.mascot = this._defaultMascot();
      this.dailyQuests = [];
      this.encyclopedia = { visits: {}, claimed: {} };

      this.spawnTimerMin = 5;
      this.todayStats = this._emptyStats();
      this._generateDailyQuests();
      this.mascot.mood = Math.max(60, this.mascot.mood);
      this.mascot.hunger = Math.max(60, this.mascot.hunger);
      this.onNotify = null;
      this.onStateChange = null;
    }

    _defaultMascot() {
      const cfg = PetShop.CONFIG.MASCOT;
      return {
        name: cfg.defaultName,
        breed: cfg.defaultBreed,
        level: 1,
        exp: 0,
        mood: 85,
        hunger: 85,
        x: 6,
        y: 8,
        facingLeft: true,
        walkPhase: 0,
        path: [],
        waitTimer: 1.5,
        bubble: null,
        bubbleTimer: 0,
        cooldowns: { pet: 0, feed: 0, play: 0 }
      };
    }

    _emptyStats() {
      return {
        retailRevenue: 0,
        groomRevenue: 0,
        hotelRevenue: 0,
        wholesaleCost: 0,
        emergencyCost: 0,
        supplyCost: 0,
        facilityCost: 0,
        staffWage: 0,
        customersServed: 0,
        customersLost: 0,
        itemsSold: 0,
        groomsDone: 0,
        hotelCheckins: 0,
        mascotCares: 0,
        restockActions: 0,
        cleanedMesses: 0,
        adCost: 0,
        repairCost: 0,
        specialBonusNet: 0,
        finalRating: null,
        rent: 250,
        utility: 80,
        netProfit: 0
      };
    }

    initNewGame() {
      const cfg = PetShop.CONFIG;
      this.grid = new PetShop.GridManager(10, 10);
      for (const item of cfg.INITIAL_LAYOUT) {
        this.grid.placeFacility(item.type, item.x, item.y, item.rotation, item.stock, null, item.productId);
      }
      this.day = 1;
      this.minute = cfg.OPEN_MINUTE;
      this.phase = 'PREP';
      this.speed = 1;
      this.money = cfg.START_MONEY;
      this.reputation = cfg.START_REPUTATION;
      this.totalRevenue = 0;
      this.starLevel = 1;
      this.expansionLevel = 0;
      this.warehouseStock = Object.assign({}, cfg.INITIAL_WAREHOUSE);
      this.priceTier = {};
      for (const pid in cfg.PRODUCTS) this.priceTier[pid] = 'normal';
      this.staff = [];
      this.nextStaffId = 1;
      this.customers = [];
      this.checkoutStates = {};
      this.messes = [];
      this.groomJobs = [];
      this.hotelStays = [];
      this.floatingTexts = [];
      this.currentEvent = cfg.EVENTS[0];
      this.pendingFansEvent = false;
      this.decorTheme = 'warm_wood';
      this.ownedThemes = ['warm_wood'];
      this.acMode = 'comfort';
      this.activeAd = null;
      this.pendingMagazineBoost = false;
      this.magazineBoostToday = false;
      this.specialVisitsToday = { inspectorDone: false, reporterDone: false, logs: [] };
      this.breakdownTimer = 28;
      this.checkoutNoStaffNotified = false;
      this.warehouseEmptyWarnTimer = 0;
      this.mascot = this._defaultMascot();
      this.encyclopedia = { visits: {}, claimed: {} };
      this.todayStats = this._emptyStats();
      this._generateDailyQuests();
      this.mascot.mood = Math.max(60, this.mascot.mood);
      this.mascot.hunger = Math.max(60, this.mascot.hunger);
      this.save();
    }

    notify(msg, type = 'info') {
      if (this.onNotify) this.onNotify(msg, type);
    }

    save() {
      PetShop.Storage.save(this.serialize());
    }

    loadFromStorage() {
      const saved = PetShop.Storage.load();
      if (!saved) return false;
      this.deserialize(saved);
      return true;
    }

    serialize() {
      return {
        version: 4,
        day: this.day,
        money: this.money,
        reputation: this.reputation,
        totalRevenue: this.totalRevenue,
        starLevel: this.starLevel,
        expansionLevel: this.expansionLevel,
        phase: this.phase === 'OPEN' ? 'PREP' : this.phase,
        warehouseStock: this.warehouseStock,
        priceTier: this.priceTier,
        decorTheme: this.decorTheme,
        ownedThemes: this.ownedThemes,
        acMode: this.acMode,
        activeAd: this.activeAd,
        pendingMagazineBoost: this.pendingMagazineBoost,
        magazineBoostToday: this.magazineBoostToday,
        specialVisitsToday: this.specialVisitsToday,
        staff: this.staff.map((s) => ({
          id: s.id,
          role: s.role,
          level: s.level || 1,
          mood: typeof s.mood === 'number' ? Math.round(s.mood) : 82,
          wageBonus: s.wageBonus || 0,
          homeX: typeof s.homeX === 'number' ? s.homeX : null,
          homeY: typeof s.homeY === 'number' ? s.homeY : null
        })),
        nextStaffId: this.nextStaffId,
        currentEventId: this.currentEvent ? this.currentEvent.id : 'sunny',
        pendingFansEvent: this.pendingFansEvent,
        mascot: {
          name: this.mascot.name,
          breed: this.mascot.breed,
          level: this.mascot.level,
          exp: this.mascot.exp,
          mood: this.mascot.mood,
          hunger: this.mascot.hunger
        },
        dailyQuests: this.dailyQuests,
        encyclopedia: this.encyclopedia,
        todayStats: this.todayStats,
        grid: this.grid.serialize()
      };
    }

    deserialize(data) {
      const cfg = PetShop.CONFIG;
      this.day = data.day || 1;
      this.money = typeof data.money === 'number' ? data.money : cfg.START_MONEY;
      this.reputation = typeof data.reputation === 'number' ? data.reputation : cfg.START_REPUTATION;
      this.totalRevenue = typeof data.totalRevenue === 'number' ? data.totalRevenue : 0;
      this.starLevel = typeof data.starLevel === 'number' ? data.starLevel : 1;
      this.expansionLevel = typeof data.expansionLevel === 'number' ? data.expansionLevel : 0;
      this.phase = data.phase === 'SUMMARY' ? 'SUMMARY' : 'PREP';
      this.minute = this.phase === 'SUMMARY' ? cfg.CLOSE_MINUTE : cfg.OPEN_MINUTE;
      this.speed = 1;

      this.warehouseStock = Object.assign({}, cfg.INITIAL_WAREHOUSE, data.warehouseStock || {});
      this.priceTier = {};
      for (const pid in cfg.PRODUCTS) {
        this.priceTier[pid] = (data.priceTier && data.priceTier[pid]) || 'normal';
      }

      this.decorTheme = data.decorTheme && cfg.DECOR_THEMES[data.decorTheme] ? data.decorTheme : 'warm_wood';
      this.ownedThemes = Array.isArray(data.ownedThemes) && data.ownedThemes.length > 0 ? data.ownedThemes.slice() : ['warm_wood'];
      if (!this.ownedThemes.includes('warm_wood')) this.ownedThemes.unshift('warm_wood');
      this.acMode = data.acMode && cfg.AC_MODES[data.acMode] ? data.acMode : 'comfort';
      this.activeAd = data.activeAd || null;
      this.pendingMagazineBoost = Boolean(data.pendingMagazineBoost);
      this.magazineBoostToday = Boolean(data.magazineBoostToday);
      this.specialVisitsToday = data.specialVisitsToday || { inspectorDone: false, reporterDone: false, logs: [] };
      this.breakdownTimer = 28;

      this.grid.deserialize(data.grid);
      for (const fac of this.grid.facilities) {
        fac.broken = false;
      }

      this.staff = [];
      this.nextStaffId = data.nextStaffId || 1;
      if (Array.isArray(data.staff)) {
        for (const s of data.staff) {
          this._spawnStaffEntity(
            s.role,
            s.id,
            s.level || 1,
            typeof s.mood === 'number' ? s.mood : 82,
            s.wageBonus || 0,
            typeof s.homeX === 'number' ? s.homeX : null,
            typeof s.homeY === 'number' ? s.homeY : null
          );
        }
      }

      const evId = data.currentEventId || 'sunny';
      this.currentEvent = cfg.EVENTS.find((e) => e.id === evId) || cfg.EVENTS[0];
      this.pendingFansEvent = Boolean(data.pendingFansEvent);

      this.mascot = Object.assign(this._defaultMascot(), data.mascot || {});
      this.encyclopedia = data.encyclopedia || { visits: {}, claimed: {} };
      if (Array.isArray(data.dailyQuests) && data.dailyQuests.length > 0) {
        this.dailyQuests = data.dailyQuests;
      } else {
        this._generateDailyQuests();
      }

      this.customers = [];
      this.checkoutStates = {};
      this.messes = [];
      this.groomJobs = [];
      this.hotelStays = [];
      this.floatingTexts = [];
      this.todayStats = Object.assign(this._emptyStats(), data.todayStats || {});
    }

    getProductPrice(productId) {
      const prod = PetShop.CONFIG.PRODUCTS[productId];
      if (!prod) return 0;
      const tier = this.priceTier[productId] || 'normal';
      const mult = tier === 'discount' ? 0.9 : tier === 'premium' ? 1.1 : 1.0;
      return Math.round(prod.price * mult);
    }

    setPriceTier(productId, tier) {
      if (!PetShop.CONFIG.PRODUCTS[productId]) return;
      this.priceTier[productId] = tier;
      this.save();
      if (this.onStateChange) this.onStateChange();
    }

    getDailyFixedCosts() {
      const cfg = PetShop.CONFIG;
      const exp = cfg.EXPANSIONS[this.expansionLevel] || cfg.EXPANSIONS[0];
      let extraUtil = 0;
      for (const fac of this.grid.facilities) {
        const def = cfg.FACILITIES[fac.type];
        if (def && def.extraUtility) extraUtil += def.extraUtility;
      }
      const ac = cfg.AC_MODES[this.acMode] || cfg.AC_MODES.comfort;
      const wages = this.staff.reduce((sum, s) => sum + s.wage, 0);
      return {
        rent: exp.rent,
        utility: cfg.BASE_UTILITY + extraUtil + ac.dailyCost,
        wages
      };
    }

    getAcMatchInfo() {
      const cfg = PetShop.CONFIG;
      const evId = this.currentEvent ? this.currentEvent.id : 'sunny';
      const curAc = cfg.AC_MODES[this.acMode] || cfg.AC_MODES.comfort;
      const ideal = curAc.idealEvents.includes(evId);
      const rec = Object.values(cfg.AC_MODES).find((m) => m.idealEvents.includes(evId)) || cfg.AC_MODES.comfort;
      return {
        ideal,
        recommendedModeId: rec.id,
        recommendedLabel: rec.label,
        bonus: ideal ? 22 : this.acMode === 'off' ? -15 : 8
      };
    }

    selectDecorTheme(themeId) {
      const cfg = PetShop.CONFIG;
      const theme = cfg.DECOR_THEMES[themeId];
      if (!theme) return { ok: false, reason: '找不到此裝潢風格' };
      if (this.starLevel < theme.unlockStar) {
        return { ok: false, reason: `需要達到 ${theme.unlockStar} 星口碑才能解鎖「${theme.name}」` };
      }
      if (!this.ownedThemes.includes(themeId)) {
        if (this.money < theme.price) {
          return { ok: false, reason: `資金不足！換裝「${theme.name}」需要 $${theme.price.toLocaleString()}` };
        }
        this.money -= theme.price;
        this.todayStats.facilityCost += theme.price;
        this.ownedThemes.push(themeId);
      }
      this.decorTheme = themeId;
      PetShop.Sound.playLevelUp();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, theme };
    }

    setAcMode(modeId) {
      const cfg = PetShop.CONFIG;
      const mode = cfg.AC_MODES[modeId];
      if (!mode) return { ok: false };
      this.acMode = modeId;
      PetShop.Sound.playBubble();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, mode };
    }

    startAdCampaign(adId) {
      const cfg = PetShop.CONFIG;
      const ad = cfg.AD_CAMPAIGNS[adId];
      if (!ad) return { ok: false, reason: '未知宣傳方案' };
      if (this.starLevel < ad.unlockStar) {
        return { ok: false, reason: `需要達到 ${ad.unlockStar} 星才能投放「${ad.name}」` };
      }
      if (this.activeAd) {
        return { ok: false, reason: `目前正在執行「${this.activeAd.name}」（還剩 ${this.activeAd.daysLeft} 天）` };
      }
      if (this.money < ad.cost) {
        return { ok: false, reason: `資金不足！需要 $${ad.cost.toLocaleString()}` };
      }
      this.money -= ad.cost;
      this.todayStats.adCost += ad.cost;
      this.activeAd = {
        id: ad.id,
        name: ad.name,
        daysLeft: ad.days,
        spawnBonus: ad.spawnBonus,
        vipBonus: ad.vipBonus
      };
      this.reputation += 2;
      PetShop.Sound.playLevelUp();
      this._checkStarUpgrade();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, ad };
    }

    getStoreRatings() {
      const cfg = PetShop.CONFIG;
      const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));
      const theme = cfg.DECOR_THEMES[this.decorTheme] || cfg.DECOR_THEMES.warm_wood;
      const acMatch = this.getAcMatchInfo();
      const catTrees = this.grid.facilities.filter((f) => f.type === 'cat_tree').length;
      const mascotMoodBonus = this.mascot.mood >= 70 ? 8 : 2;
      const ambiance = clamp(42 + theme.ambianceBonus + acMatch.bonus + catTrees * 6 + mascotMoodBonus);

      const avgMood =
        this.staff.length > 0
          ? this.staff.reduce((sum, s) => sum + (typeof s.mood === 'number' ? s.mood : 80), 0) / this.staff.length
          : 72;
      const brokenCnt = this.grid.facilities.filter((f) => f.broken).length;
      const service = clamp(
        58 + (avgMood - 50) * 0.45 + Math.min(18, this.staff.length * 6) - (this.todayStats.customersLost || 0) * 5 - brokenCnt * 15
      );

      const hasTrash = this.grid.facilities.some((f) => f.type === 'trash_bin');
      const hygiene = clamp(
        76 + (hasTrash ? 16 : 0) - this.messes.length * 16 + Math.min(8, (this.todayStats.cleanedMesses || 0) * 2)
      );

      const shelves = this.grid.facilities.filter((f) => Boolean(f.productId));
      let stockRatio = 1;
      const distinctProds = new Set();
      if (shelves.length > 0) {
        let ratioSum = 0;
        for (const s of shelves) {
          const maxS = Math.max(1, this.grid.getFacilityMaxStock(s));
          ratioSum += s.stock / maxS;
          if (s.stock > 0) distinctProds.add(s.productId);
        }
        stockRatio = ratioSum / shelves.length;
      }
      let premCnt = 0;
      let discCnt = 0;
      for (const pid in this.priceTier) {
        if (this.priceTier[pid] === 'premium') premCnt += 1;
        if (this.priceTier[pid] === 'discount') discCnt += 1;
      }
      const merchandise = clamp(50 + stockRatio * 35 + distinctProds.size * 4 - premCnt * 5 + discCnt * 3);

      const overall = Math.round((ambiance + service + hygiene + merchandise) / 4);
      const grade = overall >= 88 ? 'S' : overall >= 76 ? 'A' : overall >= 62 ? 'B' : overall >= 48 ? 'C' : 'D';
      return { ambiance, service, hygiene, merchandise, overall, grade };
    }

    repairFacility(facilityId) {
      const fac = this.grid.getFacilityById(facilityId);
      if (!fac || !fac.broken) return { ok: false, reason: '這個設施運作正常喔' };
      const def = PetShop.CONFIG.FACILITIES[fac.type];
      const baseCost = PetShop.CONFIG.REPAIR_COST || 80;
      const cost = this.money >= baseCost ? baseCost : 0;
      if (cost > 0) {
        this.money -= cost;
        this.todayStats.repairCost += cost;
      }
      fac.broken = false;
      PetShop.Sound.playRestock();
      this.addFloatingText(fac.x + fac.w * 0.5, fac.y, cost > 0 ? '修好囉🔧' : '緊急DIY修好🔧', '#0d9488');
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, name: def ? def.name : '設施', cost };
    }

    getStarInfo() {
      const levels = PetShop.CONFIG.STAR_LEVELS;
      const cur = levels.find((l) => l.star === this.starLevel) || levels[0];
      const next = levels.find((l) => l.star === this.starLevel + 1) || null;
      return { cur, next };
    }

    _checkStarUpgrade() {
      const levels = PetShop.CONFIG.STAR_LEVELS;
      let upgraded = false;
      for (const lvl of levels) {
        if (lvl.star > this.starLevel && this.reputation >= lvl.reqRep && this.totalRevenue >= lvl.reqRev) {
          this.starLevel = lvl.star;
          upgraded = true;
        }
      }
      if (upgraded) {
        const info = this.getStarInfo().cur;
        PetShop.Sound.playLevelUp();
        this.notify(`🎉 恭喜升上【${info.title}】！解鎖更多商品、設施與員工！`, 'success');
      }
    }

    getNextExpansion() {
      const nextIdx = this.expansionLevel + 1;
      if (nextIdx >= PetShop.CONFIG.EXPANSIONS.length) return null;
      return { idx: nextIdx, ...PetShop.CONFIG.EXPANSIONS[nextIdx] };
    }

    expandShop() {
      if (this.phase !== 'PREP') {
        return { ok: false, reason: '請在開店準備階段進行擴建喔！' };
      }
      const next = this.getNextExpansion();
      if (!next) return { ok: false, reason: '已經是最大旗艦店規模囉！' };
      if (this.starLevel < next.star) {
        return { ok: false, reason: `需要達到 ${next.star} 星口碑才能擴建！` };
      }
      if (this.money < next.cost) {
        return { ok: false, reason: `資金不足！擴建需要 $${next.cost.toLocaleString()}` };
      }
      this.money -= next.cost;
      this.todayStats.facilityCost += next.cost;
      this.expansionLevel = next.idx;
      this.grid.expand(next.cols, next.rows);
      PetShop.Sound.playLevelUp();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, expansion: next };
    }

    setSpeed(spd) {
      this.speed = spd;
      if (this.onStateChange) this.onStateChange();
    }

    _spawnStaffEntity(role, forcedId = null, level = 1, mood = 82, wageBonus = 0, homeX = null, homeY = null) {
      const def = PetShop.CONFIG.STAFF_TYPES[role];
      const upg = PetShop.CONFIG.STAFF_UPGRADE;
      if (!def) return null;
      const ent = this.grid.entranceTiles[0] || { x: 4, y: this.grid.rows - 1 };
      const id = forcedId != null ? forcedId : this.nextStaffId++;
      if (forcedId != null && forcedId >= this.nextStaffId) this.nextStaffId = forcedId + 1;
      const lvl = Math.max(1, Math.min(upg.maxLevel, level || 1));
      const wBonus = Math.max(0, wageBonus || 0);
      const validHome = typeof homeX === 'number' && typeof homeY === 'number' && this.grid.isWalkable(homeX, homeY);
      const entity = {
        id,
        role,
        name: def.name,
        level: lvl,
        title: upg.titles[lvl - 1] || upg.titles[0],
        baseWage: def.wage,
        wageBonus: wBonus,
        wage: def.wage + wBonus,
        mood: Math.max(0, Math.min(100, typeof mood === 'number' ? mood : 82)),
        moodWarned: false,
        baseSpeed: Number((def.speed * (1 + (lvl - 1) * upg.speedBonusPerLevel)).toFixed(2)),
        speed: Number((def.speed * (1 + (lvl - 1) * upg.speedBonusPerLevel)).toFixed(2)),
        checkoutSpeedMult: Number((def.checkoutSpeedMult * (1 + (lvl - 1) * upg.effBonusPerLevel)).toFixed(2)),
        maxStamina: def.maxStamina + (lvl - 1) * upg.staminaBonusPerLevel,
        stamina: def.maxStamina + (lvl - 1) * upg.staminaBonusPerLevel,
        homeX: validHome ? homeX : null,
        homeY: validHome ? homeY : null,
        manualHoldTimer: 0,
        x: validHome ? homeX : ent.x,
        y: validHome ? homeY : Math.max(0, ent.y - 1),
        facingLeft: true,
        walkPhase: 0,
        state: 'IDLE',
        actionText: '',
        path: [],
        targetFacilityId: null,
        targetMessId: null,
        carryProductId: null,
        activeGroomId: null,
        cleanTimer: 0,
        patrolWait: 0,
        restTimer: 0
      };
      this.staff.push(entity);
      return entity;
    }

    getStaffAt(gx, gy) {
      let best = null;
      let bestDist = Infinity;
      for (const s of this.staff) {
        const d = Math.hypot(s.x - gx, s.y - gy);
        if (d <= 0.72 && d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
      return best;
    }

    moveStaffTo(staffId, gx, gy) {
      const s = this.staff.find((x) => x.id === staffId);
      if (!s) return { ok: false, reason: '找不到這位員工喔！' };
      if (!this.grid.isInside(gx, gy) || !this.grid.isWalkable(gx, gy)) {
        return { ok: false, reason: '這裡有設施擋住，請點空地板喔！' };
      }
      if (this.phase === 'PREP') {
        s.x = gx;
        s.y = gy;
        s.homeX = gx;
        s.homeY = gy;
        s.path = [];
        s.state = 'IDLE';
        s.actionText = '';
        PetShop.Sound.playBubble();
        this.addFloatingText(gx, gy, '📍 站位設定完成', '#0284c7');
        this.save();
        if (this.onStateChange) this.onStateChange();
        return { ok: true, mode: 'prep', staff: s };
      }
      if (this.phase === 'OPEN') {
        const sx = Math.max(0, Math.min(this.grid.cols - 1, Math.round(s.x)));
        const sy = Math.max(0, Math.min(this.grid.rows - 1, Math.round(s.y)));
        const path = PetShop.findPath(this.grid, sx, sy, gx, gy);
        if (!path) {
          return { ok: false, reason: '那格走不過去喔，請點其他空地板！' };
        }
        s.homeX = gx;
        s.homeY = gy;
        s.path = path;
        s.state = 'MANUAL_MOVE';
        s.manualHoldTimer = 5.0;
        s.targetFacilityId = null;
        s.targetMessId = null;
        s.carryProductId = null;
        this._releaseGroomJob(s);
        s.actionText = '📍 前往指定點';
        PetShop.Sound.playBubble();
        this.addFloatingText(gx, gy, '收到！馬上過去🏃', '#0284c7');
        this.save();
        if (this.onStateChange) this.onStateChange();
        return { ok: true, mode: 'open', staff: s };
      }
      return { ok: false, reason: '請等明天開店準備或營業中再調整站位喔！' };
    }

    bonusStaff(staffId) {
      const s = this.staff.find((x) => x.id === staffId);
      if (!s) return { ok: false, reason: '找不到這位員工' };
      const sm = PetShop.CONFIG.STAFF_MOOD;
      if (this.money < sm.bonusCost) {
        return { ok: false, reason: `資金不足！發小獎金需要 $${sm.bonusCost}` };
      }
      this.money -= sm.bonusCost;
      this.todayStats.staffWage += sm.bonusCost;
      s.mood = Math.min(100, (s.mood || 0) + sm.bonusMood);
      s.stamina = Math.min(s.maxStamina, s.stamina + sm.bonusStamina);
      s.moodWarned = false;
      PetShop.Sound.playBubble();
      this.addFloatingText(s.x, s.y, '心情大好💖', '#db2777');
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, staff: s };
    }

    raiseStaffWage(staffId) {
      const s = this.staff.find((x) => x.id === staffId);
      if (!s) return { ok: false, reason: '找不到這位員工' };
      const sm = PetShop.CONFIG.STAFF_MOOD;
      s.wageBonus = (s.wageBonus || 0) + sm.raiseStep;
      s.wage = (s.baseWage || PetShop.CONFIG.STAFF_TYPES[s.role].wage) + s.wageBonus;
      s.mood = Math.min(100, (s.mood || 0) + sm.raiseMood);
      s.moodWarned = false;
      PetShop.Sound.playLevelUp();
      this.addFloatingText(s.x, s.y, '加薪開心✨', '#15803d');
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, staff: s };
    }

    trainStaff(staffId) {
      const s = this.staff.find((x) => x.id === staffId);
      if (!s) return { ok: false, reason: '找不到這位員工' };
      const upg = PetShop.CONFIG.STAFF_UPGRADE;
      const curLvl = s.level || 1;
      if (curLvl >= upg.maxLevel) return { ok: false, reason: '已經進修到最高神隊友等級囉！' };
      const cost = upg.costs[curLvl];
      if (this.money < cost) return { ok: false, reason: `資金不足！進修需要 $${cost.toLocaleString()}` };

      this.money -= cost;
      const def = PetShop.CONFIG.STAFF_TYPES[s.role];
      s.level = curLvl + 1;
      s.title = upg.titles[s.level - 1];
      s.baseSpeed = Number((def.speed * (1 + (s.level - 1) * upg.speedBonusPerLevel)).toFixed(2));
      s.speed = s.baseSpeed;
      s.checkoutSpeedMult = Number((def.checkoutSpeedMult * (1 + (s.level - 1) * upg.effBonusPerLevel)).toFixed(2));
      s.maxStamina = def.maxStamina + (s.level - 1) * upg.staminaBonusPerLevel;
      s.stamina = s.maxStamina;

      PetShop.Sound.playLevelUp();
      this.addFloatingText(s.x, s.y, `進修 Lv.${s.level}✨`, '#7c3aed');
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, staff: s };
    }

    getFacilityUpgradeCost(fac) {
      const def = PetShop.CONFIG.FACILITIES[fac.type];
      const upg = PetShop.CONFIG.FACILITY_UPGRADE;
      const lvl = fac.level || 1;
      if (!def || lvl >= upg.maxLevel) return null;
      return Math.round(def.price * upg.costMult[lvl]);
    }

    upgradeFacility(facilityId) {
      const fac = this.grid.getFacilityById(facilityId);
      if (!fac) return { ok: false, reason: '找不到設施' };
      const upg = PetShop.CONFIG.FACILITY_UPGRADE;
      const curLvl = fac.level || 1;
      if (curLvl >= upg.maxLevel) return { ok: false, reason: '此設施已經強化到滿級 Lv.3 囉！' };
      const cost = this.getFacilityUpgradeCost(fac);
      if (this.money < cost) return { ok: false, reason: `資金不足！強化升級需要 $${cost.toLocaleString()}` };

      this.money -= cost;
      this.todayStats.facilityCost += cost;
      fac.level = curLvl + 1;
      PetShop.Sound.playLevelUp();
      this.addFloatingText(fac.x + fac.w * 0.5, fac.y, `強化 Lv.${fac.level}⚡`, '#d97706');
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, level: fac.level };
    }

    getMascotBonuses() {
      const lvl = this.mascot.level || 1;
      const happyBonus = this.mascot.mood >= 70 ? 4 : 0;
      return {
        tipBonusPct: (lvl - 1) * 4 + happyBonus,
        spawnBoostPct: (lvl - 1) * 5,
        patienceBonus: (lvl - 1) * 2
      };
    }

    careMascot(actionId) {
      const cfg = PetShop.CONFIG.MASCOT;
      const act = cfg.actions[actionId];
      if (!act) return { ok: false, reason: '未知互動' };
      const cd = this.mascot.cooldowns[actionId] || 0;
      if (cd > 0) {
        return { ok: false, reason: `再等 ${Math.ceil(cd)} 秒就能再${act.label}囉！` };
      }
      if (act.cost > 0 && this.money < act.cost) {
        return { ok: false, reason: `資金不足！${act.label}需要 $${act.cost}` };
      }

      if (act.cost > 0) this.money -= act.cost;
      this.mascot.cooldowns[actionId] = act.cooldownSec;
      this.mascot.mood = Math.max(0, Math.min(100, this.mascot.mood + act.mood));
      this.mascot.hunger = Math.max(0, Math.min(100, this.mascot.hunger + act.hunger));
      this.mascot.exp += act.exp;
      this.todayStats.mascotCares += 1;

      let leveled = false;
      while (this.mascot.level < cfg.maxLevel) {
        const req = cfg.expPerLevel(this.mascot.level);
        if (this.mascot.exp >= req) {
          this.mascot.exp -= req;
          this.mascot.level += 1;
          leveled = true;
        } else {
          break;
        }
      }

      this.mascot.bubble = {
        icon: actionId === 'feed' ? '🍖' : actionId === 'play' ? '🎾' : '❤️',
        text: leveled ? `升上 Lv.${this.mascot.level}！` : '好開心汪喵~',
        tone: 'good'
      };
      this.mascot.bubbleTimer = 2.6;

      if (leveled) {
        PetShop.Sound.playLevelUp();
        this.addFloatingText(this.mascot.x, this.mascot.y, `${this.mascot.name} Lv.${this.mascot.level}🎉`, '#db2777');
      } else {
        PetShop.Sound.playBubble();
        this.addFloatingText(this.mascot.x, this.mascot.y, `+${act.exp} EXP ❤️`, '#ec4899');
      }
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, leveled };
    }

    renameMascot(newName) {
      const clean = (newName || '').trim().slice(0, 8);
      if (!clean) return;
      this.mascot.name = clean;
      this.save();
      if (this.onStateChange) this.onStateChange();
    }

    changeMascotBreed(breed) {
      if (!PetShop.CONFIG.MASCOT.breeds[breed]) return;
      this.mascot.breed = breed;
      this.save();
      if (this.onStateChange) this.onStateChange();
    }

    _generateDailyQuests() {
      const tpls = PetShop.CONFIG.DAILY_QUEST_TEMPLATES.slice();
      for (let i = tpls.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tpls[i], tpls[j]] = [tpls[j], tpls[i]];
      }
      const tier = this.starLevel <= 1 ? 0 : this.starLevel <= 3 ? 1 : 2;
      this.dailyQuests = tpls.slice(0, 3).map((t) => ({
        id: `${this.day}_${t.id}`,
        metric: t.metric,
        label: t.label,
        target: t.targets[tier],
        rewardMoney: t.rewardMoney[tier],
        rewardRep: t.rewardRep[tier],
        claimed: false
      }));
    }

    getQuestProgress(q) {
      if (q.metric === 'dailyGross') {
        return this.todayStats.retailRevenue + this.todayStats.groomRevenue + this.todayStats.hotelRevenue;
      }
      return this.todayStats[q.metric] || 0;
    }

    claimQuest(questId) {
      const q = this.dailyQuests.find((x) => x.id === questId);
      if (!q || q.claimed) return { ok: false };
      if (this.getQuestProgress(q) < q.target) return { ok: false, reason: '任務尚未達成喔！' };
      q.claimed = true;
      this.money += q.rewardMoney;
      this.reputation += q.rewardRep;
      PetShop.Sound.playCash();
      this._checkStarUpgrade();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, money: q.rewardMoney, rep: q.rewardRep };
    }

    claimEncyclopedia(key, tierIdx) {
      const entry = PetShop.CONFIG.ENCYCLOPEDIA.find((e) => e.key === key);
      if (!entry) return { ok: false };
      const visits = (this.encyclopedia.visits && this.encyclopedia.visits[key]) || 0;
      const flags = (this.encyclopedia.claimed && this.encyclopedia.claimed[key]) || [false, false, false];
      if (flags[tierIdx] || visits < entry.tiers[tierIdx]) return { ok: false };

      flags[tierIdx] = true;
      this.encyclopedia.claimed[key] = flags;
      const reward = entry.rewards[tierIdx];
      this.money += reward;
      PetShop.Sound.playCash();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, reward };
    }

    getClaimableCount() {
      let count = 0;
      for (const q of this.dailyQuests) {
        if (!q.claimed && this.getQuestProgress(q) >= q.target) count += 1;
      }
      for (const entry of PetShop.CONFIG.ENCYCLOPEDIA) {
        const v = (this.encyclopedia.visits && this.encyclopedia.visits[entry.key]) || 0;
        const flags = (this.encyclopedia.claimed && this.encyclopedia.claimed[entry.key]) || [false, false, false];
        entry.tiers.forEach((req, idx) => {
          if (!flags[idx] && v >= req) count += 1;
        });
      }
      return count;
    }

    hireStaff(role) {
      const def = PetShop.CONFIG.STAFF_TYPES[role];
      if (!def) return { ok: false, reason: '未知員工類型' };
      if (this.starLevel < def.unlockStar) {
        return { ok: false, reason: `需要 ${def.unlockStar} 星才能招募「${def.name}」` };
      }
      const starInfo = this.getStarInfo().cur;
      if (this.staff.length >= starInfo.maxStaff) {
        return { ok: false, reason: `目前星等最多只能聘請 ${starInfo.maxStaff} 位員工` };
      }
      if (role === 'groomer') {
        const curGroomers = this.staff.filter((s) => s.role === 'groomer').length;
        if (curGroomers >= starInfo.maxGroomers) {
          return { ok: false, reason: `目前星等最多聘請 ${starInfo.maxGroomers} 位美容師` };
        }
      }
      this._spawnStaffEntity(role);
      this.todayStats.restockActions += 1;
      PetShop.Sound.playRestock();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true };
    }

    fireStaff(staffId) {
      const idx = this.staff.findIndex((s) => s.id === staffId);
      if (idx === -1) return { ok: false };
      this.staff.splice(idx, 1);
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true };
    }

    buyWholesale(orderMap) {
      const cfg = PetShop.CONFIG;
      let goodsCost = 0;
      let totalQty = 0;
      for (const pid in orderMap) {
        const qty = orderMap[pid] || 0;
        if (qty <= 0) continue;
        const prod = cfg.PRODUCTS[pid];
        if (!prod || prod.unlockStar > this.starLevel) continue;
        goodsCost += prod.cost * qty;
        totalQty += qty;
      }
      if (totalQty === 0) return { ok: false, reason: '請先選擇要進貨的數量喔！' };
      const shipping = goodsCost >= cfg.WHOLESALE_FREE_SHIPPING_MIN ? 0 : cfg.WHOLESALE_SHIPPING_FEE;
      const total = goodsCost + shipping;
      if (this.money < total) {
        return { ok: false, reason: `資金不足！本次批發共需 $${total.toLocaleString()}` };
      }
      this.money -= total;
      this.todayStats.wholesaleCost += total;
      for (const pid in orderMap) {
        const qty = orderMap[pid] || 0;
        if (qty > 0 && cfg.PRODUCTS[pid]) {
          this.warehouseStock[pid] = (this.warehouseStock[pid] || 0) + qty;
        }
      }
      this.todayStats.restockActions += 1;
      PetShop.Sound.playRestock();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, totalQty, total, freeShipping: shipping === 0 };
    }

    startDay() {
      if (this.phase !== 'PREP') return { ok: false, reason: '目前不是開店準備階段' };
      const checkouts = this.grid.facilities.filter((f) => f.type === 'checkout');
      if (checkouts.length === 0) {
        this.notify('店裡至少需要 1 座收銀台才能開店喔！', 'warn');
        return { ok: false, reason: '缺少收銀台' };
      }
      const reach = this.grid.validateReachability();
      if (!reach.ok) {
        this.notify(reach.reason, 'warn');
        return reach;
      }

      this.phase = 'OPEN';
      this.minute = PetShop.CONFIG.OPEN_MINUTE;
      this.speed = this.speed === 0 ? 1 : this.speed;
      this.customers = [];
      this.checkoutStates = {};
      for (const co of checkouts) {
        this.checkoutStates[co.id] = { queue: [], progress: 0, manualServeTimer: 0 };
      }
      this.messes = [];
      this.groomJobs = [];
      this.hotelStays = [];
      this.corgiSatisfiedToday = false;
      this.specialVisitsToday = { inspectorDone: false, reporterDone: false, logs: [] };
      this.breakdownTimer = 26;
      this.checkoutNoStaffNotified = false;
      this.warehouseEmptyWarnTimer = 0;
      for (const fac of this.grid.facilities) {
        fac.broken = false;
      }

      // 重置店員狀態與體力並回到指定站位或門口內側
      const ent = this.grid.entranceTiles[0] || { x: 4, y: this.grid.rows - 1 };
      this.staff.forEach((s, i) => {
        s.stamina = s.maxStamina;
        s.moodWarned = false;
        s.manualHoldTimer = 0;
        s.state = 'IDLE';
        s.actionText = '';
        s.path = [];
        s.targetFacilityId = null;
        s.targetMessId = null;
        s.carryProductId = null;
        s.activeGroomId = null;
        s.cleanTimer = 0;
        s.patrolWait = 0;
        if (s.homeX != null && s.homeY != null && this.grid.isWalkable(s.homeX, s.homeY)) {
          s.x = s.homeX;
          s.y = s.homeY;
        } else {
          s.x = Math.max(0, Math.min(this.grid.cols - 1, ent.x + (i % 2)));
          s.y = Math.max(0, ent.y - 1);
        }
      });

      this.spawnTimerMin = 4;
      this.todayStats.restockActions += 1;
      PetShop.Sound.playRestock();
      this.notify(`第 ${this.day} 天開始營業！今日天氣：${this.currentEvent.title}`, 'success');
      if (this.staff.length === 0) {
        this.notify('💡 目前還沒請店員！有客人排隊時請點「收銀台」親自結帳，或去「員工管理」招募工讀生喔！', 'info');
      } else if (
        this.grid.facilities.some((f) => f.type === 'bath_tub' || f.type === 'groom_table') &&
        !this.staff.some((s) => s.role === 'groomer')
      ) {
        this.notify('💡 店裡有美容設備但還沒請「持證寵物美容師」，請去「員工管理」招募就能開始接美容單！', 'info');
      }
      if (this.onStateChange) this.onStateChange();
      return { ok: true };
    }

    nextDay() {
      if (this.phase !== 'SUMMARY') return;
      const cfg = PetShop.CONFIG;
      this.day += 1;
      this.minute = cfg.OPEN_MINUTE;
      this.phase = 'PREP';
      this.speed = 1;
      this.customers = [];
      this.checkoutStates = {};
      this.messes = [];
      this.groomJobs = [];
      this.hotelStays = [];
      this.floatingTexts = [];
      this.todayStats = this._emptyStats();
      this.specialVisitsToday = { inspectorDone: false, reporterDone: false, logs: [] };
      for (const fac of this.grid.facilities) {
        fac.broken = false;
      }
      if (this.activeAd) {
        this.activeAd.daysLeft -= 1;
        if (this.activeAd.daysLeft <= 0) this.activeAd = null;
      }
      this.magazineBoostToday = this.pendingMagazineBoost;
      this.pendingMagazineBoost = false;

      this._generateDailyQuests();
      this.mascot.mood = Math.max(60, this.mascot.mood);
      this.mascot.hunger = Math.max(60, this.mascot.hunger);

      // 抽選今日事件
      if (this.pendingFansEvent) {
        this.currentEvent = cfg.EVENTS.find((e) => e.id === 'fans') || cfg.EVENTS[0];
        this.pendingFansEvent = false;
      } else {
        const pool = cfg.EVENTS.filter((e) => e.id !== 'fans');
        const roll = Math.random();
        if (roll < 0.42) {
          this.currentEvent = pool[0]; // sunny
        } else {
          const specials = pool.slice(1);
          this.currentEvent = specials[Math.floor(Math.random() * specials.length)];
        }
      }

      this.save();
      if (this.onStateChange) this.onStateChange();
    }

    buyAndPlace(type, x, y, rotation) {
      if (this.phase !== 'PREP') {
        return { ok: false, reason: '營業中不能擺設新設施，請等打烊後再佈置！' };
      }
      const def = PetShop.CONFIG.FACILITIES[type];
      if (!def) return { ok: false, reason: '未知的設施類型' };
      if (this.starLevel < def.unlockStar) {
        return { ok: false, reason: `需要達到 ${def.unlockStar} 星才能購買「${def.name}」` };
      }
      if (this.money < def.price) {
        return { ok: false, reason: `資金不足！需要 $${def.price}` };
      }
      const res = this.grid.tryPlaceWithValidation(type, x, y, rotation, 0);
      if (!res.ok) return res;

      this.money -= def.price;
      this.todayStats.facilityCost += def.price;
      this.todayStats.restockActions += 1;
      PetShop.Sound.playRestock();
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, facility: res.facility };
    }

    moveFacility(id, x, y, rotation) {
      if (this.phase !== 'PREP') {
        return { ok: false, reason: '營業中不能移動設施喔！' };
      }
      const res = this.grid.moveFacility(id, x, y, rotation);
      if (res.ok) {
        this.save();
        if (this.onStateChange) this.onStateChange();
      }
      return res;
    }

    sellFacility(id) {
      if (this.phase !== 'PREP') {
        return { ok: false, reason: '營業中不能拆除設施喔！' };
      }
      const fac = this.grid.getFacilityById(id);
      if (!fac) return { ok: false, reason: '找不到設施' };
      if (fac.type === 'checkout') {
        const checkouts = this.grid.facilities.filter((f) => f.type === 'checkout');
        if (checkouts.length <= 1) {
          return { ok: false, reason: '至少要保留 1 座收銀台才能營業喔！' };
        }
      }
      if (fac.productId && fac.stock > 0) {
        this.warehouseStock[fac.productId] = (this.warehouseStock[fac.productId] || 0) + fac.stock;
      }
      const def = PetShop.CONFIG.FACILITIES[fac.type];
      const refund = Math.round(def.price * 0.8);
      this.grid.removeFacility(id);
      this.money += refund;
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true, refund };
    }

    setFacilityProduct(facilityId, productId) {
      const fac = this.grid.getFacilityById(facilityId);
      if (!fac) return { ok: false };
      const def = PetShop.CONFIG.FACILITIES[fac.type];
      const prod = PetShop.CONFIG.PRODUCTS[productId];
      if (!def || !prod || def.shelfGroup !== prod.shelfGroup) return { ok: false };
      if (prod.unlockStar > this.starLevel) {
        return { ok: false, reason: `需 ${prod.unlockStar} 星解鎖此商品` };
      }
      if (fac.productId && fac.stock > 0) {
        this.warehouseStock[fac.productId] = (this.warehouseStock[fac.productId] || 0) + fac.stock;
        fac.stock = 0;
      }
      fac.productId = productId;
      this.save();
      if (this.onStateChange) this.onStateChange();
      return { ok: true };
    }

    restockFacility(id) {
      const fac = this.grid.getFacilityById(id);
      if (!fac) return { ok: false, reason: '找不到貨架' };
      const pid = fac.productId;
      if (!pid) return { ok: false, reason: '這個設施不需要補貨' };
      const prod = PetShop.CONFIG.PRODUCTS[pid];
      const maxS = this.grid.getFacilityMaxStock(fac);
      const needed = maxS - fac.stock;
      if (needed <= 0) return { ok: false, reason: '貨架已經是滿的囉！' };

      let fromWarehouse = Math.min(needed, this.warehouseStock[pid] || 0);
      if (fromWarehouse > 0) {
        this.warehouseStock[pid] -= fromWarehouse;
        fac.stock += fromWarehouse;
      }

      const stillNeed = needed - fromWarehouse;
      let emergencyQty = 0;
      let emergencyCost = 0;

      if (stillNeed > 0) {
        const unitCost = Math.round(prod.cost * (this.phase === 'OPEN' ? PetShop.CONFIG.EMERGENCY_RESTOCK_MULT : 1.0));
        const affordable = Math.floor(this.money / unitCost);
        emergencyQty = Math.min(stillNeed, affordable);
        if (emergencyQty > 0) {
          emergencyCost = emergencyQty * unitCost;
          this.money -= emergencyCost;
          if (this.phase === 'OPEN') {
            this.todayStats.emergencyCost += emergencyCost;
          } else {
            this.todayStats.wholesaleCost += emergencyCost;
          }
          fac.stock += emergencyQty;
        }
      }

      const totalAdded = fromWarehouse + emergencyQty;
      if (totalAdded <= 0) {
        return { ok: false, reason: `倉庫沒貨且資金不足，無法補貨 ${prod.name}` };
      }

      this.todayStats.restockActions += 1;
      PetShop.Sound.playRestock();
      this.addFloatingText(fac.x + fac.w * 0.5, fac.y, `補貨 +${totalAdded}`, '#0284c7');
      this.save();
      if (this.onStateChange) this.onStateChange();
      return {
        ok: true,
        qty: totalAdded,
        fromWarehouse,
        emergencyQty,
        totalCost: emergencyCost
      };
    }

    restockAll() {
      let totalQty = 0;
      let totalCost = 0;
      let outOfMoney = false;
      for (const fac of this.grid.facilities) {
        if (!fac.productId) continue;
        const maxS = this.grid.getFacilityMaxStock(fac);
        if (!maxS || fac.stock >= maxS) continue;
        const res = this.restockFacility(fac.id);
        if (res.ok) {
          totalQty += res.qty;
          totalCost += res.totalCost;
        } else if (res.reason.includes('資金不足')) {
          outOfMoney = true;
        }
      }
      if (totalQty === 0 && !outOfMoney) {
        return { ok: false, reason: '所有貨架都已經是滿的囉！' };
      }
      return { ok: totalQty > 0, totalQty, totalCost, outOfMoney };
    }

    cleanMess(messId) {
      const idx = this.messes.findIndex((m) => m.id === messId);
      if (idx === -1) return false;
      const [m] = this.messes.splice(idx, 1);
      this.todayStats.cleanedMesses += 1;
      PetShop.Sound.playClean();
      this.addFloatingText(m.x, m.y, '乾淨溜溜✨', '#0d9488');
      return true;
    }

    addFloatingText(gx, gy, text, color) {
      this.floatingTexts.push({
        id: this.nextFloatId++,
        gx,
        gy,
        text,
        color: color || '#15803d',
        life: 1.5,
        maxLife: 1.5
      });
    }

    update(rawDt) {
      const dt = Math.min(rawDt, 0.1);
      for (const k in this.mascot.cooldowns) {
        if (this.mascot.cooldowns[k] > 0) this.mascot.cooldowns[k] = Math.max(0, this.mascot.cooldowns[k] - dt);
      }
      if (this.mascot.bubbleTimer > 0) {
        this.mascot.bubbleTimer -= dt;
        if (this.mascot.bubbleTimer <= 0) this.mascot.bubble = null;
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        this.floatingTexts[i].life -= dt;
        if (this.floatingTexts[i].life <= 0) {
          this.floatingTexts.splice(i, 1);
        }
      }

      if (this.phase !== 'OPEN' || this.speed === 0) return;

      const simDt = dt * this.speed;
      const cfg = PetShop.CONFIG;

      const deltaMinutes = simDt * cfg.MINUTES_PER_SECOND_1X;
      this.minute += deltaMinutes;

      if (this.minute < cfg.LAST_SPAWN_MINUTE) {
        this.spawnTimerMin -= deltaMinutes;
        if (this.spawnTimerMin <= 0) {
          if (this.customers.length < cfg.MAX_CUSTOMERS_IN_SHOP) {
            this._spawnCustomer();
          }
          const repBonus = Math.min(8, Math.floor(this.reputation / 30));
          const mBonus = this.getMascotBonuses();
          const adBoost = 1 + (this.activeAd ? this.activeAd.spawnBonus : 0) + (this.magazineBoostToday ? 0.35 : 0);
          const evMult = (this.currentEvent ? this.currentEvent.spawnMult : 1.0) * (1 + mBonus.spawnBoostPct / 100) * adBoost;
          const minInt = Math.max(6, (cfg.SPAWN_INTERVAL_MIN - repBonus) / evMult);
          const maxInt = Math.max(11, (cfg.SPAWN_INTERVAL_MAX - repBonus) / evMult);
          this.spawnTimerMin = minInt + Math.random() * (maxInt - minInt);
        }
      }

      // 夢幻經營神秘訪客：11:30 衛生稽查員、15:30 寵物雜誌記者
      if (this.minute >= 11 * 60 + 30 && !this.specialVisitsToday.inspectorDone) {
        this.specialVisitsToday.inspectorDone = true;
        this._spawnSpecialVisitor('inspector');
      }
      if (this.minute >= 15 * 60 + 30 && !this.specialVisitsToday.reporterDone) {
        this.specialVisitsToday.reporterDone = true;
        this._spawnSpecialVisitor('reporter');
      }

      // 偶發設備小故障檢查
      this.breakdownTimer -= simDt;
      if (this.breakdownTimer <= 0) {
        this.breakdownTimer = 32 + Math.random() * 22;
        const alreadyBroken = this.grid.facilities.some((f) => f.broken);
        if (!alreadyBroken && this.minute < cfg.CLOSE_MINUTE - 60) {
          const candidates = this.grid.facilities.filter((f) => cfg.REPAIRABLE_TYPES.includes(f.type));
          if (candidates.length > 0 && Math.random() < 0.45) {
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            const def = cfg.FACILITIES[pick.type];
            pick.broken = true;
            this.notify(`🔧 【${def ? def.name : '設備'}】小故障了！直接點擊它即可快速維修 ($${cfg.REPAIR_COST})`, 'warn');
            this.addFloatingText(pick.x + pick.w * 0.5, pick.y, '🔧 故障！', '#dc2626');
          }
        }
      }

      this._updateMascot(simDt);
      this._updateStaff(simDt);
      this._updateGroomJobs(simDt);
      this._updateCustomers(simDt);
      this._updateCheckouts(simDt);

      // 安全機制：若已超過打烊時間且場內仍有沒走完的特殊訪客或美容單，結算離場避免卡住打烊
      if (this.minute >= cfg.CLOSE_MINUTE) {
        for (const c of this.customers) {
          if (c.specialRole && c.state !== 'LEAVING') {
            this._evaluateSpecialVisitor(c);
            this._leaveShop(c, true);
          }
        }
      }
      if (this.minute >= cfg.CLOSE_MINUTE + 45) {
        for (const job of this.groomJobs) {
          if (job.stage !== 'DONE') {
            job.tubId = null;
            job.tableId = null;
            job.stage = 'DONE';
          }
        }
      }

      if (this.minute >= cfg.CLOSE_MINUTE && this.customers.length === 0) {
        this._finishDay();
      }
    }

    _updateMascot(simDt) {
      const m = this.mascot;
      m.mood = Math.max(10, m.mood - 0.12 * simDt);
      m.hunger = Math.max(10, m.hunger - 0.15 * simDt);

      if (m.path && m.path.length > 0) {
        m.speed = 1.65;
        this._moveEntityAlongPath(m, simDt);
        if (m.path.length === 0) {
          m.waitTimer = 2.0 + Math.random() * 2.5;
        }
      } else {
        m.waitTimer -= simDt;
        if (m.waitTimer <= 0) {
          const sx = Math.max(0, Math.min(this.grid.cols - 1, Math.round(m.x)));
          const sy = Math.max(0, Math.min(this.grid.rows - 1, Math.round(m.y)));
          for (let tries = 0; tries < 6; tries++) {
            const tx = Math.floor(Math.random() * this.grid.cols);
            const ty = Math.floor(Math.random() * this.grid.rows);
            if (this.grid.isWalkable(tx, ty)) {
              const p = PetShop.findPath(this.grid, sx, sy, tx, ty);
              if (p && p.length > 0) {
                m.path = p;
                break;
              }
            }
          }
          if (!m.path || m.path.length === 0) m.waitTimer = 1.5;
        }
      }
    }

    _getGroomingMode() {
      const hasTub = this.grid.facilities.some((f) => f.type === 'bath_tub');
      const hasTable = this.grid.facilities.some((f) => f.type === 'groom_table');
      const hasGroomer = this.staff.some((s) => s.role === 'groomer');
      if (!hasGroomer || (!hasTub && !hasTable)) return null;
      if (hasTub && hasTable) return 'full';
      return hasTub ? 'bath_only' : 'trim_only';
    }

    _hasGroomingReady() {
      return this._getGroomingMode() !== null;
    }

    _releaseGroomJob(staff) {
      if (!staff || !staff.activeGroomId) return;
      const job = this.groomJobs.find((j) => j.id === staff.activeGroomId);
      if (job) {
        if (job.stage === 'BATHING') {
          job.stage = 'WAIT_BATH';
          job.tubId = null;
        } else if (job.stage === 'TRIMMING') {
          job.stage = 'WAIT_TRIM';
          job.tableId = null;
        }
      }
      staff.activeGroomId = null;
    }

    _findFreeHotelRoom() {
      const rooms = this.grid.facilities.filter((f) => f.type === 'pet_hotel_room');
      return rooms.find((r) => !this.hotelStays.some((h) => h.roomId === r.id)) || null;
    }

    _spawnCustomer() {
      const cfg = PetShop.CONFIG;
      const pool = cfg.CUSTOMER_ARCHETYPES.filter((a) => a.unlockStar <= this.starLevel);
      const exp = cfg.EXPANSIONS[this.expansionLevel] || cfg.EXPANSIONS[0];
      const vipMult =
        (exp.vipWeightMult || 1.0) + (this.activeAd ? this.activeAd.vipBonus : 0) + (this.magazineBoostToday ? 0.2 : 0);
      const weightedPool = pool.map((a) => ({
        arch: a,
        w: a.id === 'vip' ? vipMult : 1.0
      }));
      const totalW = weightedPool.reduce((s, x) => s + x.w, 0);
      let rW = Math.random() * totalW;
      let arch = pool[0];
      for (const item of weightedPool) {
        rW -= item.w;
        if (rW <= 0) {
          arch = item.arch;
          break;
        }
      }
      const ent = this.grid.entranceTiles[0] || { x: 4, y: this.grid.rows - 1 };

      // 決定來店目的：購物 / 寵物美容 / 寵物住宿（有沒有預約櫃檯都能直接服務！）
      let purpose = 'retail';
      const hasGroomDesk = this.grid.facilities.some((f) => f.type === 'groom_desk');
      const freeHotel = this._findFreeHotelRoom();
      const activeGrooms = this.groomJobs.filter((g) => g.stage !== 'DONE').length;

      if (this._hasGroomingReady() && activeGrooms < 4 && Math.random() < (hasGroomDesk ? 0.42 : 0.36)) {
        purpose = 'groom';
      } else if (freeHotel && Math.random() < (hasGroomDesk ? 0.35 : 0.28)) {
        purpose = 'hotel';
      }

      const petOptions = [
        { petType: 'dog', petColor: '#d97706' },
        { petType: 'cat', petColor: '#fb923c' },
        { petType: 'poodle', petColor: '#fafaf9' }
      ];
      let petType = arch.petType;
      let petColor = arch.petColor || '#d97706';
      if ((purpose === 'groom' || purpose === 'hotel') && !petType) {
        const chosen = petOptions[Math.floor(Math.random() * petOptions.length)];
        petType = chosen.petType;
        petColor = chosen.petColor;
      }

      const catTreeBonus = this.grid.facilities
        .filter((f) => f.type === 'cat_tree')
        .reduce((acc, f) => acc + (f.level || 1) * 8, 0);
      const acMatch = this.getAcMatchInfo();
      const acPatience = acMatch.ideal ? 4 : this.acMode === 'off' ? -6 : 0;
      const extraPatience = catTreeBonus + this.getMascotBonuses().patienceBonus + acPatience;

      const wishList = [];
      const unlockedProds = Object.keys(cfg.PRODUCTS).filter((pid) => cfg.PRODUCTS[pid].unlockStar <= this.starLevel);
      const validWants = arch.wants.filter((w) => unlockedProds.includes(w.productId));
      const wantPool = validWants.length > 0 ? validWants : [{ productId: 'dog_food', weight: 1 }];

      const firstProd = this._pickWeighted(wantPool);
      wishList.push(firstProd);
      const extraChance = this.currentEvent ? this.currentEvent.buyExtraChance : 0.45;
      if (Math.random() < extraChance) {
        const secondProd = this._pickWeighted(wantPool);
        if (secondProd !== firstProd) wishList.push(secondProd);
      }

      const customer = {
        id: this.nextCustomerId++,
        archetypeId: arch.id,
        label: arch.label,
        glb: arch.glb,
        shirtColor: arch.shirtColor,
        hairColor: arch.hairColor,
        petType,
        petColor,
        petActive: Boolean(petType),
        speed: arch.speed,
        patience: arch.patience + extraPatience,
        priceSensitivity: arch.priceSensitivity,
        waitTimer: 0,

        x: ent.x,
        y: ent.y + 0.5,
        petX: ent.x + 0.25,
        petY: ent.y + 0.8,
        walkPhase: Math.random() * Math.PI * 2,
        facingLeft: true,

        purpose, // 'retail' | 'groom' | 'hotel'
        state: 'TO_SHELF',
        path: [],
        wishList,
        cart: [],
        pendingGroomJobId: null,
        pendingHotelFee: 0,
        targetFacilityId: null,
        targetTile: null,
        actionTimer: 0,
        bubble: null,
        bubbleTimer: 0
      };

      if (purpose === 'groom' || purpose === 'hotel') {
        this._goToGroomDesk(customer);
      } else {
        this._assignNextShelfOrCheckout(customer);
      }
      this.customers.push(customer);
    }

    _spawnSpecialVisitor(kind) {
      const ent = this.grid.entranceTiles[0] || { x: 4, y: this.grid.rows - 1 };
      const isInsp = kind === 'inspector';
      const c = {
        id: this.nextCustomerId++,
        archetypeId: isInsp ? 'office' : 'vip',
        label: isInsp ? '🕵️ 衛生稽查員' : '📸 雜誌記者',
        specialRole: kind,
        glb: isInsp ? 'char_office' : 'char_vip',
        shirtColor: isInsp ? '#0f766e' : '#7c3aed',
        hairColor: '#1e293b',
        petType: null,
        petColor: '#d97706',
        petActive: false,
        speed: 2.2,
        patience: 999,
        priceSensitivity: 1.0,
        waitTimer: 0,
        x: ent.x,
        y: ent.y + 0.4,
        petX: ent.x,
        petY: ent.y,
        walkPhase: 0,
        facingLeft: true,
        purpose: 'special',
        state: 'SPECIAL_INSPECT',
        inspectSteps: 2,
        inspectEvaluated: false,
        path: [],
        wishList: [],
        cart: [],
        pendingGroomJobId: null,
        pendingHotelFee: 0,
        targetFacilityId: null,
        targetTile: null,
        actionTimer: 0.4,
        bubble: null,
        bubbleTimer: 0
      };
      this._setBubble(c, isInsp ? '📋' : '📷', isInsp ? '衛生抽查中' : '雜誌秘訪中', 'neutral', 3.5);
      this.notify(
        isInsp ? '🕵️ 【衛生稽查員】進店抽查啦！注意地板整潔喔！' : '📸 【寵物雜誌記者】低調來店採訪了！',
        'info'
      );
      this._assignNextSpecialTile(c);
      this.customers.push(c);
    }

    _assignNextSpecialTile(c) {
      const sx = Math.max(0, Math.min(this.grid.cols - 1, Math.round(c.x)));
      const sy = Math.max(0, Math.min(this.grid.rows - 1, Math.round(c.y)));
      for (let tries = 0; tries < 8; tries++) {
        const tx = Math.floor(Math.random() * this.grid.cols);
        const ty = Math.floor(Math.random() * (this.grid.rows - 1));
        if (this.grid.isWalkable(tx, ty)) {
          const p = PetShop.findPath(this.grid, sx, sy, tx, ty);
          if (p && p.length > 0) {
            c.path = p;
            return true;
          }
        }
      }
      c.path = [];
      return false;
    }

    _evaluateSpecialVisitor(c) {
      if (c.inspectEvaluated) return;
      c.inspectEvaluated = true;
      const r = this.getStoreRatings();
      if (c.specialRole === 'inspector') {
        if (r.hygiene >= 75) {
          this.money += 400;
          this.reputation += 6;
          this.todayStats.specialBonusNet += 400;
          const msg = '🏆 衛生稽查優良！獎金 +$400、口碑 +6';
          this.specialVisitsToday.logs.push(msg);
          this._setBubble(c, '🏆', '衛生滿分！', 'good', 2.8);
          this.addFloatingText(c.x, c.y, '+$400 優良獎勵', '#15803d');
          this.notify(msg, 'success');
          PetShop.Sound.playLevelUp();
        } else if (r.hygiene < 55) {
          const fine = Math.min(this.money, 250);
          this.money -= fine;
          this.reputation = Math.max(0, this.reputation - 5);
          this.todayStats.specialBonusNet -= fine;
          const msg = `🚨 衛生稽查未過！罰單 -$${fine}、口碑 -5`;
          this.specialVisitsToday.logs.push(msg);
          this._setBubble(c, '🚨', '地板太髒！', 'bad', 2.8);
          this.addFloatingText(c.x, c.y, `-$${fine} 衛生罰單`, '#dc2626');
          this.notify(msg, 'warn');
        } else {
          this.money += 100;
          this.reputation += 1;
          this.todayStats.specialBonusNet += 100;
          const msg = '✅ 衛生稽查及格！獎勵 +$100';
          this.specialVisitsToday.logs.push(msg);
          this._setBubble(c, '✅', '衛生及格', 'good', 2.4);
          this.notify(msg, 'info');
        }
      } else if (c.specialRole === 'reporter') {
        if (r.overall >= 75) {
          this.pendingMagazineBoost = true;
          this.money += 500;
          this.reputation += 8;
          this.todayStats.specialBonusNet += 500;
          const msg = '📰 登上毛孩雜誌封面！獎金 +$500，明天人潮暴增！';
          this.specialVisitsToday.logs.push(msg);
          this._setBubble(c, '📰', '明日上封面！', 'good', 2.8);
          this.addFloatingText(c.x, c.y, '+$500 封面專訪', '#7c3aed');
          this.notify(msg, 'success');
          PetShop.Sound.playLevelUp();
        } else if (r.overall < 55) {
          this.reputation = Math.max(0, this.reputation - 2);
          const msg = '📝 雜誌評價普通（口碑 -2，可提升裝潢/空調/衛生）';
          this.specialVisitsToday.logs.push(msg);
          this._setBubble(c, '📝', '還有進步空間', 'warn', 2.4);
          this.notify(msg, 'warn');
        } else {
          this.money += 150;
          this.reputation += 3;
          this.todayStats.specialBonusNet += 150;
          const msg = '📷 雜誌短評好評！獎金 +$150、口碑 +3';
          this.specialVisitsToday.logs.push(msg);
          this._setBubble(c, '📷', '不錯的小店！', 'good', 2.4);
          this.notify(msg, 'success');
        }
      }
      this._checkStarUpgrade();
    }

    _goToGroomDesk(c) {
      let targetFac = this.grid.facilities.find((f) => f.type === 'groom_desk');
      if (!targetFac) {
        if (c.purpose === 'hotel') {
          targetFac = this._findFreeHotelRoom();
        } else {
          targetFac = this.grid.facilities.find((f) => f.type === 'bath_tub' || f.type === 'groom_table');
        }
      }
      if (!targetFac) {
        this._assignNextShelfOrCheckout(c);
        return;
      }
      const tiles = this.grid.getInteractionTiles(targetFac);
      const path = this._findPathToAnyTile(c, tiles);
      if (!path) {
        this._assignNextShelfOrCheckout(c);
        return;
      }
      c.state = 'TO_DESK';
      c.targetFacilityId = targetFac.id;
      c.targetTile = path[path.length - 1] || tiles[0];
      c.path = path;
    }

    _pickWeighted(wants) {
      const total = wants.reduce((acc, w) => acc + w.weight, 0);
      let r = Math.random() * total;
      for (const w of wants) {
        r -= w.weight;
        if (r <= 0) return w.productId;
      }
      return wants[0].productId;
    }

    _setBubble(c, icon, text, tone = 'neutral', duration = 2.4) {
      c.bubble = { icon, text, tone };
      c.bubbleTimer = duration;
    }

    _assignNextShelfOrCheckout(c) {
      const shelves = this.grid.facilities.filter((f) => Boolean(f.productId));

      let chosenShelf = null;
      while (c.wishList.length > 0 && !chosenShelf) {
        const prodId = c.wishList.shift();
        const matching = shelves.filter((f) => f.productId === prodId);
        if (matching.length > 0) {
          const stocked = matching.filter((f) => f.stock > 0);
          const pool = stocked.length > 0 ? stocked : matching;
          chosenShelf = pool[Math.floor(Math.random() * pool.length)];
        }
      }

      if (chosenShelf) {
        const tiles = this.grid.getInteractionTiles(chosenShelf);
        if (tiles.length > 0) {
          const tile = this._pickClosestTile(c, tiles);
          const sx = Math.max(0, Math.min(this.grid.cols - 1, Math.round(c.x)));
          const sy = Math.max(0, Math.min(this.grid.rows - 1, Math.round(c.y)));
          const path = PetShop.findPath(this.grid, sx, sy, tile.x, tile.y);
          if (path) {
            c.state = 'TO_SHELF';
            c.targetFacilityId = chosenShelf.id;
            c.targetTile = tile;
            c.path = path;
            return;
          }
        }
      }

      // 如果有進行中的美容單，先去等候美容完成（若已經完成則直接結帳）
      if (c.pendingGroomJobId) {
        const job = this.groomJobs.find((g) => g.id === c.pendingGroomJobId);
        if (job && job.stage !== 'DONE') {
          c.state = 'WAIT_GROOM';
          this._setBubble(c, '🛁', '等毛孩洗澡', 'neutral', 3.0);
          return;
        }
      }

      if (c.cart.length > 0 || c.pendingGroomJobId || c.pendingHotelFee > 0) {
        this._goToCheckout(c);
      } else if (c.hotelCheckedIn) {
        this._setBubble(c, '🏨', '放心交給你', 'good', 2.2);
        this._leaveShop(c, true);
      } else {
        this._setBubble(c, '❓', '沒賣想要的', 'warn', 2.5);
        this._leaveShop(c, false);
      }
    }

    _pickClosestTile(c, tiles) {
      let best = tiles[0];
      let bestDist = Infinity;
      for (const t of tiles) {
        const d = Math.abs(t.x - c.x) + Math.abs(t.y - c.y);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      return best;
    }

    _getCheckoutSideTiles(co, side) {
      const tiles = this.grid.getInteractionTiles(co);
      const rot = ((co.rotation || 0) % 4 + 4) % 4;
      const isFront = side === 'front';
      let picked = [];
      if (rot === 0) {
        picked = tiles.filter((t) => (isFront ? t.y >= co.y + co.h : t.y < co.y));
      } else if (rot === 1) {
        picked = tiles.filter((t) => (isFront ? t.x >= co.x + co.w : t.x < co.x));
      } else if (rot === 2) {
        picked = tiles.filter((t) => (isFront ? t.y < co.y : t.y >= co.y + co.h));
      } else {
        picked = tiles.filter((t) => (isFront ? t.x < co.x : t.x >= co.x + co.w));
      }
      return picked.length > 0 ? picked : tiles;
    }

    _goToCheckout(c) {
      const checkouts = this.grid.facilities.filter((f) => f.type === 'checkout');
      if (checkouts.length === 0) {
        this._leaveShop(c, false);
        return;
      }

      let bestCo = checkouts[0];
      let minQ = Infinity;
      for (const co of checkouts) {
        const st = this.checkoutStates[co.id] || { queue: [] };
        if (st.queue.length < minQ) {
          minQ = st.queue.length;
          bestCo = co;
        }
      }

      const pool = this._getCheckoutSideTiles(bestCo, 'front');
      if (pool.length === 0) {
        this._leaveShop(c, false);
        return;
      }

      const st = (this.checkoutStates[bestCo.id] = this.checkoutStates[bestCo.id] || { queue: [], progress: 0 });
      const targetTile = pool[st.queue.length % pool.length];
      st.queue.push(c.id);

      const sx = Math.max(0, Math.min(this.grid.cols - 1, Math.round(c.x)));
      const sy = Math.max(0, Math.min(this.grid.rows - 1, Math.round(c.y)));
      const path = PetShop.findPath(this.grid, sx, sy, targetTile.x, targetTile.y);

      c.state = 'TO_CHECKOUT';
      c.targetFacilityId = bestCo.id;
      c.targetTile = targetTile;
      c.path = path || [];
      c.waitTimer = 0;
    }

    _leaveShop(c, happy) {
      for (const id in this.checkoutStates) {
        const st = this.checkoutStates[id];
        const idx = st.queue.indexOf(c.id);
        if (idx !== -1) st.queue.splice(idx, 1);
      }

      const exitTile = this.grid.entranceTiles[1] || this.grid.entranceTiles[0];
      const sx = Math.max(0, Math.min(this.grid.cols - 1, Math.round(c.x)));
      const sy = Math.max(0, Math.min(this.grid.rows - 1, Math.round(c.y)));
      const path = PetShop.findPath(this.grid, sx, sy, exitTile.x, exitTile.y);
      c.state = 'LEAVING';
      c.path = path || [exitTile];
      if (!happy && c.cart.length === 0) {
        this.todayStats.customersLost += 1;
      }
    }

    _moveEntityAlongPath(ent, simDt) {
      if (!ent.path || ent.path.length === 0) return true;
      const next = ent.path[0];
      const dx = next.x - ent.x;
      const dy = next.y - ent.y;
      const isoDx = dx - dy;
      if (Math.abs(isoDx) > 0.02) {
        ent.facingLeft = isoDx < 0;
      }
      const dist = Math.hypot(dx, dy);
      const step = ent.speed * simDt;

      if (dist <= step) {
        ent.x = next.x;
        ent.y = next.y;
        ent.path.shift();
      } else {
        ent.x += (dx / dist) * step;
        ent.y += (dy / dist) * step;
      }
      ent.walkPhase += simDt * 10;

      if (ent.petType && ent.petActive) {
        const targetPetX = ent.x + 0.25;
        const targetPetY = ent.y + 0.25;
        ent.petX += (targetPetX - ent.petX) * Math.min(1, simDt * 6);
        ent.petY += (targetPetY - ent.petY) * Math.min(1, simDt * 6);
      }
      return ent.path.length === 0;
    }

    _updateCustomers(simDt) {
      for (let i = this.customers.length - 1; i >= 0; i--) {
        const c = this.customers[i];
        if (c.bubbleTimer > 0) {
          c.bubbleTimer -= simDt;
          if (c.bubbleTimer <= 0) c.bubble = null;
        }
        if (c.messCooldown > 0) c.messCooldown -= simDt;

        // 客人與毛孩走動時自然造成地板髒污（泥巴腳印／掉落毛球／水漬）
        const isMoving = c.path && c.path.length > 0;
        const messRate = (this.currentEvent && this.currentEvent.id === 'rain' ? 0.055 : 0.032) * (c.petType ? 1.45 : 1.0);
        if (!c.specialRole && isMoving && this.messes.length < 7 && Math.random() < messRate * simDt) {
          const mx = Math.round(c.petType && c.petActive ? c.petX : c.x);
          const my = Math.round(c.petType && c.petActive ? c.petY : c.y);
          if (
            this.grid.isWalkable(mx, my) &&
            !this.grid.isEntranceTile(mx, my) &&
            !this.messes.some((m) => m.x === mx && m.y === my)
          ) {
            const kinds =
              this.currentEvent && this.currentEvent.id === 'rain'
                ? ['puddle', 'pawprints', 'puddle', 'furball']
                : ['pawprints', 'furball', 'puddle'];
            const kind = kinds[Math.floor(Math.random() * kinds.length)];
            this.messes.push({ id: this.nextMessId++, x: mx, y: my, kind });
          }
        }

        // 客人經過未清理的髒污可能會滑倒或不開心
        if ((c.messCooldown || 0) <= 0 && this.messes.length > 0 && c.state !== 'LEAVING') {
          const nearMess = this.messes.find((m) => Math.hypot(m.x - c.x, m.y - c.y) < 0.7);
          if (nearMess) {
            c.messCooldown = 9.0;
            const picky = c.archetypeId === 'cat_lover' || c.archetypeId === 'vip' || nearMess.kind === 'puddle';
            if (Math.random() < (picky ? 0.55 : 0.3)) {
              this.reputation = Math.max(0, this.reputation - 1);
              const msg = nearMess.kind === 'puddle' ? '差點滑倒！' : nearMess.kind === 'furball' ? '好多毛球！' : '地板有腳印';
              this._setBubble(c, nearMess.kind === 'puddle' ? '💦' : '🧹', msg, 'bad', 2.5);
              this.addFloatingText(c.x, c.y, '口碑 -1 (地板髒)', '#dc2626');
            }
          }
        }

        if (c.state === 'SPECIAL_INSPECT') {
          const arrived = this._moveEntityAlongPath(c, simDt);
          if (arrived) {
            c.actionTimer -= simDt;
            if (c.actionTimer <= 0) {
              c.inspectSteps = (c.inspectSteps || 1) - 1;
              if (c.inspectSteps > 0 && this._assignNextSpecialTile(c)) {
                c.actionTimer = 1.4;
                this._setBubble(
                  c,
                  c.specialRole === 'inspector' ? '📋' : '📷',
                  c.specialRole === 'inspector' ? '檢查環境中...' : '採訪紀錄中...',
                  'neutral',
                  2.4
                );
              } else {
                this._evaluateSpecialVisitor(c);
                this._leaveShop(c, true);
              }
            }
          }
        } else if (c.state === 'TO_DESK') {
          const arrived = this._moveEntityAlongPath(c, simDt);
          if (arrived) {
            c.state = 'AT_DESK';
            c.actionTimer = 0.8;
          }
        } else if (c.state === 'AT_DESK') {
          c.actionTimer -= simDt;
          if (c.actionTimer <= 0) {
            if (c.purpose === 'hotel') {
              const room = this._findFreeHotelRoom();
              if (room) {
                const feeMult = PetShop.CONFIG.FACILITY_UPGRADE.feeMult[(room.level || 1) - 1] || 1.0;
                const expMult = (PetShop.CONFIG.EXPANSIONS[this.expansionLevel] || PetShop.CONFIG.EXPANSIONS[0]).spendMult || 1.0;
                const hotelFee = Math.round(PetShop.CONFIG.HOTEL_SERVICE.price * feeMult * expMult);
                this.hotelStays.push({
                  id: this.nextHotelId++,
                  roomId: room.id,
                  petType: c.petType,
                  petColor: c.petColor,
                  customerId: c.id,
                  fee: hotelFee
                });
                c.petActive = false; // 毛孩進套房住了
                c.hotelCheckedIn = true;
                this.money += hotelFee;
                this.totalRevenue += hotelFee;
                this.todayStats.hotelRevenue += hotelFee;
                this.todayStats.hotelCheckins += 1;
                this.todayStats.supplyCost += PetShop.CONFIG.HOTEL_SERVICE.supplyCost;
                this.reputation += 2;
                PetShop.Sound.playCash();
                this.addFloatingText(room.x + room.w * 0.5, room.y, `+$${hotelFee} 住宿費🏨`, '#b45309');
                this._checkStarUpgrade();
                this._setBubble(c, '🏨', `毛孩入住 +$${hotelFee}`, 'good', 2.4);
                this._assignNextShelfOrCheckout(c);
                continue;
              }
            } else if (c.purpose === 'groom' && this._hasGroomingReady()) {
              const gMode = this._getGroomingMode();
              let svc = PetShop.CONFIG.GROOM_SERVICES[Math.floor(Math.random() * PetShop.CONFIG.GROOM_SERVICES.length)];
              let startStage = 'WAIT_BATH';
              let needsTrim = true;
              let startDur = svc.bathSec;
              if (gMode === 'bath_only') {
                svc = PetShop.CONFIG.GROOM_SERVICES[0];
                needsTrim = false;
                startDur = svc.bathSec;
              } else if (gMode === 'trim_only') {
                svc = { id: 'trim', name: '精緻修剪造型', price: 550, supplyCost: 50, bathSec: 0, trimSec: 4.5 };
                startStage = 'WAIT_TRIM';
                startDur = svc.trimSec;
              }
              const job = {
                id: this.nextGroomId++,
                customerId: c.id,
                petType: c.petType,
                petColor: c.petColor,
                service: svc,
                stage: startStage,
                needsTrim,
                tubId: null,
                tableId: null,
                timer: 0,
                duration: startDur
              };
              this.groomJobs.push(job);
              c.pendingGroomJobId = job.id;
              c.petActive = false; // 交給美容區照顧
              this._setBubble(c, '✂️', svc.name, 'good', 2.4);
              this._assignNextShelfOrCheckout(c);
              continue;
            }
            this._assignNextShelfOrCheckout(c);
          }
        } else if (c.state === 'TO_SHELF') {
          const arrived = this._moveEntityAlongPath(c, simDt);
          if (arrived) {
            c.state = 'BROWSING';
            c.actionTimer = 0.75;
          }
        } else if (c.state === 'BROWSING') {
          c.actionTimer -= simDt;
          if (c.actionTimer <= 0) {
            const shelf = this.grid.getFacilityById(c.targetFacilityId);
            if (shelf && shelf.stock > 0 && shelf.productId) {
              const prod = PetShop.CONFIG.PRODUCTS[shelf.productId];
              const tier = this.priceTier[prod.id] || 'normal';
              const rivalPen = this.currentEvent && this.currentEvent.rivalPenalty ? 0.2 : 0;
              if (tier === 'premium' && Math.random() < 0.24 * c.priceSensitivity + rivalPen) {
                this._setBubble(c, '💸', '有點太貴了', 'warn', 2.5);
                this._assignNextShelfOrCheckout(c);
                continue;
              }

              // 環境太髒導致挑剔客人不開心
              if (this.messes.length >= 3 && (c.archetypeId === 'cat_lover' || c.archetypeId === 'vip') && Math.random() < 0.4) {
                this.reputation = Math.max(0, this.reputation - 1);
                this._setBubble(c, '🧹', '地板髒髒的', 'bad', 2.5);
              }

              const sellPrice = this.getProductPrice(prod.id);
              shelf.stock -= 1;
              c.cart.push({ productId: prod.id, price: sellPrice, discounted: tier === 'discount' });
              this._setBubble(c, '🛒', prod.name, 'good', 2.0);
              this._assignNextShelfOrCheckout(c);
            } else {
              this.reputation = Math.max(0, this.reputation - 1);
              this._setBubble(c, '💢', '缺貨了！', 'bad', 2.8);
              this.addFloatingText(c.x, c.y, '口碑 -1 (缺貨)', '#dc2626');
              this._assignNextShelfOrCheckout(c);
            }
          }
        } else if (c.state === 'WAIT_GROOM') {
          const job = this.groomJobs.find((g) => g.id === c.pendingGroomJobId);
          if (!job || job.stage === 'DONE') {
            c.petActive = true;
            c.petX = c.x + 0.25;
            c.petY = c.y + 0.25;
            this._setBubble(c, '✨', '洗完香噴噴', 'good', 2.2);
            this._goToCheckout(c);
          }
        } else if (c.state === 'TO_CHECKOUT') {
          const arrived = this._moveEntityAlongPath(c, simDt);
          if (arrived) {
            c.state = 'QUEUING';
          }
        } else if (c.state === 'QUEUING') {
          const st = this.checkoutStates[c.targetFacilityId];
          const posInQueue = st ? st.queue.indexOf(c.id) : -1;
          if (posInQueue > 0) {
            c.waitTimer += simDt;
            if (c.waitTimer > c.patience * 0.5 && !c.bubble) {
              this._setBubble(c, '⏳', '排好久...', 'warn', 2.2);
            }
            if (c.waitTimer >= c.patience) {
              this.reputation = Math.max(0, this.reputation - 2);
              this._setBubble(c, '😡', '等太久不買了', 'bad', 2.6);
              this.addFloatingText(c.x, c.y, '口碑 -2 (等太久)', '#dc2626');
              this._leaveShop(c, false);
            }
          }
        } else if (c.state === 'LEAVING') {
          const arrived = this._moveEntityAlongPath(c, simDt);
          if (arrived) {
            this.customers.splice(i, 1);
          }
        }
      }
    }

    _updateGroomJobs(simDt) {
      for (const job of this.groomJobs) {
        if (job.stage === 'BATHING' || job.stage === 'TRIMMING') {
          // 必須有美容師在旁執行才推進進度；若美容師中途去休息/被調走，安全釋放回待處理以免卡死
          const busyGroomer = this.staff.find((s) => s.role === 'groomer' && s.state === 'GROOMING' && s.activeGroomId === job.id);
          if (!busyGroomer) {
            if (job.stage === 'BATHING') {
              job.stage = 'WAIT_BATH';
              job.tubId = null;
            } else {
              job.stage = 'WAIT_TRIM';
              job.tableId = null;
            }
            continue;
          }

          const facId = job.stage === 'BATHING' ? job.tubId : job.tableId;
          const equip = facId ? this.grid.getFacilityById(facId) : null;
          if (equip && equip.broken) {
            busyGroomer.actionText = '🔧 設備待修';
            continue;
          }
          const equipSpeed = PetShop.CONFIG.FACILITY_UPGRADE.speedMult[((equip && equip.level) || 1) - 1] || 1.0;
          const staffEff = 1 + ((busyGroomer.level || 1) - 1) * PetShop.CONFIG.STAFF_UPGRADE.effBonusPerLevel;
          job.timer += simDt * staffEff * equipSpeed;
          const pct = Math.min(99, Math.round((job.timer / Math.max(0.1, job.duration)) * 100));
          busyGroomer.actionText = job.stage === 'BATHING' ? `🫧 洗澡中 ${pct}%` : `✂️ 吹剪中 ${pct}%`;
          busyGroomer.walkPhase += simDt * 8;

          if (job.timer >= job.duration) {
            job.timer = 0;
            busyGroomer.activeGroomId = null;
            busyGroomer.state = 'IDLE';
            busyGroomer.actionText = '';

            if (job.stage === 'BATHING') {
              job.tubId = null;
              if (job.needsTrim === false) {
                job.stage = 'DONE';
                if (equip) this.addFloatingText(equip.x + equip.w * 0.5, equip.y, '✨ 洗香香完成！', '#db2777');
              } else {
                job.stage = 'WAIT_TRIM';
                job.duration = job.service.trimSec;
              }
              PetShop.Sound.playBubble();
            } else {
              job.tableId = null;
              job.stage = 'DONE';
              if (equip) this.addFloatingText(equip.x + equip.w * 0.5, equip.y, '✨ 造型完成！', '#db2777');
              PetShop.Sound.playBubble();
            }
          }
        }
      }
    }

    _findPathToAnyTile(ent, tiles) {
      if (!tiles || tiles.length === 0) return null;
      const sx = Math.max(0, Math.min(this.grid.cols - 1, Math.round(ent.x)));
      const sy = Math.max(0, Math.min(this.grid.rows - 1, Math.round(ent.y)));
      const sorted = tiles.slice().sort(
        (a, b) => (Math.abs(a.x - ent.x) + Math.abs(a.y - ent.y)) - (Math.abs(b.x - ent.x) + Math.abs(b.y - ent.y))
      );
      for (const t of sorted) {
        const p = PetShop.findPath(this.grid, sx, sy, t.x, t.y);
        if (p) return p;
      }
      return null;
    }

    serveCheckoutManual(facilityId) {
      if (this.phase !== 'OPEN') return { ok: false };
      const co = this.grid.getFacilityById(facilityId);
      const st = co && this.checkoutStates[co.id];
      if (!st || st.queue.length === 0) return { ok: false };
      st.progress += PetShop.CONFIG.BASE_CHECKOUT_SEC * 0.6;
      st.manualServeTimer = 2.6;
      PetShop.Sound.playBubble();
      this.addFloatingText(co.x + co.w * 0.5, co.y, '嗶嗶！結帳中💵', '#15803d');
      return { ok: true };
    }

    _updateStaff(simDt) {
      const hasTrash = this.grid.facilities.some((f) => f.type === 'trash_bin');
      const warehouse = this.grid.facilities.find((f) => f.type === 'warehouse_rack');
      this.warehouseEmptyWarnTimer = Math.max(0, (this.warehouseEmptyWarnTimer || 0) - simDt);

      const findNeedShelf = (onlyEmpty = false) => {
        const list = this.grid.facilities
          .filter((f) => {
            if (!f.productId) return false;
            const maxS = this.grid.getFacilityMaxStock(f);
            const low = onlyEmpty ? f.stock === 0 : f.stock === 0 || maxS - f.stock >= 2;
            const taken = this.staff.some(
              (other) => other.targetFacilityId === f.id && (other.state === 'TO_WAREHOUSE' || other.state === 'TO_RESTOCK')
            );
            return !taken && low && (this.warehouseStock[f.productId] || 0) > 0;
          })
          .sort((a, b) => {
            const ra = a.stock / Math.max(1, this.grid.getFacilityMaxStock(a));
            const rb = b.stock / Math.max(1, this.grid.getFacilityMaxStock(b));
            return ra - rb;
          });
        return list[0] || null;
      };

      const findEmptyWarehouseShelf = () =>
        this.grid.facilities.find((f) => {
          if (!f.productId) return false;
          const maxS = this.grid.getFacilityMaxStock(f);
          return (f.stock === 0 || maxS - f.stock >= 2) && (this.warehouseStock[f.productId] || 0) <= 0;
        }) || null;

      const getBusyCheckout = () => {
        const checkouts = this.grid.facilities.filter((f) => f.type === 'checkout');
        let best = null;
        let maxQ = 0;
        let unmannedCo = null;
        for (const co of checkouts) {
          const st = this.checkoutStates[co.id];
          const q = st ? st.queue.length : 0;
          const staffed = this.staff.some(
            (other) => (other.state === 'AT_CHECKOUT' || other.state === 'TO_CHECKOUT') && other.targetFacilityId === co.id
          );
          if (q >= 1 && !staffed && !unmannedCo) {
            unmannedCo = co;
          }
          if (q > maxQ) {
            maxQ = q;
            best = co;
          }
        }
        return { co: best, maxQ, unmannedCo };
      };

      for (const s of this.staff) {
        if (typeof s.mood !== 'number') s.mood = 82;

        // 員工心情受店內環境與冷氣影響
        if (this.acMode === 'off' || this.messes.length >= 4) {
          s.mood = Math.max(0, s.mood - 0.35 * simDt);
        } else if (s.wageBonus > 0 || this.grid.facilities.some((f) => f.type === 'cat_tree')) {
          s.mood = Math.min(100, s.mood + 0.14 * simDt);
        }
        if (s.mood < 35 && !s.moodWarned) {
          s.moodWarned = true;
          this.notify(`😠 【${s.name}】心情不太好！請去「員工管理」發獎金或調薪安撫喔！`, 'warn');
        }

        const moodSpeedMult = s.mood >= 75 ? 1.12 : s.mood < 40 ? 0.8 : 1.0;
        if (!s.baseSpeed) s.baseSpeed = s.speed;
        s.speed = Number((s.baseSpeed * moodSpeedMult).toFixed(2));

        if (s.state === 'RESTING') {
          s.actionText = '💧 休息中';
          s.restTimer -= simDt;
          s.stamina = Math.min(s.maxStamina, s.stamina + (s.maxStamina / 7) * simDt);
          if (s.restTimer <= 0) {
            s.stamina = s.maxStamina;
            s.state = 'IDLE';
            s.actionText = '';
          }
          continue;
        }

        if (s.state !== 'IDLE' && s.state !== 'PATROLLING') {
          s.stamina -= 1.6 * simDt;
          if (s.stamina <= 0) {
            s.stamina = 0;
            s.mood = Math.max(0, s.mood - 12);
            s.state = 'RESTING';
            s.actionText = '💧 休息中';
            s.restTimer = 6.5;
            s.path = [];
            s.targetFacilityId = null;
            s.targetMessId = null;
            s.carryProductId = null;
            this._releaseGroomJob(s);
            this.addFloatingText(s.x, s.y, '喝水休息中💧', '#0284c7');
            continue;
          }
        }

        if (s.state === 'IDLE' || s.state === 'PATROLLING') {
          // 1. 美容師優先做美容單，沒單時巡視美容區待命
          if (s.role === 'groomer') {
            let targetJob = this.groomJobs.find((j) => j.stage === 'WAIT_TRIM');
            let targetFac = null;
            if (targetJob) {
              targetFac = this.grid.facilities.find(
                (f) => f.type === 'groom_table' && !f.broken && !this.groomJobs.some((j) => j.tableId === f.id)
              );
            }
            if (!targetJob || !targetFac) {
              targetJob = this.groomJobs.find((j) => j.stage === 'WAIT_BATH');
              targetFac = targetJob
                ? this.grid.facilities.find(
                    (f) => f.type === 'bath_tub' && !f.broken && !this.groomJobs.some((j) => j.tubId === f.id)
                  )
                : null;
            }
            if (targetJob && targetFac) {
              const tiles = this.grid.getInteractionTiles(targetFac);
              const path = this._findPathToAnyTile(s, tiles);
              if (path) {
                s.path = path;
                s.targetFacilityId = targetFac.id;
                s.activeGroomId = targetJob.id;
                s.state = 'TO_GROOM';
                s.actionText = '✂️ 去美容';
                continue;
              }
            }
            // 待命接單時站到美容區旁邊走動
            s.state = 'PATROLLING';
            s.actionText = '✂️ 待命接單中';
            if (s.path && s.path.length > 0) {
              this._moveEntityAlongPath(s, simDt);
            } else {
              s.patrolWait -= simDt;
              if (s.patrolWait <= 0) {
                const groomArea = this.grid.facilities.find(
                  (f) => f.type === 'bath_tub' || f.type === 'groom_table' || f.type === 'groom_desk'
                );
                if (groomArea) {
                  const p = this._findPathToAnyTile(s, this.grid.getInteractionTiles(groomArea));
                  if (p && p.length > 0) s.path = p;
                }
                s.patrolWait = 2.0;
              }
            }
            continue;
          }

          // 2. 工讀生與理貨員優先清理地板髒污
          if ((s.role === 'stocker' || s.role === 'part_timer') && this.messes.length > 0) {
            const untargeted = this.messes.find((m) => !this.staff.some((o) => o.id !== s.id && o.targetMessId === m.id));
            const m = untargeted || this.messes[0];
            const path = this._findPathToAnyTile(s, [{ x: m.x, y: m.y }]);
            if (path) {
              s.path = path;
              s.targetMessId = m.id;
              s.state = 'TO_CLEAN';
              s.actionText = '🧹 去掃地';
              continue;
            }
          }

          // 3. 從倉庫搬貨補架（缺貨 0 件最優先，少 2 件就會積極去補！）
          if ((s.role === 'stocker' || s.role === 'part_timer') && warehouse) {
            const needShelf = findNeedShelf(false);
            if (needShelf) {
              const tiles = this.grid.getInteractionTiles(warehouse);
              const path = this._findPathToAnyTile(s, tiles);
              if (path) {
                s.path = path;
                s.targetFacilityId = needShelf.id;
                s.carryProductId = needShelf.productId;
                s.state = 'TO_WAREHOUSE';
                s.actionText = '📦 去搬貨';
                continue;
              }
            } else if (this.warehouseEmptyWarnTimer <= 0) {
              const emptyWh = findEmptyWarehouseShelf();
              if (emptyWh) {
                const prod = PetShop.CONFIG.PRODUCTS[emptyWh.productId];
                this.warehouseEmptyWarnTimer = 18;
                this.addFloatingText(s.x, s.y, '📦 倉庫缺貨！', '#d97706');
                this.notify(`📦 倉庫的【${prod ? prod.name : '商品'}】搬光囉！點「進貨定價」叫貨，工讀生就會立刻去補！`, 'warn');
              }
            }
          }

          // 4. 收銀員固定顧收銀台；工讀生在無人顧收銀且有客排隊時立刻去結帳，或排隊 >= 2 人支援
          const busy = getBusyCheckout();
          if (s.role === 'cashier' || (s.role === 'part_timer' && (busy.unmannedCo || busy.maxQ >= 2))) {
            const checkouts = this.grid.facilities.filter((f) => f.type === 'checkout');
            const co =
              s.role === 'part_timer'
                ? busy.unmannedCo || busy.co
                : checkouts[s.id % Math.max(1, checkouts.length)];
            if (co) {
              const pool = this._getCheckoutSideTiles(co, 'back');
              const atBack = pool.some((t) => Math.round(s.x) === t.x && Math.round(s.y) === t.y);
              if (atBack) {
                s.state = 'AT_CHECKOUT';
                s.targetFacilityId = co.id;
                s.actionText = s.role === 'cashier' ? '💵 顧櫃檯中' : '💵 幫忙結帳';
                continue;
              }
              const path = this._findPathToAnyTile(s, pool);
              if (path) {
                s.path = path;
                s.targetFacilityId = co.id;
                s.state = 'TO_CHECKOUT';
                s.actionText = '💵 去結帳';
                continue;
              }
            }
          }

          // 5. 沒事做時在指定站位附近或走道巡店散步
          if (s.role === 'part_timer' || s.role === 'stocker') {
            s.state = 'PATROLLING';
            s.actionText = '👀 巡店中';
            if (s.path && s.path.length > 0) {
              this._moveEntityAlongPath(s, simDt);
            } else {
              s.patrolWait -= simDt;
              if (s.patrolWait <= 0) {
                const sx = Math.max(0, Math.min(this.grid.cols - 1, Math.round(s.x)));
                const sy = Math.max(0, Math.min(this.grid.rows - 1, Math.round(s.y)));
                let found = false;
                if (s.homeX != null && s.homeY != null) {
                  for (let tries = 0; tries < 4; tries++) {
                    const tx = s.homeX + Math.floor(Math.random() * 5) - 2;
                    const ty = s.homeY + Math.floor(Math.random() * 5) - 2;
                    if (this.grid.isWalkable(tx, ty)) {
                      const p = PetShop.findPath(this.grid, sx, sy, tx, ty);
                      if (p && p.length > 0) {
                        s.path = p;
                        found = true;
                        break;
                      }
                    }
                  }
                }
                if (!found) {
                  for (let tries = 0; tries < 5; tries++) {
                    const tx = Math.floor(Math.random() * this.grid.cols);
                    const ty = Math.floor(Math.random() * this.grid.rows);
                    if (this.grid.isWalkable(tx, ty)) {
                      const p = PetShop.findPath(this.grid, sx, sy, tx, ty);
                      if (p && p.length > 0) {
                        s.path = p;
                        break;
                      }
                    }
                  }
                }
                s.patrolWait = 1.6 + Math.random() * 1.8;
              }
            }
          }
        } else if (s.state === 'MANUAL_MOVE') {
          if (this._moveEntityAlongPath(s, simDt)) {
            s.state = 'MANUAL_HOLD';
            s.actionText = '📍 駐守中';
          }
        } else if (s.state === 'MANUAL_HOLD') {
          s.manualHoldTimer -= simDt;
          if (s.manualHoldTimer <= 0) {
            s.state = 'IDLE';
            s.actionText = '';
          }
        } else if (s.state === 'TO_CLEAN') {
          if (this._moveEntityAlongPath(s, simDt)) {
            s.state = 'CLEANING';
            s.cleanTimer = hasTrash ? 0.65 : 1.3;
            s.actionText = '🧹 清掃中...';
          }
        } else if (s.state === 'CLEANING') {
          s.cleanTimer -= simDt;
          if (s.cleanTimer <= 0) {
            this.cleanMess(s.targetMessId);
            s.targetMessId = null;
            s.state = 'IDLE';
            s.actionText = '';
          }
        } else if (s.state === 'TO_WAREHOUSE') {
          if (this._moveEntityAlongPath(s, simDt)) {
            const shelf = this.grid.getFacilityById(s.targetFacilityId);
            if (shelf && shelf.productId === s.carryProductId) {
              const tiles = this.grid.getInteractionTiles(shelf);
              const path = this._findPathToAnyTile(s, tiles);
              if (path) {
                s.path = path;
                s.state = 'TO_RESTOCK';
                s.actionText = '📦 搬貨補架';
                continue;
              }
            }
            s.carryProductId = null;
            s.targetFacilityId = null;
            s.state = 'IDLE';
            s.actionText = '';
          }
        } else if (s.state === 'TO_RESTOCK') {
          if (this._moveEntityAlongPath(s, simDt)) {
            const shelf = this.grid.getFacilityById(s.targetFacilityId);
            if (shelf && shelf.productId) {
              const need = this.grid.getFacilityMaxStock(shelf) - shelf.stock;
              const avail = this.warehouseStock[shelf.productId] || 0;
              const take = Math.min(need, avail);
              if (take > 0) {
                this.warehouseStock[shelf.productId] -= take;
                shelf.stock += take;
                this.todayStats.restockActions += 1;
                PetShop.Sound.playRestock();
                this.addFloatingText(shelf.x + shelf.w * 0.5, shelf.y, `店員補貨 +${take}`, '#0284c7');
              }
            }
            s.carryProductId = null;
            s.targetFacilityId = null;
            s.state = 'IDLE';
            s.actionText = '';
          }
        } else if (s.state === 'TO_CHECKOUT') {
          if (this._moveEntityAlongPath(s, simDt)) {
            const st = this.checkoutStates[s.targetFacilityId];
            if (s.role === 'part_timer' && (!st || st.queue.length === 0)) {
              s.targetFacilityId = null;
              s.state = 'IDLE';
              s.actionText = '';
            } else {
              s.state = 'AT_CHECKOUT';
              s.actionText = s.role === 'cashier' ? '💵 顧櫃檯中' : '💵 幫忙結帳';
            }
          }
        } else if (s.state === 'AT_CHECKOUT') {
          if (s.role === 'part_timer') {
            const st = this.checkoutStates[s.targetFacilityId];
            const q = st ? st.queue.length : 0;
            const urgentEmpty = Boolean(findNeedShelf(true));
            if (q === 0 || this.messes.length >= 2 || urgentEmpty) {
              s.state = 'IDLE';
              s.targetFacilityId = null;
              s.actionText = '';
            }
          }
        } else if (s.state === 'TO_GROOM') {
          if (this._moveEntityAlongPath(s, simDt)) {
            const job = this.groomJobs.find((j) => j.id === s.activeGroomId);
            const fac = this.grid.getFacilityById(s.targetFacilityId);
            if (job && fac) {
              if (job.stage === 'WAIT_BATH' && fac.type === 'bath_tub') {
                job.stage = 'BATHING';
                job.tubId = fac.id;
                s.state = 'GROOMING';
                s.actionText = '🫧 洗澡中';
                this.todayStats.supplyCost += job.service.supplyCost;
                continue;
              } else if (job.stage === 'WAIT_TRIM' && fac.type === 'groom_table') {
                job.stage = 'TRIMMING';
                job.tableId = fac.id;
                s.state = 'GROOMING';
                s.actionText = '✂️ 吹剪中';
                continue;
              }
            }
            s.activeGroomId = null;
            s.targetFacilityId = null;
            s.state = 'IDLE';
            s.actionText = '';
          }
        }
      }
    }

    _updateCheckouts(simDt) {
      const dur = PetShop.CONFIG.BASE_CHECKOUT_SEC;
      for (const coIdStr in this.checkoutStates) {
        const coId = Number(coIdStr);
        const st = this.checkoutStates[coId];
        if (!st || st.queue.length === 0) {
          if (st) {
            st.progress = 0;
            st.manualServeTimer = 0;
          }
          continue;
        }

        const firstCustId = st.queue[0];
        const cust = this.customers.find((c) => c.id === firstCustId);
        if (!cust) {
          st.queue.shift();
          st.progress = 0;
          continue;
        }
        if (cust.state !== 'QUEUING' && cust.state !== 'CHECKING_OUT') continue;

        const helper = this.staff.find((s) => s.state === 'AT_CHECKOUT' && s.targetFacilityId === coId);
        const isManualActive = (st.manualServeTimer || 0) > 0;
        if (!helper && !isManualActive) {
          cust.waitTimer += simDt;
          if (cust.waitTimer > cust.patience * 0.35 && !cust.bubble) {
            this._setBubble(cust, '⏳', '沒人結帳...', 'warn', 2.2);
          }
          if (!this.checkoutNoStaffNotified) {
            this.checkoutNoStaffNotified = true;
            this.notify('💵 有客人在收銀台等結帳囉！點擊收銀台幫忙，或招募工讀生／收銀員自動結帳！', 'info');
          }
          if (cust.waitTimer >= cust.patience) {
            this.reputation = Math.max(0, this.reputation - 2);
            this._setBubble(cust, '😡', '沒人結帳走了', 'bad', 2.6);
            this.addFloatingText(cust.x, cust.y, '口碑 -2 (無人結帳)', '#dc2626');
            this._leaveShop(cust, false);
          }
          continue;
        }

        if (isManualActive) {
          st.manualServeTimer = Math.max(0, st.manualServeTimer - simDt);
        }

        cust.state = 'CHECKING_OUT';
        const co = this.grid.getFacilityById(coId);
        const coSpeed = PetShop.CONFIG.FACILITY_UPGRADE.speedMult[((co && co.level) || 1) - 1] || 1.0;
        const helperMoodMult = helper ? (helper.mood >= 75 ? 1.15 : helper.mood < 40 ? 0.8 : 1.0) : 1.0;
        const brokenMult = co && co.broken ? 0.4 : 1.0;
        const mult = (helper ? helper.checkoutSpeedMult * helperMoodMult : 1.25) * coSpeed * brokenMult;
        st.progress += simDt * mult;

        if (st.progress >= dur) {
          st.progress = 0;
          st.manualServeTimer = 0;
          st.queue.shift();

          const expMult = (PetShop.CONFIG.EXPANSIONS[this.expansionLevel] || PetShop.CONFIG.EXPANSIONS[0]).spendMult || 1.0;
          const retailTotal = Math.round(cust.cart.reduce((sum, item) => sum + item.price, 0) * expMult);
          let groomFee = 0;
          if (cust.pendingGroomJobId) {
            const job = this.groomJobs.find((g) => g.id === cust.pendingGroomJobId);
            if (job) {
              const groomFacs = this.grid.facilities.filter((f) => f.type === 'bath_tub' || f.type === 'groom_table');
              const bestLvl = groomFacs.reduce((mx, f) => Math.max(mx, f.level || 1), 1);
              const feeMult = PetShop.CONFIG.FACILITY_UPGRADE.feeMult[bestLvl - 1] || 1.0;
              groomFee = Math.round(job.service.price * feeMult * expMult);
              this.todayStats.groomsDone += 1;
            }
          }
          const hotelFee = Math.round((cust.pendingHotelFee || 0) * expMult);
          if (hotelFee > 0) this.todayStats.hotelCheckins += 1;

          const baseTotal = retailTotal + groomFee + hotelFee;
          const mBonus = this.getMascotBonuses();
          const tip = Math.round(baseTotal * (mBonus.tipBonusPct / 100));
          const total = baseTotal + tip;
          this.money += total;
          this.totalRevenue += total;
          this.todayStats.retailRevenue += retailTotal + tip;
          this.todayStats.groomRevenue += groomFee;
          this.todayStats.hotelRevenue += hotelFee;
          this.todayStats.customersServed += 1;
          this.todayStats.itemsSold += cust.cart.length;

          // 圖鑑來訪統計
          this.encyclopedia.visits[cust.archetypeId] = (this.encyclopedia.visits[cust.archetypeId] || 0) + 1;
          if (cust.petType) {
            const pk = `pet_${cust.petType}`;
            this.encyclopedia.visits[pk] = (this.encyclopedia.visits[pk] || 0) + 1;
          }

          const hasDiscount = cust.cart.some((x) => x.discounted);
          let repGain = 1 + (hasDiscount ? 1 : 0) + (groomFee > 0 ? 2 : 0) + (hotelFee > 0 ? 2 : 0);
          this.reputation += repGain;

          if (this.currentEvent && this.currentEvent.id === 'corgi') {
            this.corgiSatisfiedToday = true;
          }

          const fx = co ? co.x + co.w * 0.5 : cust.x;
          const fy = co ? co.y : cust.y;
          PetShop.Sound.playCash();
          this.addFloatingText(fx, fy, `+$${total}`, '#15803d');
          this._setBubble(cust, '❤️', '謝謝光臨', 'good', 2.2);
          this._checkStarUpgrade();
          this._leaveShop(cust, true);
        }
      }
    }

    _finishDay() {
      const fixed = this.getDailyFixedCosts();
      this.money -= fixed.rent + fixed.utility + fixed.wages;
      this.todayStats.rent = fixed.rent;
      this.todayStats.utility = fixed.utility;
      this.todayStats.staffWage += fixed.wages;

      const gross = this.todayStats.retailRevenue + this.todayStats.groomRevenue + this.todayStats.hotelRevenue;
      const expenses =
        this.todayStats.wholesaleCost +
        this.todayStats.emergencyCost +
        this.todayStats.supplyCost +
        this.todayStats.adCost +
        this.todayStats.repairCost +
        fixed.rent +
        fixed.utility +
        this.todayStats.staffWage;
      this.todayStats.netProfit = gross + (this.todayStats.specialBonusNet || 0) - expenses;
      this.todayStats.finalRating = this.getStoreRatings();

      // 員工隔夜心情恢復或心情過低離職
      for (let i = this.staff.length - 1; i >= 0; i--) {
        const s = this.staff[i];
        if ((s.mood || 0) <= 12) {
          this.staff.splice(i, 1);
          this.notify(`😢 【${s.name}】因為長期太累又沒加薪，打烊後決定離職了...`, 'warn');
        } else {
          s.mood = Math.min(100, (s.mood || 80) + (s.wageBonus > 0 ? 12 : 6));
          s.moodWarned = false;
        }
      }

      if (this.currentEvent && this.currentEvent.id === 'corgi' && this.corgiSatisfiedToday) {
        this.pendingFansEvent = true;
      }

      this._checkStarUpgrade();
      this.phase = 'SUMMARY';
      this.save();
      if (this.onStateChange) this.onStateChange();
    }
  }

  PetShop.GameSimulation = GameSimulation;
})(window);
