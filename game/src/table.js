// Magma Kings table geometry: every wall, bumper, ramp mouth, target and lane
// the physics engine collides with and the renderer paints. Table space is
// 560 x 700; the renderer places it big in the middle of a 1280 x 720 frame.
export const TABLE_W = 560;
export const TABLE_H = 700;
export const BALL_R = 11;

// Static wall segments [x1,y1,x2,y2,restitution,kind]. The outer arch is many
// short segments so the orbit shot rolls smoothly around the volcano rim.
function archSegments() {
  const segs = [];
  const cx = 280, cy = 300, rx = 268, ry = 288;
  let prev = null;
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI + (i / 36) * Math.PI; // left side, over the top, to right
    const p = [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
    if (prev) segs.push([prev[0], prev[1], p[0], p[1], 0.35, 'rim']);
    prev = p;
  }
  return segs;
}

export const WALLS = [
  ...archSegments(),
  // left and right outer walls below the arch
  [12, 300, 12, 560, 0.35, 'wall'],
  [548, 300, 548, 690, 0.35, 'wall'],
  // plunger lane divider (right): ball launches up, orbit carries it left
  [502, 690, 502, 235, 0.3, 'lane'],
  [502, 642, 548, 642, 0.15, 'floor'], // plunger rest: a weak plunge falls back here
  // left orbit / spinner lane divider
  [58, 560, 58, 250, 0.3, 'lane'],
  [58, 250, 86, 190, 0.3, 'lane'],
  // inlane / outlane guides above the flippers
  [12, 545, 96, 668, 0.3, 'guide'],      // left outlane floor slope (steep: never traps)
  [96, 560, 96, 612, 0.3, 'guide'],      // left inlane divider
  [96, 612, 150, 648, 0.3, 'guide'],
  [464, 560, 464, 612, 0.3, 'guide'],    // right inlane divider
  [464, 612, 410, 648, 0.3, 'guide'],
  [502, 545, 464, 668, 0.3, 'guide'],    // right outlane floor slope
  // slingshot triangles
  [118, 512, 118, 586, 0.4, 'sling'],
  [118, 586, 186, 560, 0.4, 'sling'],
  [186, 560, 118, 512, 0.9, 'slingface'],
  [442, 512, 442, 586, 0.4, 'sling'],
  [442, 586, 374, 560, 0.4, 'sling'],
  [374, 560, 442, 512, 0.9, 'slingface'],
  // volcano cone shoulders funnel balls toward the bumper nest
  [86, 190, 150, 250, 0.35, 'rock'],
  [470, 235, 420, 285, 0.35, 'rock'],
  // drop-target bank backboard (right) and standup wall (left)
  [470, 330, 470, 470, 0.3, 'bank'],
  [86, 330, 86, 470, 0.3, 'bank'],
];

export const BUMPERS = [
  { x: 215, y: 185, r: 34, name: 'EMBER', color: '#ff7847' },
  { x: 345, y: 185, r: 34, name: 'ASH', color: '#ffb347' },
  { x: 280, y: 275, r: 38, name: 'MAGMA', color: '#ff4757' },
];

export const POSTS = [
  { x: 96, y: 560, r: 7 }, { x: 464, y: 560, r: 7 },
  { x: 58, y: 250, r: 6 }, { x: 502, y: 210, r: 6 },
  { x: 150, y: 648, r: 6 }, { x: 410, y: 648, r: 6 },
  { x: 140, y: 380, r: 8 }, { x: 420, y: 380, r: 8 },
];

// Drop targets: a bank of three on the right wall, three standups on the left.
export const DROP_TARGETS = [
  { x: 452, y: 360, label: 'E' }, { x: 452, y: 405, label: 'R' }, { x: 452, y: 450, label: 'U' },
];
export const STANDUPS = [
  { x: 104, y: 360, label: 'P' }, { x: 104, y: 405, label: 'T' }, { x: 104, y: 450, label: '!' },
];

// Top rollover lanes spelling L A V A: light all four to raise the multiplier.
export const ROLLOVERS = [
  { x: 150, y: 96, label: 'L' }, { x: 232, y: 66, label: 'A' },
  { x: 328, y: 66, label: 'V' }, { x: 410, y: 96, label: 'A' },
];

// Ramp mouths: enter moving up fast and the ball rides the wireform home.
export const RAMPS = [
  { id: 'left', name: 'LAVA FALLS RAMP', mouth: { x: 128, y: 300 }, exit: { x: 440, y: 585 },
    path: [[128, 300], [110, 190], [190, 105], [330, 80], [455, 150], [470, 330], [452, 520], [440, 585]],
    color: '#ff9f43' },
  { id: 'right', name: 'ASH CLOUD RAMP', mouth: { x: 432, y: 300 }, exit: { x: 120, y: 585 },
    path: [[432, 300], [450, 190], [370, 105], [230, 80], [105, 150], [90, 330], [108, 520], [120, 585]],
    color: '#54d8ff' },
];

export const SAUCER = { x: 280, y: 405, r: 24, name: 'MAGMA CORE' };   // lock / kickout
export const SPINNER = { x: 35, y: 330 };                               // left orbit spinner
export const KICKBACK = { x: 35, y: 600 };                              // left outlane save

export const FLIPPERS = [
  { side: 'left', px: 192, py: 652, len: 80, rest: 0.52, up: -0.55 },
  { side: 'right', px: 368, py: 652, len: 80, rest: Math.PI - 0.52, up: Math.PI + 0.55 },
];

export const MISSIONS = [
  { id: 'eruption', name: '1 · ERUPTION', goal: 'Hit bumpers 12 times', need: 12, points: 250000 },
  { id: 'lavaflow', name: '2 · LAVA FLOW', goal: 'Make 4 ramp shots', need: 4, points: 400000 },
  { id: 'ashstorm', name: '3 · ASH STORM', goal: 'Drop targets + spinner: 15 hits', need: 15, points: 500000 },
  { id: 'magmacore', name: '4 · MAGMA CORE', goal: 'Lock 2 balls in the Core', need: 2, points: 750000 },
  { id: 'final', name: '5 · FINAL ERUPTION', goal: 'Wizard: 6 jackpots in multiball', need: 6, points: 2000000 },
];

export const MODES = [
  { id: 'classic', name: 'CLASSIC', desc: '3 balls · all 5 missions · wizard mode' },
  { id: 'timed', name: '90-SECOND ERUPTION', desc: 'One ball · drains cost 5 seconds' },
  { id: 'challenge', name: 'KING CHALLENGE', desc: 'Reach 3,000,000 before ball 3 drains' },
];

export const SCORE_TABLE = {
  bumper: 5000, sling: 1000, rollover: 10000, drop: 25000, standup: 15000,
  spinner: 2500, ramp: 50000, orbit: 40000, saucer: 30000, skillshot: 100000,
  jackpot: 250000, superJackpot: 1000000, combo: 20000,
};
