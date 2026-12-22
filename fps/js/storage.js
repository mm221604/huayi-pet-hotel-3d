const KEY = 'huayi_k9_save_v1';

export function loadSave() {
  const base = { best: {}, wins: 0, quality: 'medium', sens: 1, music: true, difficulty: 'normal' };
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY));
    return raw && typeof raw === 'object' ? { ...base, ...raw, best: { ...(raw.best || {}) } } : base;
  } catch {
    return base;
  }
}

export function writeSave(save) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function rankOf(score) {
  if (score >= 9000) return 'S';
  if (score >= 7000) return 'A';
  if (score >= 5000) return 'B';
  return 'C';
}

export function finalScore({ points, shots, hits, seconds, deaths }) {
  const accuracy = shots ? hits / shots : 0;
  const time = Math.max(0, 2000 - Math.max(0, seconds - 240) * 5);
  return Math.max(0, Math.round(points + accuracy * 2000 + time - deaths * 800));
}

export function recordWin(save, difficulty, score) {
  save.wins += 1;
  const previous = save.best[difficulty];
  const isBest = !previous || score > previous.score;
  if (isBest) save.best[difficulty] = { score, rank: rankOf(score) };
  writeSave(save);
  return isBest;
}
