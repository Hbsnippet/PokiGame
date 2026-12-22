// All sound is made in code, so there is nothing to download.
let ctx, master, music, noiseBuf, muted = false, held = false, timer = 0, next = 0, step = 0;

// Phones only allow sound after a finger is lifted, not while it is held down, so this
// is called on both press and release until the sound is really running.
export const running = () => !(window.AudioContext || window.webkitAudioContext) || ctx?.state === 'running';
export function unlock() {
  if (ctx) { if (ctx.state !== 'running' && !held) ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ctx = new A();
  const comp = ctx.createDynamicsCompressor();
  comp.connect(ctx.destination);
  master = ctx.createGain();
  master.connect(comp);
  music = ctx.createGain();
  music.gain.value = 0.16;
  music.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  apply();
  next = ctx.currentTime + 0.1;
  timer = setInterval(schedule, 60);
}
const apply = () => master && (master.gain.value = muted || held ? 0 : 0.8);
export const setMuted = (m) => { muted = m; apply(); };
// Silence everything while an ad plays or the tab is hidden.
export function hold(on) {
  held = on;
  apply();
  if (ctx) on ? ctx.suspend() : ctx.resume();
}

function tone(f, t, len, type = 'square', vol = 0.2, to = f, out = master) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len);
}
function noise(t, len, freq, vol, out = master, type = 'lowpass') {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf;
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (type === 'lowpass') f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.15), t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + len);
}

const SCALE = [0, 2, 4, 7, 9];
const note = (i) => 523.25 * Math.pow(2, (SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);
let lastSmash = 0;
export const sfx = {
  smash(tier, combo) {
    const t = ctx.currentTime;
    if (t - lastSmash < 0.03 && tier < 2) return;
    lastSmash = t;
    noise(t, 0.12 + tier * 0.12, 1500 + tier * 500, 0.22 + tier * 0.09);
    if (tier > 0) tone(150 - tier * 12, t, 0.16 + tier * 0.07, 'sine', 0.35 + tier * 0.05, 40);
    tone(note(Math.min(combo, 19)), t, 0.13, 'triangle', 0.13);
  },
  hit() {
    const t = ctx.currentTime;
    tone(190, t, 0.12, 'triangle', 0.4, 60);
    noise(t, 0.09, 900, 0.3);
  },
  grow() { [0, 2, 4, 7].forEach((n, i) => tone(note(n + 1), ctx.currentTime + i * 0.055, 0.16, 'square', 0.09)); },
  pickup() { [3, 5, 8, 10].forEach((n, i) => tone(note(n), ctx.currentTime + i * 0.05, 0.2, 'triangle', 0.22)); },
  caught() { tone(420, ctx.currentTime, 0.4, 'sawtooth', 0.2, 90); },
  dash() { noise(ctx.currentTime, 0.22, 4200, 0.35); tone(260, ctx.currentTime, 0.16, 'triangle', 0.25, 820); },
  blast() { noise(ctx.currentTime, 0.45, 2600, 0.55); tone(110, ctx.currentTime, 0.4, 'sine', 0.6, 30); },
  zap() { tone(1500, ctx.currentTime, 0.1, 'sawtooth', 0.09, 200); },
  throw() { tone(300, ctx.currentTime, 0.25, 'square', 0.1, 700); },
  tick() { tone(980, ctx.currentTime, 0.06, 'square', 0.1); },
  buy() { tone(780, ctx.currentTime, 0.08, 'square', 0.12); tone(1170, ctx.currentTime + 0.07, 0.18, 'square', 0.12); },
  win() { noise(ctx.currentTime, 1.4, 3500, 0.7); tone(90, ctx.currentTime, 1, 'sine', 0.7, 28); [0, 2, 4, 5, 7, 9].forEach((n, i) => tone(note(n), ctx.currentTime + 0.35 + i * 0.11, 0.32, 'square', 0.11)); },
  lose() { [4, 3, 1, 0].forEach((n, i) => tone(note(n) / 2, ctx.currentTime + i * 0.17, 0.26, 'triangle', 0.25)); },
};
for (const k in sfx) { const f = sfx[k]; sfx[k] = (...a) => { if (ctx && !muted && !held && ctx.state === 'running') f(...a); }; }

// A bouncy eight-bar loop.
const BASS = [0, 0, 7, 0, -3, -3, 4, -3, 5, 5, 0, 5, 7, 7, 2, 7];
const LEAD = [4, -1, 5, 7, -1, 5, 4, -1, 2, -1, 4, 5, -1, 4, 2, 0, 4, -1, 5, 7, -1, 9, 7, -1, 5, 4, -1, 2, 4, -1, 2, -1];
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.18) {
    const s = 60 / 132 / 4;
    if (step % 4 === 0) tone(65.4 * Math.pow(2, BASS[(step >> 2) % 16] / 12) * 2, next, 0.2, 'triangle', 0.9, undefined, music);
    if (step % 8 === 4) noise(next, 0.09, 1800, 0.55, music, 'highpass');
    if (step % 4 === 2) noise(next, 0.03, 7000, 0.35, music, 'highpass');
    if (step % 8 === 0) tone(130, next, 0.12, 'sine', 1.2, 45, music);
    if (step % 2 === 0) { const n = LEAD[(step >> 1) % 32]; if (n >= 0) tone(note(n), next, 0.16, 'square', 0.22, undefined, music); }
    next += s;
    step++;
  }
}
