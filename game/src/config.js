// Neon Harbor Karts — shared constants, the eight racers and the item table.
// Everything visual is drawn with canvas paths at run time: no image files,
// no fonts to load, no network. That keeps the whole game in a few small files.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per red/white rumble stripe
export const ROAD_W = 2100;          // half-width of the asphalt, world units
export const LANES = 3;
export const DRAW_DIST = 110;        // segments drawn ahead of the camera
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // 1 / tan(fov/2), tuned for a wide feel
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const TOTAL_LAPS = 3;

export const MAX_SPEED = SEG_LEN * 62;        // ~12400 u/s flat out
export const BOOST_SPEED = SEG_LEN * 80;
export const OFFROAD_MAX = SEG_LEN * 26;
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED / 1.1;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -MAX_SPEED / 1.4;
export const CENTRIFUGAL = 0.31;

// The grid: name, kart body, trim, helmet visor, and a driving personality.
// skill scales top speed, aggression scales how hard a rival fights for a line.
export const RACERS = [
  { name: 'YOU',   body: '#ffcf3f', trim: '#173a8f', helmet: '#ff5d3a', skill: 1.0,   aggression: 0.5 },
  { name: 'MIRA',  body: '#ff4d7e', trim: '#ffffff', helmet: '#7b2ff7', skill: 0.985, aggression: 0.85 },
  { name: 'KOBO',  body: '#22c7a9', trim: '#0b3b4d', helmet: '#ffd23f', skill: 0.972, aggression: 0.6 },
  { name: 'VESK',  body: '#7b2ff7', trim: '#2b1055', helmet: '#22d3ee', skill: 0.965, aggression: 0.95 },
  { name: 'PIPPA', body: '#ff8a3d', trim: '#7a1f1f', helmet: '#ffffff', skill: 0.955, aggression: 0.45 },
  { name: 'ORIN',  body: '#3d9bff', trim: '#0a2a5e', helmet: '#ffcf3f', skill: 0.948, aggression: 0.7 },
  { name: 'TALO',  body: '#8ee63d', trim: '#1d4d12', helmet: '#173a8f', skill: 0.938, aggression: 0.55 },
  { name: 'JUNO',  body: '#f2f2f2', trim: '#c2185b', helmet: '#111111', skill: 0.928, aggression: 0.8 },
];

// Items come from the glowing boxes. Weight depends on race position:
// leaders get defence, trailers get comebacks — that is the whole point.
export const ITEMS = {
  turbo:  { label: 'TURBO',  icon: '🔥', color: '#ff7a1a', blurb: 'Boost!' },
  bubble: { label: 'BUBBLE', icon: '🫧', color: '#39c2ff', blurb: 'Homing bubble' },
  peel:   { label: 'PEEL',   icon: '🍌', color: '#ffd23f', blurb: 'Drop a peel' },
  shield: { label: 'SHIELD', icon: '🛡️', color: '#8ee63d', blurb: 'Shield up' },
  star:   { label: 'STAR',   icon: '⭐', color: '#ffe95e', blurb: 'Invincible!' },
  magnet: { label: 'MAGNET', icon: '🧲', color: '#ff4d7e', blurb: 'Coin magnet' },
};

export function itemWeights(position, fieldSize) {
  // position 1..fieldSize. Front: shield/peel. Back: star/turbo/bubble.
  const back = (position - 1) / Math.max(1, fieldSize - 1); // 0 front, 1 last
  return {
    turbo:  2 + back * 5,
    bubble: 1 + back * 6,
    peel:   5 - back * 3,
    shield: 5 - back * 3.5,
    star:   back > 0.55 ? (back - 0.5) * 7 : 0,
    magnet: 2.5,
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (w1 + w2) / 2 * pct;
  return Math.abs(x1 - x2) < half;
};
export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds == null) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
