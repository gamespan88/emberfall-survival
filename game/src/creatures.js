// The gloam wolves and the ember moths. Wolves hunt at night and will not
// cross firelight unless the fire has died; moths are harmless sparks that
// drift over the meadow and make the dark feel alive.

import { WORLD_W, WORLD_H, WOLF_BITE } from './config.js';

export function createMoths(rand, world) {
  const moths = [];
  for (let i = 0; i < 26; i++) {
    moths.push({ x: rand.range(80, WORLD_W - 80), y: rand.range(80, WORLD_H - 80), ph: rand.range(0, 6.28), sp: rand.range(6, 15) });
  }
  return moths;
}

export function updateMoths(G, dt) {
  for (const m of G.moths) {
    m.ph += dt * 0.7;
    m.x += Math.cos(m.ph * 1.7) * m.sp * dt;
    m.y += Math.sin(m.ph * 2.3) * m.sp * dt * 0.7 - dt * 2;
    if (m.y < 40) m.y = WORLD_H - 60;
    if (m.x < 30) m.x = WORLD_W - 60;
    if (m.x > WORLD_W - 30) m.x = 60;
  }
}

export function spawnWolf(G) {
  const side = G.rand.int(0, 3);
  const p = G.player;
  const spots = [
    { x: Math.max(40, p.x - 760), y: p.y + G.rand.range(-260, 260) },
    { x: Math.min(WORLD_W - 40, p.x + 760), y: p.y + G.rand.range(-260, 260) },
    { x: p.x + G.rand.range(-260, 260), y: Math.max(50, p.y - 560) },
    { x: p.x + G.rand.range(-260, 260), y: Math.min(WORLD_H - 30, p.y + 560) },
  ];
  const s = spots[side];
  G.wolves.push({ x: s.x, y: s.y, hp: 3, biteT: 0, flashT: 0, fleeT: 0, felled: false, walkT: G.rand.range(0, 6), howlT: G.rand.range(2, 7) });
}

export function lightRadiusAt(G, x, y) {
  // The strongest firelight covering a point: campfires and the keeper's torch.
  let r = 0;
  for (const s of G.structures) {
    if (s.kind !== 'campfire' || s.fuel <= 0) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    r = Math.max(r, 168 - d);
  }
  if (G.player.hasTorch) {
    const d = Math.hypot(G.player.x - x, G.player.y - y);
    r = Math.max(r, 118 - d);
  }
  return r;
}

export function updateWolves(G, dt) {
  const p = G.player;
  for (const w of G.wolves) {
    if (w.felled) continue;
    w.walkT += dt * 7;
    w.flashT = Math.max(0, w.flashT - dt);
    w.biteT = Math.max(0, w.biteT - dt);
    w.howlT -= dt;
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const lit = lightRadiusAt(G, w.x, w.y) > 0;
    let tx = p.x; let ty = p.y; let speed = 118;
    if (w.fleeT > 0) {
      w.fleeT -= dt;
      tx = w.x + (w.x - p.x); ty = w.y + (w.y - p.y); speed = 190;
    } else if (lit && d > 60) {
      // Pacing at the edge of the light: circle, do not enter.
      const a = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.35;
      tx = p.x + Math.cos(a) * Math.max(d, 150);
      ty = p.y + Math.sin(a) * Math.max(d, 150);
      speed = 66;
    }
    const dx = tx - w.x; const dy = ty - w.y;
    const dl = Math.hypot(dx, dy) || 1;
    if (dl > 6) { w.x += (dx / dl) * speed * dt; w.y += (dy / dl) * speed * dt; }
    w.face = dx !== 0 ? Math.sign(dx) : w.face || 1;
    if (!lit && d < 40 && w.biteT <= 0 && !p.dead) {
      w.biteT = 1.15;
      p.hp = Math.max(0, p.hp - WOLF_BITE);
      p.hurtT = 0.35;
      G.floaters.push({ x: p.x, y: p.y - 62, text: `-${WOLF_BITE} HP`, color: '#ff7a6b', t: 0 });
      G.audio?.bite();
      if (p.hp <= 0) { p.dead = true; G.over = true; }
    }
  }
  G.wolves = G.wolves.filter((w) => !w.felled || w.flashT > -2);
}
