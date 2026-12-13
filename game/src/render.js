// Rendering: torch-lit stone, a lantern glow that breathes, an explored
// map that fills in as you walk, and HUD that always shows the run's
// time, steps, keys and score.
import { W, H, TILE, VIEW, PANEL, DEPTHS, PAR_SECONDS } from './config.js';
import { isWall } from './maze.js';
import { fmtTime } from './world.js';
import { hash2 } from './random.js';

const SERIF = 'Georgia, "Times New Roman", serif';

function text(ctx, s, x, y, size, color, align = 'left', weight = 'normal', spacing = 0) {
  ctx.font = `${weight} ${size}px ${SERIF}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing) {
    // manual letter-spacing for display type
    const widths = [...s].map(ch => ctx.measureText(ch).width + spacing);
    const total = widths.reduce((a, b) => a + b, 0) - spacing;
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    ctx.textAlign = 'left';
    [...s].forEach((ch, i) => { ctx.fillText(ch, cx, y); cx += widths[i]; });
  } else ctx.fillText(s, x, y);
}

function panel(ctx, x, y, w, h, hue) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, `hsl(${hue} 32% 13%)`);
  g.addColorStop(1, `hsl(${hue} 38% 8%)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = `hsl(${hue} 45% 34%)`; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,140,.25)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 10); ctx.stroke();
}

function drawKeyIcon(ctx, x, y, s, lit) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = lit ? '#ffcf5e' : 'rgba(200,190,170,.35)';
  ctx.fillStyle = lit ? '#ffcf5e' : 'rgba(200,190,170,.35)';
  ctx.lineWidth = 0.16;
  ctx.beginPath(); ctx.arc(-0.32, 0, 0.3, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.05, 0); ctx.lineTo(0.62, 0); ctx.stroke();
  ctx.fillRect(0.38, 0, 0.13, 0.3); ctx.fillRect(0.58, 0, 0.13, 0.42);
  ctx.restore();
}

function drawHeart(ctx, x, y, s, lit) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = lit ? '#ff5d73' : 'rgba(190,170,170,.22)';
  ctx.beginPath();
  ctx.moveTo(0, 0.55);
  ctx.bezierCurveTo(-0.95, -0.05, -0.55, -0.85, 0, -0.32);
  ctx.bezierCurveTo(0.55, -0.85, 0.95, -0.05, 0, 0.55);
  ctx.fill(); ctx.restore();
}

function drawGem(ctx, x, y, s, hue, t) {
  const bob = Math.sin(t * 3 + x * 1.7 + y) * 2;
  ctx.save(); ctx.translate(x, y + bob);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.9);
  glow.addColorStop(0, `hsla(${hue} 95% 70% / .5)`); glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, s * 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${hue} 90% 62%)`;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, -s * 0.15); ctx.lineTo(0, s); ctx.lineTo(-s * 0.72, -s * 0.15);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `hsl(${hue} 95% 82%)`;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, -s * 0.15); ctx.lineTo(-s * 0.72, -s * 0.15);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, x, y, p, t, hurt) {
  const bob = p.moving ? Math.abs(Math.sin(t * 11)) * 2.4 : Math.sin(t * 2.2) * 0.8;
  ctx.save(); ctx.translate(x, y - bob);
  if (hurt && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  // cloak
  const cloak = ctx.createLinearGradient(0, -16, 0, 16);
  cloak.addColorStop(0, '#3f6fb5'); cloak.addColorStop(1, '#1d3560');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.bezierCurveTo(11, -12, 13, 4, 10, 15);
  ctx.lineTo(-10, 15);
  ctx.bezierCurveTo(-13, 4, -11, -12, 0, -15);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-10, 15); ctx.lineTo(10, 15); ctx.stroke();
  // hood + face
  ctx.fillStyle = '#2c4f86';
  ctx.beginPath(); ctx.arc(0, -11, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(p.dirX * 2, -10, 5.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22304a';
  ctx.beginPath(); ctx.arc(p.dirX * 2 - 2, -10.5, 0.9, 0, Math.PI * 2); ctx.arc(p.dirX * 2 + 2.2, -10.5, 0.9, 0, Math.PI * 2); ctx.fill();
  // lantern arm
  const lx = 13 + p.dirX * 3, ly = 2 + Math.sin(t * 3.1) * 1.2;
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(lx, ly - 6); ctx.stroke();
  ctx.fillStyle = '#3a2c18'; ctx.fillRect(lx - 4.5, ly - 6, 9, 12);
  const flame = ctx.createRadialGradient(lx, ly, 0, lx, ly, 7);
  flame.addColorStop(0, '#fff6d8'); flame.addColorStop(0.55, '#ffbe55'); flame.addColorStop(1, 'rgba(255,140,40,.15)');
  ctx.fillStyle = flame; ctx.beginPath(); ctx.arc(lx, ly, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSentinel(ctx, x, y, s, t) {
  const hover = Math.sin(t * 2.6 + s.phase) * 2.6;
  ctx.save(); ctx.translate(x, y + hover);
  const body = ctx.createLinearGradient(0, -17, 0, 17);
  body.addColorStop(0, s.alert ? '#5a2438' : '#33284d');
  body.addColorStop(1, 'rgba(18,14,34,.15)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.bezierCurveTo(12, -14, 14, 2, 11, 16);
  ctx.lineTo(6, 11); ctx.lineTo(2, 17); ctx.lineTo(-3, 11); ctx.lineTo(-7, 16); ctx.lineTo(-11, 10);
  ctx.bezierCurveTo(-14, 0, -12, -14, 0, -17);
  ctx.fill();
  // hood void + eyes
  ctx.fillStyle = '#0a0817';
  ctx.beginPath(); ctx.ellipse(0, -10, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
  const eye = s.alert ? '#ff5468' : '#b79cff';
  ctx.fillStyle = eye;
  ctx.shadowColor = eye; ctx.shadowBlur = s.alert ? 12 : 6;
  ctx.beginPath(); ctx.arc(-2.8, -10, 1.5, 0, Math.PI * 2); ctx.arc(2.8, -10, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  if (s.alert) text(ctx, '!', 0, -27, 19, '#ff7b8a', 'center', 'bold');
  ctx.restore();
}

export function draw(ctx, run, now, ui) {
  const L = run.level, spec = L.spec, hue = spec.hue;
  const bg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 900);
  bg.addColorStop(0, `hsl(${hue} 40% 11%)`); bg.addColorStop(1, '#05070e');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  drawHeader(ctx, run, now, ui);
  drawMaze(ctx, run, now);
  drawPanel(ctx, run, now);

  if (now < run.bannerUntil && run.state === 'playing' && !ui.showTitle) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (run.bannerUntil - now) / 0.5);
    text(ctx, run.banner, VIEW.x + VIEW.w / 2, VIEW.y + 44, 30, '#ffe9bb', 'center', 'bold', 1);
    ctx.restore();
  }
  if (ui.paused) overlay(ctx, 'PAUSED', ['The lantern waits with you.', 'P or Esc to resume · M mute · R restart run']);
  if (run.state === 'won') drawEnd(ctx, run, true);
  if (run.state === 'lost') drawEnd(ctx, run, false);
  if (ui.showTitle) drawTitle(ctx, run, now, ui);
}

function drawHeader(ctx, run, now, ui) {
  const L = run.level;
  text(ctx, 'LANTERN DEEP', 26, 34, 30, '#ffe9bb', 'left', 'bold', 3);
  text(ctx, L.spec.name, 28, 64, 16, 'rgba(230,222,205,.75)');
  const stats = [
    ['TIME', fmtTime(L.time)], ['STEPS', String(L.steps)],
    ['SCORE', run.score.toLocaleString('en-US')], ['GEMS', String(run.gems)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 470 + i * 128;
    text(ctx, label, x, 26, 12, 'rgba(255,217,138,.65)', 'center', 'bold', 2);
    text(ctx, value, x, 54, 27, '#f4ecd9', 'center', 'bold');
  });
  for (let i = 0; i < run.diff.hearts; i++) drawHeart(ctx, 1012 + i * 34, 34, 15, i < run.hearts);
  for (let i = 0; i < L.spec.keys; i++) drawKeyIcon(ctx, 1016 + i * 40, 66, 15, i < L.keysHeld);
  text(ctx, ui.muted ? 'muted (M)' : `${run.diff.name} · seed ${run.seed}`, 1254, 66, 13, 'rgba(230,222,205,.55)', 'right');
}

function drawMaze(ctx, run, now) {
  const L = run.level, spec = L.spec, hue = spec.hue, p = L.player;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14); ctx.clip();

  const shakeX = L.shake > 0 ? (Math.random() - 0.5) * L.shake * 18 : 0;
  const shakeY = L.shake > 0 ? (Math.random() - 0.5) * L.shake * 18 : 0;
  const camX = Math.max(0, Math.min(spec.cols * TILE - VIEW.w, p.x * TILE - VIEW.w / 2)) + shakeX;
  const camY = Math.max(0, Math.min(spec.rows * TILE - VIEW.h, p.y * TILE - VIEW.h / 2)) + shakeY;
  const x0 = Math.max(0, Math.floor(camX / TILE)), x1 = Math.min(spec.cols - 1, Math.ceil((camX + VIEW.w) / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE)), y1 = Math.min(spec.rows - 1, Math.ceil((camY + VIEW.h) / TILE));
  const sx = (tx) => VIEW.x + tx * TILE - camX;
  const sy = (ty) => VIEW.y + ty * TILE - camY;

  // floor
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (isWall(L.maze, x, y)) continue;
    const v = hash2(x, y, run.depth);
    ctx.fillStyle = (x + y) % 2 === 0
      ? `hsl(${hue} 28% ${20 + v * 3}%)` : `hsl(${hue} 32% ${16.5 + v * 3}%)`;
    ctx.fillRect(sx(x), sy(y), TILE, TILE);
    if (v > 0.86) { // worn crack / puddle glint
      ctx.strokeStyle = `hsla(${hue} 60% 70% / .25)`; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx(x) + 6 + v * 8, sy(y) + 8);
      ctx.lineTo(sx(x) + 14, sy(y) + 17); ctx.lineTo(sx(x) + 22, sy(y) + 14);
      ctx.stroke();
    }
  }
  // entrance marker
  ctx.fillStyle = 'rgba(140,220,255,.8)';
  ctx.beginPath(); ctx.arc(sx(1) + TILE / 2, sy(1) + TILE / 2, 5, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'IN', sx(1) + TILE / 2, sy(1) + TILE / 2 + 13, 10, 'rgba(170,230,255,.85)', 'center', 'bold');

  // gate
  const gx = sx(L.gate.x) + TILE / 2, gy = sy(L.gate.y) + TILE / 2;
  const gateGlow = ctx.createRadialGradient(gx, gy, 0, gx, gy, 54);
  gateGlow.addColorStop(0, L.gateOpen ? 'rgba(255,225,150,.75)' : 'rgba(150,140,200,.4)');
  gateGlow.addColorStop(1, 'transparent');
  ctx.fillStyle = gateGlow; ctx.beginPath(); ctx.arc(gx, gy, 54, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = L.gateOpen ? '#ffd98a' : '#8d84b8'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(gx, gy + 4, 13, Math.PI, 0); ctx.lineTo(gx + 13, gy + 15); ctx.lineTo(gx - 13, gy + 15); ctx.closePath(); ctx.stroke();
  if (L.gateOpen) {
    ctx.fillStyle = `rgba(255,240,200,${0.65 + Math.sin(now * 4) * 0.2})`;
    ctx.beginPath(); ctx.arc(gx, gy + 4, 10.5, Math.PI, 0); ctx.lineTo(gx + 10.5, gy + 15); ctx.lineTo(gx - 10.5, gy + 15); ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(200,190,235,.8)'; ctx.lineWidth = 2;
    for (const off of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(gx + off, gy - 6); ctx.lineTo(gx + off, gy + 15); ctx.stroke(); }
  }
  text(ctx, L.gateOpen ? 'WAY OUT' : 'SEALED GATE', gx, gy - 24, 11, L.gateOpen ? '#ffe9bb' : 'rgba(205,195,240,.9)', 'center', 'bold', 1);

  for (const g of L.gems) if (!g.taken) drawGem(ctx, sx(g.x) + TILE / 2, sy(g.y) + TILE / 2, 8, g.hue, now);
  for (const k of L.keys) {
    if (k.taken) continue;
    const kx = sx(k.x) + TILE / 2, ky = sy(k.y) + TILE / 2 + Math.sin(now * 2.6 + k.x) * 2;
    const glow = ctx.createRadialGradient(kx, ky, 0, kx, ky, 30);
    glow.addColorStop(0, 'rgba(255,207,94,.55)'); glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(kx, ky, 30, 0, Math.PI * 2); ctx.fill();
    drawKeyIcon(ctx, kx, ky, 17, true);
  }

  // walls (drawn after floor objects so edges overlap cleanly)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!isWall(L.maze, x, y)) continue;
    const v = hash2(x, y, run.depth + 40);
    const px = sx(x), py = sy(y);
    const face = ctx.createLinearGradient(px, py, px, py + TILE);
    face.addColorStop(0, `hsl(${hue} 32% ${37 + v * 6}%)`);
    face.addColorStop(1, `hsl(${hue} 38% ${23 + v * 4}%)`);
    ctx.fillStyle = face;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = `hsl(${hue} 42% ${50 + v * 8}%)`;
    ctx.fillRect(px, py, TILE, 5);
    ctx.strokeStyle = 'rgba(5,8,16,.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    if (v > 0.93) { // moss / crystal fleck
      ctx.fillStyle = `hsla(${hue + 60} 80% 65% / .8)`;
      ctx.beginPath(); ctx.arc(px + 8 + v * 14, py + 18, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  for (const s of L.sentinels) drawSentinel(ctx, VIEW.x + s.x * TILE - camX, VIEW.y + s.y * TILE - camY, s, now);
  drawPlayer(ctx, VIEW.x + p.x * TILE - camX, VIEW.y + p.y * TILE - camY, p, now, now < p.hurtUntil);

  for (const pt of L.particles) {
    ctx.globalAlpha = Math.min(1, pt.life * 1.6);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(VIEW.x + pt.x * TILE - camX, VIEW.y + pt.y * TILE - camY, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // lantern light: darkness beyond the glow, breathing gently
  const px = VIEW.x + p.x * TILE - camX, py = VIEW.y + p.y * TILE - camY;
  const radius = 265 + Math.sin(now * 2.3) * 10 + (p.stamina > 0.02 ? 0 : -30);
  const dark = ctx.createRadialGradient(px, py, radius * 0.35, px, py, radius * 1.55);
  dark.addColorStop(0, 'rgba(4,6,14,0)');
  dark.addColorStop(0.62, 'rgba(4,6,14,.14)');
  dark.addColorStop(1, 'rgba(3,5,12,.46)');
  ctx.fillStyle = dark; ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const warm = ctx.createRadialGradient(px, py, 0, px, py, radius * 0.8);
  warm.addColorStop(0, 'rgba(255,196,100,.20)'); warm.addColorStop(1, 'transparent');
  ctx.fillStyle = warm; ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  // compass needle toward the nearest objective
  const target = L.gateOpen ? L.gate : (L.keys.find(k => !k.taken) || L.gate);
  const ang = Math.atan2(target.y + 0.5 - p.y, target.x + 0.5 - p.x);
  ctx.save(); ctx.translate(px, py - 34); ctx.rotate(ang);
  ctx.fillStyle = L.gateOpen ? '#ffe9bb' : '#ffcf5e';
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -4.5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 4.5); ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.restore();
  ctx.strokeStyle = `hsl(${hue} 45% 34%)`; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14); ctx.stroke();
}

function drawPanel(ctx, run, now) {
  const L = run.level, spec = L.spec, hue = spec.hue;
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, hue);
  const cx = PANEL.x + PANEL.w / 2;
  text(ctx, 'THE MAP SO FAR', cx, PANEL.y + 30, 15, '#ffd98a', 'center', 'bold', 2);

  // explored minimap
  const mw = PANEL.w - 44, mh = 228;
  const cell = Math.min(mw / spec.cols, mh / spec.rows);
  const ox = cx - (spec.cols * cell) / 2, oy = PANEL.y + 52 + (mh - spec.rows * cell) / 2;
  ctx.fillStyle = 'rgba(4,7,14,.72)';
  ctx.beginPath(); ctx.roundRect(PANEL.x + 14, PANEL.y + 48, PANEL.w - 28, mh + 12, 10); ctx.fill();
  for (let y = 0; y < spec.rows; y++) for (let x = 0; x < spec.cols; x++) {
    if (!L.explored[y * spec.cols + x]) continue;
    ctx.fillStyle = isWall(L.maze, x, y) ? `hsl(${hue} 34% 36%)` : `hsl(${hue} 30% 19%)`;
    ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
  }
  for (const k of L.keys) {
    if (k.taken || !L.explored[k.y * spec.cols + k.x]) continue;
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath(); ctx.arc(ox + (k.x + 0.5) * cell, oy + (k.y + 0.5) * cell, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  if (L.explored[L.gate.y * spec.cols + L.gate.x] || L.gateOpen) {
    ctx.fillStyle = L.gateOpen ? '#fff0c8' : '#b7a8e8';
    ctx.beginPath(); ctx.arc(ox + (L.gate.x + 0.5) * cell, oy + (L.gate.y + 0.5) * cell, 4.2 + Math.sin(now * 4) * 0.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#7dd7ff';
  ctx.beginPath(); ctx.arc(ox + L.player.x * cell, oy + L.player.y * cell, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#eaf7ff'; ctx.lineWidth = 1.4; ctx.stroke();

  let y = PANEL.y + 308;
  text(ctx, 'OBJECTIVE', PANEL.x + 28, y, 13, 'rgba(255,217,138,.7)', 'left', 'bold', 2);
  y += 30;
  const objective = L.gateOpen
    ? 'The gate stands open.\nReach the light to descend.'
    : `Find ${spec.keys - L.keysHeld} more sun-key${spec.keys - L.keysHeld === 1 ? '' : 's'}\nto unseal the gate.`;
  objective.split('\n').forEach(line => { text(ctx, line, PANEL.x + 28, y, 19, '#f4ecd9'); y += 26; });
  y += 12;
  const rows = [
    ['Depth', `${run.depth + 1} of ${DEPTHS.length}`],
    ['Par time', `${fmtTime(PAR_SECONDS[run.depth])}  ·  now ${fmtTime(L.time)}`],
    ['Run time', fmtTime(run.totalTime)],
    ['Total steps', String(run.totalSteps)],
    ['Sentinels', `${spec.sentinels} on this depth`],
  ];
  for (const [label, value] of rows) {
    text(ctx, label, PANEL.x + 28, y, 15, 'rgba(230,222,205,.65)');
    text(ctx, value, PANEL.x + PANEL.w - 28, y, 15, '#f4ecd9', 'right', 'bold');
    y += 25;
  }
  // stamina
  y += 6;
  text(ctx, 'LANTERN OIL (SHIFT TO DASH)', PANEL.x + 28, y, 11, 'rgba(255,217,138,.65)', 'left', 'bold', 1);
  y += 16;
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  ctx.beginPath(); ctx.roundRect(PANEL.x + 28, y, PANEL.w - 56, 10, 5); ctx.fill();
  const oil = ctx.createLinearGradient(PANEL.x + 28, 0, PANEL.x + PANEL.w - 28, 0);
  oil.addColorStop(0, '#ff9d45'); oil.addColorStop(1, '#ffd98a');
  ctx.fillStyle = oil;
  ctx.beginPath(); ctx.roundRect(PANEL.x + 28, y, (PANEL.w - 56) * L.player.stamina, 10, 5); ctx.fill();
  text(ctx, 'WASD / arrows move · P pause · M mute', cx, PANEL.y + PANEL.h - 24, 13.5, 'rgba(230,222,205,.6)', 'center');
}

function overlay(ctx, title, lines) {
  ctx.fillStyle = 'rgba(4,6,13,.72)'; ctx.fillRect(0, 0, W, H);
  text(ctx, title, W / 2, H / 2 - 40, 54, '#ffe9bb', 'center', 'bold', 6);
  lines.forEach((line, i) => text(ctx, line, W / 2, H / 2 + 18 + i * 30, 19, '#e8dfca', 'center'));
}

function drawEnd(ctx, run, won) {
  ctx.fillStyle = won ? 'rgba(20,16,4,.66)' : 'rgba(14,4,10,.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, won ? 'YOU CARRIED THE LIGHT OUT' : 'THE DEEP KEEPS ITS LANTERN', W / 2, 168, 46, won ? '#ffe9bb' : '#ffb3ba', 'center', 'bold', 2);
  text(ctx, won
    ? 'Three depths, every gate unsealed, dawn on the other side.'
    : `The sentinels closed in on depth ${run.depth + 1}. The map you drew remains.`,
  W / 2, 216, 20, '#e8dfca', 'center');
  const rows = [
    ['Final score', run.score.toLocaleString('en-US')],
    ['Run time', fmtTime(run.totalTime)],
    ['Total steps', String(run.totalSteps)],
    ['Gems gathered', String(run.gems)],
    ['Hearts remaining', String(Math.max(0, run.hearts))],
    ['Difficulty', run.diff.name],
  ];
  rows.forEach(([label, value], i) => {
    const y = 282 + i * 42;
    text(ctx, label, W / 2 - 30, y, 20, 'rgba(230,222,205,.7)', 'right');
    text(ctx, value, W / 2 + 30, y, 22, '#f4ecd9', 'left', 'bold');
  });
  text(ctx, 'Press R for a new run · 1 / 2 / 3 change difficulty', W / 2, 584, 18, '#ffd98a', 'center');
}

function drawTitle(ctx, run, now, ui) {
  ctx.fillStyle = 'rgba(4,6,13,.58)'; ctx.fillRect(0, 0, W, H);
  const flicker = 0.92 + Math.sin(now * 7) * 0.04 + Math.sin(now * 13.7) * 0.04;
  ctx.save(); ctx.globalAlpha = flicker;
  text(ctx, 'LANTERN DEEP', W / 2, 150, 84, '#ffe9bb', 'center', 'bold', 8);
  ctx.restore();
  text(ctx, 'A maze escape in three depths — find the sun-keys, unseal each gate,', W / 2, 214, 21, '#e8dfca', 'center');
  text(ctx, 'and do not let the sentinels reach your light.', W / 2, 244, 21, '#e8dfca', 'center');
  const cards = [
    ['WANDERER', '4 hearts · gentle sentinels', '1'],
    ['DELVER', '3 hearts · the intended deep', '2'],
    ['LANTERNBEARER', '3 hearts · swift sentinels · 2.25× score', '3'],
  ];
  cards.forEach(([name, desc, key], i) => {
    const x = W / 2 - 430 + i * 292, y = 300, selected = ui.difficulty === i;
    ctx.fillStyle = selected ? 'rgba(255,207,94,.16)' : 'rgba(16,22,40,.78)';
    ctx.beginPath(); ctx.roundRect(x, y, 268, 118, 14); ctx.fill();
    ctx.strokeStyle = selected ? '#ffcf5e' : 'rgba(160,170,210,.4)';
    ctx.lineWidth = selected ? 2.4 : 1.2; ctx.stroke();
    text(ctx, key, x + 134, y + 28, 17, '#ffd98a', 'center', 'bold');
    text(ctx, name, x + 134, y + 58, 21, '#f4ecd9', 'center', 'bold', 1);
    text(ctx, desc, x + 134, y + 90, 14.5, 'rgba(230,222,205,.78)', 'center');
  });
  text(ctx, 'WASD / arrows move · Shift dash · the needle points to your objective', W / 2, 478, 18, '#e8dfca', 'center');
  text(ctx, 'Your map fills in as you walk. Every run is timed and counted.', W / 2, 508, 18, 'rgba(230,222,205,.75)', 'center');
  const pulse = 0.75 + Math.sin(now * 3.4) * 0.25;
  ctx.save(); ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER to descend', W / 2, 574, 26, '#ffcf5e', 'center', 'bold', 2);
  ctx.restore();
}
