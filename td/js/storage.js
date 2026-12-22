const SAVE_KEY = 'huayi_pet_td_save_v1';

export function loadTdSave() {
  const fallback = {
    gems: 0,
    totalKills: 0,
    mapStars: {},
    upgrades: {
      treasury: 0,
      smithy: 0,
      crest: 0
    }
  };
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      gems: Number(parsed.gems) || 0,
      totalKills: Number(parsed.totalKills) || 0,
      mapStars: parsed.mapStars && typeof parsed.mapStars === 'object' ? parsed.mapStars : {},
      upgrades: {
        treasury: Number(parsed.upgrades?.treasury) || 0,
        smithy: Number(parsed.upgrades?.smithy) || 0,
        crest: Number(parsed.upgrades?.crest) || 0
      }
    };
  } catch {
    return fallback;
  }
}

export function saveTdData(data) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // 忽略隱私模式無法寫入 localStorage 的狀況
  }
}

export function recordTdOutcome(mapId, won, stars, kills, baseGemReward) {
  const save = loadTdSave();
  save.totalKills += kills;
  let earnedGems = 0;
  if (won) {
    const prevStars = Number(save.mapStars[mapId]) || 0;
    const bonusFirstClear = prevStars === 0 ? baseGemReward : Math.max(1, Math.floor(baseGemReward * 0.5));
    const starBonus = stars === 3 ? 2 : stars === 2 ? 1 : 0;
    earnedGems = bonusFirstClear + starBonus;
    save.gems += earnedGems;
    if (stars > prevStars) save.mapStars[mapId] = stars;
  } else if (kills >= 12) {
    earnedGems = 1;
    save.gems += 1;
  }
  saveTdData(save);
  return { save, earnedGems };
}

export function buyKingdomUpgrade(upgradeDef) {
  const save = loadTdSave();
  const lvl = save.upgrades[upgradeDef.id] || 0;
  if (lvl >= upgradeDef.maxLevel) return { ok: false, reason: 'max', save };
  const cost = upgradeDef.costs[lvl];
  if (save.gems < cost) return { ok: false, reason: 'gems', need: cost - save.gems, save };
  save.gems -= cost;
  save.upgrades[upgradeDef.id] = lvl + 1;
  saveTdData(save);
  return { ok: true, save, newLevel: lvl + 1 };
}
