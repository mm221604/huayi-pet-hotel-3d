export const TOWERS = {
  archer: {
    id: 'archer', name: '柴犬弓箭塔', crew: 'archer', color: '#6fd06a', kind: 'arrow', dmgType: 'phys', air: true, ground: true,
    role: '單體速射', desc: '射速快、對空對地都能打，前期主力。',
    levels: [
      { cost: 70, damage: 15, rate: 0.62, range: 3.7 },
      { cost: 80, damage: 27, rate: 0.56, range: 4.0 },
      { cost: 130, damage: 46, rate: 0.5, range: 4.3 }
    ],
    branches: [
      { name: '連弩砲台', cost: 230, damage: 44, rate: 0.4, range: 4.4, multi: 3, desc: '一次射向 3 個不同目標。' },
      { name: '鷹眼狙擊塔', cost: 250, damage: 175, rate: 1.15, range: 6.6, crit: 0.3, critMult: 2.5, pierceArmor: true, desc: '超遠射程，無視護甲，30% 機率爆擊。' }
    ]
  },
  mage: {
    id: 'mage', name: '貓咪魔法塔', crew: 'mage', color: '#b98cff', kind: 'orb', dmgType: 'magic', air: true, ground: true,
    role: '破甲魔法', desc: '魔法傷害無視護甲，專門對付重裝機械。',
    levels: [
      { cost: 100, damage: 33, rate: 1.15, range: 3.5 },
      { cost: 120, damage: 60, rate: 1.1, range: 3.8 },
      { cost: 180, damage: 104, rate: 1.05, range: 4.1 }
    ],
    branches: [
      { name: '星辰風暴塔', cost: 290, damage: 118, rate: 0.95, range: 4.4, splash: 1.5, desc: '命中時炸開星塵，傷害周圍敵人。' },
      { name: '詛咒祭壇', cost: 270, damage: 98, rate: 0.95, range: 4.4, curse: 0.35, curseDur: 4, dot: 34, desc: '詛咒敵人：受到的傷害 +35%，並持續流失血量。' }
    ]
  },
  mortar: {
    id: 'mortar', name: '鬥牛犬迫擊砲', crew: 'gunner', color: '#ff9b4a', kind: 'bomb', dmgType: 'phys', air: false, ground: true,
    role: '範圍轟炸', desc: '大範圍爆炸傷害，打不到飛行敵人。',
    levels: [
      { cost: 120, damage: 40, rate: 2.2, range: 4.4, splash: 1.35 },
      { cost: 140, damage: 74, rate: 2.1, range: 4.7, splash: 1.5 },
      { cost: 200, damage: 124, rate: 2.0, range: 5.0, splash: 1.65 }
    ],
    branches: [
      { name: '熔岩重砲', cost: 320, damage: 160, rate: 2.1, range: 5.2, splash: 1.8, pool: 46, desc: '落點留下熔岩池，持續燒傷路過的敵人。' },
      { name: '骨頭火箭', cost: 330, damage: 74, rate: 1.9, range: 5.6, splash: 1.1, burst: 4, air: true, desc: '連射 4 枚追蹤火箭，也能攻擊飛行敵人。' }
    ]
  },
  frost: {
    id: 'frost', name: '貴賓冰晶塔', crew: 'frost', color: '#7fdcff', kind: 'ice', dmgType: 'magic', air: true, ground: true,
    role: '減速控場', desc: '冰晶爆開讓一整群敵人變慢。',
    levels: [
      { cost: 90, damage: 11, rate: 1.4, range: 3.3, splash: 1.3, slow: 0.35, slowDur: 1.8 },
      { cost: 100, damage: 20, rate: 1.3, range: 3.6, splash: 1.5, slow: 0.42, slowDur: 2.0 },
      { cost: 150, damage: 34, rate: 1.2, range: 3.9, splash: 1.7, slow: 0.5, slowDur: 2.2 }
    ],
    branches: [
      { name: '永凍法陣', cost: 270, damage: 40, rate: 1.7, range: 3.9, nova: true, slow: 0.58, slowDur: 2.2, freeze: 0.25, freezeDur: 1.2, desc: '對範圍內所有敵人釋放寒流，25% 機率直接凍結。' },
      { name: '冰晶長矛', cost: 280, damage: 165, rate: 1.25, range: 5.0, splash: 0.9, slow: 0.5, slowDur: 2.2, shatter: 1.0, desc: '高傷害冰矛，對已減速的敵人傷害加倍。' }
    ]
  },
  thunder: {
    id: 'thunder', name: '倉鼠發電塔', crew: 'spark', color: '#ffe066', kind: 'bolt', dmgType: 'elec', air: true, ground: true,
    role: '連鎖閃電', desc: '閃電在敵人之間跳躍，對護盾傷害 3 倍。',
    levels: [
      { cost: 130, damage: 25, rate: 1.25, range: 3.4, chain: 3 },
      { cost: 150, damage: 43, rate: 1.2, range: 3.6, chain: 4 },
      { cost: 210, damage: 70, rate: 1.1, range: 3.9, chain: 5 }
    ],
    branches: [
      { name: '雷暴線圈', cost: 320, damage: 78, rate: 1.05, range: 4.2, chain: 9, stun: 0.2, stunDur: 0.7, desc: '最多連鎖 9 個目標，20% 機率麻痺敵人。' },
      { name: '聚能光束', cost: 340, damage: 82, rate: 0.2, range: 4.5, beam: true, desc: '持續照射單一目標，照越久傷害越高，專剋魔王。' }
    ]
  },
  garden: {
    id: 'garden', name: '兔兔胡蘿蔔園', crew: 'farmer', color: '#ffc04a', kind: 'none', dmgType: 'none', air: false, ground: false, limit: 3,
    role: '生產金幣', desc: '不會攻擊，戰鬥中定時產出金幣，最多蓋 3 座。',
    levels: [
      { cost: 100, income: 9, every: 7, range: 2.6 },
      { cost: 110, income: 17, every: 7, range: 2.6 },
      { cost: 150, income: 29, every: 7, range: 2.6 }
    ],
    branches: [
      { name: '黃金大農場', cost: 240, income: 54, every: 7, range: 2.6, desc: '金幣產量將近翻倍。' },
      { name: '啦啦隊舞台', cost: 220, income: 29, every: 7, range: 3.2, cheer: 0.25, desc: '維持產量，並讓範圍內的塔攻速 +25%。' }
    ]
  }
};
export const TOWER_LIST = Object.values(TOWERS);
export const TARGET_MODES = [['first', '最前面'], ['strong', '血最多'], ['near', '最靠近']];

export function towerStats(def, level, branch) {
  return level < 3 ? def.levels[level] : def.branches[branch];
}

export const HEROES = {
  shiba_knight: {
    id: 'shiba_knight', name: '騎士店長・阿柴', model: 'knight', title: '前線坦克，能擋住 3 隻敵人', maxHp: 420, speed: 3.6, damage: 34, range: 1.25, rate: 0.75, block: 3, melee: true, accent: '#ffb347',
    skills: {
      q: { name: '旋風骨頭斬', icon: 'whirl', cooldown: 9, radius: 2.6, damage: 110, slow: 0.45, slowDur: 2, desc: '斬擊周圍敵人並減速' },
      e: { name: '王者號角', icon: 'horn', cooldown: 18, radius: 6, duration: 7, buff: 0.5, desc: '附近的塔攻速 +50%，持續 7 秒' }
    }
  },
  cat_wizard: {
    id: 'cat_wizard', name: '大魔導師・阿橘', model: 'wizard', title: '遠程輸出，擅長清場與凍結', maxHp: 270, speed: 3.4, damage: 42, range: 4.2, rate: 0.95, block: 1, melee: false, accent: '#63c9ff',
    skills: {
      q: { name: '星落流星雨', icon: 'meteor', cooldown: 11, radius: 1.5, damage: 95, desc: '7 顆流星轟炸敵群最前方' },
      e: { name: '寒冰時間場', icon: 'snow', cooldown: 19, radius: 4.2, damage: 45, freeze: 2.4, desc: '凍結附近所有敵人 2.4 秒' }
    }
  }
};
export const HERO_LIST = Object.values(HEROES);
export const GUARD_SKILL = { name: '柯基衛隊', icon: 'guard', cooldown: 24, desc: '在道路上召喚 2 名柯基擋住敵人 18 秒', hp: 190, damage: 16, life: 18 };

export const ENEMIES = {
  mouse: { name: '發條機械鼠', model: 'e_mouse', hp: 58, speed: 1.95, armor: 0, reward: 10, lives: 1, scale: 1.41, dps: 8, trait: '跑得快、血很少，喜歡成群衝鋒。' },
  hound: { name: '鐵皮機械犬', model: 'e_hound', hp: 145, speed: 1.4, armor: 0.2, reward: 16, lives: 1, scale: 1.19, dps: 16, trait: '有薄護甲，數量多的時候很難纏。' },
  tank: { name: '暴走吸塵戰車', model: 'e_tank', hp: 420, speed: 0.92, armor: 0.5, reward: 33, lives: 2, scale: 1.30, dps: 26, trait: '厚重裝甲，請用魔法塔對付。' },
  bee: { name: '偵查機械蜂', model: 'e_bee', hp: 92, speed: 1.35, armor: 0, reward: 15, lives: 1, scale: 1.36, dps: 0, fly: 1.35, trait: '飛行單位，直線飛向城堡，迫擊砲打不到。' },
  shield: { name: '護盾甲蟲', model: 'e_shield', hp: 260, speed: 1.02, armor: 0.25, reward: 33, lives: 2, scale: 1.24, dps: 18, shieldAura: 95, trait: '替附近的夥伴加上能量護盾，閃電可以快速打破。' },
  medic: { name: '維修醫護機', model: 'e_medic', hp: 190, speed: 1.12, armor: 0, reward: 30, lives: 1, scale: 1.24, dps: 6, heal: 0.05, trait: '持續修復附近的敵人，優先打掉它。' },
  roller: { name: '尖刺滾球', model: 'e_roller', hp: 230, speed: 1.25, armor: 0.3, reward: 23, lives: 1, scale: 1.13, dps: 30, charge: 3.4, trait: '每隔幾秒會高速衝刺，衝刺時擋不住。' },
  boss_cat: { name: '巨無霸機械貓王', model: 'e_boss_cat', hp: 2700, speed: 0.52, armor: 0.25, reward: 264, lives: 10, scale: 1.27, dps: 55, boss: true, trait: '重拳震暈附近的塔，血量下降時召喚機械鼠。' },
  boss_turtle: { name: '要塞機械龜', model: 'e_boss_turtle', hp: 4000, speed: 0.44, armor: 0.45, reward: 330, lives: 10, scale: 1.19, dps: 50, boss: true, trait: '會砲擊防禦塔，並縮進殼裡大幅減傷。' },
  boss_dragon: { name: '熔爐機械龍', model: 'e_boss_dragon', hp: 5600, speed: 0.5, armor: 0.3, reward: 429, lives: 12, scale: 1.30, dps: 70, boss: true, trait: '噴火癱瘓一排塔，血量剩一半時起飛加速。' }
};

export const UPGRADES = [
  { id: 'treasury', name: '繁榮國庫', icon: 'coin', max: 5, desc: '開局金幣 +25／級' },
  { id: 'smithy', name: '匠師鍛造', icon: 'sword', max: 5, desc: '塔攻擊力 +6%／級' },
  { id: 'crest', name: '英雄聖徽', icon: 'star', max: 5, desc: '技能冷卻 -7%／級' },
  { id: 'walls', name: '堅固城牆', icon: 'shield', max: 5, desc: '城堡生命 +2／級' },
  { id: 'academy', name: '瞭望學院', icon: 'target', max: 5, desc: '塔射程 +2%／級' }
];
export const upgradeCost = (lv) => lv + 1;

export const DIFFS = {
  easy: { name: '輕鬆', hp: 0.72, gold: 1.2, gem: 0 },
  normal: { name: '標準', hp: 1, gold: 1, gem: 1 },
  hard: { name: '英雄', hp: 1.4, gold: 0.95, gem: 3 }
};

const CODE = { m: 'mouse', h: 'hound', t: 'tank', b: 'bee', s: 'shield', d: 'medic', r: 'roller', C: 'boss_cat', T: 'boss_turtle', D: 'boss_dragon' };
// 'm8/.8+3#1' = 8 隻機械鼠、間隔 0.8 秒、延遲 3 秒、走第 1 條路
function wave(text) {
  return text.split(' ').map((g) => {
    const m = /^(\w)(\d+)\/([\d.]+)(?:\+([\d.]+))?(?:#(\d))?$/.exec(g);
    if (!m) throw new Error(`波次格式錯誤：${g}`);
    return { type: CODE[m[1]], count: +m[2], interval: +m[3], delay: +(m[4] || 0), path: +(m[5] || 0) };
  });
}

export const MAPS = [
  {
    id: 'meadow', name: '陽光青草莊園', theme: 'meadow', level: '入門', desc: '風車與小屋環繞的草原，路線單純，適合熟悉每一種塔。',
    startGold: 320, lives: 20, gemReward: 3, hp: 1, boss: 'boss_cat',
    paths: [[[-11.2, -3.4], [-4.6, -3.4], [-4.6, 3.6], [2, 3.6], [2, -2.8], [9.4, -2.8]]],
    rivers: [[[5.0, 11], [6.2, 6.8], [9.2, 4.6], [15, 3.9]]],
    heroStart: [3.6, 3.4],
    pads: [[-7.2, -1.3], [-7.0, 1.6], [-2.3, -1.3], [-2.3, 1.3], [0, -0.1], [-1.2, 5.8], [4.4, 1.2], [4.6, -0.8 - 0.35], [7, -0.6], [6.2, -5.0], [-6.8, -5.7]],
    deco: [['windmill', -9.8, 5.6, 0.7, 1.15], ['house0', -7.0, 6.6, 0.5, 1.1], ['house1', 9.4, 1.6, -0.6, 1], ['house2', 0.8, -7.0, 0.1, 1.1], ['house0', 2.8, -7.4, -0.25, 0.95], ['crate', -5.6, 6.3, 0.4, 1.1], ['crate', 4.1, -6.9, 0, 1]],
    waves: ['m7/1', 'm10/.75', 'h4/1.3 m6/.7+3', 'b5/1.2 m8/.6+2', 'h7/1 d1/1+4', 't2/2.4 m12/.45+2', 'b8/.8 h6/.9+2', 't3/2 d2/1.5+2 m10/.4+5', 'h12/.7 b6/.8+4', 'C1/1+2 m10/.6+4 h6/1+9'].map(wave)
  },
  {
    id: 'valley', name: '雙橋溪谷要塞', theme: 'valley', level: '進階', desc: '兩條溪流從島上奔流而下，敵人必須通過木橋，護盾甲蟲會在此登場。',
    startGold: 360, lives: 18, gemReward: 4, hp: 1.05, boss: 'boss_turtle',
    paths: [[[-11.2, 3.2], [-5.2, 3.2], [-5.2, -3.8], [1.2, -3.8], [1.2, 3.5], [6.2, 3.5], [6.2, -2], [9.6, -2]]],
    rivers: [[[-2.4, -11], [-2.1, -5], [-2.0, -2.5], [-2.2, 2], [-1.9, 6], [-2.6, 11]], [[3.4, -11], [3.8, -4], [3.7, 2], [3.7, 5], [4.2, 11]]],
    heroStart: [0.2, 0.2],
    pads: [[-7.6, 0.9], [-7.5, -1.6], [-3.62, 1.3], [-3.62, -1.2], [-0.42, 1.3], [-0.42, -1.3], [-4.8, -6.2], [0.6, -6.2], [0.4, 5.9], [6.2, 5.8], [8.3, 0.9], [8.2, -4.3]],
    deco: [['house1', -8.6, 6.2, 0.4, 1.1], ['house2', -6.4, 6.6, -0.2, 1], ['windmill', 9.9, 4.9, -0.7, 1.1], ['house0', 6.4, -6.4, -0.3, 1.05], ['crate', -4.9, 6.0, 0.3, 1.1], ['crate', 7.8, -6.6, 0.8, 1]],
    waves: ['m9/.85', 'h5/1.2 m6/.6+3', 'b7/1', 's1/1 h6/.9+1', 'm18/.4 d2/2+3', 't4/1.8 b6/.9+4', 's2/3 h10/.75+1', 'r5/1.4 m10/.5+3', 'b14/.55 t3/1.8+3', 's3/2 d3/2+1 h10/.7+2', 'T1/1+2 h8/1+6 b8/.8+12', 't5/1.4 r6/1+3 m18/.35+6'].map(wave)
  },
  {
    id: 'snow', name: '霜月雪嶺', theme: 'snow', level: '困難', desc: '兩座傳送門同時出兵，在雪地中央會合，火力分配是關鍵。',
    startGold: 460, lives: 18, gemReward: 5, hp: 0.98, boss: 'boss_turtle',
    paths: [[[-11.2, -5.2], [-5.5, -5.2], [-5.5, 0], [0, 0], [0, -4.6], [5.4, -4.6], [5.4, 1.5], [9.6, 1.5]], [[-11.2, 5.4], [0, 5.4], [0, -4.6], [5.4, -4.6], [5.4, 1.5], [9.6, 1.5]]],
    rivers: [[[6.6, -11], [8.2, -6.6], [11, -4.8], [15, -4.4]]],
    heroStart: [1.6, 0.4],
    pads: [[-8, -2.6], [-8, 2.7], [-2.8, -2.4], [-5.3, 2.7], [-2.6, 2.7], [2.6, -2.2], [2.7, 0.6], [2.4, 3.4], [2.6, -6.9], [7.8, -1.2], [7.5, 4.0], [-2.7, -5.6]],
    deco: [['house1', 5.4, 6.2, -0.3, 1.1], ['house0', 7.9, 6.3, -0.6, 1], ['house2', -8.4, 0.0, 0.3, 0.95], ['windmill', -8.6, -7.4, 0.5, 1], ['crate', 6.7, 6.9, 0.2, 1]],
    waves: ['m8/.8 m6/.9+3#1', 'h5/1.1 m8/.6+2#1', 'b8/.9 h4/1.2+2#1', 's1/1 m14/.45+1 m10/.5+4#1', 'r5/1.3#1 h7/.9+2', 't3/2 t2/2.2+2#1 d2/2+3', 'b10/.7 b8/.7+3#1', 's2/2 h10/.7+1 s1/1+3#1 h8/.8+4#1', 'C1/1+1#1 m16/.4+4', 'r8/.9 d3/2+2 t4/1.6+3#1', 'm24/.28 b12/.6+4#1', 's3/2 t5/1.4+2 h12/.6+4#1', 'T1/1+1 C1/1+8#1 d3/2+6 h10/.8+10'].map(wave)
  },
  {
    id: 'forge', name: '火山齒輪峽谷', theme: 'forge', level: '極難', desc: '機械軍團的大本營，後期會從第二座傳送門抄近路，最後迎戰熔爐機械龍。',
    startGold: 560, lives: 16, gemReward: 6, hp: 1.1, boss: 'boss_dragon',
    paths: [[[-11.2, -4.4], [-5.6, -4.4], [-5.6, 4.4], [-0.4, 4.4], [-0.4, -4], [4.8, -4], [4.8, 3.6], [9.6, 3.6]], [[-0.4, -8.1], [-0.4, -4], [4.8, -4], [4.8, 3.6], [9.6, 3.6]]],
    rivers: [[[6.9, -11], [8.0, -6.6], [10.6, -4.2], [15, -3.6]], [[-15, 6.0], [-10, 6.5], [-7.6, 8], [-6.6, 11]]],
    heroStart: [1.2, 0.2],
    pads: [[-8, -2], [-8, 1.5], [-3.1, -2], [-3.1, 1.8], [-3, 6.8], [2.2, 2], [2.2, -1.5], [2.3, -6.3], [7.2, 1.1], [7.2, -1.7], [-3.1, -5.8], [7.2, 6]],
    deco: [['chimney', -10.4, 0.2, 0.3, 1.2], ['chimney', 9.9, -1.2, 0, 1.1], ['chimney', 2.6, 6.7, 0.3, 1.1], ['chimney', 5.6, -7.0, -0.2, 1]],
    waves: ['m12/.6', 'h8/.8 m8/.5+3', 'b10/.7 r3/1.5+2', 't4/1.5 d2/2+2', 's2/2 h12/.6+1', 'm12/.4#1 r6/1+2', 'b14/.5 t4/1.4+3', 'C1/1+1 m14/.4+4 h6/.8+6#1', 's3/1.8 d3/1.8+1 t5/1.3+2', 'r10/.7 h10/.6+3#1', 'b18/.42 s2/2+3#1', 't8/1.1 d4/1.5+2 m16/.3+6#1', 'T1/1+1 C1/1+6#1 r6/1+9', 's4/1.5 h18/.45+2 t4/1.3+5#1', 'D1/1+3 b12/.8+6 t5/1.6+10 h10/.7+14#1'].map(wave)
  }
];

export function endlessWave(n) {
  const rnd = (k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const pool = ['mouse', 'hound', 'bee', 'roller', 'tank', 'shield', 'medic'].slice(0, 1 + Math.ceil(n / 2));
  const size = { mouse: 16, hound: 11, bee: 11, roller: 7, tank: 5, shield: 3, medic: 3 };
  const out = [];
  for (let i = 0; i < Math.min(4, 1 + Math.floor(n / 3)); i++) {
    const type = pool[Math.floor(rnd(i) * pool.length)];
    const count = Math.round(size[type] * Math.min(2.5, 0.55 + n * 0.06));
    out.push({ type, count, interval: Math.max(0.25, 8 / count), delay: i * 2.4, path: Math.floor(rnd(i + 9) * 2) });
  }
  if (n % 4 === 0) out.push({ type: ['boss_cat', 'boss_turtle', 'boss_dragon'][(n / 4 - 1) % 3], count: 1 + Math.floor(n / 12), interval: 6, delay: 3, path: 0 });
  return out;
}
