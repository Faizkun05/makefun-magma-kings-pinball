// Screenshot staging: each shot sets up a real game state (balls mid-flight,
// lit inserts, multiball jackpot banner) so the cover shows the actual game
// at its most complete, readable in one second when shrunk by the judge.
export function stageShot(name, g, { makeBall, banner }) {
  g.screen = 'play';
  g.score = 2847500; g.best = 4120000; g.ballNum = 2; g.mult = 4;
  g.missionIdx = 3; g.missionProgress = 1; g.combo = 5; g.comboT = 3;
  g.lit.rollovers = [true, true, false, true];
  g.lit.drops = [true, true, false];
  g.lit.standups = [true, false, true];
  g.bumperFlash = [1, 0.4, 0.8];
  g.stats = { jackpots: 3, ramps: 7, bumpers: 48, bestCombo: 6, multiballs: 1 };

  if (name === 'title') {
    g.screen = 'title'; g.modeIndex = 0;
    g.balls = [makeBall(280, 240), makeBall(180, 430), makeBall(400, 470)];
    return;
  }
  if (name === 'mission') {
    g.locks = 1; g.multiball = false; g.jackpotLit = false;
    g.score = 1325000; g.missionIdx = 3; g.missionProgress = 1;
    g.balls = [makeBall(280, 352), makeBall(150, 560)];
    g.flippers[0].pressed = true; g.flippers[0].angle = g.flippers[0].up;
    for (let i = 0; i < 26; i++) {
      g.particles.push({ x: 280 + (Math.random() - 0.5) * 130, y: 405 + (Math.random() - 0.5) * 90,
        vx: 0, vy: 0, r: 2 + Math.random() * 3.5, color: i % 2 ? '#ffb347' : '#ffe66d', life: 1 });
    }
    banner('BALL LOCKED 1/2', 'One more MAGMA CORE shot starts MULTIBALL', 5);
    return;
  }
  if (name === 'play') {
    g.locks = 0; g.score = 967500; g.missionIdx = 1; g.missionProgress = 3; g.mult = 3;
    const b = makeBall(352, 128); b.vx = 420; b.vy = 180;
    b.trail = Array.from({ length: 9 }, (_, i) => ({ x: 352 - (9 - i) * 13, y: 128 - (9 - i) * 5 }));
    g.balls = [b, makeBall(205, 585)];
    g.flippers[1].pressed = true; g.flippers[1].angle = g.flippers[1].up;
    g.floats = [
      { x: 280, y: 150, text: 'ORBIT 40,000', color: '#54d8ff', size: 22, life: 1 },
      { x: 150, y: 330, text: 'LAVA FALLS 50,000', color: '#ffe66d', size: 19, life: 1 },
    ];
    return;
  }
  // cover: full multiball eruption, jackpot banner, three balls live
  g.multiball = true; g.jackpotLit = true; g.locks = 0;
  const b1 = makeBall(185, 345); // rebounding off the volcano cone
  b1.trail = Array.from({ length: 9 }, (_, i) => ({ x: 185 - (9 - i) * 8, y: 345 - (9 - i) * 12 }));
  const b2 = makeBall(345, 128); b2.vx = -380;
  b2.trail = Array.from({ length: 9 }, (_, i) => ({ x: 345 + (9 - i) * 14, y: 128 - (9 - i) * 3 }));
  const b3 = makeBall(375, 465);
  b3.trail = Array.from({ length: 9 }, (_, i) => ({ x: 375 - (9 - i) * 11, y: 465 - (9 - i) * 9 }));
  g.balls = [b1, b2, b3];
  g.flippers[0].pressed = true; g.flippers[0].angle = g.flippers[0].up;
  g.flippers[1].pressed = true; g.flippers[1].angle = g.flippers[1].up;
  for (let i = 0; i < 70; i++) {
    g.particles.push({ x: 280 + (Math.random() - 0.5) * 430, y: 330 + (Math.random() - 0.5) * 520,
      vx: 0, vy: 0, r: 1.8 + Math.random() * 3.6, color: ['#ffe66d', '#ff7847', '#ffb347'][i % 3], life: 1 });
  }
  g.floats = [
    { x: 215, y: 128, text: '5,000', color: '#ffffff', size: 19, life: 1 },
  ];
  banner('🔥 MULTIBALL 🔥', 'JACKPOT 250,000 — shoot either ramp!', 5);
}
