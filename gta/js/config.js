export const CITY_CONFIG = {
  islandLimit: 136,
  beachOuter: 174,
  avenues: [-120, -40, 40, 120],
  roadWidth: 14,
  laneOffset: 3.4,
  dayDurationSeconds: 360
};

export const TIME_PRESETS = [
  { id: 'day', label: '☀️ 陽光白天', hour: 10.5 },
  { id: 'sunset', label: '🌇 邁阿密夕陽', hour: 17.85 },
  { id: 'night', label: '🌃 霓虹不夜城', hour: 22.6 }
];

export const VEHICLE_DEFS = {
  neon_viper: {
    id: 'neon_viper',
    name: '⚡ 霓虹毒蛇超跑',
    bodyColor: '#ec4899',
    accentColor: '#22d3ee',
    underglow: '#ff2bd6',
    topSpeed: 56,      // ~201 km/h display
    accel: 34,
    brake: 42,
    reverseSpeed: 18,
    turnRate: 2.35,
    driftGrip: 0.90,
    normalGrip: 0.96,
    width: 2.05,
    height: 1.18,
    length: 4.5,
    cockpitEyeY: 1.09,
    cockpitSeatZ: -0.05,
    isMoto: false,
    isPolice: false
  },
  palm_muscle: {
    id: 'palm_muscle',
    name: '🔥 棕櫚肌肉車',
    bodyColor: '#f97316',
    accentColor: '#fef08a',
    underglow: '#fb923c',
    topSpeed: 49,      // ~176 km/h
    accel: 30,
    brake: 38,
    reverseSpeed: 16,
    turnRate: 2.45,
    driftGrip: 0.87,
    normalGrip: 0.95,
    width: 2.1,
    height: 1.28,
    length: 4.65,
    cockpitEyeY: 1.16,
    cockpitSeatZ: -0.05,
    isMoto: false,
    isPolice: false
  },
  sun_suv: {
    id: 'sun_suv',
    name: '🚙 陽光休旅車',
    bodyColor: '#14b8a6',
    accentColor: '#f8fafc',
    underglow: '#2dd4bf',
    topSpeed: 42,      // ~151 km/h
    accel: 24,
    brake: 35,
    reverseSpeed: 15,
    turnRate: 2.05,
    driftGrip: 0.92,
    normalGrip: 0.97,
    width: 2.2,
    height: 1.62,
    length: 4.8,
    cockpitEyeY: 1.42,
    cockpitSeatZ: -0.08,
    isMoto: false,
    isPolice: false
  },
  vice_cruiser: {
    id: 'vice_cruiser',
    name: '🚓 罪惡市警車',
    bodyColor: '#1e293b',
    accentColor: '#f8fafc',
    underglow: '#38bdf8',
    topSpeed: 53,      // ~191 km/h
    accel: 32,
    brake: 40,
    reverseSpeed: 17,
    turnRate: 2.35,
    driftGrip: 0.89,
    normalGrip: 0.96,
    width: 2.08,
    height: 1.34,
    length: 4.6,
    cockpitEyeY: 1.20,
    cockpitSeatZ: -0.05,
    isMoto: false,
    isPolice: true
  },
  turbo_moto: {
    id: 'turbo_moto',
    name: '🏍️ 渦輪街頭機車',
    bodyColor: '#a855f7',
    accentColor: '#38bdf8',
    underglow: '#c084fc',
    topSpeed: 51,      // ~184 km/h
    accel: 39,
    brake: 44,
    reverseSpeed: 10,
    turnRate: 2.85,
    driftGrip: 0.91,
    normalGrip: 0.97,
    width: 0.95,
    height: 1.15,
    length: 2.35,
    cockpitEyeY: 1.18,
    cockpitSeatZ: -0.05,
    isMoto: true,
    isPolice: false
  }
};

export const LANDMARKS = [
  { id: 'ocean_drive', name: '海濱棕櫚大道', icon: '🌴', color: '#22d3ee', x: 120, z: 0 },
  { id: 'downtown', name: '霓虹市中心', icon: '🌃', color: '#f472b6', x: 0, z: 0 },
  { id: 'pay_n_spray', name: '烤漆修車廠', icon: '🔧', color: '#38bdf8', x: -12, z: 72 },
  { id: 'dealership', name: '華醫超跑車行', icon: '🏎️', color: '#fbbf24', x: -72, z: -72 },
  { id: 'safehouse', name: '海景安全屋', icon: '🏠', color: '#4ade80', x: 76, z: -76 },
  { id: 'harbor_stunt', name: '港口特技跳台', icon: '🚀', color: '#c084fc', x: -80, z: 108 }
];
