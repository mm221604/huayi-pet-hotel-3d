const SAVE_KEY = 'huayi_pet_racing_save_v1';
const PODIUM_REWARDS = [80, 50, 30, 15];

function defaultSave() {
  return {
    coins: 0,
    unlockedKarts: ['classic'],
    records: {}
  };
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    return {
      coins: typeof parsed.coins === 'number' ? Math.max(0, parsed.coins) : 0,
      unlockedKarts: Array.isArray(parsed.unlockedKarts) && parsed.unlockedKarts.length
        ? parsed.unlockedKarts
        : ['classic'],
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {}
    };
  } catch (e) {
    return defaultSave();
  }
}

export function writeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch (e) {
    return false;
  }
}

export function unlockKart(kartId, price) {
  const save = loadSave();
  if (save.unlockedKarts.includes(kartId)) return { ok: true, save };
  if (save.coins < price) return { ok: false, save, need: price - save.coins };
  save.coins -= price;
  save.unlockedKarts.push(kartId);
  writeSave(save);
  return { ok: true, save };
}

export function recordRaceResult(trackId, rank, finishTime, coinsCollected) {
  const save = loadSave();
  const rewardCoins = PODIUM_REWARDS[Math.max(0, Math.min(3, (rank || 4) - 1))] || 15;
  const totalEarned = rewardCoins + Math.max(0, coinsCollected || 0);
  save.coins += totalEarned;

  const prev = save.records[trackId] || { bestRank: 99, bestTime: null };
  const isNewRecord =
    typeof finishTime === 'number' &&
    finishTime > 0 &&
    (prev.bestTime === null || finishTime < prev.bestTime);

  save.records[trackId] = {
    bestRank: Math.min(prev.bestRank || 99, rank || 4),
    bestTime: isNewRecord ? finishTime : prev.bestTime
  };
  writeSave(save);
  return { save, rewardCoins, totalEarned, isNewRecord };
}
