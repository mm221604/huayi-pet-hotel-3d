export const COURT = {
  DOUBLES_W: 6.10,
  SINGLES_W: 5.18,
  HALF_SINGLES_W: 2.59,
  HALF_DOUBLES_W: 3.05,
  LENGTH: 13.40,
  HALF_L: 6.70,
  SERVICE_LINE: 1.98,
  DOUBLES_BACK: 5.94,
  NET_H: 1.524,
  POST_H: 1.55
};

export const ATHLETES = [
  {
    id: 'lin',
    name: '林承宇',
    eng: 'C.Y. LIN',
    gender: 'male',
    title: '全能控場型・國家隊主將',
    shirtColor: '#dc2626',
    shortColor: '#1e293b',
    skinColor: '#eab696',
    hairColor: '#1c1917',
    shoeColor: '#f8fafc',
    headband: '#ffffff',
    stats: { power: 4, speed: 4, control: 4 },
    moveSpeed: 7.4,
    powerBonus: 1.02,
    controlBonus: 1.04
  },
  {
    id: 'dai',
    name: '戴紫晴',
    eng: 'T.C. TAI',
    gender: 'female',
    title: '魔術假動作・網前天后',
    shirtColor: '#0284c7',
    shortColor: '#0f172a',
    skinColor: '#f1c4a8',
    hairColor: '#27201d',
    shoeColor: '#38bdf8',
    headband: '#38bdf8',
    stats: { power: 3, speed: 5, control: 5 },
    moveSpeed: 8.1,
    powerBonus: 0.96,
    controlBonus: 1.12
  },
  {
    id: 'lee',
    name: '李峻豪',
    eng: 'J.H. LEE',
    gender: 'male',
    title: '雷霆躍起・重砲殺球王',
    shirtColor: '#16a34a',
    shortColor: '#18181b',
    skinColor: '#dfa784',
    hairColor: '#171717',
    shoeColor: '#facc15',
    headband: '#facc15',
    stats: { power: 5, speed: 4, control: 3 },
    moveSpeed: 7.3,
    powerBonus: 1.12,
    controlBonus: 0.96
  },
  {
    id: 'chen',
    name: '陳羽柔',
    eng: 'Y.R. CHEN',
    gender: 'female',
    title: '銅牆鐵壁・極速飛撲手',
    shirtColor: '#9333ea',
    shortColor: '#1e1b4b',
    skinColor: '#f3c7ae',
    hairColor: '#3b241c',
    shoeColor: '#f472b6',
    headband: '#f472b6',
    stats: { power: 4, speed: 5, control: 4 },
    moveSpeed: 8.3,
    powerBonus: 1.0,
    controlBonus: 1.05
  }
];

export const RACKETS = [
  {
    id: 'carbon',
    name: '碳纖黑紅 Pro',
    glbFile: './badminton/assets/racket_carbon.glb',
    price: 0,
    desc: '標準均衡型拍框，穩定好控球！',
    smashMult: 1.0,
    precisionBonus: 1.0
  },
  {
    id: 'aero_blue',
    name: '疾風藍銀 Aero',
    glbFile: './badminton/assets/racket_aero_blue.glb',
    price: 120,
    desc: '低風阻拍框，網前放小球更貼網＋集氣速度 +15%！',
    smashMult: 1.03,
    precisionBonus: 1.15
  },
  {
    id: 'pro_gold',
    name: '冠軍黑金 Legend',
    glbFile: './badminton/assets/racket_pro_gold.glb',
    price: 260,
    desc: '職業選手高磅訂製拍，跳殺球速 +10% 震撼全場！',
    smashMult: 1.10,
    precisionBonus: 1.08
  }
];

export const ARENAS = [
  {
    id: 'huayi_arena',
    name: '華醫國際羽球館',
    sub: '經典 BWF 綠地膠主場・看台聚光燈',
    bgColor: '#0f172a',
    fogColor: '#131d33',
    matColor: '#156e4d',
    matSurround: '#11583d',
    floorWood: '#b8834d',
    ambientIntensity: 0.72,
    spotIntensity: 3.1,
    spotColor: '#fff8ee',
    bannerMain: 'HUAYI OPEN 2026  •  BWF PRO SERIES',
    bannerAccent: '#22c55e',
    nightMode: false
  },
  {
    id: 'tokyo_night',
    name: '東京夜賽體育館',
    sub: '深藍夜賽轉播地膠・強聚光對比',
    bgColor: '#060913',
    fogColor: '#080c19',
    matColor: '#1b3d73',
    matSurround: '#132b54',
    floorWood: '#292e3a',
    ambientIntensity: 0.44,
    spotIntensity: 3.8,
    spotColor: '#f0f7ff',
    bannerMain: 'TOKYO NIGHT MASTERS  •  WORLD TOUR FINALS',
    bannerAccent: '#38bdf8',
    nightMode: true
  },
  {
    id: 'campus_gym',
    name: '校際木質訓練館',
    sub: '原木楓木實木地板・自然採光高窗',
    bgColor: '#29221d',
    fogColor: '#362d26',
    matColor: '#be8a52',
    matSurround: '#b17b43',
    floorWood: '#b47d44',
    ambientIntensity: 0.92,
    spotIntensity: 2.5,
    spotColor: '#fff4df',
    bannerMain: 'CAMPUS VARSITY CUP  •  INDOOR COURT',
    bannerAccent: '#f59e0b',
    nightMode: false,
    woodCourt: true
  }
];

export const DIFFICULTIES = [
  {
    id: 'amateur',
    name: '業餘組',
    desc: '對手回球節奏較慢、高遠球偏多，適合練習網前與跳殺！',
    aiSpeed: 4.9,
    reactionDelay: 0.34,
    errorSpread: 0.72,
    smashChance: 0.14,
    rewardCoins: 45
  },
  {
    id: 'varsity',
    name: '校隊組',
    desc: '前後場調動積極，會針對空檔放小球與突然壓迫！',
    aiSpeed: 6.4,
    reactionDelay: 0.20,
    errorSpread: 0.45,
    smashChance: 0.30,
    rewardCoins: 80
  },
  {
    id: 'pro',
    name: '職業公開賽',
    desc: '超快反應補位與精準貼線壓迫，高張力真實對決！',
    aiSpeed: 7.7,
    reactionDelay: 0.10,
    errorSpread: 0.24,
    smashChance: 0.46,
    rewardCoins: 140
  }
];
