// The painter: every visual in Emberfall is drawn here, in the valley's own
// palette — meadow greens, pine shade, ember orange and gloam indigo.
// The ground is baked once to an offscreen canvas; light and weather are
// painted over the world each frame.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, NIGHT_START, NIGHT_END } from './config.js';

export function bakeGround(world) {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, '#679a4e'); g.addColorStop(0.55, '#5c8c46'); g.addColorStop(1, '#4f7d3c');
  x.fillStyle = g; x.fillRect(0, 0, WORLD_W, WORLD_H);
  for (const p of world.patches) {
    x.fillStyle = p.tone;
    x.beginPath(); x.ellipse(p.x, p.y, p.rx, p.ry, 0.4, 0, 6.29); x.fill();
  }
  // The dirt path from camp to pond.
  x.fillStyle = '#a08256';
  for (const p of world.path) { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.29); x.fill(); }
  x.fillStyle = '#96754a';
  for (const p of world.path) { x.beginPath(); x.arc(p.x + 3, p.y + 4, p.r * 0.6, 0, 6.29); x.fill(); }
  // The pond: deep rim, bright heart, a sandy shore.
  const pond = world.pond;
  x.fillStyle = '#c2a878';
  x.beginPath(); x.ellipse(pond.x, pond.y, pond.rx + 16, pond.ry + 13, 0, 0, 6.29); x.fill();
  const pg = x.createRadialGradient(pond.x - 40, pond.y - 20, 30, pond.x, pond.y, pond.rx);
  pg.addColorStop(0, '#5fb6c9'); pg.addColorStop(0.6, '#3d8fa8'); pg.addColorStop(1, '#2c6e8c');
  x.fillStyle = pg;
  x.beginPath(); x.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, 6.29); x.fill();
  return c;
}

export function phaseOf(cycle) {
  if (cycle < 0.08) return 'Dawn';
  if (cycle < 0.47) return 'Day';
  if (cycle < NIGHT_START) return 'Dusk';
  if (cycle < NIGHT_END) return 'Night';
  return 'Dawn';
}

export function darknessOf(cycle) {
  if (cycle < 0.47) return 0;
  if (cycle < NIGHT_START) return (cycle - 0.47) / (NIGHT_START - 0.47) * 0.78;
  if (cycle < NIGHT_END) return 0.78;
  return 0.78 * (1 - (cycle - NIGHT_END) / (1 - NIGHT_END));
}

export function drawWorld(G, ctx) {
  const cam = G.camera;
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  ctx.drawImage(G.groundCanvas, 0, 0);
  drawPondShimmer(G, ctx);
  // Everything with a ground position sorts by y so things overlap naturally.
  const drawables = [];
  for (const d of G.world.decor) drawables.push({ y: d.y, f: () => drawDecor(G, ctx, d) });
  for (const n of G.world.nodes) if (n.hp > 0) drawables.push({ y: n.y, f: () => drawNode(G, ctx, n) });
  for (const s of G.structures) drawables.push({ y: s.y + 6, f: () => drawStructure(G, ctx, s) });
  for (const w of G.wolves) if (!w.felled) drawables.push({ y: w.y, f: () => drawWolf(G, ctx, w) });
  drawables.push({ y: G.player.y, f: () => drawKeeper(G, ctx) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();
  // Particles ride above the world.
  for (const pt of G.particles.list) {
    ctx.globalAlpha = 1 - pt.t / pt.life;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawLighting(G, ctx);
  if (G.weather.raining) drawRain(G, ctx);
}

function drawPondShimmer(G, ctx) {
  const pond = G.world.pond;
  ctx.save();
  ctx.globalAlpha = 0.16 + Math.sin(G.time * 1.4) * 0.05;
  ctx.strokeStyle = '#dff7ff';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const yy = pond.y - 40 + i * 42 + Math.sin(G.time * 1.2 + i * 2) * 5;
    ctx.beginPath();
    ctx.ellipse(pond.x - 30 + i * 26, yy, 90 - i * 14, 10, 0, 0.3, 2.8);
    ctx.stroke();
  }
  ctx.restore();
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,30,16,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}

function drawDecor(G, ctx, d) {
  const sway = Math.sin(G.time * 1.6 + d.sway) * 2;
  if (d.kind === 'grass') {
    ctx.strokeStyle = '#4c7a38'; ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(d.x + i * 4, d.y);
      ctx.quadraticCurveTo(d.x + i * 5 + sway, d.y - 8 * d.s, d.x + i * 7 + sway * 1.6, d.y - 13 * d.s); ctx.stroke();
    }
  } else if (d.kind === 'flower') {
    ctx.strokeStyle = '#4c7a38'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + sway * 0.5, d.y - 9 * d.s); ctx.stroke();
    ctx.fillStyle = d.hue;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.29;
      ctx.beginPath(); ctx.arc(d.x + sway * 0.5 + Math.cos(a) * 3.4 * d.s, d.y - 9 * d.s + Math.sin(a) * 3.4 * d.s, 2.6 * d.s, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath(); ctx.arc(d.x + sway * 0.5, d.y - 9 * d.s, 2 * d.s, 0, 6.29); ctx.fill();
  } else if (d.kind === 'pebble') {
    ctx.fillStyle = '#9aa3a8';
    ctx.beginPath(); ctx.ellipse(d.x, d.y, 5 * d.s, 3.4 * d.s, 0.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c3ccd1';
    ctx.beginPath(); ctx.ellipse(d.x - 1.4, d.y - 1, 2.4 * d.s, 1.5 * d.s, 0.4, 0, 6.29); ctx.fill();
  } else if (d.kind === 'mushroom') {
    ctx.fillStyle = '#f2e4c8';
    ctx.fillRect(d.x - 2 * d.s, d.y - 6 * d.s, 4 * d.s, 6 * d.s);
    ctx.fillStyle = '#c8503c';
    ctx.beginPath(); ctx.arc(d.x, d.y - 6 * d.s, 6.4 * d.s, 3.14, 0); ctx.fill();
    ctx.fillStyle = '#ffe9d9';
    ctx.beginPath(); ctx.arc(d.x - 2.4 * d.s, d.y - 8.4 * d.s, 1.1 * d.s, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(d.x + 2.6 * d.s, d.y - 9.4 * d.s, 0.9 * d.s, 0, 6.29); ctx.fill();
  }
}

function drawNode(G, ctx, n) {
  const shake = n.shakeT > 0 ? Math.sin(G.time * 70) * 3 * n.shakeT : 0;
  const sway = Math.sin(G.time * 1.3 + n.sway) * 2.2;
  ctx.save();
  ctx.translate(n.x + shake, n.y);
  ctx.scale(n.scale, n.scale);
  if (n.kind === 'pine') {
    shadow(ctx, 0, 2, 26, 8);
    ctx.fillStyle = '#6d4a2c'; ctx.fillRect(-4, -26, 8, 28);
    const tiers = [['#2e5d3a', -96, 40], ['#35704a', -74, 33], ['#3f8154', -50, 25]];
    for (const [color, top, half] of tiers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(sway * (top / -60), top);
      ctx.lineTo(-half, top + 44); ctx.lineTo(half, top + 44); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,220,0.10)';
      ctx.beginPath();
      ctx.moveTo(sway * (top / -60), top);
      ctx.lineTo(0, top + 44); ctx.lineTo(half, top + 44); ctx.closePath(); ctx.fill();
    }
  } else if (n.kind === 'oak') {
    shadow(ctx, 0, 2, 30, 9);
    ctx.fillStyle = '#77522f';
    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-4, -26, -9, -40); ctx.lineTo(7, -40); ctx.quadraticCurveTo(5, -24, 8, 0); ctx.closePath(); ctx.fill();
    const blobs = [[0, -66, 34], [-26, -52, 24], [26, -54, 25], [-8, -84, 22], [14, -82, 20]];
    for (const [bx, by, br] of blobs) {
      ctx.fillStyle = '#4d7f3c';
      ctx.beginPath(); ctx.arc(bx + sway * 0.6, by, br, 0, 6.29); ctx.fill();
    }
    for (const [bx, by, br] of blobs) {
      ctx.fillStyle = 'rgba(190,230,150,0.35)';
      ctx.beginPath(); ctx.arc(bx - br * 0.3 + sway * 0.6, by - br * 0.35, br * 0.45, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#c8503c';
    for (const [ax, ay] of [[-18, -58], [10, -70], [22, -44]]) { ctx.beginPath(); ctx.arc(ax + sway * 0.6, ay, 3, 0, 6.29); ctx.fill(); }
  } else if (n.kind === 'rock') {
    shadow(ctx, 0, 2, 26, 8);
    ctx.fillStyle = '#8d979e';
    ctx.beginPath();
    ctx.moveTo(-24, 0); ctx.lineTo(-16, -20); ctx.lineTo(2, -30); ctx.lineTo(20, -16); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#aeb8be';
    ctx.beginPath();
    ctx.moveTo(-16, -20); ctx.lineTo(2, -30); ctx.lineTo(8, -12); ctx.lineTo(-6, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#79838a';
    ctx.beginPath();
    ctx.moveTo(8, -12); ctx.lineTo(20, -16); ctx.lineTo(24, 0); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill();
  } else if (n.kind === 'bush') {
    shadow(ctx, 0, 2, 22, 7);
    for (const [bx, by, br] of [[0, -14, 17], [-13, -9, 12], [13, -9, 12]]) {
      ctx.fillStyle = '#3f7031';
      ctx.beginPath(); ctx.arc(bx + sway * 0.4, by, br, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(190,230,150,0.30)';
      ctx.beginPath(); ctx.arc(bx - 4 + sway * 0.4, by - 5, br * 0.5, 0, 6.29); ctx.fill();
    }
    if (n.hp > 0) {
      ctx.fillStyle = '#e2543e';
      for (const [bx, by] of [[-9, -18], [4, -24], [11, -13], [-2, -10], [7, -19]]) { ctx.beginPath(); ctx.arc(bx + sway * 0.4, by, 3.4, 0, 6.29); ctx.fill(); }
      ctx.fillStyle = '#ff9d8a';
      for (const [bx, by] of [[-10, -19], [3, -25]]) { ctx.beginPath(); ctx.arc(bx + sway * 0.4, by, 1.4, 0, 6.29); ctx.fill(); }
    }
  }
  ctx.restore();
  if (n.shakeT > 0) n.shakeT = Math.max(0, n.shakeT - 0.016);
  // A small health pips row over a damaged node.
  if (n.hp < n.maxHp && n.hp > 0) {
    ctx.fillStyle = 'rgba(24,18,10,0.72)';
    ctx.fillRect(n.x - 16, n.y - 108 * n.scale, 32, 6);
    ctx.fillStyle = '#ffb35c';
    ctx.fillRect(n.x - 15, n.y - 108 * n.scale + 1, 30 * (n.hp / n.maxHp), 4);
  }
}

function drawStructure(G, ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.kind === 'campfire') {
    shadow(ctx, 0, 4, 30, 9);
    ctx.fillStyle = '#8d979e';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.29;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 24, Math.sin(a) * 8 + 2, 5.4, 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(11, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, 2); ctx.lineTo(-11, -4); ctx.stroke();
    if (s.fuel > 0) {
      const fl = 1 + Math.sin(G.time * 11 + s.x) * 0.14;
      const flame = (r, h, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -h * fl);
        ctx.quadraticCurveTo(r, -h * 0.4, r * 0.72, 0);
        ctx.quadraticCurveTo(0, -h * 0.18, -r * 0.72, 0);
        ctx.quadraticCurveTo(-r, -h * 0.4, 0, -h * fl);
        ctx.fill();
      };
      flame(13, 40, '#e86a17');
      flame(9, 30, '#ffb35c');
      flame(5, 19, '#ffe9a8');
      if (Math.random() < 0.3) G.particles.ember(s.x, s.y - 26);
    } else {
      ctx.strokeStyle = 'rgba(220,220,220,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(6, -22, 2, -34); ctx.stroke();
    }
    // Fuel gauge under the fire.
    ctx.fillStyle = 'rgba(24,18,10,0.72)';
    ctx.fillRect(-18, 12, 36, 6);
    ctx.fillStyle = s.fuel < 25 ? '#ff7a6b' : '#ffb35c';
    ctx.fillRect(-17, 13, 34 * (s.fuel / 100), 4);
  } else if (s.kind === 'wall') {
    shadow(ctx, 0, 3, 30, 8);
    ctx.fillStyle = '#7d5a33';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 17 - 7, 2); ctx.lineTo(i * 17, -34); ctx.lineTo(i * 17 + 7, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#96754a';
      ctx.fillRect(i * 17 - 7, -8, 14, 4);
      ctx.fillStyle = '#7d5a33';
    }
    ctx.fillStyle = '#5f4426';
    ctx.fillRect(-26, -20, 52, 5);
  } else if (s.kind === 'leanto') {
    shadow(ctx, 0, 4, 44, 11);
    ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-30, -44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(30, -44); ctx.stroke();
    ctx.fillStyle = '#63924c';
    ctx.beginPath();
    ctx.moveTo(-44, -38); ctx.lineTo(0, -62); ctx.lineTo(44, -38); ctx.lineTo(36, -30); ctx.lineTo(0, -50); ctx.lineTo(-36, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#77a75e';
    ctx.beginPath();
    ctx.moveTo(-44, -38); ctx.lineTo(0, -62); ctx.lineTo(10, -52); ctx.lineTo(-30, -32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e2418';
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(0, -26); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a35f';
    ctx.fillRect(-11, -6, 22, 5);
  }
  ctx.restore();
}

function drawWolf(G, ctx, w) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.scale(w.face || 1, 1);
  shadow(ctx, 0, 3, 26, 7);
  const bob = Math.sin(w.walkT) * 2;
  ctx.fillStyle = w.flashT > 0 ? '#5a4a6b' : '#2c2f45';
  // Legs
  ctx.fillRect(-16, -12 + (bob > 0 ? 2 : 0), 6, 13);
  ctx.fillRect(10, -12 + (bob > 0 ? 0 : 2), 6, 13);
  // Body
  ctx.beginPath(); ctx.ellipse(0, -20 + bob * 0.4, 26, 12, 0, 0, 6.29); ctx.fill();
  // Tail
  ctx.strokeStyle = '#2c2f45'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-24, -24 + bob * 0.4); ctx.quadraticCurveTo(-36, -18, -34, -8 + Math.sin(w.walkT * 0.7) * 3); ctx.stroke();
  // Head
  ctx.beginPath(); ctx.ellipse(24, -26 + bob * 0.4, 12, 9, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.moveTo(30, -24 + bob * 0.4); ctx.lineTo(42, -20 + bob * 0.4); ctx.lineTo(30, -17 + bob * 0.4); ctx.closePath(); ctx.fill();
  // Ears
  ctx.beginPath(); ctx.moveTo(16, -32 + bob * 0.4); ctx.lineTo(19, -40 + bob * 0.4); ctx.lineTo(23, -33 + bob * 0.4); ctx.closePath(); ctx.fill();
  // Ember eye
  ctx.fillStyle = '#ff5340';
  ctx.beginPath(); ctx.arc(27, -27 + bob * 0.4, 2.4, 0, 6.29); ctx.fill();
  ctx.restore();
  if (w.howlT < 0.4 && w.howlT > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 13px system-ui';
    ctx.fillText('!', w.x - 2, w.y - 52);
  }
}

function drawKeeper(G, ctx) {
  const p = G.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  shadow(ctx, 0, 3, 17, 6);
  const bob = p.moving ? Math.sin(p.walkT) * 2.4 : Math.sin(G.time * 2) * 0.8;
  ctx.scale(p.face, 1);
  // Legs
  ctx.fillStyle = '#4a3626';
  const lp = p.moving ? Math.sin(p.walkT) * 6 : 0;
  ctx.fillRect(-8 + lp * 0.5, -12, 6, 12);
  ctx.fillRect(3 - lp * 0.5, -12, 6, 12);
  // Cloak: a warm ember-orange robe with a shaded fold.
  const cg = ctx.createLinearGradient(0, -46, 0, -8);
  cg.addColorStop(0, '#e87f2e'); cg.addColorStop(1, '#b5501c');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(0, -48 + bob * 0.3);
  ctx.quadraticCurveTo(13, -40, 11, -10);
  ctx.quadraticCurveTo(0, -5, -11, -10);
  ctx.quadraticCurveTo(-13, -40, 0, -48 + bob * 0.3);
  ctx.fill();
  ctx.fillStyle = 'rgba(90,30,5,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, -46 + bob * 0.3); ctx.quadraticCurveTo(4, -30, 3, -9); ctx.lineTo(-3, -9); ctx.quadraticCurveTo(-3, -30, 0, -46 + bob * 0.3); ctx.fill();
  // Belt and satchel
  ctx.fillStyle = '#5f4426'; ctx.fillRect(-10, -22, 20, 4);
  ctx.fillStyle = '#8a6a3b'; ctx.fillRect(6, -20, 8, 9);
  // Hood and face
  ctx.fillStyle = '#8a3f16';
  ctx.beginPath(); ctx.arc(0, -50 + bob * 0.3, 10.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(1.5, -48.5 + bob * 0.3, 6.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a3f16';
  ctx.beginPath(); ctx.arc(0, -53 + bob * 0.3, 10.5, 3.35, 6.0); ctx.fill();
  // Lantern staff in the front hand; the axe swings when gathering.
  const swing = p.swingT > 0 ? Math.sin((1 - p.swingT) * Math.PI) : 0;
  ctx.strokeStyle = '#6d4a2c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const hx = 13; const hy = -26 + bob * 0.3;
  ctx.beginPath(); ctx.moveTo(hx - 4, hy + 12); ctx.lineTo(hx + 5, hy - 20 - swing * 16); ctx.stroke();
  if (p.hasTorch) {
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath(); ctx.arc(hx + 6, hy - 26 - swing * 16, 5.4 + Math.sin(G.time * 12) * 0.8, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(hx + 6, hy - 26 - swing * 16, 2.4, 0, 6.29); ctx.fill();
  } else {
    // Lantern: a small brass cage with an ember inside.
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2.4;
    ctx.strokeRect(hx + 1, hy - 30 - swing * 16, 10, 13);
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath(); ctx.arc(hx + 6, hy - 23 - swing * 16, 3, 0, 6.29); ctx.fill();
  }
  if (swing > 0) {
    ctx.strokeStyle = 'rgba(255,240,200,0.65)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(6, -24, 34, -0.9 + swing * 0.4, -0.1 + swing * 0.9); ctx.stroke();
  }
  ctx.restore();
  if (p.hurtT > 0) {
    ctx.strokeStyle = `rgba(255,60,40,${p.hurtT})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y - 26, 24, 0, 6.29); ctx.stroke();
  }
}

function drawLighting(G, ctx) {
  const dark = darknessOf(G.cycle);
  const cam = G.camera;
  // Warm tint at dusk, cool at dawn.
  if (G.cycle > 0.44 && G.cycle < 0.66) {
    ctx.fillStyle = `rgba(255,130,50,${0.16 * (1 - Math.abs(G.cycle - 0.55) / 0.11)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (dark <= 0.01) { drawMoths(G, ctx, 0.25); return; }
  const lc = G.lightCanvas;
  const lx = lc.getContext('2d');
  lx.clearRect(0, 0, VIEW_W, VIEW_H);
  lx.fillStyle = `rgba(9,11,38,${dark})`;
  lx.fillRect(0, 0, VIEW_W, VIEW_H);
  lx.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, r, strength) => {
    const sx = wx - cam.x; const sy = wy - cam.y;
    const g = lx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lx.fillStyle = g;
    lx.beginPath(); lx.arc(sx, sy, r, 0, 6.29); lx.fill();
  };
  for (const s of G.structures) if (s.kind === 'campfire' && s.fuel > 0) hole(s.x, s.y - 8, 175, 0.95);
  hole(G.player.x, G.player.y - 20, G.player.hasTorch ? 128 : 62, 0.8);
  lx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lc, 0, 0);
  // Warm glow tint inside the firelight.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of G.structures) {
    if (s.kind !== 'campfire' || s.fuel <= 0) continue;
    const sx = s.x - cam.x; const sy = s.y - cam.y - 8;
    const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
    g.addColorStop(0, 'rgba(255,150,50,0.20)');
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, 150, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  // The moon, only once night has truly fallen, below the weather card.
  if (G.cycle >= 0.58) {
    ctx.fillStyle = '#e8ecf7';
    ctx.beginPath(); ctx.arc(VIEW_W - 116, 122, 21, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(9,11,38,0.9)';
    ctx.beginPath(); ctx.arc(VIEW_W - 127, 114, 18, 0, 6.29); ctx.fill();
  }
  drawMoths(G, ctx, 1);
}

function drawMoths(G, ctx, alpha) {
  const cam = G.camera;
  ctx.save();
  for (const m of G.moths) {
    const sx = m.x - cam.x; const sy = m.y - cam.y;
    if (sx < -10 || sy < -10 || sx > VIEW_W + 10 || sy > VIEW_H + 10) continue;
    const tw = 0.55 + Math.sin(G.time * 3 + m.ph * 4) * 0.45;
    ctx.globalAlpha = alpha * tw;
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, 6.29); ctx.fill();
    ctx.globalAlpha = alpha * tw * 0.25;
    ctx.beginPath(); ctx.arc(sx, sy, 6.4, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawRain(G, ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(40,60,110,0.13)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(190,220,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const drop of G.weather.drops) {
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - 4, drop.y + 15);
  }
  ctx.stroke();
  ctx.restore();
}
