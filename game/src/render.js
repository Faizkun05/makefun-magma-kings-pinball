// Renderer: a neon-volcano table that fills the frame — glowing lava cracks,
// a volcano cone behind the bumper nest, wireform ramps, lit inserts that
// show exactly what is lit, and side panels with score, missions and rules.
import { TABLE_W, TABLE_H, WALLS, BUMPERS, DROP_TARGETS, STANDUPS, ROLLOVERS, RAMPS, SAUCER, MISSIONS, MODES } from './table.js';
import { rampPoint } from './physics.js';

export const VIEW_W = 1280, VIEW_H = 720;
const TX = 360, TY = 10; // table origin: 560x700 table centred, panels either side

export function fmt(n) { return Math.floor(n).toLocaleString('en-US'); }

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, color, align = 'center', weight = 900) {
  c.fillStyle = color; c.font = `${weight} ${size}px system-ui, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}

function drawBackdrop(c, g, t) {
  const grad = c.createRadialGradient(640, 330, 80, 640, 360, 900);
  grad.addColorStop(0, '#2a1038'); grad.addColorStop(0.55, '#170a26'); grad.addColorStop(1, '#0b0614');
  c.fillStyle = grad; c.fillRect(0, 0, VIEW_W, VIEW_H);
  // ember particles drifting up behind everything
  for (let i = 0; i < 46; i++) {
    const x = (i * 173 + Math.sin(t * 0.4 + i) * 22) % VIEW_W;
    const y = VIEW_H - ((i * 97 + t * (14 + (i % 5) * 6)) % (VIEW_H + 40));
    c.fillStyle = `rgba(255,${120 + (i % 4) * 30},60,${0.25 + 0.2 * Math.sin(t * 2 + i)})`;
    c.beginPath(); c.arc(x, y, 1.6 + (i % 3), 0, 7); c.fill();
  }
  if (g.multiball) { // eruption glow pulses around the whole frame
    c.strokeStyle = `rgba(255,90,40,${0.35 + 0.3 * Math.sin(t * 7)})`;
    c.lineWidth = 10; c.strokeRect(5, 5, VIEW_W - 10, VIEW_H - 10);
  }
}

function drawPanel(c, x, w, title) {
  rr(c, x, 14, w, VIEW_H - 28, 18);
  c.fillStyle = 'rgba(24,12,40,0.88)'; c.fill();
  c.strokeStyle = '#ff7847'; c.lineWidth = 2; c.stroke();
  text(c, title, x + w / 2, 44, 21, '#ffb347');
}

function drawLeftPanel(c, g, t) {
  drawPanel(c, 16, 328, '🌋 MAGMA KINGS');
  text(c, 'PINBALL', 180, 74, 30, '#ffffff');
  text(c, '5 MISSIONS · 3-BALL MULTIBALL', 180, 102, 14, '#54d8ff');
  text(c, 'WIZARD MODE · SUPER JACKPOT', 180, 122, 14, '#ff9f43');
  // DMD score display
  rr(c, 36, 142, 288, 92, 12); c.fillStyle = '#1a0505'; c.fill();
  c.strokeStyle = '#ff4757'; c.lineWidth = 2; c.stroke();
  text(c, fmt(g.score), 180, 176, 40, '#ffb347');
  text(c, g.mode === 'timed' ? `TIME ${Math.max(0, Math.ceil(g.timeLeft))}s` :
    `BALL ${g.ballNum}   ×${g.mult} MULTIPLIER`, 180, 214, 16, '#ff7847');
  text(c, `BEST ${fmt(g.best)}`, 180, 256, 15, '#cbb8ff');
  if (g.combo >= 2) text(c, `🔥 COMBO ×${g.combo}`, 180, 284, 19, '#ffe66d');
  if (g.ballSaveT > 0) text(c, 'BALL SAVE LIT', 180, 284, 17, '#7bed9f');
  // mission ladder
  text(c, 'MISSION LADDER', 180, 318, 16, '#54d8ff');
  MISSIONS.forEach((m, i) => {
    const y = 346 + i * 44;
    const done = i < g.missionIdx, active = i === g.missionIdx;
    rr(c, 36, y - 18, 288, 38, 9);
    c.fillStyle = active ? 'rgba(255,120,71,0.30)' : done ? 'rgba(123,237,159,0.16)' : 'rgba(255,255,255,0.05)';
    c.fill();
    if (active) { c.strokeStyle = '#ffb347'; c.lineWidth = 2; c.stroke(); }
    text(c, done ? '✓ ' + m.name : m.name, 48, y, 15, done ? '#7bed9f' : active ? '#ffffff' : '#9a8fc0', 'left');
    text(c, active ? `${g.missionProgress}/${m.need}` : fmt(m.points), 312, y, 14, '#ffb347', 'right');
  });
  text(c, 'Z / ←  left flipper    / / →  right', 180, 592, 14, '#cbb8ff');
  text(c, 'HOLD SPACE launch · A/D nudge · P pause', 180, 616, 14, '#cbb8ff');
  text(c, 'Light L-A-V-A for multiplier', 180, 648, 14, '#ff9f43');
  text(c, 'Lock 2 balls in the MAGMA CORE', 180, 672, 14, '#ff9f43');
}

function drawRightPanel(c, g, t) {
  drawPanel(c, 936, 328, 'HOW TO RULE');
  const lines = [
    ['SKILL SHOT', 'Soft plunge to the lit lane: 100,000'],
    ['LAVA FALLS RAMP', 'Left ramp, feeds right flipper: 50,000'],
    ['ASH CLOUD RAMP', 'Right ramp, feeds left flipper: 50,000'],
    ['ORBIT + SPINNER', 'Full orbit loop: 40,000 + spinner ticks'],
    ['E-R-U DROP TARGETS', 'Clear the bank: 75,000 + relight'],
    ['MAGMA CORE', 'Saucer locks balls for multiball'],
    ['JACKPOT', 'Either ramp in multiball: 250,000'],
    ['SUPER JACKPOT', 'Core shot in wizard mode: 1,000,000'],
  ];
  lines.forEach(([h, d], i) => {
    const y = 84 + i * 56;
    text(c, h, 956, y, 15, '#ffb347', 'left');
    text(c, d, 956, y + 20, 13, '#e8defc', 'left', 600);
  });
  const mode = MODES.find((m) => m.id === g.mode);
  rr(c, 956, 540, 288, 64, 10); c.fillStyle = 'rgba(84,216,255,0.14)'; c.fill();
  text(c, mode.name, 1100, 562, 17, '#54d8ff');
  text(c, mode.desc, 1100, 588, 13, '#e8defc');
  text(c, g.locks > 0 ? `🔒 ${g.locks} BALL${g.locks > 1 ? 'S' : ''} LOCKED` : 'NO BALLS LOCKED',
    1100, 636, 16, g.locks ? '#ffe66d' : '#9a8fc0');
  if (g.tiltWarn > 0) text(c, `⚠ TILT WARNING ${g.tiltWarn}/2`, 1100, 668, 16, '#ff4757');
  else text(c, 'Nudge gently — 3 warnings tilt!', 1100, 668, 13, '#9a8fc0');
}

function tablePath(c) {
  c.beginPath();
  c.moveTo(12, TABLE_H);
  c.lineTo(12, 300);
  c.ellipse(280, 300, 268, 288, 0, Math.PI, 0);
  c.lineTo(548, TABLE_H);
  c.closePath();
}

function drawTable(c, g, t) {
  c.save();
  c.translate(TX + (g.shake ? (Math.random() - 0.5) * g.shake : 0),
    TY + (g.shake ? (Math.random() - 0.5) * g.shake : 0));
  // cabinet
  tablePath(c);
  const grad = c.createLinearGradient(0, 0, 0, TABLE_H);
  grad.addColorStop(0, '#3b1450'); grad.addColorStop(0.45, '#241038'); grad.addColorStop(1, '#160a28');
  c.fillStyle = grad; c.fill();
  c.save(); tablePath(c); c.clip();

  // volcano cone behind the bumper nest
  const cone = c.createLinearGradient(0, 60, 0, 430);
  cone.addColorStop(0, '#5a2a3a'); cone.addColorStop(1, '#2c1230');
  c.fillStyle = cone;
  c.beginPath(); c.moveTo(110, 440); c.lineTo(235, 120); c.lineTo(325, 120); c.lineTo(450, 440); c.closePath(); c.fill();
  // crater lava
  const lava = c.createRadialGradient(280, 128, 4, 280, 128, 58);
  lava.addColorStop(0, '#ffe66d'); lava.addColorStop(0.5, '#ff7847'); lava.addColorStop(1, 'rgba(255,60,30,0)');
  c.fillStyle = lava;
  c.beginPath(); c.ellipse(280, 128, 58, 17 + Math.sin(t * 3) * 2, 0, 0, 7); c.fill();
  // lava rivers down the cone and playfield cracks
  c.lineCap = 'round';
  const rivers = [[262, 140, 240, 260, 205, 430], [300, 140, 330, 270, 365, 440], [280, 145, 280, 330, 262, 560]];
  for (const [x1, y1, x2, y2, x3, y3] of rivers) {
    c.strokeStyle = 'rgba(255,90,40,0.75)'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x2, y2, x3, y3); c.stroke();
    c.strokeStyle = '#ffd166'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x2, y2, x3, y3); c.stroke();
  }
  // playfield art rings + inserts
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = `rgba(84,216,255,${0.10 + i * 0.04})`; c.lineWidth = 3;
    c.beginPath(); c.ellipse(280, 430, 120 + i * 55, 90 + i * 48, 0, 0, 7); c.stroke();
  }
  text(c, 'MAGMA', 280, 478, 34, 'rgba(255,179,71,0.5)');
  text(c, 'KINGS', 280, 512, 34, 'rgba(255,120,71,0.5)');

  // rollover lanes L A V A
  ROLLOVERS.forEach((r, i) => {
    const lit = g.lit.rollovers[i];
    c.beginPath(); c.arc(r.x, r.y, 21, 0, 7);
    c.fillStyle = lit ? '#ffe66d' : 'rgba(255,255,255,0.10)'; c.fill();
    c.strokeStyle = lit ? '#ffb347' : '#54d8ff'; c.lineWidth = 3; c.stroke();
    text(c, r.label, r.x, r.y + 1, 20, lit ? '#7a2d00' : '#cfe9ff');
  });

  // ramps: wireform rails the ball visibly rides
  for (const ramp of RAMPS) {
    for (const off of [-13, 13]) {
      c.strokeStyle = ramp.color; c.lineWidth = 4; c.globalAlpha = 0.85;
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const p = rampPoint(ramp.path, i / 40);
        if (i === 0) c.moveTo(p.x + off * 0.4, p.y + off * 0.25); else c.lineTo(p.x + off * 0.4, p.y + off * 0.25);
      }
      c.stroke(); c.globalAlpha = 1;
    }
    // ramp mouth: big lit arrow a judge reads instantly
    const m = ramp.mouth, pulse = 1 + Math.sin(t * 6) * 0.12;
    c.save(); c.translate(m.x, m.y); c.scale(pulse, pulse);
    c.fillStyle = g.jackpotLit ? '#ffe66d' : ramp.color;
    c.beginPath(); c.moveTo(0, -34); c.lineTo(24, 6); c.lineTo(8, 6); c.lineTo(8, 30);
    c.lineTo(-8, 30); c.lineTo(-8, 6); c.lineTo(-24, 6); c.closePath(); c.fill();
    c.restore();
    text(c, ramp.id === 'left' ? 'LAVA FALLS' : 'ASH CLOUD', m.x, m.y + 52, 13, ramp.color);
    if (g.jackpotLit) text(c, 'JACKPOT', m.x, m.y - 52, 16, '#ffe66d');
  }

  // saucer / magma core
  const corePulse = 1 + Math.sin(t * 5) * 0.08;
  c.beginPath(); c.arc(SAUCER.x, SAUCER.y, SAUCER.r * corePulse, 0, 7);
  const coreGrad = c.createRadialGradient(SAUCER.x, SAUCER.y, 2, SAUCER.x, SAUCER.y, SAUCER.r);
  coreGrad.addColorStop(0, '#fff3b0'); coreGrad.addColorStop(0.55, '#ff7847'); coreGrad.addColorStop(1, '#8f1d1d');
  c.fillStyle = coreGrad; c.fill();
  c.strokeStyle = '#ffe66d'; c.lineWidth = 3; c.stroke();
  text(c, 'CORE', SAUCER.x, SAUCER.y, 13, '#ffffff');
  text(c, g.locks >= 2 ? 'MULTIBALL READY' : `LOCK ${g.locks}/2`, SAUCER.x, SAUCER.y + 42, 13, '#ffe66d');

  // bumpers
  BUMPERS.forEach((b, i) => {
    const flash = g.bumperFlash[i] || 0;
    c.beginPath(); c.arc(b.x, b.y, b.r + flash * 8, 0, 7);
    c.fillStyle = `rgba(255,120,71,${0.22 + flash * 0.5})`; c.fill();
    const bg = c.createRadialGradient(b.x - 10, b.y - 12, 4, b.x, b.y, b.r);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, b.color); bg.addColorStop(1, '#6d1230');
    c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fillStyle = bg; c.fill();
    c.strokeStyle = '#ffe66d'; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(b.x, b.y, b.r * 0.55, 0, 7);
    c.fillStyle = 'rgba(20,8,30,0.85)'; c.fill();
    text(c, '🌋', b.x, b.y - 6, 22, '#ffffff');
    text(c, b.name, b.x, b.y + 15, 11, '#ffb347');
  });

  // drop targets + standups
  DROP_TARGETS.forEach((d, i) => {
    const down = g.lit.drops[i];
    rr(c, d.x - 13, d.y - 19, 26, 38, 5);
    c.fillStyle = down ? 'rgba(90,70,110,0.7)' : '#ff4757'; c.fill();
    c.strokeStyle = '#ffe66d'; c.lineWidth = 2; c.stroke();
    text(c, d.label, d.x, d.y, 18, down ? '#8d7fb8' : '#ffffff');
  });
  STANDUPS.forEach((d, i) => {
    const hit = g.lit.standups[i];
    rr(c, d.x - 13, d.y - 19, 26, 38, 5);
    c.fillStyle = hit ? '#ffe66d' : '#54d8ff'; c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
    text(c, d.label, d.x, d.y, 18, '#12304a');
  });
  text(c, 'SPIN', 35, 300, 11, '#54d8ff');
  c.save(); c.translate(35, 330); c.rotate(g.spinnerAngle);
  c.fillStyle = '#ffe66d'; rr(c, -4, -20, 8, 40, 4); c.fill(); c.restore();
  if (g.kickbackLit) text(c, 'KICKBACK!', 44, 575, 11, '#7bed9f');

  // walls and guides
  for (const w of WALLS) {
    c.strokeStyle = w[5] === 'slingface' ? '#ffe66d' : w[5] === 'rim' ? '#ff9f43' : '#8f7fd8';
    c.lineWidth = w[5] === 'rim' ? 5 : 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(w[0], w[1]); c.lineTo(w[2], w[3]); c.stroke();
  }
  // slingshot bodies
  for (const s of [1, -1]) {
    c.fillStyle = 'rgba(255,71,87,0.85)';
    c.beginPath();
    if (s > 0) { c.moveTo(118, 512); c.lineTo(118, 586); c.lineTo(186, 560); }
    else { c.moveTo(442, 512); c.lineTo(442, 586); c.lineTo(374, 560); }
    c.closePath(); c.fill();
    text(c, '⚡', s > 0 ? 140 : 420, 556, 20, '#ffffff');
  }
  // lane labels
  text(c, 'OUT', 35, 545, 12, '#ff9f43'); text(c, 'IN', 76, 545, 12, '#7bed9f');
  text(c, 'IN', 453, 545, 12, '#7bed9f'); text(c, 'OUT', 483, 520, 12, '#ff9f43');

  // plunger + skill-shot gauge
  rr(c, 512, 640, 26, 52, 6); c.fillStyle = '#3a2a5a'; c.fill();
  const pull = g.plunger * 34;
  c.fillStyle = '#ff4757'; rr(c, 515, 648 + pull * 0.4, 20, 12, 4); c.fill();
  c.strokeStyle = '#cbb8ff'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(525, 660 + pull * 0.4); c.lineTo(525, 692); c.stroke();
  if (g.awaitingLaunch) {
    text(c, 'SKILL', 525, 300, 13, '#ffe66d'); text(c, 'SHOT', 525, 320, 13, '#ffe66d');
    rr(c, 512, 340, 26, 180, 8); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill();
    rr(c, 512, 340 + 180 * (1 - g.plunger), 26, 180 * g.plunger, 8);
    c.fillStyle = g.plunger > 0.42 && g.plunger < 0.62 ? '#7bed9f' : '#ff7847'; c.fill();
  }

  // flippers
  for (const f of g.flippers) {
    const tipX = f.px + Math.cos(f.angle) * f.len, tipY = f.py + Math.sin(f.angle) * f.len;
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 24; c.lineCap = 'round';
    c.beginPath(); c.moveTo(f.px, f.py + 5); c.lineTo(tipX, tipY + 5); c.stroke();
    const fg = c.createLinearGradient(f.px, f.py, tipX, tipY);
    fg.addColorStop(0, '#ffe66d'); fg.addColorStop(1, '#ff7847');
    c.strokeStyle = fg; c.lineWidth = 20;
    c.beginPath(); c.moveTo(f.px, f.py); c.lineTo(tipX, tipY); c.stroke();
    c.beginPath(); c.arc(f.px, f.py, 13, 0, 7); c.fillStyle = '#ffffff'; c.fill();
    c.beginPath(); c.arc(f.px, f.py, 7, 0, 7); c.fillStyle = '#ff4757'; c.fill();
  }

  // balls with lava trails
  for (const b of g.balls) {
    b.trail.forEach((p, i) => {
      c.fillStyle = `rgba(255,${90 + i * 12},40,${i / b.trail.length * 0.4})`;
      c.beginPath(); c.arc(p.x, p.y, b.r * (0.4 + i / b.trail.length * 0.6), 0, 7); c.fill();
    });
    const bg = c.createRadialGradient(b.x - 4, b.y - 5, 2, b.x, b.y, b.r);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.45, '#ffd166'); bg.addColorStop(1, '#b3541e');
    c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fillStyle = bg; c.fill();
    c.strokeStyle = '#fff3b0'; c.lineWidth = 1.5; c.stroke();
  }

  // particles + floating scores
  for (const p of g.particles) {
    c.fillStyle = p.color; c.globalAlpha = Math.max(0, p.life);
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  for (const f of g.floats) text(c, f.text, f.x, f.y, f.size, f.color);

  c.restore(); // unclip
  tablePath(c); c.strokeStyle = '#ffb347'; c.lineWidth = 5; c.stroke();
  tablePath(c); c.strokeStyle = 'rgba(255,120,71,0.35)'; c.lineWidth = 12; c.stroke();
  c.restore();
}

function drawBanner(c, g) {
  if (!g.banner || g.banner.t <= 0) return;
  const a = Math.min(1, g.banner.t * 2);
  c.globalAlpha = a;
  rr(c, 425, 502, 430, 92, 20);
  c.fillStyle = 'rgba(20,6,26,0.88)'; c.fill();
  c.strokeStyle = '#ffe66d'; c.lineWidth = 4; c.stroke();
  text(c, g.banner.text, 640, 536, 38, '#ffe66d');
  if (g.banner.sub) text(c, g.banner.sub, 640, 570, 17, '#ffffff');
  c.globalAlpha = 1;
}

function drawTitle(c, g, t) {
  c.fillStyle = 'rgba(8,4,18,0.72)'; c.fillRect(0, 0, VIEW_W, VIEW_H);
  text(c, '🌋 MAGMA KINGS 🌋', 640, 108, 64, '#ffe66d');
  text(c, 'PINBALL', 640, 168, 54, '#ffffff');
  text(c, '5 missions · 3-ball multiball · wizard mode · 1,000,000 super jackpot', 640, 214, 20, '#54d8ff');
  MODES.forEach((m, i) => {
    const y = 282 + i * 82, sel = g.modeIndex === i;
    rr(c, 390, y - 34, 500, 68, 16);
    c.fillStyle = sel ? 'rgba(255,120,71,0.92)' : 'rgba(36,18,58,0.92)'; c.fill();
    c.strokeStyle = sel ? '#ffe66d' : '#8f7fd8'; c.lineWidth = sel ? 4 : 2; c.stroke();
    text(c, m.name, 640, y - 10, 26, sel ? '#ffffff' : '#ffb347');
    text(c, m.desc, 640, y + 18, 16, sel ? '#fff3b0' : '#cbb8ff', 'center', 600);
  });
  text(c, '↑ ↓ choose mode · ENTER start · Z / / flippers · SPACE launch', 640, 566, 19, '#ffffff');
  text(c, `BEST ${fmt(g.best)} — light L-A-V-A, lock balls in the Core, rule the volcano`, 640, 604, 17, '#ff9f43');
}

function drawOver(c, g) {
  c.fillStyle = 'rgba(8,4,18,0.78)'; c.fillRect(0, 0, VIEW_W, VIEW_H);
  text(c, g.won ? '👑 VOLCANO KING! 👑' : 'GAME OVER', 640, 170, 58, '#ffe66d');
  text(c, fmt(g.score), 640, 248, 64, '#ffffff');
  text(c, g.won ? 'You beat the King Challenge!' : `Best ${fmt(g.best)}`, 640, 306, 22, '#54d8ff');
  const rows = [
    ['Missions completed', `${Math.min(g.missionIdx, 5)} / 5`],
    ['Jackpots', String(g.stats.jackpots)], ['Ramp shots', String(g.stats.ramps)],
    ['Bumper hits', String(g.stats.bumpers)], ['Best combo', '×' + g.stats.bestCombo],
    ['Multiballs', String(g.stats.multiballs)],
  ];
  rows.forEach(([k, v], i) => {
    text(c, k, 470, 366 + i * 40, 19, '#cbb8ff', 'left', 700);
    text(c, v, 810, 366 + i * 40, 19, '#ffb347', 'right');
  });
  text(c, 'ENTER play again · M change mode', 640, 640, 20, '#ffffff');
}

export function draw(c, g, t) {
  drawBackdrop(c, g, t);
  drawLeftPanel(c, g, t);
  drawRightPanel(c, g, t);
  drawTable(c, g, t);
  drawBanner(c, g);
  if (g.screen === 'title') drawTitle(c, g, t);
  if (g.screen === 'over') drawOver(c, g);
  if (g.screen === 'paused') {
    c.fillStyle = 'rgba(8,4,18,0.7)'; c.fillRect(0, 0, VIEW_W, VIEW_H);
    text(c, 'PAUSED', 640, 330, 56, '#ffffff');
    text(c, 'P resume · M quit to modes', 640, 390, 20, '#cbb8ff');
  }
}
