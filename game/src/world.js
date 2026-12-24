// World geometry: deterministic scatter, distance fields for roads and
// the river, and the collision rules that keep feet on land and boats
// on water. No randomness at runtime — a seeded hash lays out the vale
// the same way on every visit, so screenshots and play agree.

import { WORLD, LANDMARKS, ROADS, RIVER, BRIDGES } from './config.js';

export function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

export function distToPolyline(px, py, line) {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const d = distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

export const distToRoad = (x, y) => Math.min(...ROADS.map((r) => distToPolyline(x, y, r)));
export const distToRiver = (x, y) => distToPolyline(x, y, RIVER);
export const onBridge = (x, y) => BRIDGES.some((b) => Math.hypot(x - b.x, y - b.y) < 120);
export const inWater = (x, y) => distToRiver(x, y) < 78 && !onBridge(x, y);

export function biomeAt(x, y) {
  if (inWater(x, y)) return 'water';
  if (distToRiver(x, y) < 130) return 'shore';
  if (x > 2350 && y < 1250) return 'pinewood';
  if (y > 1850 && x < 1700) return 'moor';
  if (x > 1500 && y < 900) return 'hills';
  return 'meadow';
}

// Buildings ring each landmark; their footprints block walking.
export function buildings() {
  const out = [];
  for (const lm of LANDMARKS) {
    const n = lm.kind === 'village' ? 9 : lm.kind === 'harbour' ? 6 : lm.kind === 'farm' ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash2(lm.x, i) * 0.7;
      const r = 95 + hash2(i, lm.y) * 110;
      let bx = lm.x + Math.cos(a) * r, by = lm.y + Math.sin(a) * r * 0.78;
      if (inWater(bx, by)) { bx = lm.x - Math.cos(a) * r; by = lm.y - Math.sin(a) * r * 0.78; }
      if (inWater(bx, by)) continue; // no house stands in the river
      out.push({
        x: bx, y: by,
        w: 64 + hash2(i * 3, lm.x) * 46, h: 52 + hash2(lm.y, i * 5) * 34,
        roof: ['#a8523f', '#8f5a3a', '#6a7a8f', '#7a4a5a'][Math.floor(hash2(i, lm.x + lm.y) * 4)],
        landmark: lm.id,
      });
    }
  }
  return out;
}

// Trees, rocks, reeds and ember shards, scattered by hash and kept off
// roads, water and doorsteps.
export function scatter() {
  const trees = [], rocks = [], reeds = [], shards = [], flowers = [];
  for (let gx = 40; gx < WORLD.w; gx += 64) {
    for (let gy = 40; gy < WORLD.h; gy += 64) {
      const x = gx + hash2(gx, gy) * 48, y = gy + hash2(gy, gx) * 48;
      const biome = biomeAt(x, y);
      const nearPlace = LANDMARKS.some((l) => Math.hypot(x - l.x, y - l.y) < 230);
      if (biome === 'water') continue;
      if (distToRiver(x, y) < 120 && hash2(x, y * 2) < 0.6) { reeds.push({ x, y }); continue; }
      if (nearPlace || distToRoad(x, y) < 56) continue;
      const roll = hash2(x * 1.7, y * 2.3);
      const treeChance = biome === 'pinewood' ? 0.62 : biome === 'hills' ? 0.3 : biome === 'moor' ? 0.12 : 0.22;
      if (roll < treeChance) trees.push({ x, y, pine: biome === 'pinewood' || hash2(y, x) < 0.35, s: 0.8 + hash2(x, y) * 0.55 });
      else if (roll < treeChance + 0.07) rocks.push({ x, y, s: 0.7 + hash2(y, x * 3) * 0.8 });
      else if (roll > 0.985) shards.push({ x, y, taken: false });
      else if (roll > 0.9) flowers.push({ x, y, c: ['#e8d44c', '#e88ab5', '#f2f2f2'][Math.floor(hash2(x * 5, y) * 3)] });
    }
  }
  return { trees, rocks, reeds, shards, flowers };
}

export function blocked(x, y, solids) {
  if (x < 36 || y < 36 || x > WORLD.w - 36 || y > WORLD.h - 36) return true;
  for (const b of solids) {
    if (Math.abs(x - b.x) < b.w / 2 + 14 && Math.abs(y - b.y) < b.h / 2 + 12) return true;
  }
  return false;
}
