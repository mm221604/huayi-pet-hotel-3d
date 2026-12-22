const SAVE_KEY = 'huayi_badminton_save_v1';

function defaultSave() {
  return {
    coins: 0,
    unlockedRackets: ['carbon'],
    wins: 0,
    losses: 0,
    fastestSmashKmh: 0
  };
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const p = JSON.parse(raw);
    return {
      coins: typeof p.coins === 'number' ? Math.max(0, p.coins) : 0,
      unlockedRackets: Array.isArray(p.unlockedRackets) && p.unlockedRackets.length ? p.unlockedRackets : ['carbon'],
      wins: typeof p.wins === 'number' ? p.wins : 0,
      losses: typeof p.losses === 'number' ? p.losses : 0,
      fastestSmashKmh: typeof p.fastestSmashKmh === 'number' ? p.fastestSmashKmh : 0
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

export function unlockRacket(racketId, price) {
  const save = loadSave();
  if (save.unlockedRackets.includes(racketId)) return { ok: true, save };
  if (save.coins < price) return { ok: false, save, need: price - save.coins };
  save.coins -= price;
  save.unlockedRackets.push(racketId);
  writeSave(save);
  return { ok: true, save };
}

export function recordMatchResult(won, rewardCoins, peakSmashKmh = 0) {
  const save = loadSave();
  const earned = won ? rewardCoins : Math.round(rewardCoins * 0.35);
  save.coins += earned;
  if (won) save.wins += 1;
  else save.losses += 1;

  const isNewSpeedRecord = peakSmashKmh > save.fastestSmashKmh;
  if (isNewSpeedRecord) {
    save.fastestSmashKmh = Math.round(peakSmashKmh);
  }
  writeSave(save);
  return { save, earned, isNewSpeedRecord };
}
