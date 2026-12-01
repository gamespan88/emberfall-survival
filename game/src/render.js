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
  // Lily pads and reeds dress the pond's edge.
  let lcg = 1234567;
  const rnd = () => { lcg = (lcg * 1103515245 + 12345) & 0x7fffffff; return lcg / 0x7fffffff; };
  x.fillStyle = '#3f8f5f';
  for (let i = 0; i < 9; i++) {
    const a = rnd() * 6.29; const rr = 0.45 + rnd() * 0.4;
    const lx = pond.x + Math.cos(a) * pond.rx * rr; const ly = pond.y + Math.sin(a) * pond.ry * rr;
    x.beginPath(); x.ellipse(lx, ly, 13 + rnd() * 8, 8 + rnd() * 5, a, 0, 6.29); x.fill();
  }
  x.strokeStyle = '#4c7a38'; x.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.29;
    const lx = pond.x + Math.cos(a) * (pond.rx + 10); const ly = pond.y + Math.sin(a) * (pond.ry + 8);
    x.beginPath(); x.moveTo(lx, ly); x.quadraticCurveTo(lx + 3, ly - 14, lx + (rnd() * 8 - 4), ly - 22 - rnd() * 8); x.stroke();
  }
  // Ground speckle: thousands of tiny light and dark flecks so the meadow
  // reads as texture, not flat paint.
  for (let i = 0; i < 2600; i++) {
    const sx = rnd() * WORLD_W; const sy = rnd() * WORLD_H;
    x.fillStyle = rnd() > 0.5 ? 'rgba(255,255,220,0.05)' : 'rgba(10,40,10,0.06)';
    x.fillRect(sx, sy, 2 + rnd() * 3, 1.6 + rnd() * 2);
  }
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
  const shx = G.shakeT > 0 ? Math.sin(G.time * 74) * 5 * G.shakeT : 0;
  const shy = G.shakeT > 0 ? Math.cos(G.time * 63) * 4 * G.shakeT : 0;
  ctx.save();
  ctx.translate(-Math.round(cam.x + shx), -Math.round(cam.y + shy));
  ctx.drawImage(G.groundCanvas, 0, 0);
  drawCloudShadows(G, ctx);
  drawDawnMist(G, ctx);
  drawPondShimmer(G, ctx);
  // Everything with a ground position sorts by y so things overlap naturally.
  const drawables = [];
  for (const d of G.world.decor) drawables.push({ y: d.y, f: () => drawDecor(G, ctx, d) });
  for (const n of G.world.nodes) if (n.hp > 0) drawables.push({ y: n.y, f: () => drawNode(G, ctx, n) });
  for (const s of G.structures) drawables.push({ y: s.y + 6, f: () => drawStructure(G, ctx, s) });
  for (const w of G.wolves) if (!w.felled) drawables.push({ y: w.y, f: () => drawWolf(G, ctx, w) });
  for (const b of (G.boars || [])) if (!b.felled) drawables.push({ y: b.y, f: () => drawBoar(G, ctx, b) });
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
  drawFireSmoke(G, ctx);
  ctx.restore();
  drawLighting(G, ctx);
  // Wraiths glow through the dark: drawn over the lighting, in world space.
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  for (const w of (G.wraiths || [])) if (!w.felled) drawWraith(G, ctx, w);
  ctx.restore();
  if (G.weather.raining) drawRain(G, ctx);
}

function drawCloudShadows(G, ctx) {
  // Slow cloud shadows drift over the meadow by day — the world breathes.
  const dark = darknessOf(G.cycle);
  if (dark > 0.25) return;
  ctx.save();
  ctx.globalAlpha = 0.10 * (1 - dark * 3);
  ctx.fillStyle = '#1d3316';
  for (let i = 0; i < 4; i++) {
    const cx = ((G.time * (7 + i * 2.3) + i * 890) % (WORLD_W + 700)) - 350;
    const cy = 260 + i * 430 + Math.sin(G.time * 0.11 + i * 2.1) * 60;
    ctx.beginPath(); ctx.ellipse(cx, cy, 300 + i * 60, 120 + i * 22, 0.15, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawDawnMist(G, ctx) {
  // Morning mist: pale bands drifting low over the meadow at dawn.
  if (phaseOf(G.cycle) !== 'Dawn') return;
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#eef4ff';
  for (let i = 0; i < 5; i++) {
    const mx = ((G.time * (11 + i * 3) + i * 620) % (WORLD_W + 500)) - 250;
    const my = 200 + i * 330 + Math.sin(G.time * 0.2 + i * 1.7) * 26;
    ctx.beginPath(); ctx.ellipse(mx, my, 330, 34 + i * 6, 0, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawFireSmoke(G, ctx) {
  // Lit campfires breathe: embers rise and a thin smoke column curls up.
  for (const s of G.structures) {
    if (s.kind !== 'campfire' || s.fuel <= 0) continue;
    for (let i = 0; i < 3; i++) {
      const ph = (G.time * 0.45 + i / 3 + (s.x % 97) / 97) % 1;
      const sx = s.x + Math.sin(ph * 5 + s.y) * 9 * ph;
      const sy = s.y - 26 - ph * 64;
      ctx.globalAlpha = 0.16 * (1 - ph);
      ctx.fillStyle = '#cfd4d8';
      ctx.beginPath(); ctx.arc(sx, sy, 5 + ph * 11, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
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
  } else if (d.kind === 'fern') {
    ctx.strokeStyle = '#3e7031'; ctx.lineWidth = 2.2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(d.x, d.y);
      ctx.quadraticCurveTo(d.x + i * 5 + sway * 0.6, d.y - 10 * d.s, d.x + i * 8 + sway, d.y - 15 * d.s + Math.abs(i) * 2.4); ctx.stroke();
    }
  } else if (d.kind === 'stump') {
    ctx.fillStyle = '#7a5a36';
    ctx.beginPath(); ctx.ellipse(d.x, d.y, 11 * d.s, 6 * d.s, 0, 0, 6.29); ctx.fill();
    ctx.fillRect(d.x - 11 * d.s, d.y - 8 * d.s, 22 * d.s, 8 * d.s);
    ctx.fillStyle = '#c9a35f';
    ctx.beginPath(); ctx.ellipse(d.x, d.y - 8 * d.s, 10 * d.s, 4.6 * d.s, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#a87f45'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(d.x, d.y - 8 * d.s, 5.6 * d.s, 2.4 * d.s, 0, 0, 6.29); ctx.stroke();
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
    if (s.fuel > 0) {
      // A cook pot hangs over the fire on a tripod of sticks.
      ctx.strokeStyle = '#4a3823'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(0, -34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(0, -34); ctx.stroke();
      ctx.fillStyle = '#2e2a26';
      ctx.beginPath(); ctx.ellipse(0, -26, 10, 7, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#57493a';
      ctx.fillRect(-10, -30, 20, 4);
      ctx.fillStyle = 'rgba(255,220,160,0.75)';
      ctx.beginPath(); ctx.ellipse(0, -29, 6.4, 2.2, 0, 0, 6.29); ctx.fill();
    }
    // Fuel gauge under the fire.
    ctx.fillStyle = 'rgba(24,18,10,0.72)';
    ctx.fillRect(-18, 12, 36, 6);
    ctx.fillStyle = s.fuel < 25 ? '#ff7a6b' : '#ffb35c';
    ctx.fillRect(-17, 13, 34 * (s.fuel / 100), 4);
  } else if (s.kind === 'trap') {
    // A snare ring of pale rope on leaf litter, tilted stakes inside;
    // a sprung trap shows bloodied, snapped stakes.
    ctx.fillStyle = '#55703c';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 11, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#476331';
    ctx.beginPath(); ctx.ellipse(-6, -2, 13, 6, 0.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, 0, 21, 8.4, 0, 0, 6.29); ctx.stroke();
    const sprung = (s.cd || 0) > 0.7;
    ctx.strokeStyle = sprung ? '#a33f2a' : '#e0cba0'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 8, 3); ctx.lineTo(i * 8 + (sprung ? 5 : 1), sprung ? -7 : -17); ctx.stroke();
    }
  } else if (s.kind === 'lantern') {
    shadow(ctx, 0, 3, 12, 5);
    ctx.fillStyle = '#5f4426';
    ctx.fillRect(-3, -46, 6, 46);
    ctx.fillStyle = '#4a3520';
    ctx.fillRect(-9, -50, 18, 5);
    // The lantern cage and its steady ember.
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2.4;
    ctx.strokeRect(-8, -44, 16, 19);
    const fl = 1 + Math.sin(G.time * 9 + s.x) * 0.12;
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath(); ctx.arc(0, -34, 5.6 * fl, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(0, -34, 2.6 * fl, 0, 6.29); ctx.fill();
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
  if (w.alpha) ctx.scale(1.38, 1.38);
  shadow(ctx, 0, 3, 26, 7);
  const bob = Math.sin(w.walkT) * 2;
  ctx.fillStyle = w.flashT > 0 ? '#5a4a6b' : (w.alpha ? '#1f2133' : '#2c2f45');
  // Legs
  ctx.fillRect(-16, -12 + (bob > 0 ? 2 : 0), 6, 13);
  ctx.fillRect(10, -12 + (bob > 0 ? 0 : 2), 6, 13);
  // Body
  ctx.beginPath(); ctx.ellipse(0, -20 + bob * 0.4, 26, 12, 0, 0, 6.29); ctx.fill();
  if (w.alpha) {
    // The alpha's ember mane: a ridge of burning fur along its back.
    ctx.fillStyle = '#e2542e';
    ctx.beginPath();
    ctx.moveTo(-20, -30 + bob * 0.4);
    for (let i = 0; i < 6; i++) ctx.lineTo(-16 + i * 7, -38 - (i % 2) * 4 + bob * 0.4);
    ctx.lineTo(20, -28 + bob * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath(); ctx.ellipse(-2, -31 + bob * 0.4, 15, 3.4, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1f2133';
  }
  // Tail
  ctx.strokeStyle = w.alpha ? '#1f2133' : '#2c2f45'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-24, -24 + bob * 0.4); ctx.quadraticCurveTo(-36, -18, -34, -8 + Math.sin(w.walkT * 0.7) * 3); ctx.stroke();
  // Head
  ctx.beginPath(); ctx.ellipse(24, -26 + bob * 0.4, 12, 9, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.moveTo(30, -24 + bob * 0.4); ctx.lineTo(42, -20 + bob * 0.4); ctx.lineTo(30, -17 + bob * 0.4); ctx.closePath(); ctx.fill();
  // Ears
  ctx.beginPath(); ctx.moveTo(16, -32 + bob * 0.4); ctx.lineTo(19, -40 + bob * 0.4); ctx.lineTo(23, -33 + bob * 0.4); ctx.closePath(); ctx.fill();
  // Ember eye
  ctx.fillStyle = '#ff5340';
  ctx.beginPath(); ctx.arc(27, -27 + bob * 0.4, w.alpha ? 3.2 : 2.4, 0, 6.29); ctx.fill();
  ctx.restore();
  if (w.howlT < 0.4 && w.howlT > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 13px system-ui';
    ctx.fillText('!', w.x - 2, w.y - (w.alpha ? 66 : 52));
  }
}

function drawBoar(G, ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(b.face || 1, 1);
  shadow(ctx, 0, 3, 30, 8);
  const charging = b.state === 'charge';
  const bob = Math.sin(b.walkT * (charging ? 2.4 : 1)) * (charging ? 1.4 : 2);
  const body = b.flashT > 0 ? '#8a6a4a' : '#5d4630';
  // Legs
  ctx.fillStyle = '#4a3823';
  ctx.fillRect(-18, -13 + (bob > 0 ? 2 : 0), 7, 14);
  ctx.fillRect(12, -13 + (bob > 0 ? 0 : 2), 7, 14);
  // Barrel body
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -22 + bob * 0.4, 30, 15, 0, 0, 6.29); ctx.fill();
  // Bristle mane along the back
  ctx.strokeStyle = '#3c2d1b'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const bx = -20 + i * 7;
    ctx.beginPath(); ctx.moveTo(bx, -34 + bob * 0.4); ctx.lineTo(bx + 2, -42 - (i % 2) * 3 + bob * 0.4); ctx.stroke();
  }
  // Head with snout and tusks
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(27, -24 + bob * 0.4, 13, 10, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7d6244';
  ctx.beginPath(); ctx.ellipse(39, -21 + bob * 0.4, 6, 5, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#f2ead8'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(33, -17 + bob * 0.4); ctx.quadraticCurveTo(39, -13 + bob * 0.4, 41, -18 + bob * 0.4); ctx.stroke();
  // Ear and angry eye
  ctx.fillStyle = '#4a3823';
  ctx.beginPath(); ctx.moveTo(18, -31 + bob * 0.4); ctx.lineTo(21, -39 + bob * 0.4); ctx.lineTo(25, -32 + bob * 0.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = b.state === 'warn' || charging ? '#ffcf3f' : '#201812';
  ctx.beginPath(); ctx.arc(29, -26 + bob * 0.4, 2.4, 0, 6.29); ctx.fill();
  ctx.restore();
  if (b.state === 'warn') {
    // Ground-scrape warning: dust at the front hoof and a bold mark.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '700 15px system-ui';
    ctx.fillText('!', b.x - 2, b.y - 58);
    ctx.fillStyle = 'rgba(190,160,110,0.5)';
    ctx.beginPath(); ctx.ellipse(b.x + (b.face || 1) * 26, b.y + 2, 10, 3.4, 0, 0, 6.29); ctx.fill();
  }
  if (b.state === 'sleep') {
    ctx.fillStyle = 'rgba(230,240,255,0.8)';
    ctx.font = '700 12px system-ui';
    ctx.fillText('Z', b.x + 16, b.y - 48 + Math.sin(G.time * 1.4) * 3);
  }
}

function drawWraith(G, ctx, w) {
  const bobY = Math.sin(w.ph) * 5;
  ctx.save();
  ctx.translate(w.x, w.y + bobY);
  // Cold glow halo
  const halo = ctx.createRadialGradient(0, -26, 4, 0, -26, 44);
  halo.addColorStop(0, 'rgba(140,180,255,0.30)');
  halo.addColorStop(1, 'rgba(140,180,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, -26, 44, 0, 6.29); ctx.fill();
  // Tattered cloak body, translucent indigo
  ctx.fillStyle = w.flashT > 0 ? 'rgba(220,232,255,0.85)' : 'rgba(96,116,190,0.78)';
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.quadraticCurveTo(15, -46, 14, -22);
  ctx.quadraticCurveTo(10, -8, 6, -14 + Math.sin(w.ph * 2.6) * 3);
  ctx.quadraticCurveTo(2, -6, 0, -13 + Math.cos(w.ph * 2.2) * 3);
  ctx.quadraticCurveTo(-3, -6, -6, -14 + Math.sin(w.ph * 2.6 + 2) * 3);
  ctx.quadraticCurveTo(-11, -9, -14, -22);
  ctx.quadraticCurveTo(-15, -46, 0, -52);
  ctx.fill();
  // Hood shadow and two pale eyes
  ctx.fillStyle = 'rgba(16,20,44,0.9)';
  ctx.beginPath(); ctx.ellipse(0, -42, 8.4, 7, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#cfe6ff';
  ctx.beginPath(); ctx.arc(-3.4, -42, 1.9, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(3.4, -42, 1.9, 0, 6.29); ctx.fill();
  // Wispy trailing hands
  ctx.strokeStyle = 'rgba(150,180,240,0.65)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-12, -28); ctx.quadraticCurveTo(-20, -22 + Math.sin(w.ph * 3) * 3, -24, -14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, -28); ctx.quadraticCurveTo(20, -22 + Math.cos(w.ph * 3) * 3, 24, -14); ctx.stroke();
  ctx.restore();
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
    ctx.strokeStyle = p.hasBlade ? 'rgba(255,150,50,0.85)' : 'rgba(255,240,200,0.65)';
    ctx.lineWidth = p.hasBlade ? 7 : 5;
    ctx.beginPath(); ctx.arc(6, -24, 34, -0.9 + swing * 0.4, -0.1 + swing * 0.9); ctx.stroke();
    if (p.hasBlade) {
      ctx.strokeStyle = 'rgba(255,220,150,0.5)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(6, -24, 41, -0.8 + swing * 0.4, 0 + swing * 0.9); ctx.stroke();
    }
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
  for (const s of G.structures) if (s.kind === 'lantern') hole(s.x, s.y - 30, 148, 0.92);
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
  for (const s of G.structures) {
    if (s.kind !== 'lantern') continue;
    const sx = s.x - cam.x; const sy = s.y - cam.y - 30;
    const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, 118);
    g.addColorStop(0, 'rgba(255,170,70,0.17)');
    g.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, 118, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  // Aurora over the valley on later nights: ribbons of green and violet
  // breathing across the dark — the gloam's own weather.
  if (phaseOf(G.cycle) === 'Night' && G.day >= 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 1 ? 'rgba(150,110,255,0.10)' : 'rgba(90,255,190,0.09)';
      ctx.lineWidth = 26 - i * 6;
      ctx.beginPath();
      for (let x = -40; x <= VIEW_W + 40; x += 40) {
        const y = 60 + i * 44 + Math.sin(x * 0.006 + G.time * (0.24 + i * 0.07) + i * 2.2) * 26;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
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
