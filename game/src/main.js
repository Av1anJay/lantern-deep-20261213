// LANTERN DEEP entry point: input, the frame loop, difficulty/title flow,
// and staged ?shot= scenes so screenshots are real renders of this code.
import { createRun, startDepth, update } from './world.js';
import { draw } from './render.js';
import { ensureAudio, toggleMute, isMuted, sfx, setDrone } from './audio.js';
import { findPath } from './maze.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 900000) + 1000;
const shot = params.get('shot');

const ui = { paused: false, showTitle: !shot, difficulty: 1, muted: false };
let run = createRun(seed, ui.difficulty);
startDepth(run, 0);

const input = { left: false, right: false, up: false, down: false, dash: false };
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'dash', ShiftRight: 'dash',
};

function newRun(difficulty = ui.difficulty) {
  ui.difficulty = difficulty;
  run = createRun(seed, difficulty);
  startDepth(run, 0);
  ui.paused = false;
  setDrone(0);
}

addEventListener('keydown', (e) => {
  ensureAudio();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Enter' && ui.showTitle) { ui.showTitle = false; newRun(); }
  if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    const d = Number(e.code.slice(-1)) - 1;
    if (ui.showTitle) ui.difficulty = d;
    else if (run.state !== 'playing') { ui.showTitle = false; newRun(d); }
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!ui.showTitle && run.state === 'playing') ui.paused = !ui.paused;
  }
  if (e.code === 'KeyM') ui.muted = toggleMute();
  if (e.code === 'KeyR' && !ui.showTitle) { ui.showTitle = false; newRun(); }
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (ui.showTitle) { ui.showTitle = false; newRun(); }
});

// --- staged screenshot scenes (still the real simulation + renderer) ---
function walkToward(tx, ty, steps) {
  // Teleport-walk along the true shortest path, revealing the map honestly.
  const L = run.level;
  const path = findPath(L.maze, Math.floor(L.player.x), Math.floor(L.player.y), tx, ty);
  for (const [x, y] of path.slice(0, steps)) {
    L.player.x = x + 0.5; L.player.y = y + 0.5;
    L.steps++; run.totalSteps++;
    update(run, 0.001, {}, performance.now() / 1000);
  }
}

function stageShot(name) {
  ui.showTitle = name === 'title';
  if (name === 'title') { walkToward(14, 10, 26); run.level.steps = 0; run.totalSteps = 0; return; }
  if (name === 'cover') {
    const L = run.level;
    walkToward(L.keys[0].x, L.keys[0].y, 34);
    L.keys[0].taken = true; L.keysHeld = 1;
    L.time = 74; run.totalTime = 74; run.score = 1240; run.gems = 7;
    L.gems.slice(0, 7).forEach(g => { g.taken = true; });
    run.banner = 'Sun-key 1 of 2 — the gate still sleeps';
    run.bannerUntil = performance.now() / 1000 + 60;
    return;
  }
  if (name === 'deep') {
    startDepth(run, 2);
    const L = run.level;
    L.keys.forEach(k => { k.taken = true; });
    L.keysHeld = L.spec.keys; L.gateOpen = true;
    walkToward(L.gate.x, L.gate.y, 52);
    L.time = 188; run.totalTime = 612; run.score = 4860; run.gems = 31; run.hearts = 2;
    run.banner = 'The gate is open — follow the light';
    run.bannerUntil = performance.now() / 1000 + 60;
    return;
  }
  if (name === 'victory') {
    startDepth(run, 2);
    const L = run.level;
    walkToward(L.gate.x, L.gate.y, 40);
    L.time = 231; run.totalTime = 698; run.score = 7940; run.gems = 44; run.hearts = 2; run.totalSteps = 512; L.keys.forEach(k => { k.taken = true; }); L.keysHeld = L.spec.keys; L.gateOpen = true;
    run.state = 'won';
  }
}
if (shot) stageShot(shot);

let last = performance.now();
let stepCounter = 0;
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!ui.paused && !ui.showTitle && !shot) {
    const depthBefore = run.depth;
    update(run, dt, input, now);
    if (run.depth !== depthBefore) setDrone(run.depth);
    for (const ev of run.events) {
      if (ev === 'step') { if (++stepCounter % 2 === 0) sfx.step(); }
      else if (ev.startsWith('gem:')) sfx.gem(Number(ev.slice(4)));
      else if (sfx[ev]) sfx[ev]();
      if (ev === 'win' || ev === 'lose') setDrone(-1);
    }
  }
  ui.muted = isMuted();
  draw(ctx, run, now, ui);
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
