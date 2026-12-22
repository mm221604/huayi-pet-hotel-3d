export const TOWERS = {
  archer: {
    id: 'archer',
    name: '柴犬弓箭哨塔',
    icon: '🏹',
    shortDesc: '高速單體連射・超遠射程・Lv.3 貫穿箭',
    modelFile: 'tower_shiba_archer.glb',
    color: '#22c55e',
    projectileType: 'arrow',
    levels: [
      { cost: 70, damage: 24, range: 4.9, cooldown: 0.62, pierce: 1 },
      { cost: 110, damage: 40, range: 5.5, cooldown: 0.50, pierce: 1 },
      { cost: 170, damage: 64, range: 6.1, cooldown: 0.40, pierce: 2 }
    ]
  },
  mage: {
    id: 'mage',
    name: '橘貓奧術法師塔',
    icon: '🔮',
    shortDesc: '追蹤魔法彈・無視護甲・專剋鐵皮重裝',
    modelFile: 'tower_cat_mage.glb',
    color: '#a855f7',
    projectileType: 'magic',
    ignoreArmor: true,
    levels: [
      { cost: 100, damage: 44, range: 4.4, cooldown: 1.05 },
      { cost: 145, damage: 76, range: 4.9, cooldown: 0.90 },
      { cost: 215, damage: 122, range: 5.4, cooldown: 0.76 }
    ]
  },
  mortar: {
    id: 'mortar',
    name: '骨頭迫擊砲台',
    icon: '💣',
    shortDesc: '拋物線重磅骨彈・大範圍 AoE 群體轟炸',
    modelFile: 'tower_bone_mortar.glb',
    color: '#f97316',
    projectileType: 'bomb',
    levels: [
      { cost: 120, damage: 58, range: 5.6, cooldown: 1.85, splash: 2.0 },
      { cost: 165, damage: 95, range: 6.1, cooldown: 1.62, splash: 2.35 },
      { cost: 240, damage: 150, range: 6.6, cooldown: 1.38, splash: 2.7 }
    ]
  },
  frost: {
    id: 'frost',
    name: '貴賓冰霜冰霧塔',
    icon: '❄️',
    shortDesc: '冰晶減速光束・大範圍緩速機械軍團',
    modelFile: 'tower_poodle_frost.glb',
    color: '#38bdf8',
    projectileType: 'frost',
    ignoreArmor: true,
    levels: [
      { cost: 90, damage: 18, range: 4.1, cooldown: 0.95, slowFactor: 0.55, slowDur: 2.2, splash: 1.8 },
      { cost: 130, damage: 32, range: 4.5, cooldown: 0.82, slowFactor: 0.46, slowDur: 2.6, splash: 2.1 },
      { cost: 195, damage: 52, range: 5.0, cooldown: 0.70, slowFactor: 0.36, slowDur: 3.1, splash: 2.5 }
    ]
  }
};

export const TOWER_LIST = [TOWERS.archer, TOWERS.mage, TOWERS.mortar, TOWERS.frost];

export const HEROES = {
  shiba_knight: {
    id: 'shiba_knight',
    name: '騎士店長・阿柴',
    icon: '🛡️',
    title: '前線戰士・範圍擊退＋防禦塔鼓舞',
    modelFile: 'hero_shiba_knight.glb',
    maxHp: 380,
    moveSpeed: 5.8,
    damage: 42,
    range: 2.35,
    cooldown: 0.68,
    attackType: 'melee',
    accent: '#f59e0b',
    skills: {
      q: {
        name: '旋風骨頭斬',
        key: 'Q',
        icon: '🌀',
        cooldown: 8,
        radius: 3.4,
        damage: 135,
        slowFactor: 0.45,
        slowDur: 2.0,
        desc: '對周圍 3.4m 敵人斬出大傷害並緩速'
      },
      e: {
        name: '王者號角',
        key: 'E',
        icon: '📯',
        cooldown: 14,
        radius: 6.5,
        duration: 6.0,
        buffMult: 1.48,
        desc: '6 秒內周圍所有防禦塔攻速大幅提升 48%'
      }
    }
  },
  cat_wizard: {
    id: 'cat_wizard',
    name: '大魔導師・阿橘',
    icon: '🪄',
    title: '遠程奧術・隕石轟炸＋全場冰封控場',
    modelFile: 'hero_cat_wizard.glb',
    maxHp: 270,
    moveSpeed: 5.5,
    damage: 48,
    range: 4.5,
    cooldown: 0.78,
    attackType: 'magic',
    accent: '#38bdf8',
    skills: {
      q: {
        name: '星落流星雨',
        key: 'Q',
        icon: '☄️',
        cooldown: 9,
        radius: 4.2,
        damage: 185,
        desc: '召喚 5 顆星辰隕石轟炸射程內敵群'
      },
      e: {
        name: '寒冰時間場',
        key: 'E',
        icon: '🧊',
        cooldown: 15,
        radius: 5.2,
        damage: 65,
        freezeDur: 2.6,
        desc: '展開奧術霜陣，凍結大範圍敵軍 2.6 秒'
      }
    }
  }
};

export const HERO_LIST = [HEROES.shiba_knight, HEROES.cat_wizard];

export const ENEMIES = {
  robo_mouse: {
    id: 'robo_mouse',
    name: '發條機械鼠',
    modelFile: 'enemy_robo_mouse.glb',
    hp: 75,
    speed: 3.15,
    armor: 0.0,
    reward: 14,
    castleDamage: 1,
    scale: 0.92,
    wobbleAmp: 0.12,
    wobbleFreq: 13
  },
  tin_hound: {
    id: 'tin_hound',
    name: '鐵皮機械犬',
    modelFile: 'enemy_tin_hound.glb',
    hp: 195,
    speed: 2.15,
    armor: 0.25,
    reward: 24,
    castleDamage: 1,
    scale: 1.05,
    wobbleAmp: 0.09,
    wobbleFreq: 9
  },
  vacuum_tank: {
    id: 'vacuum_tank',
    name: '暴走吸塵戰車',
    modelFile: 'enemy_vacuum_tank.glb',
    hp: 460,
    speed: 1.48,
    armor: 0.44,
    reward: 42,
    castleDamage: 2,
    scale: 1.22,
    wobbleAmp: 0.04,
    wobbleFreq: 6
  },
  mecha_cat_boss: {
    id: 'mecha_cat_boss',
    name: '巨無霸機械貓王',
    modelFile: 'enemy_mecha_cat_boss.glb',
    hp: 2400,
    speed: 1.15,
    armor: 0.35,
    reward: 220,
    castleDamage: 6,
    scale: 1.55,
    isBoss: true,
    wobbleAmp: 0.06,
    wobbleFreq: 5
  }
};

export const KINGDOM_UPGRADES = [
  {
    id: 'treasury',
    name: '繁榮國庫',
    icon: '💰',
    maxLevel: 5,
    costs: [1, 2, 3, 4, 5],
    desc: '開局初始金幣 +25G／級'
  },
  {
    id: 'smithy',
    name: '匠師鍛造',
    icon: '⚔️',
    maxLevel: 5,
    costs: [1, 2, 3, 4, 5],
    desc: '全體防禦塔攻擊力 +8%／級'
  },
  {
    id: 'crest',
    name: '英雄聖徽',
    icon: '⚡',
    maxLevel: 5,
    costs: [1, 2, 3, 4, 5],
    desc: '英雄技能冷卻縮短 8%／級'
  }
];

function w(type, count, interval = 0.85, delay = 0) {
  return { type, count, interval, delay };
}

export const MAPS = [
  {
    id: 'meadow',
    name: '陽光青草莊園',
    theme: 'meadow',
    badge: '🌿 入門推薦・8 波防線',
    desc: '溫暖陽光照耀的微縮草地王國，彎曲石板路圍繞雙轉角，最適合練習蓋塔與英雄跑位。',
    startGold: 260,
    castleLives: 20,
    gemReward: 3,
    skyTop: '#bae6fd',
    skyBottom: '#fef3c7',
    groundColor: '#6fbf52',
    sideColor: '#8b5e3c',
    roadColor: '#e7d3ad',
    roadTrim: '#b69b72',
    waypoints: [
      [-10.2, -3.4],
      [-4.6, -3.4],
      [-4.6, 3.6],
      [2.0, 3.6],
      [2.0, -2.8],
      [9.6, -2.8]
    ],
    heroStart: [3.2, 0.2],
    pads: [
      [-7.2, -1.4],
      [-7.2, 1.4],
      [-2.2, -1.2],
      [-2.2, 1.4],
      [-1.0, 5.8],
      [4.5, 1.6],
      [4.5, -0.7],
      [6.8, -0.5],
      [6.2, -5.0],
      [-1.2, -5.4]
    ],
    waves: [
      [w('robo_mouse', 7, 0.9)],
      [w('robo_mouse', 10, 0.78), w('tin_hound', 2, 1.2, 2.5)],
      [w('tin_hound', 6, 1.0), w('robo_mouse', 8, 0.65, 2.0)],
      [w('robo_mouse', 12, 0.55), w('vacuum_tank', 2, 2.2, 3.2)],
      [w('tin_hound', 8, 0.85), w('vacuum_tank', 3, 1.9, 2.2)],
      [w('robo_mouse', 16, 0.45), w('tin_hound', 6, 0.8, 2.4)],
      [w('vacuum_tank', 5, 1.55), w('tin_hound', 8, 0.75, 1.8)],
      [w('tin_hound', 8, 0.75), w('vacuum_tank', 3, 1.6, 2.0), w('mecha_cat_boss', 1, 1.0, 5.5)]
    ]
  },
  {
    id: 'valley',
    name: '雙橋溪谷要塞',
    theme: 'valley',
    badge: '🌊 進階戰場・10 波防線',
    desc: '清澈溪流貫穿峽谷並架起雙座木橋，機械軍團兵線長但多處交會，考驗迫擊砲與冰霜配合！',
    startGold: 290,
    castleLives: 18,
    gemReward: 4,
    skyTop: '#93c5fd',
    skyBottom: '#e0f2fe',
    groundColor: '#4fa866',
    sideColor: '#6f523b',
    roadColor: '#ded5c5',
    roadTrim: '#8b8378',
    riverX: [-1.4, 3.6],
    waypoints: [
      [-10.4, 3.2],
      [-5.2, 3.2],
      [-5.2, -3.8],
      [1.2, -3.8],
      [1.2, 3.5],
      [6.2, 3.5],
      [6.2, -2.0],
      [9.9, -2.0]
    ],
    heroStart: [1.0, 0.0],
    pads: [
      [-7.6, 1.0],
      [-3.1, 1.2],
      [-3.1, -1.5],
      [-7.5, -2.0],
      [-1.4, -1.6],
      [-1.4, 1.4],
      [3.6, 1.2],
      [3.6, -1.4],
      [3.6, 5.6],
      [8.2, 1.2],
      [8.2, -4.4]
    ],
    waves: [
      [w('robo_mouse', 9, 0.8)],
      [w('tin_hound', 6, 1.0), w('robo_mouse', 8, 0.7, 2.2)],
      [w('vacuum_tank', 2, 2.1), w('robo_mouse', 12, 0.55, 1.2)],
      [w('tin_hound', 9, 0.82), w('vacuum_tank', 3, 1.8, 2.8)],
      [w('robo_mouse', 18, 0.42), w('tin_hound', 7, 0.75, 2.0)],
      [w('vacuum_tank', 5, 1.45), w('robo_mouse', 14, 0.48, 2.2)],
      [w('tin_hound', 12, 0.68), w('vacuum_tank', 4, 1.4, 3.0)],
      [w('robo_mouse', 22, 0.36), w('vacuum_tank', 6, 1.3, 2.5)],
      [w('tin_hound', 12, 0.6), w('vacuum_tank', 7, 1.2, 1.8)],
      [w('tin_hound', 10, 0.65), w('vacuum_tank', 5, 1.25, 2.0), w('mecha_cat_boss', 1, 1.0, 5.8)]
    ]
  },
  {
    id: 'forge',
    name: '火山齒輪峽谷',
    theme: 'forge',
    badge: '🌋 高難挑戰・12 波防線',
    desc: '黑曜石熔岩地帶裡的機械先遣重鎮！12 波精銳重甲壓境，雙 Boss 與高速鼠群輪番衝鋒。',
    startGold: 340,
    castleLives: 16,
    gemReward: 6,
    skyTop: '#451a03',
    skyBottom: '#fb923c',
    groundColor: '#4c4654',
    sideColor: '#292524',
    roadColor: '#9ca3af',
    roadTrim: '#4b5563',
    waypoints: [
      [-10.4, -4.4],
      [-5.6, -4.4],
      [-5.6, 4.4],
      [-0.4, 4.4],
      [-0.4, -4.0],
      [4.8, -4.0],
      [4.8, 3.6],
      [9.8, 3.6]
    ],
    heroStart: [-0.4, 0.2],
    pads: [
      [-8.0, -2.1],
      [-8.0, 1.5],
      [-3.1, -2.0],
      [-3.1, 1.8],
      [-2.8, 6.3],
      [2.2, 2.0],
      [2.2, -1.5],
      [2.2, -6.0],
      [7.1, 1.4],
      [7.1, -1.6],
      [-7.8, -6.2],
      [7.3, 5.7]
    ],
    waves: [
      [w('robo_mouse', 12, 0.65)],
      [w('tin_hound', 8, 0.9), w('robo_mouse', 10, 0.55, 2.0)],
      [w('vacuum_tank', 3, 1.8), w('tin_hound', 8, 0.8, 1.6)],
      [w('robo_mouse', 20, 0.38), w('vacuum_tank', 4, 1.5, 2.4)],
      [w('tin_hound', 12, 0.68), w('vacuum_tank', 5, 1.35, 2.2)],
      [w('robo_mouse', 22, 0.34), w('tin_hound', 10, 0.62, 1.5)],
      [w('vacuum_tank', 7, 1.25), w('tin_hound', 10, 0.65, 2.0)],
      [w('mecha_cat_boss', 1, 1.0, 1.0), w('robo_mouse', 16, 0.42, 3.2)],
      [w('tin_hound', 16, 0.55), w('vacuum_tank', 7, 1.15, 2.0)],
      [w('vacuum_tank', 9, 1.05), w('robo_mouse', 24, 0.32, 2.2)],
      [w('tin_hound', 16, 0.5), w('vacuum_tank', 8, 1.05, 1.5)],
      [w('vacuum_tank', 7, 1.1), w('mecha_cat_boss', 2, 5.5, 3.8)]
    ]
  }
];
