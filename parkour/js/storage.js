const KEY = 'huayi_parkour_save_v1';
const blank = () => ({ bones: 0, best: 0, bestDist: 0, runs: 0, bosses: 0, skin: 'shiba', skins: ['shiba'], up: {}, hints: {}, music: true, sfx: true, auto: true });

export function load() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY));
    return saved && typeof saved === 'object' ? { ...blank(), ...saved } : blank();
  } catch {
    return blank();
  }
}

export function store(data) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
