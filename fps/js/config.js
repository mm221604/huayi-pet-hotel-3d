export const WEAPONS = {
  rifle: {
    id: 'rifle', name: 'BARK-7 突擊步槍', file: 'weapon_rifle.glb', auto: true, rpm: 660, damage: 25, pellets: 1,
    mag: 32, reserve: 192, reload: 1.9, spread: 0.017, adsSpread: 0.0018, recoil: 0.0125, kick: 0.05, range: 120, adsFov: 48,
    hip: [0.125, -0.165, -0.3], ads: [0, -0.1, -0.21], muzzle: [0, 0.018, -0.6], eject: [0.03, 0.03, 0], falloff: 60
  },
  shotgun: {
    id: 'shotgun', name: '狼嚎 12 霰彈槍', file: 'weapon_shotgun.glb', auto: false, rpm: 78, damage: 17, pellets: 9,
    mag: 7, reserve: 42, reload: 2.4, spread: 0.055, adsSpread: 0.034, recoil: 0.055, kick: 0.12, range: 45, adsFov: 56,
    hip: [0.13, -0.165, -0.3], ads: [0, -0.1, -0.22], muzzle: [0, 0.028, -0.62], eject: [0.035, 0.02, 0], falloff: 16
  }
};

export const ENEMIES = {
  trooper: {
    name: '機械貓兵', file: 'enemy_trooper.glb', hp: 100, speed: 3.3, radius: 0.38, score: 100, eye: 1.45,
    hits: [[0, 1.48, 0, 0.21, 1], [0, 1.12, 0, 0.29, 0], [0, 0.8, 0, 0.22, 0], [0, 0.4, 0, 0.23, 0]]
  },
  mouse: {
    name: '自爆鼠', file: 'enemy_mouse.glb', hp: 38, speed: 6.4, radius: 0.32, score: 60, eye: 0.35,
    hits: [[0, 0.29, 0, 0.36, 0]]
  },
  drone: {
    name: '獵鷹無人機', file: 'enemy_drone.glb', hp: 70, speed: 4.6, radius: 0.5, score: 120, eye: 0, flying: true,
    hits: [[0, 0, 0.24, 0.13, 1], [0, 0.02, 0, 0.36, 0]]
  },
  boss: {
    name: '機甲貓王・零式', file: 'enemy_boss.glb', hp: 3200, speed: 1.9, radius: 1.15, score: 2500, eye: 3.4,
    hits: [[0, 2.85, 0.78, 0.24, 1], [0, 3.98, 0.22, 0.5, 1], [0, 2.95, 0, 0.85, 0], [1.12, 2.6, 0.3, 0.45, 0], [-1.12, 2.6, 0.3, 0.45, 0], [0.5, 1.1, 0.2, 0.4, 0], [-0.5, 1.1, 0.2, 0.4, 0], [0, 2.0, 0, 0.5, 0]]
  }
};

export const DIFFICULTIES = {
  easy: { id: 'easy', name: '幼犬', desc: '敵人傷害減半，適合第一次玩', dmg: 0.5, hp: 0.8, aim: 1.7, regen: 24 },
  normal: { id: 'normal', name: '特勤犬', desc: '標準體驗，需要善用掩體', dmg: 1, hp: 1, aim: 1, regen: 16 },
  hard: { id: 'hard', name: '狼王', desc: '敵人更準更硬，補血更慢', dmg: 1.5, hp: 1.3, aim: 0.6, regen: 10 }
};

export const PLAYER = { maxHp: 100, radius: 0.36, height: 1.35, eye: 1.18, walk: 4.9, sprint: 7.6, ads: 2.9, jump: 5.9, gravity: 16 };

export const STAGES = [
  {
    id: 'dock', title: '第一章　雨夜登陸', objective: '肅清貨櫃碼頭的機械貓兵',
    start: [0, 0, 56], yaw: 0,
    waves: [{ trooper: 3 }, { trooper: 3, mouse: 3 }, { trooper: 4, drone: 2 }],
    radio: ['總部：影犬，這裡是總部。機械貓軍團佔領了七號港。', '總部：先清出碼頭，我們會打開內區閘門。']
  },
  {
    id: 'yard', title: '第二章　氣味中繼站', objective: '重啟三座氣味中繼站',
    start: [0, 0, 17], yaw: 0,
    squads: [{ trooper: 3, mouse: 2 }, { trooper: 2, drone: 3, mouse: 2 }, { trooper: 4, drone: 2, mouse: 3 }],
    radio: ['總部：牠們關掉了中繼站，狗狗聞不到回家的路。', '總部：找到三座中繼站，按住 E 重新啟動。']
  },
  {
    id: 'boss', title: '第三章　貓王降臨', objective: '擊毀機甲貓王・零式',
    start: [0, 0, -24], yaw: 0,
    radio: ['總部：偵測到巨大熱源，就在停機坪上空！', '總部：打牠胸口和頭上的紅色核心！']
  }
];

export const QUALITY = {
  high: { name: '高', ratio: 1.5, ao: true, reflect: 0.6, shadow: 2048, rain: 7000, msaa: 4, lamps: 4, fur: 14 },
  medium: { name: '中', ratio: 1, ao: false, reflect: 0.45, shadow: 1536, rain: 4500, msaa: 2, lamps: 3, fur: 9 },
  low: { name: '低', ratio: 0.7, ao: false, reflect: 0, shadow: 1024, rain: 1800, msaa: 0, lamps: 2, fur: 4 }
};
