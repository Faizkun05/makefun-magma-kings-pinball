// Magma Kings Pinball — game state, rules and the one loop.
// Rules that make it deep: a 5-mission ladder ending in a wizard mode,
// 2-ball locks into 3-ball multiball with ramp jackpots, L-A-V-A multiplier,
// skill shot, combos, ball save, kickback, extra ball, nudge + tilt,
// and three modes (Classic, 90-Second Eruption, King Challenge).
import { TABLE_H, RAMPS, SAUCER, SPINNER, KICKBACK, DROP_TARGETS, STANDUPS, ROLLOVERS, MISSIONS, MODES, SCORE_TABLE } from './table.js';
import { makeBall, makeFlippers, stepBall, stepFlippers, rampPoint } from './physics.js';
import { draw, VIEW_W, VIEW_H, fmt } from './render.js';
import { initAudio, sfx, startMusic, stopMusic } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const BEST_KEY = 'magma-kings-best';

function readBest() { try { return +localStorage.getItem(BEST_KEY) || 0; } catch { return 0; } }
function saveBest(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* private mode */ } }

export function newGame() {
  return {
    screen: 'title', mode: 'classic', modeIndex: 0,
    score: 0, best: readBest(), ballNum: 1, balls: [], flippers: makeFlippers(),
    missionIdx: 0, missionProgress: 0, mult: 1, combo: 0, comboT: 0, lastShot: '',
    lit: { rollovers: [false, false, false, false], drops: [false, false, false], standups: [false, false, false] },
    locks: 0, multiball: false, jackpotLit: false, wizard: false,
    banner: null, particles: [], floats: [], bumperFlash: [0, 0, 0],
    plunger: 0, plungerHeld: false, awaitingLaunch: false, launchedAt: 0, skillArmed: false,
    ballSaveT: 0, kickbackLit: true, tiltWarn: 0, tilted: false, nudgeT: 0, nudgeX: 0,
    timeLeft: 90, shake: 0, spinnerAngle: 0, extraBallGiven: false, won: false,
    stats: { jackpots: 0, ramps: 0, bumpers: 0, bestCombo: 0, multiballs: 0 },
    saucerCooldown: 0, orbitArm: 0,
  };
}
const g = newGame();

function banner(text, sub = '', t = 2.2) { g.banner = { text, sub, t }; }
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 260;
    g.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, r: 2 + Math.random() * 3.5, color, life: 0.7 + Math.random() * 0.5 });
  }
}
function floatText(x, y, text, color = '#ffe66d', size = 20) {
  g.floats.push({ x, y, text, color, size, life: 1.1 });
}
function addScore(base, x, y, label) {
  const pts = base * g.mult;
  g.score += pts;
  if (x !== undefined) floatText(x, y, (label ? label + ' ' : '') + fmt(pts));
  if (!g.extraBallGiven && g.score >= 1500000 && g.mode !== 'timed') {
    g.extraBallGiven = true; g.ballNum = Math.max(1, g.ballNum - 1);
    banner('EXTRA BALL!', '1,500,000 — the volcano rewards you'); sfx.extraBall();
  }
  return pts;
}
function comboHit(shot) {
  if (g.lastShot && g.lastShot !== shot && g.comboT > 0) {
    g.combo++; g.stats.bestCombo = Math.max(g.stats.bestCombo, g.combo);
    if (g.combo >= 2) addScore(SCORE_TABLE.combo * g.combo, 280, 150, 'COMBO');
  } else if (g.comboT <= 0) g.combo = 1;
  g.lastShot = shot; g.comboT = 4;
}
function missionAdvance(kind, n = 1) {
  const m = MISSIONS[g.missionIdx];
  if (!m) return;
  const matches = (m.id === 'eruption' && kind === 'bumper') ||
    (m.id === 'lavaflow' && kind === 'ramp') ||
    (m.id === 'ashstorm' && (kind === 'drop' || kind === 'spinner' || kind === 'standup')) ||
    (m.id === 'magmacore' && kind === 'lock') ||
    (m.id === 'final' && kind === 'jackpot');
  if (!matches) return;
  g.missionProgress += n;
  if (g.missionProgress >= m.need) {
    addScore(m.points, 280, 120, 'MISSION');
    g.missionIdx++; g.missionProgress = 0;
    if (g.missionIdx >= MISSIONS.length) {
      g.wizard = true; banner('🌋 WIZARD MODE 🌋', 'All missions complete — super jackpots lit!', 3.5);
      startMultiball(true);
    } else {
      banner('MISSION COMPLETE!', `Next: ${MISSIONS[g.missionIdx].name} — ${MISSIONS[g.missionIdx].goal}`, 2.6);
    }
    sfx.mission(); burst(280, 200, '#ffe66d', 42); g.shake = 7;
  }
}

function serveBall() {
  g.balls = [makeBall(525, 622)];
  g.awaitingLaunch = true; g.plunger = 0; g.skillArmed = true;
  g.ballSaveT = 12; g.tiltWarn = 0; g.tilted = false; g.combo = 0; g.comboT = 0;
  banner(`BALL ${g.ballNum}`, 'Hold SPACE, release in the green for the skill shot', 1.8);
}
function startGame() {
  const mode = MODES[g.modeIndex];
  Object.assign(g, newGame(), { screen: 'play', mode: mode.id, modeIndex: g.modeIndex, best: readBest() });
  g.timeLeft = 90;
  initAudio(); startMusic();
  serveBall();
  status.textContent = `Magma Kings ${mode.name} started`;
}
function startMultiball(wizard = false) {
  g.multiball = true; g.jackpotLit = true; g.locks = 0; g.stats.multiballs++;
  while (g.balls.length < 3) {
    const b = makeBall(525, 622); b.vy = -1250 - g.balls.length * 120; g.balls.push(b);
  }
  g.awaitingLaunch = false;
  banner(wizard ? '🌋 FINAL ERUPTION 🌋' : '🔥 MULTIBALL 🔥', 'Ramp shots are JACKPOTS — 250,000 each!', 3);
  sfx.multiball(); g.shake = 9; burst(280, 405, '#ff7847', 60);
}
function endBall() {
  stopMusic();
  if (g.mode === 'timed') return gameOver();
  if (g.mode === 'challenge' && g.score >= 3000000) { g.won = true; return gameOver(); }
  if (g.ballNum >= 3) return gameOver();
  g.ballNum++;
  g.mult = 1; g.lit.rollovers = [false, false, false, false];
  serveBall(); startMusic();
}
function gameOver() {
  g.screen = 'over'; g.balls = []; stopMusic();
  if (g.score > g.best) { g.best = g.score; saveBest(g.best); }
  status.textContent = `Game over, score ${fmt(g.score)}`;
}

function onDrain(ball) {
  if (g.ballSaveT > 0 && !g.multiball && g.mode !== 'timed') {
    banner('BALL SAVED!', 'The volcano spits it back'); sfx.extraBall();
    ball.x = 525; ball.y = 622; ball.vx = 0; ball.vy = 0; g.awaitingLaunch = true; g.ballSaveT = 0;
    return;
  }
  ball.dead = true;
  sfx.drain();
  if (g.multiball) {
    if (g.balls.filter((b) => !b.dead).length <= 1) {
      g.multiball = false; g.jackpotLit = false; banner('MULTIBALL OVER', 'Jackpots banked. Lock balls to erupt again', 2);
    }
    return;
  }
  if (g.mode === 'timed') {
    g.timeLeft -= 5; banner('DRAINED! −5s', 'New ball served');
    ball.dead = false; ball.x = 525; ball.y = 622; ball.vx = 0; ball.vy = 0; g.awaitingLaunch = true;
    return;
  }
  endBall();
}

function checkSensors(ball, dt) {
  // rollover lanes
  ROLLOVERS.forEach((r, i) => {
    if (!g.lit.rollovers[i] && Math.hypot(ball.x - r.x, ball.y - r.y) < 26) {
      g.lit.rollovers[i] = true; addScore(SCORE_TABLE.rollover, r.x, r.y - 30, r.label);
      sfx.target(); burst(r.x, r.y, '#ffe66d', 10);
      if (g.skillArmed && g.awaitingLaunch === false && performance.now() - g.launchedAt < 4000) {
        addScore(SCORE_TABLE.skillshot, 280, 90, 'SKILL SHOT'); banner('SKILL SHOT!', '+100,000 × multiplier');
        sfx.jackpot(); g.skillArmed = false;
      }
      if (g.lit.rollovers.every(Boolean)) {
        g.mult = Math.min(10, g.mult + 1); g.lit.rollovers = [false, false, false, false];
        banner(`MULTIPLIER ×${g.mult}`, 'L-A-V-A complete'); sfx.mission();
      }
    }
  });
  // drop targets / standups (circle sensors on the walls)
  DROP_TARGETS.forEach((d, i) => {
    if (!g.lit.drops[i] && Math.hypot(ball.x - d.x, ball.y - d.y) < 30) {
      g.lit.drops[i] = true; addScore(SCORE_TABLE.drop, d.x - 40, d.y, d.label);
      ball.vx = -Math.abs(ball.vx) * 0.6 - 180; sfx.target(); burst(d.x, d.y, '#ff4757', 14);
      missionAdvance('drop'); comboHit('drop');
      if (g.lit.drops.every(Boolean)) {
        addScore(75000, 380, 405, 'E-R-U BANK'); banner('E-R-U BANK COMPLETE!', '+75,000 — targets relit');
        g.lit.drops = [false, false, false]; sfx.jackpot();
      }
    }
  });
  STANDUPS.forEach((d, i) => {
    if (Math.hypot(ball.x - d.x, ball.y - d.y) < 30 && !g.lit.standups[i]) {
      g.lit.standups[i] = true; addScore(SCORE_TABLE.standup, d.x + 44, d.y, d.label);
      ball.vx = Math.abs(ball.vx) * 0.6 + 180; sfx.target(); burst(d.x, d.y, '#54d8ff', 12);
      missionAdvance('standup'); comboHit('standup');
      setTimeout(() => { g.lit.standups[i] = false; }, 6000);
    }
  });
  // spinner in the left orbit
  if (Math.hypot(ball.x - SPINNER.x, ball.y - SPINNER.y) < 34 && Math.abs(ball.vy) > 120) {
    g.spinnerAngle += ball.vy * dt * 0.09;
    if (Math.random() < dt * 14) { addScore(SCORE_TABLE.spinner, 70, 300); sfx.spinner(); missionAdvance('spinner'); }
  }
  // orbit: ball crosses the top from either side
  if (ball.y < 70 && ball.x > 200 && ball.x < 360 && Math.abs(ball.vx) > 260 && g.orbitArm <= 0) {
    g.orbitArm = 2; addScore(SCORE_TABLE.orbit, 280, 60, 'ORBIT'); comboHit('orbit'); sfx.ramp();
  }
  // ramp mouths: enter moving up and ride the wireform
  for (const ramp of RAMPS) {
    if (!ball.ramp && Math.hypot(ball.x - ramp.mouth.x, ball.y - ramp.mouth.y) < 34 && ball.vy < -180) {
      ball.ramp = ramp; ball.rampT = 0; sfx.ramp();
      if (g.jackpotLit) {
        g.stats.jackpots++; addScore(g.wizard ? SCORE_TABLE.superJackpot : SCORE_TABLE.jackpot, 280, 180, g.wizard ? 'SUPER JACKPOT' : 'JACKPOT');
        banner(g.wizard ? '💎 SUPER JACKPOT 💎' : '🔥 JACKPOT 🔥', `${ramp.name} — ${fmt(g.wizard ? 1000000 : 250000)} ×${g.mult}`, 2);
        sfx.jackpot(); g.shake = 8; burst(ramp.mouth.x, ramp.mouth.y, '#ffe66d', 40);
        missionAdvance('jackpot');
      } else {
        g.stats.ramps++; addScore(SCORE_TABLE.ramp, ramp.mouth.x, ramp.mouth.y - 50, ramp.name.split(' ')[0]);
        missionAdvance('ramp');
      }
      comboHit('ramp' + ramp.id);
    }
  }
  // magma core saucer: lock, or super jackpot in wizard mode
  if (g.saucerCooldown <= 0 && Math.hypot(ball.x - SAUCER.x, ball.y - SAUCER.y) < SAUCER.r + 6 &&
      Math.hypot(ball.vx, ball.vy) < 620) {
    g.saucerCooldown = 1.2; sfx.saucer(); burst(SAUCER.x, SAUCER.y, '#ffb347', 30);
    if (g.wizard && g.multiball) {
      g.stats.jackpots++; addScore(SCORE_TABLE.superJackpot, 280, 330, 'SUPER JACKPOT');
      banner('💎 SUPER JACKPOT 💎', 'Magma Core — 1,000,000 ×' + g.mult); sfx.jackpot(); missionAdvance('jackpot');
      ball.vy = -780; ball.vx = (Math.random() - 0.5) * 300;
    } else if (!g.multiball) {
      g.locks++; addScore(SCORE_TABLE.saucer, 280, 350, 'LOCK');
      missionAdvance('lock');
      if (g.locks >= 2) { ball.dead = true; startMultiball(); }
      else {
        banner(`BALL LOCKED ${g.locks}/2`, 'One more Core shot starts MULTIBALL', 2.2);
        serveBall(); // locked ball stays in the core; serve the next
      }
    } else {
      addScore(SCORE_TABLE.saucer, 280, 350, 'CORE');
      ball.vy = -820; ball.vx = (Math.random() - 0.5) * 340;
    }
  }
  // kickback saves the left outlane once per ball
  if (g.kickbackLit && Math.hypot(ball.x - KICKBACK.x, ball.y - KICKBACK.y) < 36 && ball.vy > 0) {
    g.kickbackLit = false; ball.vy = -980; ball.vx = 240;
    banner('KICKBACK!', 'Outlane save — once per ball', 1.6); sfx.extraBall(); burst(35, 600, '#7bed9f', 22);
  }
  if (ball.y > TABLE_H + 16) onDrain(ball);
}

function update(dt) {
  if (g.banner) g.banner.t -= dt;
  g.shake = Math.max(0, g.shake - dt * 26);
  g.bumperFlash = g.bumperFlash.map((v) => Math.max(0, v - dt * 4));
  for (const p of g.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt; }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const f of g.floats) { f.y -= 46 * dt; f.life -= dt; }
  g.floats = g.floats.filter((f) => f.life > 0);
  if (g.screen !== 'play') return;

  if (g.mode === 'timed' && !g.awaitingLaunch) {
    g.timeLeft -= dt;
    if (g.timeLeft <= 0) { g.timeLeft = 0; return gameOver(); }
  }
  g.ballSaveT = Math.max(0, g.ballSaveT - dt);
  g.comboT -= dt; if (g.comboT <= 0) g.combo = 0;
  g.saucerCooldown -= dt; g.orbitArm -= dt;
  g.nudgeT -= dt; if (g.nudgeT <= 0) g.nudgeX = 0;

  if (g.plungerHeld && g.awaitingLaunch) g.plunger = Math.min(1, g.plunger + dt * 1.5);

  stepFlippers(g.flippers, dt);
  const sub = 4, sdt = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const ball of g.balls) {
      if (ball.dead) continue;
      if (ball.ramp) {
        ball.rampT += sdt / 1.15;
        const p = rampPoint(ball.ramp.path, Math.min(1, ball.rampT));
        ball.x = p.x; ball.y = p.y;
        if (ball.rampT >= 1) {
          ball.vx = ball.ramp.id === 'left' ? -60 : 60; ball.vy = 260; ball.ramp = null;
        }
        continue;
      }
      const events = [];
      stepBall(ball, g.tilted ? g.flippers.map((f) => ({ ...f, pressed: false })) : g.flippers,
        sdt, events, g.nudgeX);
      for (const e of events) {
        if (e.type === 'bumper') {
          const i = [215, 345, 280].indexOf(e.ref.x);
          if (i >= 0) g.bumperFlash[i] = 1;
          g.stats.bumpers++; addScore(SCORE_TABLE.bumper, e.x, e.y - 44);
          sfx.bumper(); burst(e.x, e.y, e.ref.color, 10); missionAdvance('bumper');
        } else if (e.type === 'sling') { addScore(SCORE_TABLE.sling, e.x, e.y - 24); sfx.sling(); }
        else if (e.type === 'flip') sfx.flip();
      }
      checkSensors(ball, sdt);
    }
  }
  // a weak plunge that falls back into the lane rests on the plunger: plunge again
  for (const b of g.balls) {
    if (!g.awaitingLaunch && b.x > 508 && b.y > 590 && Math.abs(b.vy) < 90 && Math.abs(b.vx) < 90) {
      g.awaitingLaunch = true; g.skillArmed = true; g.plunger = 0;
    }
  }
  g.balls = g.balls.filter((b) => !b.dead);
  for (const b of g.balls) {
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 9) b.trail.shift();
  }
  if (g.balls.length === 0 && g.screen === 'play') endBall();
}

function launch() {
  const ball = g.balls.find((b) => !b.dead);
  if (!ball || !g.awaitingLaunch) return;
  ball.vy = -(760 + g.plunger * 1180);
  ball.vx = 0;
  g.awaitingLaunch = false; g.launchedAt = performance.now();
  g.plunger = 0; sfx.launch();
}
function nudge(dir) {
  if (g.screen !== 'play' || g.tilted) return;
  g.nudgeX = dir * 900; g.nudgeT = 0.14; g.shake = Math.max(g.shake, 3);
  g.tiltWarn++;
  if (g.tiltWarn >= 3) {
    g.tilted = true; banner('TILT!', 'Flippers dead — ball lost'); sfx.tilt();
  } else if (g.tiltWarn === 2) { banner('⚠ TILT WARNING', 'One more nudge tilts the machine', 1.2); sfx.tilt(); }
}

const keys = {};
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys[e.code] = true; initAudio();
  if (g.screen === 'title') {
    if (e.code === 'ArrowUp') g.modeIndex = (g.modeIndex + MODES.length - 1) % MODES.length;
    if (e.code === 'ArrowDown') g.modeIndex = (g.modeIndex + 1) % MODES.length;
    if (e.code === 'Enter' || e.code === 'Space') startGame();
    return;
  }
  if (g.screen === 'over') {
    if (e.code === 'Enter') startGame();
    if (e.code === 'KeyM') { g.screen = 'title'; }
    return;
  }
  if (e.code === 'KeyP') { g.screen = g.screen === 'paused' ? 'play' : 'paused'; return; }
  if (g.screen === 'paused') { if (e.code === 'KeyM') { g.screen = 'title'; stopMusic(); } return; }
  if (e.code === 'KeyZ' || e.code === 'ArrowLeft' || e.code === 'ShiftLeft') g.flippers[0].pressed = true;
  if (e.code === 'Slash' || e.code === 'ArrowRight' || e.code === 'ShiftRight') g.flippers[1].pressed = true;
  if (e.code === 'Space') { g.plungerHeld = true; e.preventDefault(); }
  if (e.code === 'KeyA') nudge(-1);
  if (e.code === 'KeyD') nudge(1);
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'KeyZ' || e.code === 'ArrowLeft' || e.code === 'ShiftLeft') g.flippers[0].pressed = false;
  if (e.code === 'Slash' || e.code === 'ArrowRight' || e.code === 'ShiftRight') g.flippers[1].pressed = false;
  if (e.code === 'Space') { g.plungerHeld = false; if (g.screen === 'play') launch(); }
});
// Mouse / touch: left half flips left, right half flips right, hold top to plunge.
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  if (g.screen === 'title') { startGame(); return; }
  if (g.screen === 'over') { startGame(); return; }
  if (g.awaitingLaunch) { g.plungerHeld = true; return; }
  if (e.clientX < window.innerWidth / 2) g.flippers[0].pressed = true; else g.flippers[1].pressed = true;
});
window.addEventListener('pointerup', () => {
  g.flippers[0].pressed = false; g.flippers[1].pressed = false;
  if (g.plungerHeld) { g.plungerHeld = false; if (g.screen === 'play') launch(); }
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = window.innerWidth * dpr; canvas.height = window.innerHeight * dpr;
}
window.addEventListener('resize', resize); resize();

function frame(now) {
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
  draw(ctx, g, now / 1000);
}

// Screenshot staging: ?shot=cover|play|mission|title paints a real staged
// scene from the game's own state, then flags readiness for the camera.
const shot = params.get('shot');
if (shot) {
  stageShot(shot, g, { makeBall, banner });
  let painted = 0;
  const paint = () => {
    frame(performance.now());
    if (++painted < 3) requestAnimationFrame(paint); else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let last = performance.now(), acc = 0;
  const loop = (now) => {
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60; }
    frame(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
// Exposed for the automated playthrough test (real keys still drive it).
window.__magma = g;
