// Tiny synth: stone steps, gem chimes, a low drone that thickens with depth.
// Everything is oscillators — no audio files, works offline.
let ctx = null, master = null, drone = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
export const toggleMute = () => { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; };
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  step: () => tone(90 + Math.random() * 30, 0.07, 'triangle', 0.05),
  gem: (n = 0) => { tone(880 * Math.pow(1.122, n % 8), 0.22, 'sine', 0.16); tone(1760 * Math.pow(1.122, n % 8), 0.3, 'sine', 0.06); },
  key: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.18, null, i * 0.09)),
  gate: () => { tone(196, 1.1, 'sawtooth', 0.08, 392); tone(98, 1.1, 'triangle', 0.16, 196); },
  hurt: () => tone(220, 0.35, 'sawtooth', 0.2, 82),
  warn: () => tone(1175, 0.12, 'square', 0.05),
  depth: () => [392, 523, 659].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, null, i * 0.13)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.7, 'triangle', 0.18, null, i * 0.16)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.16, null, i * 0.2)),
};

export function setDrone(depth) {
  if (!ctx) return;
  if (drone) { try { drone.stop(); } catch { /* already stopped */ } drone = null; }
  if (depth < 0) return;
  const osc = ctx.createOscillator(), gain = ctx.createGain(), lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
  osc.type = 'sine'; osc.frequency.value = 55 - depth * 6;
  gain.gain.value = 0.035 + depth * 0.012;
  lfo.frequency.value = 0.13; lfoGain.gain.value = 0.015;
  lfo.connect(lfoGain); lfoGain.connect(gain.gain);
  osc.connect(gain); gain.connect(master);
  osc.start(); lfo.start();
  drone = { stop: () => { osc.stop(); lfo.stop(); } };
}
