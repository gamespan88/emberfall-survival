// The ember-keeper: movement, gathering swings, eating, and the slow drains
// of hunger and health that make the valley dangerous.

import { WORLD_W, WORLD_H, HUNGER_DRAIN, STARVE_DRAIN, BERRY_HUNGER, MEAT_HUNGER_RAW, GATHER_RANGE } from './config.js';
import { nodeAt } from './world.js';
import { grantDrops } from './creatures.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 1, moving: false, walkT: 0,
    hp: 100, hunger: 100,
    swingT: 0, swingCooldown: 0, hurtT: 0,
    hasTorch: false, hasBlade: false, dead: false,
    inv: { wood: 0, stone: 0, berries: 0, meat: 0, shards: 0 },
    gathered: 0,
  };
}

export function updatePlayer(G, dt) {
  const p = G.player;
  if (p.dead) return;
  const k = G.keys;
  let dx = 0; let dy = 0;
  if (k.left) dx -= 1;
  if (k.right) dx += 1;
  if (k.up) dy -= 1;
  if (k.down) dy += 1;
  const len = Math.hypot(dx, dy) || 1;
  const speed = 218;
  p.moving = dx !== 0 || dy !== 0;
  if (p.moving) {
    p.face = dx !== 0 ? Math.sign(dx) : p.face;
    p.walkT += dt * 9;
  }
  p.x = clamp(p.x + (dx / len) * speed * dt, 30, WORLD_W - 30);
  p.y = clamp(p.y + (dy / len) * speed * dt, 46, WORLD_H - 16);
  // Structures and big nodes are solid: slide out of them.
  for (const s of G.structures) {
    if (s.kind === 'wall' || s.kind === 'leanto') pushOut(p, s.x, s.y, 30);
  }

  const sheltered = G.structures.some((s) => s.kind === 'leanto' && Math.hypot(s.x - p.x, s.y - p.y) < 120);
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt * (sheltered ? 0.5 : 1));
  if (p.hunger <= 0) p.hp = Math.max(0, p.hp - STARVE_DRAIN * dt);
  if (p.hp <= 0) { p.hp = 0; p.dead = true; G.over = true; }

  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.swingT = Math.max(0, p.swingT - dt * 3.4);
  p.hurtT = Math.max(0, p.hurtT - dt);
}

export function trySwing(G) {
  const p = G.player;
  if (p.swingCooldown > 0 || p.dead) return;
  p.swingCooldown = 0.38;
  p.swingT = 1;
  G.audio?.chop();
  // A swing hits the nearest creature first, then the nearest node.
  const dmg = p.hasBlade ? 2 : 1;
  for (const w of G.wolves) {
    if (!w.felled && Math.hypot(w.x - p.x, w.y - p.y) < 84) {
      w.hp -= dmg; w.flashT = 0.18; w.fleeT = Math.max(w.fleeT, 0.7);
      G.particles.burst(w.x, w.y - 22, '#ffd97a', 5);
      G.floaters.push({ x: w.x, y: w.y - 44, text: dmg > 1 ? 'HIT ×2!' : 'HIT!', color: '#ffd97a', t: 0 });
      if (w.hp <= 0) { w.felled = true; G.kills += 1; G.floaters.push({ x: w.x, y: w.y - 64, text: w.alpha ? 'ALPHA FELLED!' : 'WOLF FELLED', color: '#ff9d5c', t: 0 }); grantDrops(G, w.alpha ? 'alpha' : 'wolf', w.x, w.y); }
      return;
    }
  }
  for (const b of G.boars) {
    if (!b.felled && Math.hypot(b.x - p.x, b.y - p.y) < 86) {
      b.hp -= dmg; b.flashT = 0.18;
      if (b.state !== 'charge') { b.state = 'warn'; b.warnT = Math.min(b.warnT || 0.9, 0.45); }
      G.particles.burst(b.x, b.y - 20, '#ffd97a', 5);
      G.floaters.push({ x: b.x, y: b.y - 46, text: dmg > 1 ? 'HIT ×2!' : 'HIT!', color: '#ffd97a', t: 0 });
      if (b.hp <= 0) { b.felled = true; G.kills += 1; G.floaters.push({ x: b.x, y: b.y - 66, text: 'BOAR FELLED', color: '#ff9d5c', t: 0 }); grantDrops(G, 'boar', b.x, b.y); }
      return;
    }
  }
  for (const w of G.wraiths) {
    if (!w.felled && Math.hypot(w.x - p.x, w.y - p.y) < 88) {
      w.hp -= dmg; w.flashT = 0.2;
      G.particles.burst(w.x, w.y - 26, '#a8c8ff', 7);
      G.floaters.push({ x: w.x, y: w.y - 52, text: dmg > 1 ? 'HIT ×2!' : 'HIT!', color: '#cfe4ff', t: 0 });
      if (w.hp <= 0) { w.felled = true; G.kills += 1; G.floaters.push({ x: w.x, y: w.y - 70, text: 'WRAITH BANISHED', color: '#a8c8ff', t: 0 }); grantDrops(G, 'wraith', w.x, w.y); }
      return;
    }
  }
  const n = nodeAt(G.world, p.x, p.y, GATHER_RANGE);
  if (!n) return;
  n.hp -= 1;
  n.shakeT = 0.22;
  G.particles.burst(n.x, n.y - 30, n.kind === 'rock' ? '#cfd6dd' : n.kind === 'bush' ? '#e2543e' : '#a9743f', 5);
  if (n.hp <= 0) {
    p.inv[n.item] += n.yield;
    p.gathered += n.yield;
    if (n.kind === 'bush') n.regrow = 45;
    const label = { wood: 'WOOD', stone: 'STONE', berries: 'BERRIES' }[n.item];
    G.floaters.push({ x: n.x, y: n.y - 56, text: `+${n.yield} ${label}`, color: '#ffe9a8', t: 0 });
    G.audio?.pickup();
  }
}

export function eatBerry(G) {
  const p = G.player;
  if (p.inv.berries <= 0 || p.dead) return false;
  p.inv.berries -= 1;
  p.hunger = Math.min(100, p.hunger + BERRY_HUNGER);
  G.floaters.push({ x: p.x, y: p.y - 58, text: `+${BERRY_HUNGER} FOOD`, color: '#9fe870', t: 0 });
  G.audio?.eat();
  return true;
}

export function eatMeat(G) {
  const p = G.player;
  if (p.inv.meat <= 0 || p.dead) return false;
  p.inv.meat -= 1;
  p.hunger = Math.min(100, p.hunger + MEAT_HUNGER_RAW);
  G.floaters.push({ x: p.x, y: p.y - 58, text: `+${MEAT_HUNGER_RAW} FOOD (RAW)`, color: '#ffb38a', t: 0 });
  G.audio?.eat();
  return true;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function pushOut(p, x, y, r) {
  const d = Math.hypot(p.x - x, p.y - y);
  if (d > 0.01 && d < r) { p.x = x + ((p.x - x) / d) * r; p.y = y + ((p.y - y) / d) * r; }
}
