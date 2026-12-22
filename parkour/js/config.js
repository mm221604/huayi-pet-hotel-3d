export const LANES = [-2.6, 0, 2.6];
export const GRAVITY = 40;
export const JUMP_V = 14;
export const SPEED = { start: 15, max: 30, perMeter: 0.0042 };
export const BOSS_EVERY = 900;

export const SKINS = [
  { id: 'shiba', name: '柴犬 小柴', main: '#cf7a30', light: '#fbead0', cost: 0 },
  { id: 'black', name: '黑柴 墨墨', main: '#1c1919', light: '#e9bd8a', cost: 300 },
  { id: 'white', name: '白柴 糯米', main: '#efe3cf', light: '#ffffff', cost: 600 },
  { id: 'frost', name: '霜狼 極光', main: '#4d7fb8', light: '#dff4ff', cost: 1500 }
];

export const UPGRADES = [
  { id: 'heart', icon: '❤️', name: '強健體魄', desc: '最大生命 +1', costs: [150, 400, 900] },
  { id: 'power', icon: '🔫', name: '砲塔改裝', desc: '子彈傷害 +20%', costs: [120, 260, 480, 800, 1300] },
  { id: 'bark', icon: '📢', name: '超級汪叫', desc: '充能速度 +15%', costs: [100, 220, 420, 700, 1100] },
  { id: 'magnet', icon: '🧲', name: '骨頭磁鐵', desc: '道具時間 +2 秒', costs: [80, 180, 340, 600, 950] }
];

export const THEMES = [
  {
    name: '黃昏天際線', top: '#2b3f8c', mid: '#e8795a', low: '#ffc27a', fog: '#e59a72', sun: '#ffb36b', sunPos: [-0.35, 0.16, -1],
    key: '#ffb27a', keyI: 3.6, hemi: ['#8fa4ff', '#a8583c'], hemiI: 0.9, windows: 0.55, stars: 0.12, weather: 'none', rough: 0.72, neon: '#ff7a3c', exposure: 1.0
  },
  {
    name: '霓虹雨夜', top: '#050716', mid: '#1b1f55', low: '#7a2f8f', fog: '#2a1f55', sun: '#7f74b8', sunPos: [0.4, 0.42, -1],
    key: '#a9b6ff', keyI: 1.5, hemi: ['#4b5cff', '#ff3fa0'], hemiI: 0.75, windows: 0.85, stars: 0.6, weather: 'rain', rough: 0.22, neon: '#22e0ff', exposure: 0.95
  },
  {
    name: '櫻花黎明', top: '#4a86d8', mid: '#ffc4d4', low: '#fff0dc', fog: '#f3c3cf', sun: '#fff2c4', sunPos: [0.28, 0.24, -1],
    key: '#fff0d8', keyI: 3.4, hemi: ['#cfe4ff', '#d99ab0'], hemiI: 1.1, windows: 0.2, stars: 0, weather: 'petal', rough: 0.68, neon: '#ff5f9e', exposure: 0.92
  }
];

export const POWERUPS = {
  magnet: { icon: '🧲', name: '骨頭磁鐵', color: '#ff4d6d', time: 8 },
  shield: { icon: '🛡️', name: '能量護盾', color: '#39c6ff', time: 0 },
  over: { icon: '⚡', name: '火力全開', color: '#ffc21f', time: 7 },
  heart: { icon: '❤️', name: '生命 +1', color: '#ff5a7a', time: 0 },
  chip: { icon: '🔧', name: '砲塔升級', color: '#7dff6a', time: 0 }
};

export const HINTS = {
  low: ['空白鍵／↑ 跳過去', '👆 往上滑：跳'],
  bar: ['S／↓ 滑過去', '👇 往下滑：滑行'],
  box: ['A、D／← → 換跑道', '👈👉 左右滑：換跑道'],
  mouse: ['滑鼠瞄準，按住左鍵加速射擊', '砲塔會自動瞄準射擊'],
  gate: ['射爆紅色核心，能量門就會打開！', '射爆紅色核心，能量門就會打開！'],
  gap: ['跳！空中還能再跳一次', '往上滑起跳，空中可以再跳一次'],
  wall: ['換到箭頭那一側起跳，就能貼牆跑！', '換到箭頭那一側起跳，就能貼牆跑！'],
  bark: ['汪叫充滿了！按 Q 清場', '汪叫充滿了！點右下角 📢']
};
