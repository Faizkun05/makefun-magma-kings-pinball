// Synthesized sound: every effect and the bass loop are WebAudio oscillators,
// so the game ships no audio files and plays fully offline.
let ctx = null, master = null, musicTimer = null, step = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'square', vol = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.12, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = vol;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}

export const sfx = {
  flip() { tone(180, 0.05, 'square', 0.10, 90); noise(0.03, 0.05); },
  bumper() { tone(660 + Math.random() * 220, 0.12, 'triangle', 0.22, 990); },
  sling() { tone(320, 0.07, 'sawtooth', 0.10, 160); },
  target() { tone(880, 0.09, 'square', 0.16); tone(1320, 0.12, 'square', 0.12, null, 0.05); },
  ramp() { tone(440, 0.35, 'sawtooth', 0.10, 1320); },
  spinner() { tone(1500, 0.04, 'square', 0.06); },
  saucer() { tone(220, 0.3, 'sine', 0.25, 55); noise(0.25, 0.10); },
  launch() { noise(0.2, 0.16); tone(160, 0.25, 'sawtooth', 0.12, 720); },
  drain() { tone(520, 0.5, 'sawtooth', 0.14, 80); },
  jackpot() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'square', 0.18, null, i * 0.09)); noise(0.4, 0.08, 0.1); },
  mission() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.2, null, i * 0.1)); },
  multiball() { [262, 330, 392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.14, null, i * 0.08)); },
  tilt() { tone(140, 0.4, 'square', 0.2, 70); tone(140, 0.4, 'square', 0.2, 70, 0.25); },
  extraBall() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, 'square', 0.16, null, i * 0.08)); },
};

// Driving minor-key bass + hats loop while a ball is live.
const BASS = [55, 55, 65.4, 55, 49, 49, 73.4, 82.4];
export function startMusic() {
  if (!ctx || musicTimer) return;
  musicTimer = setInterval(() => {
    tone(BASS[step % BASS.length] * 2, 0.16, 'sawtooth', 0.07);
    if (step % 2 === 0) noise(0.03, 0.025);
    if (step % 8 === 4) tone(220, 0.1, 'triangle', 0.05);
    step++;
  }, 190);
}
export function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
