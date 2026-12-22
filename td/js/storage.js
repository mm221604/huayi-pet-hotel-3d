import { UPGRADES, upgradeCost } from './config.js';

const SAVE_KEY = 'huayi_pet_td_save_v1';
const num = (v) => Number(v) || 0;
const obj = (v) => (v && typeof v === 'object' ? v : {});

export function loadTdSave() {
  let raw = {};
  try {
    raw = obj(JSON.parse(window.localStorage.getItem(SAVE_KEY)));
  } catch (err) {
    console.warn('讀不到塔防存檔，改用新進度', err);
  }
  const upgrades = {};
  for (const u of UPGRADES) upgrades[u.id] = Math.min(u.max, num(obj(raw.upgrades)[u.id]));
  return {
    gems: num(raw.gems), totalKills: num(raw.totalKills), mapStars: obj(raw.mapStars), upgrades,
    endlessBest: obj(raw.endlessBest), hardClears: obj(raw.hardClears), seen: obj(raw.seen),
    prefs: { diff: 'normal', hero: 'shiba_knight', music: true, sfx: true, ...obj(raw.prefs) }
  };
}

export function saveTdData(data) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('瀏覽器不允許寫入塔防存檔', err);
  }
}

export function recordOutcome(save, { mapDef, diff, diffId, won, stars, kills, endlessWave }) {
  save.totalKills += kills;
  let gems = 0;
  if (endlessWave !== null) {
    save.endlessBest[mapDef.id] = Math.max(num(save.endlessBest[mapDef.id]), endlessWave);
    gems = Math.floor(endlessWave / 3);
  } else if (won) {
    const prev = num(save.mapStars[mapDef.id]);
    gems = (prev === 0 ? mapDef.gemReward : Math.max(1, Math.floor(mapDef.gemReward / 2))) + Math.max(0, stars - 1) + diff.gem;
    save.mapStars[mapDef.id] = Math.max(prev, stars);
    if (diffId === 'hard') save.hardClears[mapDef.id] = true;
  } else if (kills >= 12) {
    gems = 1;
  }
  save.gems += gems;
  saveTdData(save);
  return gems;
}

export function buyUpgrade(save, def) {
  const lv = save.upgrades[def.id];
  if (lv >= def.max) return { ok: false, reason: '已經滿級' };
  const cost = upgradeCost(lv);
  if (save.gems < cost) return { ok: false, reason: `還差 ${cost - save.gems} 顆寶石` };
  save.gems -= cost;
  save.upgrades[def.id] = lv + 1;
  saveTdData(save);
  return { ok: true };
}
