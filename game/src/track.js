// The Sunset Harbor circuit: a closed loop of road segments with curves,
// hills, named sections, item boxes, coin lines and boost pads.
// Built once, deterministically, so every race (and screenshot) matches.

import { SEG_LEN, RUMBLE } from './config.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

// Small deterministic RNG so scenery never shuffles between loads.
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrack() {
  const segments = [];
  const rand = mulberry(20261223);
  let lastY = 0;

  const addSegment = (curve, y, section) => {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      section,
      p1: { world: { y: lastY, z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [],   // roadside scenery {type, offset, scale, text?, color?}
      boxes: [],     // item boxes {offset, taken, respawn}
      coins: [],     // {offset, taken}
      pads: [],      // boost pads {offset}
      alt: Math.floor(n / RUMBLE) % 2 === 0,
      fog: 0, clip: 0, looped: false,
    });
    lastY = y;
  };

  const addRoad = (enter, hold, leave, curve, y, section) => {
    const startY = lastY;
    const endY = startY + y * SEG_LEN;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total), section);
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total), section);
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total), section);
  };

  // --- the lap, section by section (curve: + right, - left; y: hill height) ---
  addRoad(25, 25, 25, 0, 0, 'Start Straight');
  addRoad(30, 30, 30, 2.2, 6, 'Palm Bend');
  addRoad(25, 25, 25, -3.4, -4, 'Harbor Cranes');
  addRoad(20, 20, 20, 0, 10, 'Sunset Bridge');
  addRoad(35, 35, 35, 4.6, -8, 'Lighthouse Hairpin');
  addRoad(25, 25, 25, -2.0, 2, 'Container Slalom');
  addRoad(20, 20, 20, 3.0, 4, 'Neon Arcade');
  addRoad(30, 30, 30, -4.8, -6, 'Cliff Drop');
  addRoad(25, 25, 25, 1.6, 0, 'Marina Sweep');
  addRoad(30, 30, 30, -2.6, 3, 'Final Sweep');
  // close the loop back to height 0 for a seamless start/finish
  const closing = 40;
  for (let n = 0; n < closing; n++) {
    addSegment(easeInOut(0, 0, n / closing), easeInOut(lastY, 0, (n + 1) / closing), 'Start Straight');
  }

  const total = segments.length;
  const trackLength = total * SEG_LEN;

  // --- scenery, boxes, coins, pads ---
  const billboards = [
    ['NEON HARBOR', '#ff4d7e'], ['TURBO COLA', '#39c2ff'], ['KART GP', '#ffd23f'],
    ['SUNSET BAY', '#ff8a3d'], ['DRIFT!', '#8ee63d'], ['HARBOR GP', '#7b2ff7'],
    ['BOOST →', '#22c7a9'], ['LAP IT!', '#ff5d3a'],
  ];
  for (let n = 0; n < total; n++) {
    const seg = segments[n];
    const r = rand();
    // palms and lamps alternate along both verges
    if (n % 6 === 0) seg.sprites.push({ type: 'palm', offset: -2.05 - rand() * 0.9, scale: 1.05 + rand() * 0.6 });
    if (n % 6 === 3) seg.sprites.push({ type: 'palm', offset: 2.05 + rand() * 0.9, scale: 1.05 + rand() * 0.6 });
    if (n % 9 === 0) seg.sprites.push({ type: 'lamp', offset: -1.55, scale: 1 });
    if (n % 9 === 5) seg.sprites.push({ type: 'lamp', offset: 1.55, scale: 1 });
    if (n % 14 === 0) seg.sprites.push({ type: 'cone', offset: -1.25, scale: 1 });
    if (n % 14 === 7) seg.sprites.push({ type: 'cone', offset: 1.25, scale: 1 });
    if (r < 0.035) {
      const [text, color] = billboards[Math.floor(rand() * billboards.length)];
      seg.sprites.push({ type: 'billboard', offset: (rand() < 0.5 ? -3.4 : 3.4), scale: 1, text, color });
    }
    if (seg.section === 'Harbor Cranes' && n % 22 === 0) seg.sprites.push({ type: 'crane', offset: -5.5, scale: 1.4 });
    if (seg.section === 'Container Slalom' && n % 10 === 0) {
      seg.sprites.push({ type: 'container', offset: (n % 20 === 0 ? -3.2 : 3.2), scale: 1, color: ['#ff5d3a', '#39c2ff', '#ffd23f', '#22c7a9'][n % 4] });
    }
    if (seg.section === 'Neon Arcade' && n % 12 === 0) {
      seg.sprites.push({ type: 'neon', offset: (n % 24 === 0 ? -2.9 : 2.9), scale: 1, color: ['#ff4d7e', '#39c2ff', '#8ee63d'][n % 3] });
    }
    if (seg.section === 'Marina Sweep' && n % 16 === 0) seg.sprites.push({ type: 'boat', offset: 5.2, scale: 1.2 });
    if (n % 48 === 20) seg.sprites.push({ type: 'balloon', offset: -6 + rand() * 12, scale: 1, color: ['#ff4d7e', '#ffd23f', '#39c2ff'][n % 3] });
  }
  // start/finish furniture: grandstands, flags, the lighthouse watching turn 5
  for (let n = 2; n < 26; n += 4) {
    segments[n].sprites.push({ type: 'grandstand', offset: -4.6, scale: 1.15 });
    segments[n].sprites.push({ type: 'flag', offset: 2.0, scale: 1, color: n % 8 === 2 ? '#ff4d7e' : '#39c2ff' });
  }
  const hairpin = segments.findIndex((s) => s.section === 'Lighthouse Hairpin') + 40;
  segments[hairpin].sprites.push({ type: 'lighthouse', offset: -6.5, scale: 1.6 });

  // item boxes: rows of three, staggered lanes, roughly every 55 segments
  for (let n = 60; n < total - 20; n += 55) {
    for (const offset of [-0.62, 0, 0.62]) {
      segments[n].boxes.push({ offset, taken: false, respawn: 0, spin: rand() * Math.PI * 2 });
    }
  }
  // coin lines on corner exits and the bridge
  for (let n = 40; n < total - 10; n += 38) {
    const lane = [-0.55, 0, 0.55][Math.floor(rand() * 3)];
    for (let k = 0; k < 5; k++) segments[n + k].coins.push({ offset: lane, taken: false });
  }
  // boost pads: straights, plus the golden shortcut lane through the harbor
  for (let n = 30; n < total - 10; n += 95) segments[n].pads.push({ offset: 0 });
  const harborStart = segments.findIndex((s) => s.section === 'Harbor Cranes');
  for (let n = harborStart + 8; n < harborStart + 70; n += 12) {
    segments[n].pads.push({ offset: 0.88, shortcut: true });
  }

  return { segments, trackLength, totalSegments: total };
}

export function findSegment(track, z) {
  const n = track.totalSegments;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}

// Minimap outline: a stylised plan of the circuit (the pseudo-3D road has
// no true plan view), with one control point per named section in driving
// order — start straight at the bottom, hairpin top-right, cliff drop left.
// Catmull-Rom smoothing turns the control points into a readable loop, and
// race progress maps onto it by arc position.
export function minimapPoints() {
  const control = [
    [0.42, 0.92], // start/finish, bottom
    [0.72, 0.88], // Palm Bend
    [0.9, 0.68],  // Harbor Cranes
    [0.84, 0.42], // Sunset Bridge
    [0.94, 0.16], // Lighthouse Hairpin
    [0.66, 0.08], // Container Slalom
    [0.42, 0.2],  // Neon Arcade
    [0.16, 0.12], // Cliff Drop
    [0.07, 0.42], // Marina Sweep
    [0.18, 0.72], // Final Sweep
    [0.3, 0.88],
  ];
  const pts = [];
  const per = 28;
  for (let i = 0; i < control.length; i++) {
    const p0 = control[(i - 1 + control.length) % control.length];
    const p1 = control[i];
    const p2 = control[(i + 1) % control.length];
    const p3 = control[(i + 2) % control.length];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const catmull = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t
        + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push({
        x: Math.max(0.02, Math.min(0.98, catmull(p0[0], p1[0], p2[0], p3[0]))),
        y: Math.max(0.02, Math.min(0.98, catmull(p0[1], p1[1], p2[1], p3[1]))),
      });
    }
  }
  return pts;
}
