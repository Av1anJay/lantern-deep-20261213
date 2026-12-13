// Run state and simulation: the lanternbearer, sun-keys, the sealed gate,
// patrolling sentinels, gems, and the explored map that fills as you go.
import { DEPTHS, DIFFICULTIES, SCORE, PAR_SECONDS, TILE } from './config.js';
import { generateMaze, isWall, farTiles, findPath } from './maze.js';
import { makeRng } from './random.js';

export function createRun(seed, difficultyIndex) {
  return {
    seed, diff: DIFFICULTIES[difficultyIndex], difficultyIndex,
    depth: 0, score: 0, gems: 0, totalSteps: 0, totalTime: 0,
    hearts: DIFFICULTIES[difficultyIndex].hearts,
    state: 'playing', banner: '', bannerUntil: 0, events: [],
    level: null, finishedAt: 0,
  };
}

export function startDepth(run, depthIndex) {
  const spec = DEPTHS[depthIndex];
  const maze = generateMaze(spec.cols, spec.rows, run.seed * 7919 + depthIndex * 104729 + 13);
  const rng = makeRng(run.seed * 31 + depthIndex * 977 + 5);
  const far = farTiles(maze, 1, 1);
  const gate = far[0];
  // Keys: far from the start and spread away from each other and the gate.
  const keys = [];
  for (const t of far) {
    if (keys.length >= spec.keys) break;
    if (Math.abs(t.x - gate.x) + Math.abs(t.y - gate.y) < 8) continue;
    if (keys.some(k => Math.abs(k.x - t.x) + Math.abs(k.y - t.y) < 10)) continue;
    if (rng() < 0.55) keys.push({ x: t.x, y: t.y, taken: false });
  }
  while (keys.length < spec.keys && far.length) {
    const t = far[Math.floor(rng() * Math.min(40, far.length))];
    if (!keys.some(k => k.x === t.x && k.y === t.y)) keys.push({ x: t.x, y: t.y, taken: false });
  }
  const gems = [];
  let guard = 0;
  while (gems.length < spec.gems && guard++ < 4000) {
    const x = 1 + Math.floor(rng() * (spec.cols - 2));
    const y = 1 + Math.floor(rng() * (spec.rows - 2));
    if (isWall(maze, x, y) || (x < 4 && y < 4)) continue;
    if (gems.some(g => g.x === x && g.y === y)) continue;
    gems.push({ x, y, taken: false, hue: [45, 160, 200, 320][gems.length % 4] });
  }
  const sentinels = [];
  for (let i = 0; i < spec.sentinels; i++) {
    const t = far[Math.floor(far.length * (0.25 + 0.6 * rng()))] || { x: spec.cols - 2, y: spec.rows - 2 };
    sentinels.push({
      x: t.x + 0.5, y: t.y + 0.5, home: { x: t.x, y: t.y },
      path: [], repath: rng() * 0.5, phase: rng() * Math.PI * 2, alert: false,
    });
  }
  run.depth = depthIndex;
  run.level = {
    spec, maze, gate, keys, gems, sentinels,
    player: { x: 1.5, y: 1.5, dirX: 1, dirY: 0, moving: false, hurtUntil: 0, stamina: 1 },
    explored: new Uint8Array(spec.cols * spec.rows),
    time: 0, steps: 0, lastTile: '1,1', keysHeld: 0, gateOpen: false,
    particles: [], shake: 0, gemStreak: 0,
  };
  reveal(run, 7);
  run.banner = spec.name;
  run.bannerUntil = performance.now() / 1000 + 2.6;
  return run.level;
}

function reveal(run, radius) {
  const L = run.level, p = L.player;
  const px = Math.floor(p.x), py = Math.floor(p.y);
  for (let y = py - radius; y <= py + radius; y++) for (let x = px - radius; x <= px + radius; x++) {
    if (x < 0 || y < 0 || x >= L.spec.cols || y >= L.spec.rows) continue;
    if ((x - p.x) ** 2 + (y - p.y) ** 2 <= radius * radius) L.explored[y * L.spec.cols + x] = 1;
  }
}

function collide(maze, x, y, r) {
  for (const [cx, cy] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]]) {
    if (isWall(maze, Math.floor(cx), Math.floor(cy))) return true;
  }
  return false;
}

function burst(L, x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 0.6 + Math.random() * 2.2;
    L.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 0.7 + Math.random() * 0.5, color });
  }
}

export function update(run, dt, input, now) {
  const L = run.level, p = L.player;
  run.events.length = 0;
  if (run.state !== 'playing') return;
  L.time += dt; run.totalTime += dt;

  // --- movement (smooth, wall-sliding, dash on stamina) ---
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  const dashing = input.dash && p.moving && p.stamina > 0.02;
  p.stamina = Math.max(0, Math.min(1, p.stamina + (dashing ? -dt * 0.55 : dt * 0.32)));
  if (p.moving) {
    dx /= len; dy /= len;
    p.dirX = dx; p.dirY = dy;
    const speed = run.diff.speed * (dashing ? 1.65 : 1) * dt;
    const r = 0.30;
    if (!collide(L.maze, p.x + dx * speed, p.y, r)) p.x += dx * speed;
    if (!collide(L.maze, p.x, p.y + dy * speed, r)) p.y += dy * speed;
    const tile = `${Math.floor(p.x)},${Math.floor(p.y)}`;
    if (tile !== L.lastTile) { L.lastTile = tile; L.steps++; run.totalSteps++; run.events.push('step'); }
    if (dashing && Math.random() < 0.5) {
      L.particles.push({ x: p.x, y: p.y + 0.25, vx: -dx * 0.4, vy: 0.3, life: 0.4, color: '#ffd98a' });
    }
  }
  reveal(run, 6);

  // --- pickups ---
  for (const g of L.gems) {
    if (!g.taken && Math.hypot(g.x + 0.5 - p.x, g.y + 0.5 - p.y) < 0.55) {
      g.taken = true; run.gems++; L.gemStreak++;
      run.score += Math.round(SCORE.gem * run.diff.scoreMul);
      burst(L, g.x + 0.5, g.y + 0.5, `hsl(${g.hue} 90% 70%)`, 12);
      run.events.push(`gem:${L.gemStreak}`);
    }
  }
  for (const k of L.keys) {
    if (!k.taken && Math.hypot(k.x + 0.5 - p.x, k.y + 0.5 - p.y) < 0.6) {
      k.taken = true; L.keysHeld++;
      run.score += Math.round(SCORE.key * run.diff.scoreMul);
      burst(L, k.x + 0.5, k.y + 0.5, '#ffcf5e', 26);
      run.events.push('key');
      if (L.keysHeld >= L.spec.keys && !L.gateOpen) {
        L.gateOpen = true;
        run.banner = 'The gate is open — follow the light';
        run.bannerUntil = now + 2.8;
        run.events.push('gate');
      } else {
        run.banner = `Sun-key ${L.keysHeld} of ${L.spec.keys}`;
        run.bannerUntil = now + 1.8;
      }
    }
  }

  // --- sentinels: patrol their home ground, hunt when the lantern is near ---
  for (const s of L.sentinels) {
    const distP = Math.hypot(p.x - s.x, p.y - s.y);
    const hunting = distP < 6.5;
    if (hunting && !s.alert) run.events.push('warn');
    s.alert = hunting;
    s.repath -= dt;
    if (s.repath <= 0) {
      s.repath = hunting ? 0.45 : 1.6;
      const target = hunting
        ? { x: Math.floor(p.x), y: Math.floor(p.y) }
        : { x: s.home.x + Math.floor(Math.random() * 9) - 4, y: s.home.y + Math.floor(Math.random() * 9) - 4 };
      if (!isWall(L.maze, target.x, target.y)) {
        s.path = findPath(L.maze, Math.floor(s.x), Math.floor(s.y), target.x, target.y);
      }
    }
    const speed = run.diff.sentinelSpeed * (hunting ? 1.18 : 0.72) * dt;
    let budget = speed;
    while (budget > 0 && s.path.length) {
      const [tx, ty] = s.path[0];
      const gx = tx + 0.5 - s.x, gy = ty + 0.5 - s.y;
      const d = Math.hypot(gx, gy);
      if (d <= budget) { s.x = tx + 0.5; s.y = ty + 0.5; s.path.shift(); budget -= d; }
      else { s.x += (gx / d) * budget; s.y += (gy / d) * budget; budget = 0; }
    }
    if (distP < 0.62 && now > p.hurtUntil) {
      p.hurtUntil = now + 1.6;
      run.hearts--; L.shake = 0.45; L.gemStreak = 0;
      burst(L, p.x, p.y, '#ff6b6b', 22);
      run.events.push('hurt');
      // Knocked back toward the lantern's last safe ground: the entrance side.
      const away = Math.atan2(p.y - s.y, p.x - s.x);
      for (let d = 1.6; d > 0; d -= 0.2) {
        const nx = p.x + Math.cos(away) * d, ny = p.y + Math.sin(away) * d;
        if (!collide(L.maze, nx, ny, 0.3)) { p.x = nx; p.y = ny; break; }
      }
      if (run.hearts <= 0) {
        run.state = 'lost'; run.finishedAt = now;
        run.events.push('lose');
        return;
      }
      run.banner = run.hearts === 1 ? 'One heart left — the deep is listening' : 'A sentinel found your light';
      run.bannerUntil = now + 1.8;
    }
  }

  // --- gate ---
  if (L.gateOpen && Math.hypot(L.gate.x + 0.5 - p.x, L.gate.y + 0.5 - p.y) < 0.65) {
    const parBonus = Math.max(0, Math.round((PAR_SECONDS[run.depth] - L.time) * SCORE.parSecond));
    run.score += Math.round((SCORE.depth + parBonus) * run.diff.scoreMul);
    if (run.depth >= DEPTHS.length - 1) {
      run.score += run.hearts * SCORE.heartBonus;
      run.state = 'won'; run.finishedAt = now;
      run.events.push('win');
    } else {
      run.events.push('depth');
      startDepth(run, run.depth + 1);
    }
    return;
  }

  // --- particles / shake ---
  for (const pt of L.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 2.4 * dt; pt.life -= dt; }
  L.particles = L.particles.filter(pt => pt.life > 0);
  L.shake = Math.max(0, L.shake - dt);
}

export const fmtTime = (s) => {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
};
export { TILE };
