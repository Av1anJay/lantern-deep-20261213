// Maze generation and pathfinding.
// Recursive-backtracker carving on an odd grid, then a few walls knocked
// through so the deep has loops to escape a sentinel by — a perfect maze
// with one route is a corridor; loops make it a game.
import { makeRng } from './random.js';

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const wall = new Uint8Array(cols * rows).fill(1);
  const at = (x, y) => y * cols + x;
  const stack = [[1, 1]];
  wall[at(1, 1)] = 0;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => [cx + dx, cy + dy, cx + dx / 2, cy + dy / 2])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && wall[at(nx, ny)]);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[Math.floor(rng() * options.length)];
    wall[at(wx, wy)] = 0; wall[at(nx, ny)] = 0;
    stack.push([nx, ny]);
  }
  // Knock through ~7% of interior walls that join two floors: escape loops.
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (!wall[at(x, y)]) continue;
    const horiz = !wall[at(x - 1, y)] && !wall[at(x + 1, y)];
    const vert = !wall[at(x, y - 1)] && !wall[at(x, y + 1)];
    if ((horiz !== vert) && rng() < 0.09) wall[at(x, y)] = 0;
  }
  return { cols, rows, wall, rng };
}

export const isWall = (m, x, y) =>
  x < 0 || y < 0 || x >= m.cols || y >= m.rows || m.wall[y * m.cols + x] === 1;

// BFS distances from a tile over floor tiles (-1 = unreachable / wall).
export function distances(m, sx, sy) {
  const dist = new Int32Array(m.cols * m.rows).fill(-1);
  const queue = [sy * m.cols + sx];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head], cx = cur % m.cols, cy = (cur / m.cols) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (isWall(m, nx, ny)) continue;
      const ni = ny * m.cols + nx;
      if (dist[ni] === -1) { dist[ni] = dist[cur] + 1; queue.push(ni); }
    }
  }
  return dist;
}

// Shortest path (list of tiles, start excluded) or [] when already there.
export function findPath(m, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const dist = distances(m, tx, ty);
  let d = dist[sy * m.cols + sx];
  if (d <= 0) return [];
  const path = [];
  let cx = sx, cy = sy;
  while (d > 0) {
    let moved = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!isWall(m, nx, ny) && dist[ny * m.cols + nx] === d - 1) {
        cx = nx; cy = ny; d--; path.push([cx, cy]); moved = true; break;
      }
    }
    if (!moved) break;
  }
  return path;
}

// Floor tiles sorted farthest-first from a point, for placing keys and the gate.
export function farTiles(m, sx, sy) {
  const dist = distances(m, sx, sy);
  const tiles = [];
  for (let y = 1; y < m.rows - 1; y++) for (let x = 1; x < m.cols - 1; x++) {
    const d = dist[y * m.cols + x];
    if (d > 6) tiles.push({ x, y, d });
  }
  return tiles.sort((a, b) => b.d - a.d);
}
