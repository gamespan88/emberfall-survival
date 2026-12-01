// The valley: terrain, the pond, and every gatherable node and decoration.
// Generation is seeded, so a seed always grows the same forest; nodes carry
// their own hit points and yield and regrow on their own timers.

import { WORLD_W, WORLD_H } from './config.js';

export function generateWorld(rand) {
  const nodes = [];
  const decor = [];
  const pond = { x: WORLD_W * 0.78, y: WORLD_H * 0.70, rx: 300, ry: 150 };
  const camp = { x: WORLD_W * 0.46, y: WORLD_H * 0.52 };

  const clearOf = (x, y, r) => {
    const dc = Math.hypot(x - camp.x, y - camp.y);
    const dp = Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry);
    return dc > r + 130 && dp > 1.15;
  };
  const scatter = (count, minGap) => {
    const pts = [];
    let guard = 0;
    while (pts.length < count && guard++ < count * 60) {
      const x = rand.range(70, WORLD_W - 70);
      const y = rand.range(80, WORLD_H - 60);
      if (!clearOf(x, y, minGap)) continue;
      if (pts.some((p) => Math.hypot(p.x - x, p.y - y) < minGap)) continue;
      pts.push({ x, y });
    }
    return pts;
  };

  for (const p of scatter(46, 92)) nodes.push({ kind: 'pine', ...p, hp: 3, maxHp: 3, yield: 3, item: 'wood', sway: rand.range(0, 6.28), scale: rand.range(0.85, 1.3) });
  for (const p of scatter(20, 110)) nodes.push({ kind: 'oak', ...p, hp: 4, maxHp: 4, yield: 4, item: 'wood', sway: rand.range(0, 6.28), scale: rand.range(0.9, 1.25) });
  for (const p of scatter(22, 100)) nodes.push({ kind: 'rock', ...p, hp: 3, maxHp: 3, yield: 2, item: 'stone', sway: 0, scale: rand.range(0.8, 1.3) });
  for (const p of scatter(17, 105)) nodes.push({ kind: 'bush', ...p, hp: 1, maxHp: 1, yield: 2, item: 'berries', sway: rand.range(0, 6.28), scale: rand.range(0.9, 1.2), regrow: 0 });

  for (let i = 0; i < 560; i++) decor.push({ kind: 'grass', x: rand.range(20, WORLD_W - 20), y: rand.range(30, WORLD_H - 20), s: rand.range(0.6, 1.4), sway: rand.range(0, 6.28) });
  for (let i = 0; i < 130; i++) decor.push({ kind: 'flower', x: rand.range(20, WORLD_W - 20), y: rand.range(30, WORLD_H - 20), s: rand.range(0.7, 1.2), hue: rand.pick(['#ffb3c8', '#ffd97a', '#c9a7ff', '#ffffff']), sway: rand.range(0, 6.28) });
  for (let i = 0; i < 46; i++) decor.push({ kind: 'pebble', x: rand.range(20, WORLD_W - 20), y: rand.range(30, WORLD_H - 20), s: rand.range(0.5, 1.3), sway: 0 });
  for (let i = 0; i < 26; i++) decor.push({ kind: 'mushroom', x: rand.range(30, WORLD_W - 30), y: rand.range(40, WORLD_H - 30), s: rand.range(0.7, 1.2), sway: 0 });
  for (let i = 0; i < 64; i++) decor.push({ kind: 'fern', x: rand.range(24, WORLD_W - 24), y: rand.range(34, WORLD_H - 20), s: rand.range(0.8, 1.4), sway: rand.range(0, 6.28) });
  for (let i = 0; i < 14; i++) decor.push({ kind: 'stump', x: rand.range(40, WORLD_W - 40), y: rand.range(50, WORLD_H - 30), s: rand.range(0.8, 1.3), sway: 0 });

  // Ground patches are pre-baked once: large soft ellipses of meadow tone.
  const patches = [];
  for (let i = 0; i < 260; i++) {
    patches.push({ x: rand.range(0, WORLD_W), y: rand.range(0, WORLD_H), rx: rand.range(60, 240), ry: rand.range(30, 120), tone: rand.pick(['#5d8a48', '#649550', '#55803f', '#6b9c52', '#527a3e']) });
  }
  const path = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    path.push({ x: camp.x + (pond.x - camp.x) * t + Math.sin(t * 9) * 60, y: camp.y + (pond.y - camp.y) * t + Math.cos(t * 7) * 34, r: rand.range(26, 44) });
  }
  return { nodes, decor, pond, camp, patches, path };
}

export function nodeAt(world, x, y, range) {
  let best = null; let bestD = range;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function updateWorld(world, dt) {
  for (const n of world.nodes) {
    if (n.kind === 'bush' && n.hp <= 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) n.hp = n.maxHp;
    }
  }
}
