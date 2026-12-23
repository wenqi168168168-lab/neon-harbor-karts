// Neon Harbor Karts — game state and loop.
// Race flow: title grid -> countdown lights -> 3 laps against 7 rivals ->
// podium. Steering, drifting for boost, item boxes with position-weighted
// roulette, homing bubbles, peels, shields, stars, coin lines and the
// golden shortcut pads through the harbor. Keyboard and mouse.

import {
  VIEW_W, VIEW_H, SEG_LEN, ROAD_W, DRAW_DIST, PLAYER_Z, TOTAL_LAPS,
  MAX_SPEED, BOOST_SPEED, OFFROAD_MAX, ACCEL, BRAKE, DECEL, OFFROAD_DECEL,
  CENTRIFUGAL, RACERS, clamp, overlap, ordinal,
} from './config.js';
import { buildTrack, findSegment, minimapPoints } from './track.js';
import { renderScene, drawSpeedFx } from './render.js';
import { drawHud, drawTitle, drawCountdown, drawPause, drawResults, drawDriftSparks } from './hud.js';
import { drawKart } from './karts.js';
import { rollItem, ITEM_KEYS } from './items.js';
import { KartAudio } from './audio.js';
import { shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new KartAudio();
const track = buildTrack();
const minimap = minimapPoints(track);
const racers = RACERS.map((r, i) => ({ ...r, number: i + 1 }));
const shot = shotFromUrl();

const S = {
  mode: 'title',           // title | countdown | race | finished | paused
  pausedFrom: 'race',
  time: 0,
  position: 0,             // camera z, modulo track length
  playerDist: -1200,       // unwrapped race distance (start line = 0)
  playerX: 0,              // -1..1 across the road, beyond = offroad
  speed: 0,
  steerVis: 0,
  driftDir: 0,
  driftCharge: 0,
  boostTimer: 0,
  boostPower: 1,
  spinTimer: 0,
  shieldTimer: 0,
  starTimer: 0,
  magnetTimer: 0,
  item: null,
  roulette: { active: false, t: 0, shown: null, tick: 0 },
  coins: 0,
  lap: 1,
  raceTime: 0,
  lapTime: 0,
  bestLap: null,
  countdown: 0,
  throttleHeld: 0,
  message: '',
  messageT: 0,
  messageColor: '#ffe95e',
  section: 'Start Straight',
  skyOffset: 0,
  hillOffset: 0,
  rivals: [],
  peels: [],
  bubbles: [],
  particles: [],
  standings: [],
  position_rank: 8,
  finalPosition: null,
  finished: false,
  bumpCooldown: 0,
  padCooldown: 0,
  muted: false,
  shake: 0,
};

const keys = {};
let pointerSteer = 0;
let pointerDown = false;

function setMessage(text, color = '#ffe95e', dur = 1.9) {
  S.message = text; S.messageColor = color; S.messageT = dur;
}

function burst(x, y, color, count = 16, speed = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    S.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130,
      life: 0.55 + Math.random() * 0.5, age: 0, color,
      size: 3 + Math.random() * 5,
    });
  }
}

function resetRace() {
  S.playerDist = -3550;
  S.playerX = 0.34;
  S.speed = 0;
  S.steerVis = 0;
  S.driftDir = 0; S.driftCharge = 0;
  S.boostTimer = 0; S.spinTimer = 0;
  S.shieldTimer = 0; S.starTimer = 0; S.magnetTimer = 0;
  S.item = null;
  S.roulette = { active: false, t: 0, shown: null, tick: 0 };
  S.coins = 0; S.lap = 1;
  S.raceTime = 0; S.lapTime = 0; S.bestLap = null;
  S.peels = []; S.bubbles = []; S.particles = [];
  S.finished = false; S.finalPosition = null;
  S.message = ''; S.messageT = 0;
  for (const seg of track.segments) {
    for (const box of seg.boxes) { box.taken = false; box.respawn = 0; }
    for (const coin of seg.coins) coin.taken = false;
  }
  // grid: two columns ahead of the player, pole position furthest forward
  S.rivals = racers.slice(1).map((racer, i) => {
    const row = Math.floor(i / 2);
    return {
      racer,
      dist: -260 - row * 830 + (i % 2) * 110,
      offset: i % 2 === 0 ? -0.42 : 0.42,
      laneTarget: i % 2 === 0 ? -0.42 : 0.42,
      laneTimer: 2 + Math.random() * 4,
      speed: 0,
      speedRatio: 0,
      steerVis: 0, driftVis: 0, boostVis: 0,
      spinTimer: 0, shieldTimer: 0, starTimer: 0, boostTimer: 0,
      itemTimer: 8 + Math.random() * 9,
      finished: false, finishTime: null,
      phase: Math.random() * Math.PI * 2,
      segmentIndex: 0,
    };
  });
  updateStandings();
  syncCamera();
}

function syncCamera() {
  const len = track.trackLength;
  S.position = ((S.playerDist - PLAYER_Z) % len + len) % len;
}

function segmentIndexAt(dist) {
  const len = track.trackLength;
  const wrapped = ((dist % len) + len) % len;
  return Math.floor(wrapped / SEG_LEN) % track.totalSegments;
}

function updateStandings() {
  const entries = [
    { racer: racers[0], isPlayer: true, dist: S.playerDist, finished: S.finished, finishTime: S.finished ? S.raceTime : null },
    ...S.rivals.map((r) => ({ racer: r.racer, isPlayer: false, dist: r.dist, finished: r.finished, finishTime: r.finishTime })),
  ];
  entries.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
  S.standings = entries;
  S.position_rank = entries.findIndex((e) => e.isPlayer) + 1;
}

function startCountdown() {
  resetRace();
  S.mode = 'countdown';
  S.countdown = 3.4;
  S.throttleHeld = 0;
  audio.ensure();
}

function useItem() {
  if (S.mode !== 'race' || !S.item || S.roulette.active || S.spinTimer > 0) return;
  const item = S.item;
  S.item = null;
  if (item === 'turbo') {
    S.boostTimer = Math.max(S.boostTimer, 1.7); S.boostPower = 1;
    setMessage('🔥 TURBO!', '#ffb03a', 1.2); audio.boost();
  } else if (item === 'bubble') {
    const target = S.rivals
      .filter((r) => r.dist > S.playerDist + 300 && !r.finished)
      .sort((a, b) => a.dist - b.dist)[0] || null;
    S.bubbles.push({
      dist: S.playerDist + 700, offset: S.playerX, speed: MAX_SPEED * 1.32,
      target, owner: 'player', life: 7, segmentIndex: 0,
    });
    setMessage(target ? `🫧 Bubble away — ${target.racer.name}!` : '🫧 Bubble away!', '#7ee8fa', 1.4);
    audio.bubbleLaunch();
  } else if (item === 'peel') {
    S.peels.push({
      dist: S.playerDist - 650, offset: S.playerX, owner: 'player',
      arm: 1.2, segment: segmentIndexAt(S.playerDist - 650),
    });
    setMessage('🍌 Peel dropped!', '#ffd23f', 1.2); audio.itemBox();
  } else if (item === 'shield') {
    S.shieldTimer = 9;
    setMessage('🛡️ Shield up!', '#8ee63d', 1.2); audio.shieldPop();
  } else if (item === 'star') {
    S.starTimer = 6.5;
    S.boostTimer = Math.max(S.boostTimer, 6.5); S.boostPower = 0.82;
    setMessage('⭐ STAR POWER!', '#ffe95e', 1.6); audio.fanfare();
  } else if (item === 'magnet') {
    S.magnetTimer = 9;
    setMessage('🧲 Coin magnet!', '#ff8fb3', 1.2); audio.itemReady();
  }
}

function spinOut(who) {
  if (who === 'player') {
    if (S.starTimer > 0) return;
    if (S.shieldTimer > 0) {
      S.shieldTimer = 0;
      setMessage('🛡️ Shield saved you!', '#8ee63d', 1.5);
      audio.shieldPop();
      burst(VIEW_W / 2, VIEW_H - 190, '#8ee63d', 22, 320);
      return;
    }
    S.spinTimer = 1.15;
    S.driftDir = 0; S.driftCharge = 0;
    S.shake = 0.55;
    setMessage('💫 SPIN OUT!', '#ff5d3a', 1.5);
    audio.spinOut();
    burst(VIEW_W / 2, VIEW_H - 170, '#ffd23f', 24, 340);
  }
}

function rivalSpin(rival) {
  if (rival.starTimer > 0) return;
  if (rival.shieldTimer > 0) { rival.shieldTimer = 0; audio.shieldPop(); return; }
  rival.spinTimer = 1.25;
  setMessage(`💫 ${rival.racer.name} spins out!`, '#7ee8fa', 1.5);
  audio.hit();
}

function updatePlayer(dt) {
  const playerSegment = findSegment(track, S.playerDist);
  S.section = playerSegment.section;
  const speedRatio = S.speed / MAX_SPEED;
  const steerInput = (keys.ArrowLeft || keys.KeyA ? -1 : 0)
    + (keys.ArrowRight || keys.KeyD ? 1 : 0) + pointerSteer;
  const steer = clamp(steerInput, -1, 1);
  S.steerVis += (steer - S.steerVis) * Math.min(1, dt * 10);

  const dx = dt * 2.15 * clamp(speedRatio, 0, 1.15);
  const wantDrift = (keys.ShiftLeft || keys.ShiftRight) && steer !== 0
    && S.speed > MAX_SPEED * 0.42 && S.spinTimer <= 0;
  if (wantDrift && S.driftDir === 0) S.driftDir = Math.sign(steer);
  if (S.driftDir !== 0) {
    if (!(keys.ShiftLeft || keys.ShiftRight) || S.speed < MAX_SPEED * 0.3) {
      // release: cash the charge in as boost
      if (S.driftCharge >= 0.5) {
        const tier = S.driftCharge >= 1 ? 2 : 1;
        S.boostTimer = Math.max(S.boostTimer, tier === 2 ? 1.5 : 0.9);
        S.boostPower = tier === 2 ? 1 : 0.8;
        setMessage(tier === 2 ? '🔥🔥 DRIFT BOOST!!' : '🔥 Drift boost!', '#ffb03a', 1.1);
        audio.driftBoost(tier);
      }
      S.driftDir = 0; S.driftCharge = 0;
    } else {
      S.driftCharge = Math.min(1.25, S.driftCharge + dt * (0.5 + Math.abs(playerSegment.curve) * 0.07));
      S.playerX += S.driftDir * dx * 1.45;
      S.speed -= MAX_SPEED * 0.045 * dt;
    }
  }
  if (S.spinTimer <= 0) {
    S.playerX += steer * dx * (S.driftDir !== 0 ? 0.55 : 1);
    S.playerX -= dx * speedRatio * playerSegment.curve * CENTRIFUGAL;
  }
  S.playerX = clamp(S.playerX, -2.4, 2.4);

  // throttle / brake / coast, with boost and offroad caps
  const offroad = Math.abs(S.playerX) > 1.02;
  const coinBonus = 1 + Math.min(30, S.coins) * 0.0012;
  let topSpeed = MAX_SPEED * coinBonus;
  if (S.boostTimer > 0) topSpeed = MAX_SPEED + (BOOST_SPEED - MAX_SPEED) * S.boostPower;
  if (offroad && S.boostTimer <= 0) topSpeed = OFFROAD_MAX;

  if (S.spinTimer > 0) {
    S.spinTimer -= dt;
    S.speed = Math.max(0, S.speed - MAX_SPEED * 1.15 * dt);
  } else if (keys.ArrowUp || keys.KeyW) {
    S.speed += ACCEL * (S.boostTimer > 0 ? 1.7 : 1) * dt;
  } else if (keys.ArrowDown || keys.KeyS) {
    S.speed += BRAKE * dt;
    if (S.speed < -MAX_SPEED * 0.18) S.speed = -MAX_SPEED * 0.18;
  } else {
    S.speed += DECEL * dt;
  }
  if (offroad && S.speed > OFFROAD_MAX && S.boostTimer <= 0) S.speed += OFFROAD_DECEL * dt;
  S.speed = clamp(S.speed, -MAX_SPEED * 0.18, topSpeed);
  if (S.boostTimer > 0) {
    S.boostTimer -= dt;
    if (S.speed < topSpeed) S.speed = Math.min(topSpeed, S.speed + ACCEL * 1.9 * dt);
  }

  const prevDist = S.playerDist;
  S.playerDist += S.speed * dt;
  syncCamera();

  // lap / finish crossings
  const prevLap = Math.floor(prevDist / track.trackLength);
  const nowLap = Math.floor(S.playerDist / track.trackLength);
  if (nowLap > prevLap && S.playerDist > 0) {
    if (S.lapTime > 5 && (S.bestLap === null || S.lapTime < S.bestLap)) S.bestLap = S.lapTime;
    S.lapTime = 0;
    S.lap = nowLap + 1;
    if (S.playerDist >= TOTAL_LAPS * track.trackLength) {
      finishRace();
    } else if (S.lap === TOTAL_LAPS) {
      setMessage('🏁 FINAL LAP!', '#ff5d3a', 2.2); audio.lap();
    } else {
      setMessage(`LAP ${S.lap}`, '#7ee8fa', 1.8); audio.lap();
    }
  }

  collectPickups(dt, playerSegment);
  checkHazards(dt);
  S.bumpCooldown = Math.max(0, S.bumpCooldown - dt);
  S.padCooldown = Math.max(0, S.padCooldown - dt);
  S.shieldTimer = Math.max(0, S.shieldTimer - dt);
  S.starTimer = Math.max(0, S.starTimer - dt);
  S.magnetTimer = Math.max(0, S.magnetTimer - dt);
  S.shake = Math.max(0, S.shake - dt * 1.6);

  // roulette spin
  if (S.roulette.active) {
    S.roulette.t -= dt;
    S.roulette.tick -= dt;
    if (S.roulette.tick <= 0) {
      S.roulette.tick = 0.07;
      S.roulette.shown = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)];
      audio.rouletteTick();
    }
    if (S.roulette.t <= 0) {
      S.roulette.active = false;
      S.item = rollItem(S.position_rank, racers.length);
      S.roulette.shown = S.item;
      audio.itemReady();
    }
  }
}

function collectPickups(dt, playerSegment) {
  const segIdx = playerSegment.index;
  // item boxes on this and the next segment (forgiving pickup window)
  for (const idx of [segIdx, (segIdx + 1) % track.totalSegments]) {
    for (const box of track.segments[idx].boxes) {
      if (!box.taken && !S.item && !S.roulette.active && overlap(S.playerX, 0.62, box.offset, 0.5, 1)) {
        box.taken = true; box.respawn = 7;
        S.roulette = { active: true, t: 1.05, shown: 'turbo', tick: 0 };
        audio.itemBox();
        burst(VIEW_W / 2, VIEW_H - 230, '#ff9de2', 20, 300);
      }
    }
    for (const coin of track.segments[idx].coins) {
      if (!coin.taken && overlap(S.playerX, 0.6, coin.offset, 0.42, 1)) {
        coin.taken = true; S.coins++;
        audio.coin();
        burst(VIEW_W / 2 + (coin.offset - S.playerX) * 220, VIEW_H - 200, '#ffe95e', 8, 180);
      }
    }
    for (const pad of track.segments[idx].pads) {
      if (S.padCooldown <= 0 && S.speed > MAX_SPEED * 0.3 && overlap(S.playerX, 0.6, pad.offset, 0.52, 1)) {
        S.boostTimer = Math.max(S.boostTimer, pad.shortcut ? 1.25 : 0.95);
        S.boostPower = pad.shortcut ? 1 : 0.85;
        S.padCooldown = 1.4;
        if (pad.shortcut) setMessage('⚡ SHORTCUT PAD!', '#ffd23f', 1.1);
        audio.boost();
      }
    }
  }
  // coin magnet pulls the next few segments' coins in
  if (S.magnetTimer > 0) {
    for (let k = 0; k < 9; k++) {
      const seg = track.segments[(segIdx + k) % track.totalSegments];
      for (const coin of seg.coins) {
        if (!coin.taken && Math.abs(coin.offset - S.playerX) < 1.25) {
          coin.taken = true; S.coins++; audio.coin();
        }
      }
    }
  }
  // box respawn timers (only rows exist, so this stays cheap)
  for (const seg of track.segments) {
    for (const box of seg.boxes) {
      if (box.taken) { box.respawn -= dt; if (box.respawn <= 0) box.taken = false; }
    }
  }
}

function checkHazards(dt) {
  // peels
  for (const peel of S.peels) {
    peel.arm -= dt;
    peel.segment = segmentIndexAt(peel.dist);
    if (peel.owner !== 'player' || peel.arm <= 0) {
      if (Math.abs(peel.dist - S.playerDist) < 420 && overlap(S.playerX, 0.6, peel.offset, 0.4, 1) && S.speed > MAX_SPEED * 0.25) {
        peel.dead = true;
        spinOut('player');
      }
    }
    for (const rival of S.rivals) {
      if (peel.dead) break;
      if (Math.abs(peel.dist - rival.dist) < 420 && overlap(rival.offset, 0.6, peel.offset, 0.4, 1) && rival.speed > MAX_SPEED * 0.25) {
        peel.dead = true;
        rivalSpin(rival);
      }
    }
  }
  S.peels = S.peels.filter((p) => !p.dead && S.playerDist - p.dist < track.trackLength * 0.6);

  // rival contact
  for (const rival of S.rivals) {
    const rel = rival.dist - S.playerDist;
    if (Math.abs(rel) < 520 && overlap(S.playerX, 0.62, rival.offset, 0.62, 0.92)) {
      if (S.starTimer > 0 && rival.spinTimer <= 0) {
        rivalSpin(rival);
      } else if (S.bumpCooldown <= 0 && S.spinTimer <= 0) {
        S.bumpCooldown = 0.45;
        if (rel > 0) S.speed = Math.min(S.speed, rival.speed * 0.94);
        S.playerX += (S.playerX < rival.offset ? -1 : 1) * 0.14;
        S.shake = Math.max(S.shake, 0.22);
        audio.hit();
        burst(VIEW_W / 2, VIEW_H - 180, '#ffffff', 10, 220);
      }
    }
  }
}

function updateRivals(dt) {
  for (const rival of S.rivals) {
    const seg = findSegment(track, rival.dist);
    // rubber-banding keeps the pack honest but beatable
    const rel = rival.dist - S.playerDist;
    let target = MAX_SPEED * rival.racer.skill;
    if (rel < -6000) target *= 1.045;
    else if (rel > 9000) target *= 0.955;
    if (Math.abs(seg.curve) > 3.2) target *= 0.9;
    else if (Math.abs(seg.curve) > 2) target *= 0.95;
    if (rival.boostTimer > 0) { target = BOOST_SPEED * 0.94; rival.boostTimer -= dt; }
    if (rival.spinTimer > 0) { rival.spinTimer -= dt; target = MAX_SPEED * 0.12; }
    if (rival.finished) target = MAX_SPEED * 0.55;
    const accel = rival.speed < target ? ACCEL * 0.92 : BRAKE * 0.7;
    rival.speed = clamp(rival.speed + accel * dt, 0, BOOST_SPEED);
    if (Math.abs(rival.speed - target) < ACCEL * dt) rival.speed = target;
    rival.speedRatio = rival.speed / MAX_SPEED;
    rival.boostVis = rival.boostTimer > 0 ? 1 : 0;
    rival.shieldTimer = Math.max(0, rival.shieldTimer - dt);
    rival.starTimer = Math.max(0, rival.starTimer - dt);

    // lane wandering + peel avoidance + curve drift
    rival.laneTimer -= dt;
    if (rival.laneTimer <= 0) {
      rival.laneTimer = 2.5 + Math.random() * 4;
      rival.laneTarget = clamp((Math.random() * 2 - 1) * 0.72, -0.78, 0.78);
    }
    for (const peel of S.peels) {
      const ahead = peel.dist - rival.dist;
      if (ahead > 0 && ahead < 2600 && Math.abs(peel.offset - rival.offset) < 0.55) {
        rival.laneTarget = peel.offset > 0 ? -0.65 : 0.65;
      }
    }
    const prevOffset = rival.offset;
    rival.offset += clamp(rival.laneTarget - rival.offset, -dt * 0.55, dt * 0.55);
    rival.offset -= dt * rival.speedRatio * seg.curve * CENTRIFUGAL * 0.55;
    rival.offset = clamp(rival.offset, -0.92, 0.92);
    rival.steerVis = clamp((rival.offset - prevOffset) / Math.max(dt, 0.001) * 1.4, -1, 1);
    rival.driftVis = Math.abs(seg.curve) > 3.4 && rival.speedRatio > 0.7 ? Math.sign(seg.curve) : 0;

    rival.dist += rival.speed * dt;
    rival.segmentIndex = segmentIndexAt(rival.dist);
    if (!rival.finished && rival.dist >= TOTAL_LAPS * track.trackLength) {
      rival.finished = true;
      rival.finishTime = S.raceTime;
    }

    // rival items: leaders defend, trailers attack
    rival.itemTimer -= dt;
    if (rival.itemTimer <= 0 && S.mode === 'race' && !rival.finished) {
      rival.itemTimer = 10 + Math.random() * 9;
      if (rel > 1200 && rel < 16000 && Math.random() < 0.6) {
        S.peels.push({ dist: rival.dist - 650, offset: rival.offset, owner: rival.racer.name, arm: 0.6, segment: segmentIndexAt(rival.dist - 650) });
      } else if (rel < -1500 && rel > -22000 && Math.random() < 0.55) {
        S.bubbles.push({ dist: rival.dist + 700, offset: rival.offset, speed: MAX_SPEED * 1.3, target: 'player', owner: rival.racer.name, life: 7, segmentIndex: 0 });
        setMessage(`🫧 ${rival.racer.name} launched a bubble!`, '#ff8fb3', 1.6);
        audio.bubbleLaunch();
      } else if (Math.random() < 0.7) {
        rival.boostTimer = 1.4;
      } else {
        rival.shieldTimer = 7;
      }
    }
  }
}

function updateBubbles(dt) {
  for (const bubble of S.bubbles) {
    bubble.life -= dt;
    bubble.dist += bubble.speed * dt;
    bubble.segmentIndex = segmentIndexAt(bubble.dist);
    if (bubble.target === 'player') {
      bubble.offset += clamp(S.playerX - bubble.offset, -dt * 1.5, dt * 1.5);
      if (Math.abs(bubble.dist - S.playerDist) < 460 && overlap(S.playerX, 0.62, bubble.offset, 0.5, 1)) {
        bubble.dead = true;
        spinOut('player');
      }
      if (bubble.dist > S.playerDist + 3000) bubble.dead = true;
    } else if (bubble.target) {
      const target = bubble.target;
      bubble.offset += clamp(target.offset - bubble.offset, -dt * 1.6, dt * 1.6);
      if (bubble.dist >= target.dist - 320 && Math.abs(bubble.offset - target.offset) < 0.62) {
        bubble.dead = true;
        rivalSpin(target);
      }
      if (bubble.dist > target.dist + 2600) bubble.dead = true;
    }
    if (bubble.life <= 0) bubble.dead = true;
  }
  S.bubbles = S.bubbles.filter((b) => !b.dead);
}

function finishRace() {
  S.finished = true;
  updateStandings();
  S.finalPosition = S.position_rank;
  S.mode = 'finished';
  audio.fanfare();
  audio.setEngine(0, false);
  statusEl.textContent = `Finished ${ordinal(S.finalPosition)} of ${racers.length}`;
}

function update(dt) {
  S.time += dt;
  S.messageT = Math.max(0, S.messageT - dt);
  for (const p of S.particles) {
    p.age += dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
  }
  S.particles = S.particles.filter((p) => p.age < p.life);

  if (shot && shot !== 'title') return; // frozen composed moments for screenshots

  if (S.mode === 'title') {
    S.playerX = Math.sin(S.time * 0.35) * 0.16;
    S.skyOffset += dt * 0.004;
    syncCamera();
    for (const rival of S.rivals) rival.segmentIndex = segmentIndexAt(rival.dist);
    return;
  }
  if (S.mode === 'countdown') {
    S.countdown -= dt;
    if (keys.ArrowUp || keys.KeyW) S.throttleHeld += dt;
    const whole = Math.ceil(S.countdown);
    if (whole !== S.lastCount && whole >= 1 && whole <= 3) { S.lastCount = whole; audio.countBeep(false); }
    if (S.countdown <= 0) {
      S.mode = 'race';
      audio.countBeep(true);
      if (S.throttleHeld > 0.15 && S.throttleHeld < 1.15) {
        S.boostTimer = 1.15; S.boostPower = 0.9;
        setMessage('🚀 ROCKET START!', '#8ee63d', 1.8);
        audio.boost();
      } else if (S.throttleHeld >= 2.6) {
        S.spinTimer = 0.8;
        setMessage('💨 Jumped the start — stalled!', '#ff5d3a', 1.8);
        audio.spinOut();
      } else {
        setMessage('GO! 🏁', '#3ddc5a', 1.6);
      }
    }
    return;
  }
  if (S.mode === 'race') {
    S.raceTime += dt;
    S.lapTime += dt;
    updatePlayer(dt);
    updateRivals(dt);
    updateBubbles(dt);
    updateStandings();
    const seg = findSegment(track, S.playerDist);
    S.skyOffset += seg.curve * (S.speed / MAX_SPEED) * dt * 0.06;
    S.hillOffset += seg.curve * (S.speed / MAX_SPEED) * dt * 0.11;
    audio.setEngine(clamp(S.speed / BOOST_SPEED, 0, 1), true);
  }
  if (S.mode === 'finished') {
    S.speed = Math.max(0, S.speed - MAX_SPEED * 0.35 * dt);
    S.playerDist += S.speed * dt;
    syncCamera();
    updateRivals(dt);
    updateStandings();
  }
}

function hudState() {
  return {
    time: S.time,
    position: S.position_rank,
    fieldSize: racers.length,
    lap: S.lap,
    totalLaps: TOTAL_LAPS,
    raceTime: S.raceTime,
    lapTime: S.lapTime,
    bestLap: S.bestLap,
    section: S.section,
    item: S.item,
    roulette: S.roulette,
    standings: S.standings,
    minimap,
    playerProgress: S.playerDist / track.trackLength,
    rivalProgress: S.rivals.map((r) => ({ progress: r.dist / track.trackLength, color: r.racer.body })),
    speedKmh: Math.max(0, S.speed / MAX_SPEED) * 168,
    speedRatio: S.speed / MAX_SPEED,
    coins: S.coins,
    driftCharge: S.driftCharge,
    shieldTimer: S.shieldTimer,
    starTimer: S.starTimer,
    message: S.message,
    messageT: S.messageT,
    messageColor: S.messageColor,
    countdown: S.countdown,
    finished: S.finished,
    finalPosition: S.finalPosition || S.position_rank,
    muted: S.muted,
  };
}

function draw() {
  ctx.save();
  if (S.shake > 0) {
    ctx.translate((Math.random() - 0.5) * S.shake * 26, (Math.random() - 0.5) * S.shake * 18);
  }
  // only hand the renderer rivals/peels/bubbles inside the draw window
  const drawWindow = DRAW_DIST * SEG_LEN;
  const visibleRivals = S.rivals.filter((r) => {
    const rel = r.dist - S.playerDist;
    return rel > -500 && rel < drawWindow;
  });
  for (const r of visibleRivals) r.segmentIndex = segmentIndexAt(r.dist);
  const visiblePeels = S.peels.filter((p) => {
    const rel = p.dist - S.playerDist;
    return rel > -500 && rel < drawWindow;
  });
  for (const p of visiblePeels) p.segment = segmentIndexAt(p.dist);
  const visibleBubbles = S.bubbles.filter((b) => {
    const rel = b.dist - S.playerDist;
    return rel > -500 && rel < drawWindow;
  });
  for (const b of visibleBubbles) b.segmentIndex = segmentIndexAt(b.dist);

  renderScene(ctx, {
    track, position: S.position, playerX: S.playerX, time: S.time,
    rivals: visibleRivals, peels: visiblePeels, bubbles: visibleBubbles,
    skyOffset: S.skyOffset, hillOffset: S.hillOffset,
  });

  // the player's own kart, big in the foreground
  const speedRatio = S.speed / MAX_SPEED;
  const kartW = 348;
  const kartX = VIEW_W / 2 + S.steerVis * 26 + (S.driftDir !== 0 ? S.driftDir * 20 : 0);
  const kartY = VIEW_H - 14 + Math.sin(S.time * 22) * speedRatio * 2.2;
  drawKart(ctx, kartX, kartY, kartW, racers[0], {
    steer: S.steerVis,
    drift: S.driftDir,
    boost: S.boostTimer > 0 ? S.boostPower : 0,
    spin: S.spinTimer > 0 ? 1 - S.spinTimer / 1.15 : 0,
    shield: S.shieldTimer > 0,
    star: S.starTimer > 0,
    bob: Math.sin(S.time * 16) * speedRatio,
    brake: !!(keys.ArrowDown || keys.KeyS) && S.mode === 'race',
    time: S.time,
  });
  if (S.driftDir !== 0) drawDriftSparks(ctx, kartX, kartY - 26, S.driftCharge, S.time);
  drawSpeedFx(ctx, S.boostTimer > 0 ? clamp(speedRatio - 0.72, 0, 0.55) * 1.8 : 0, S.time);

  for (const p of S.particles) {
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  const hud = hudState();
  if (S.mode === 'title') drawTitle(ctx, hud);
  else if (S.mode === 'countdown') { drawHud(ctx, hud); drawCountdown(ctx, hud); }
  else if (S.mode === 'race') drawHud(ctx, hud);
  else if (S.mode === 'paused') { drawHud(ctx, hud); drawPause(ctx, hud); }
  else if (S.mode === 'finished') drawResults(ctx, hud);
}

// --- composed screenshot moments (real states, frozen) ---
function setupShot(name) {
  resetRace();
  if (name === 'title') { S.mode = 'title'; return; }
  if (name === 'grid') {
    S.mode = 'countdown'; S.countdown = 1.6; S.lap = 1;
    return;
  }
  if (name === 'race' || name === 'item') {
    // find an item-box row in the harbor so boxes, cranes and rivals share the frame
    const harbor = track.segments.findIndex((s) => s.section === 'Harbor Cranes');
    let boxSeg = harbor + 30;
    for (let n = harbor; n < harbor + 120; n++) {
      if (track.segments[n].boxes.length) { boxSeg = n; break; }
    }
    const base = track.trackLength + boxSeg * SEG_LEN; // lap 2
    S.mode = 'race';
    S.playerDist = base - 5400;
    S.playerX = -0.18;
    S.speed = MAX_SPEED * 0.94;
    S.steerVis = 0.55;
    S.driftDir = 1; S.driftCharge = 0.82;
    S.boostTimer = 1.2; S.boostPower = 0.9;
    S.lap = 2; S.raceTime = 41.6; S.lapTime = 18.4; S.bestLap = 23.2;
    S.coins = 14;
    S.item = name === 'race' ? 'bubble' : 'star';
    if (name === 'item') { S.starTimer = 4.2; S.shieldTimer = 0; }
    const gaps = [7800, 4500, -2400, -4800, -7200, -9800, -12600];
    const lanes = [-0.45, 0.38, -0.6, 0.55, -0.25, 0.65, 0.1];
    S.rivals.forEach((r, i) => {
      r.dist = S.playerDist + gaps[i];
      r.offset = lanes[i];
      r.speed = MAX_SPEED * 0.93;
      r.speedRatio = 0.93;
      r.driftVis = i < 2 ? 1 : 0;
      r.boostVis = i === 0 ? 1 : 0;
      r.segmentIndex = segmentIndexAt(r.dist);
    });
    S.peels = [{ dist: S.playerDist + 12800, offset: 0.55, owner: 'MIRA', arm: 0, segment: 0 }];
    S.bubbles = name === 'item'
      ? [{ dist: S.playerDist + 8400, offset: 0.2, speed: 0, target: null, owner: 'player', life: 5, segmentIndex: 0 }]
      : [];
    setMessage(name === 'race' ? 'LAP 2 — chase the bubble!' : '⭐ STAR POWER!', name === 'race' ? '#7ee8fa' : '#ffe95e', 2);
    S.section = 'Harbor Cranes';
    syncCamera();
    updateStandings();
    return;
  }
  if (name === 'finish') {
    S.mode = 'finished';
    S.finished = true;
    S.playerDist = TOTAL_LAPS * track.trackLength + 2400;
    S.speed = MAX_SPEED * 0.4;
    S.lap = TOTAL_LAPS;
    S.raceTime = 68.4; S.bestLap = 21.9; S.coins = 23;
    S.rivals.forEach((r, i) => {
      r.dist = S.playerDist - 3000 - i * 2600;
      r.offset = [-0.4, 0.42, -0.55, 0.3, -0.2, 0.6, 0][i];
      r.speed = MAX_SPEED * 0.5; r.speedRatio = 0.5;
      r.finished = i < 2; r.finishTime = 70.1 + i * 1.8;
      r.segmentIndex = segmentIndexAt(r.dist);
    });
    syncCamera();
    updateStandings();
    S.finalPosition = 1;
  }
}

// --- input ---
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  audio.ensure();
  if (e.repeat) return;
  if (e.code === 'KeyM') { S.muted = audio.toggleMute(); }
  if (S.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) startCountdown();
  else if (S.mode === 'finished' && e.code === 'Enter') startCountdown();
  else if (S.mode === 'race' && (e.code === 'KeyE' || e.code === 'Space')) useItem();
  else if ((e.code === 'KeyP' || e.code === 'Escape')) {
    if (S.mode === 'race' || S.mode === 'countdown') { S.pausedFrom = S.mode; S.mode = 'paused'; audio.setEngine(0, false); }
    else if (S.mode === 'paused') S.mode = S.pausedFrom;
  } else if (e.code === 'KeyR' && S.mode !== 'title') startCountdown();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  pointerDown = true;
  const rect = canvas.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  if (S.mode === 'title' || S.mode === 'finished') { startCountdown(); return; }
  if (S.mode === 'race' && nx > 0.86 && (e.clientY - rect.top) / rect.height < 0.3) { useItem(); return; }
  pointerSteer = clamp((nx - 0.5) * 2.4, -1, 1);
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointerDown || S.mode !== 'race') return;
  const rect = canvas.getBoundingClientRect();
  pointerSteer = clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2.4, -1, 1);
});
window.addEventListener('pointerup', () => { pointerDown = false; pointerSteer = 0; });

// --- boot + loop ---
resetRace();
if (shot) setupShot(shot);
statusEl.textContent = 'Neon Harbor Karts. Press Enter to race.';
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (S.mode !== 'paused') update(dt);
  else S.time += dt * 0.15;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
