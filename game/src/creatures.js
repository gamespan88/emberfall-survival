// The valley's creatures. Gloam wolves hunt at night and will not cross
// firelight unless the fire has died; from the second night an alpha leads
// them. Briar boars hold the berry thickets by day and charge trespassers.
// Gloom wraiths drift in after dark, through walls, afraid of strong light.
// Ember moths are harmless sparks that make the dark feel alive.

import { WORLD_W, WORLD_H, WOLF_BITE, ALPHA_BITE, ALPHA_HITS_TO_FELL, BOAR_CHARGE_DAMAGE, BOAR_GORE, BOAR_TERRITORY, WRAITH_TOUCH, WRAITH_LIGHT_FEAR, TRAP_DAMAGE } from './config.js';

// What a felled creature leaves in the keeper's pack: meat for the fire,
// ember shards from the creatures of the gloam.
export function grantDrops(G, kind, x, y) {
  const p = G.player;
  if (kind === 'boar') { p.inv.meat += 2; G.floaters.push({ x, y: y - 84, text: '+2 MEAT', color: '#ffb38a', t: 0 }); }
  else if (kind === 'alpha') { p.inv.meat += 2; p.inv.shards += 1; G.floaters.push({ x, y: y - 88, text: '+2 MEAT  +1 ◆ SHARD', color: '#ffb35c', t: 0 }); }
  else if (kind === 'wraith') { p.inv.shards += 1; G.floaters.push({ x, y: y - 90, text: '+1 ◆ EMBER SHARD', color: '#ffb35c', t: 0 }); }
  else if (kind === 'wolf' && G.rand.next() < 0.35) { p.inv.meat += 1; G.floaters.push({ x, y: y - 84, text: '+1 MEAT', color: '#ffb38a', t: 0 }); }
}

// Spike traps wound and slow whatever steps in them — wolves, boars,
// anything with feet. Wraiths float above the stakes, untouched.
export function checkTraps(G, c, isBoar) {
  for (const s of G.structures) {
    if (s.kind !== 'trap') continue;
    if ((s.cd || 0) > 0) continue;
    if (Math.hypot(s.x - c.x, s.y - c.y) < 27) {
      s.cd = 1.4;
      c.hp -= TRAP_DAMAGE; c.flashT = 0.2; c.slowT = 2.2;
      if (c.fleeT !== undefined) c.fleeT = Math.max(c.fleeT, 0.5);
      G.particles.burst(c.x, c.y - 14, '#ff9d5c', 7);
      G.floaters.push({ x: c.x, y: c.y - 52, text: 'TRAPPED!', color: '#ff9d5c', t: 0 });
      if (c.hp <= 0 && !c.felled) {
        c.felled = true; G.kills += 1;
        grantDrops(G, isBoar ? 'boar' : (c.alpha ? 'alpha' : 'wolf'), c.x, c.y);
      }
      return;
    }
  }
}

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

export function spawnWolf(G, alpha = false) {
  const side = G.rand.int(0, 3);
  const p = G.player;
  const spots = [
    { x: Math.max(40, p.x - 760), y: p.y + G.rand.range(-260, 260) },
    { x: Math.min(WORLD_W - 40, p.x + 760), y: p.y + G.rand.range(-260, 260) },
    { x: p.x + G.rand.range(-260, 260), y: Math.max(50, p.y - 560) },
    { x: p.x + G.rand.range(-260, 260), y: Math.min(WORLD_H - 30, p.y + 560) },
  ];
  const s = spots[side];
  G.wolves.push({ x: s.x, y: s.y, hp: alpha ? ALPHA_HITS_TO_FELL : 3, biteT: 0, flashT: 0, fleeT: 0, felled: false, walkT: G.rand.range(0, 6), howlT: G.rand.range(2, 7), alpha });
}

export function lightRadiusAt(G, x, y) {
  // The strongest firelight covering a point: campfires, lantern posts
  // and the keeper's torch.
  let r = 0;
  for (const s of G.structures) {
    if (s.kind === 'campfire' && s.fuel > 0) {
      const d = Math.hypot(s.x - x, s.y - y);
      r = Math.max(r, 168 - d);
    } else if (s.kind === 'lantern') {
      const d = Math.hypot(s.x - x, s.y - y);
      r = Math.max(r, 138 - d);
    }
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
    w.slowT = Math.max(0, (w.slowT || 0) - dt);
    checkTraps(G, w, false);
    if (w.felled) continue;
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const lit = lightRadiusAt(G, w.x, w.y) > 0;
    let tx = p.x; let ty = p.y; let speed = (w.alpha ? 138 : 118) * (w.slowT > 0 ? 0.5 : 1);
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
    if (!lit && d < (w.alpha ? 48 : 40) && w.biteT <= 0 && !p.dead) {
      const dmg = w.alpha ? ALPHA_BITE : WOLF_BITE;
      w.biteT = 1.15;
      p.hp = Math.max(0, p.hp - dmg);
      p.hurtT = 0.35;
      G.floaters.push({ x: p.x, y: p.y - 62, text: `-${dmg} HP`, color: '#ff7a6b', t: 0 });
      G.audio?.bite();
      if (p.hp <= 0) { p.dead = true; G.over = true; }
    }
  }
  G.wolves = G.wolves.filter((w) => !w.felled || w.flashT > -2);
}

// ---- Briar boars: the daytime threat ------------------------------------
// Each boar holds a thicket. Wander too close and it scrapes the ground in
// warning; closer still, or linger, and it charges in a straight line.

export function createBoars(G) {
  const bushes = G.world.nodes.filter((n) => n.kind === 'bush');
  const boars = [];
  for (let i = 0; i < bushes.length && boars.length < 4; i += 5) {
    const b = bushes[i];
    boars.push({
      x: b.x + 60, y: b.y + 34, hx: b.x + 60, hy: b.y + 34,
      hp: 4, state: 'graze', t: G.rand.range(0, 3), chargeT: 0, warnT: 0,
      flashT: 0, felled: false, walkT: G.rand.range(0, 6), face: -1, vx: 0, vy: 0,
    });
  }
  return boars;
}

export function updateBoars(G, dt, active) {
  const p = G.player;
  for (const b of G.boars) {
    if (b.felled) continue;
    b.walkT += dt * 6;
    b.flashT = Math.max(0, b.flashT - dt);
    b.slowT = Math.max(0, (b.slowT || 0) - dt);
    checkTraps(G, b, true);
    if (b.felled) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (!active) {
      // Night: the boar beds down at its thicket and sleeps.
      b.state = 'sleep';
      const hd = Math.hypot(b.hx - b.x, b.hy - b.y);
      if (hd > 8) { b.x += ((b.hx - b.x) / hd) * 40 * dt; b.y += ((b.hy - b.y) / hd) * 40 * dt; }
      continue;
    }
    if (b.state === 'charge') {
      b.chargeT -= dt;
      const sm = b.slowT > 0 ? 0.45 : 1;
      b.x += b.vx * dt * sm; b.y += b.vy * dt * sm;
      if (d < 38 && b.chargeT > 0.25) {
        b.chargeT = 0;
        p.hp = Math.max(0, p.hp - BOAR_CHARGE_DAMAGE);
        p.hurtT = 0.4;
        G.floaters.push({ x: p.x, y: p.y - 62, text: `-${BOAR_CHARGE_DAMAGE} HP CHARGED!`, color: '#ff7a6b', t: 0 });
        G.audio?.bite();
        if (p.hp <= 0) { p.dead = true; G.over = true; }
      }
      if (b.chargeT <= 0) { b.state = 'graze'; b.t = 1.2; }
      continue;
    }
    if (b.state === 'warn') {
      b.warnT -= dt;
      b.face = p.x >= b.x ? 1 : -1;
      if (d > BOAR_TERRITORY + 30) { b.state = 'graze'; b.t = 1; }
      else if (b.warnT <= 0) {
        b.state = 'charge';
        b.chargeT = 0.85;
        const dl = d || 1;
        b.vx = ((p.x - b.x) / dl) * 335; b.vy = ((p.y - b.y) / dl) * 335;
      }
      continue;
    }
    // Graze: shuffle around the thicket, watch the keeper.
    b.t -= dt;
    if (b.t <= 0) {
      b.t = G.rand.range(1.6, 3.4);
      b.tx = b.hx + G.rand.range(-46, 46); b.ty = b.hy + G.rand.range(-30, 30);
    }
    if (b.tx !== undefined) {
      const dx = b.tx - b.x; const dy = b.ty - b.y; const dl = Math.hypot(dx, dy);
      if (dl > 6) { b.x += (dx / dl) * 34 * dt; b.y += (dy / dl) * 34 * dt; b.face = dx !== 0 ? Math.sign(dx) : b.face; }
    }
    if (d < BOAR_TERRITORY && !p.dead) { b.state = 'warn'; b.warnT = 0.9; }
    else if (d < 34 && !p.dead) {
      p.hp = Math.max(0, p.hp - BOAR_GORE);
      p.hurtT = 0.3;
      if (p.hp <= 0) { p.dead = true; G.over = true; }
    }
  }
  G.boars = G.boars.filter((b) => !b.felled || b.flashT > -2);
}

// ---- Gloom wraiths: the threat walls cannot stop -------------------------
// They drift straight at the keeper, through palisades and trees, but
// strong firelight unmakes their courage: inside it they slow, shiver
// and are pushed back.

export function spawnWraith(G) {
  const p = G.player;
  const a = G.rand.range(0, 6.28);
  G.wraiths.push({
    x: Math.max(50, Math.min(WORLD_W - 50, p.x + Math.cos(a) * 700)),
    y: Math.max(60, Math.min(WORLD_H - 40, p.y + Math.sin(a) * 520)),
    hp: 2, touchT: 0, flashT: 0, felled: false, ph: G.rand.range(0, 6.28),
  });
}

export function updateWraiths(G, dt) {
  const p = G.player;
  for (const w of G.wraiths) {
    if (w.felled) continue;
    w.ph += dt * 2.2;
    w.flashT = Math.max(0, w.flashT - dt);
    w.touchT = Math.max(0, w.touchT - dt);
    const dx = p.x - w.x; const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const light = lightRadiusAt(G, w.x, w.y);
    let speed = 56;
    let dirx = dx / d; let diry = dy / d;
    if (light > WRAITH_LIGHT_FEAR) { speed = -34; }        // driven back
    else if (light > 6) { speed = 13; dirx += Math.cos(w.ph * 3) * 0.4; diry += Math.sin(w.ph * 3) * 0.4; }
    w.x += dirx * speed * dt;
    w.y += diry * speed * dt + Math.sin(w.ph) * 7 * dt;
    if (d < 36 && w.touchT <= 0 && !p.dead) {
      w.touchT = 1.3;
      p.hp = Math.max(0, p.hp - WRAITH_TOUCH);
      p.hurtT = 0.35;
      G.floaters.push({ x: p.x, y: p.y - 62, text: `-${WRAITH_TOUCH} HP CHILLED`, color: '#a8c8ff', t: 0 });
      G.audio?.bite();
      if (p.hp <= 0) { p.dead = true; G.over = true; }
    }
  }
  G.wraiths = G.wraiths.filter((w) => !w.felled);
}
