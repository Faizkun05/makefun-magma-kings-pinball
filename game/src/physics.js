// Pinball physics: fixed-substep circle-vs-segment collision with moving
// flippers, pop-bumper kicks, slingshot faces and a capped ball speed so the
// ball always feels heavy and controllable, never random.
import { BALL_R, WALLS, BUMPERS, POSTS, FLIPPERS } from './table.js';

export const GRAVITY = 1500;
const MAX_SPEED = 1650;

export function makeBall(x, y, vx = 0, vy = 0) {
  return { x, y, vx, vy, r: BALL_R, trail: [], ramp: null, rampT: 0, dead: false, spin: 0 };
}

export function makeFlippers() {
  return FLIPPERS.map((f) => ({ ...f, angle: f.rest, omega: 0, pressed: false, flash: 0 }));
}

function collideSegment(ball, x1, y1, x2, y2, rest, kick, events, kind) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((ball.x - x1) * dx + (ball.y - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + dx * t, cy = y1 + dy * t;
  let nx = ball.x - cx, ny = ball.y - cy;
  const d = Math.hypot(nx, ny);
  if (d >= ball.r || d === 0) return;
  nx /= d; ny /= d;
  ball.x = cx + nx * ball.r;
  ball.y = cy + ny * ball.r;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
    // a little tangential grip so the ball rolls along guides instead of skating
    ball.vx *= 0.995; ball.vy *= 0.995;
  }
  if (kick) {
    ball.vx += nx * kick; ball.vy += ny * kick;
    events.push({ type: kind, x: cx, y: cy, nx, ny });
  }
}

function collideCircle(ball, c, rest, kick, events, kind, ref) {
  let nx = ball.x - c.x, ny = ball.y - c.y;
  const d = Math.hypot(nx, ny), min = ball.r + c.r;
  if (d >= min || d === 0) return;
  nx /= d; ny /= d;
  ball.x = c.x + nx * min;
  ball.y = c.y + ny * min;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  if (kick) {
    ball.vx = nx * kick; ball.vy = ny * kick;
    events.push({ type: kind, x: c.x, y: c.y, ref });
  }
}

// One physics step. events collects bumper/sling hits for scoring and sound.
export function stepBall(ball, flippers, dt, events, nudgeX = 0) {
  if (ball.ramp) return; // riding a wireform; main.js advances it along the path
  ball.vy += GRAVITY * dt;
  ball.vx += nudgeX * dt;
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > MAX_SPEED) { ball.vx *= MAX_SPEED / sp; ball.vy *= MAX_SPEED / sp; }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += ball.vx * dt * 0.05;

  for (const w of WALLS) {
    const kick = w[5] === 'slingface' ? 520 : 0;
    collideSegment(ball, w[0], w[1], w[2], w[3], w[4], kick, events, 'sling');
  }
  for (const b of BUMPERS) collideCircle(ball, b, 0.4, 640, events, 'bumper', b);
  for (const p of POSTS) collideCircle(ball, p, 0.55, 0, events, 'post', p);

  // Flippers: a thick rotating segment. The surface velocity at the contact
  // point is what launches the ball, so a late flip cradles and an early
  // flip shoots cross-table, exactly like a real machine.
  for (const f of flippers) {
    const tipX = f.px + Math.cos(f.angle) * f.len;
    const tipY = f.py + Math.sin(f.angle) * f.len;
    const before = { vx: ball.vx, vy: ball.vy };
    collideSegment(ball, f.px, f.py, tipX, tipY, 0.25, 0, events, 'flipper');
    const dx = ball.x - f.px, dy = ball.y - f.py;
    const along = Math.max(0, Math.min(f.len, dx * Math.cos(f.angle) + dy * Math.sin(f.angle)));
    const near = Math.hypot(ball.x - (f.px + Math.cos(f.angle) * along),
      ball.y - (f.py + Math.sin(f.angle) * along)) < ball.r + 6;
    if (near && Math.abs(f.omega) > 2) {
      const surfVx = -Math.sin(f.angle) * f.omega * along;
      const surfVy = Math.cos(f.angle) * f.omega * along;
      ball.vx = before.vx * 0.25 + surfVx * 1.55;
      ball.vy = before.vy * 0.25 + surfVy * 1.55 - 60;
      f.flash = 1;
      events.push({ type: 'flip', side: f.side });
    }
  }
}

export function stepFlippers(flippers, dt) {
  for (const f of flippers) {
    const target = f.pressed ? f.up : f.rest;
    const speed = f.pressed ? 26 : 15; // snap up fast, fall a touch slower
    const diff = target - f.angle;
    const maxStep = speed * dt;
    const step = Math.max(-maxStep, Math.min(maxStep, diff));
    f.omega = dt > 0 ? step / dt : 0;
    f.angle += step;
    if (f.flash > 0) f.flash = Math.max(0, f.flash - dt * 5);
  }
}

// Point on a ramp wireform path (Catmull-Rom through the control points).
export function rampPoint(path, t) {
  const n = path.length - 1;
  const ft = Math.max(0, Math.min(0.9999, t)) * n;
  const i = Math.floor(ft), u = ft - i;
  const p0 = path[Math.max(0, i - 1)], p1 = path[i], p2 = path[i + 1], p3 = path[Math.min(n, i + 2)];
  const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u +
    (-a + 3 * b - 3 * c + d) * u * u * u);
  return { x: cr(p0[0], p1[0], p2[0], p3[0]), y: cr(p0[1], p1[1], p2[1], p3[1]) };
}
