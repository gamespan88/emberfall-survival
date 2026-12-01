// The HUD, drawn in the valley's own materials: dark bark panels, ember
// trim, parchment text. Health and hunger read at a glance; the hotbar,
// the sun-moon dial and the objective card are always on screen.

import { VIEW_W, VIEW_H, RECIPES } from './config.js';
import { phaseOf } from './render.js';
import { canAfford, litCampfireNear } from './crafting.js';

const BARK = 'rgba(26,19,12,0.86)';
const BARK_EDGE = '#8a6a3b';
const PARCH = '#f5e6c4';
const EMBER = '#ffb35c';

export function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = BARK;
  ctx.strokeStyle = BARK_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,179,92,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, r - 3); ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, back = 'rgba(0,0,0,0.55)') {
  ctx.fillStyle = back;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * frac), h - 3, (h - 3) / 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.roundRect(x + 3, y + 2.5, Math.max(4, (w - 8) * frac), (h - 3) / 2.4, 3); ctx.fill();
  }
}

export function drawHeart(ctx, x, y, s) {
  ctx.fillStyle = '#ff6b57';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.15, y + s * 0.1, x - s * 0.55, y - s * 0.8, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 0.8, x + s * 1.15, y + s * 0.1, x, y + s * 0.85);
  ctx.fill();
}

export function drawDrumstick(ctx, x, y, s) {
  ctx.fillStyle = '#e8a04c';
  ctx.beginPath(); ctx.ellipse(x - s * 0.15, y - s * 0.15, s * 0.62, s * 0.48, -0.7, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#f5e6c4'; ctx.lineWidth = s * 0.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + s * 0.2, y + s * 0.2); ctx.lineTo(x + s * 0.55, y + s * 0.55); ctx.stroke();
  ctx.fillStyle = '#f5e6c4';
  ctx.beginPath(); ctx.arc(x + s * 0.62, y + s * 0.5, s * 0.2, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.68, s * 0.2, 0, 6.29); ctx.fill();
}

export function drawItemIcon(ctx, item, x, y, s) {
  if (item === 'wood') {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = s * 0.52; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - s * 0.55, y + s * 0.3); ctx.lineTo(x + s * 0.45, y - s * 0.4); ctx.stroke();
    ctx.strokeStyle = '#a9743f'; ctx.lineWidth = s * 0.4;
    ctx.beginPath(); ctx.moveTo(x - s * 0.5, y + s * 0.42); ctx.lineTo(x + s * 0.55, y - s * 0.2); ctx.stroke();
    ctx.fillStyle = '#d9b380';
    ctx.beginPath(); ctx.arc(x + s * 0.5, y - s * 0.32, s * 0.21, 0, 6.29); ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = '#9aa3a8';
    ctx.beginPath();
    ctx.moveTo(x - s * 0.6, y + s * 0.45); ctx.lineTo(x - s * 0.35, y - s * 0.3); ctx.lineTo(x + s * 0.15, y - s * 0.55); ctx.lineTo(x + s * 0.6, y + s * 0.05); ctx.lineTo(x + s * 0.45, y + s * 0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c3ccd1';
    ctx.beginPath(); ctx.moveTo(x - s * 0.35, y - s * 0.3); ctx.lineTo(x + s * 0.15, y - s * 0.55); ctx.lineTo(x + s * 0.28, y - s * 0.05); ctx.lineTo(x - s * 0.1, y + s * 0.02); ctx.closePath(); ctx.fill();
  } else if (item === 'berries') {
    ctx.fillStyle = '#e2543e';
    for (const [ox, oy] of [[-0.3, 0.05], [0.22, -0.18], [0.05, 0.32]]) {
      ctx.beginPath(); ctx.arc(x + ox * s, y + oy * s, s * 0.3, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#ff9d8a';
    ctx.beginPath(); ctx.arc(x - s * 0.38, y - s * 0.02, s * 0.1, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#4d7f3c'; ctx.lineWidth = s * 0.14;
    ctx.beginPath(); ctx.moveTo(x + s * 0.2, y - s * 0.42); ctx.quadraticCurveTo(x + s * 0.05, y - s * 0.2, x - s * 0.05, y - s * 0.05); ctx.stroke();
  } else if (item === 'meat') {
    ctx.fillStyle = '#b5502e';
    ctx.beginPath(); ctx.ellipse(x - s * 0.08, y - s * 0.08, s * 0.44, s * 0.34, -0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#d96f45';
    ctx.beginPath(); ctx.ellipse(x - s * 0.16, y - s * 0.16, s * 0.24, s * 0.16, -0.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#f2e4c8'; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + s * 0.22, y + s * 0.16); ctx.lineTo(x + s * 0.5, y + s * 0.44); ctx.stroke();
    ctx.fillStyle = '#f2e4c8';
    ctx.beginPath(); ctx.arc(x + s * 0.52, y + s * 0.46, s * 0.13, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * 0.4, y + s * 0.56, s * 0.11, 0, 6.29); ctx.fill();
  } else if (item === 'shards') {
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.58); ctx.lineTo(x + s * 0.4, y); ctx.lineTo(x, y + s * 0.58); ctx.lineTo(x - s * 0.4, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.3); ctx.lineTo(x + s * 0.2, y); ctx.lineTo(x, y + s * 0.3); ctx.lineTo(x - s * 0.2, y); ctx.closePath(); ctx.fill();
  } else if (item === 'flame') {
    ctx.fillStyle = '#e86a17';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.62);
    ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.05, x + s * 0.34, y + s * 0.3);
    ctx.quadraticCurveTo(x, y + s * 0.55, x - s * 0.34, y + s * 0.3);
    ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.05, x, y - s * 0.62);
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.15);
    ctx.quadraticCurveTo(x + s * 0.26, y + s * 0.12, x, y + s * 0.38);
    ctx.quadraticCurveTo(x - s * 0.26, y + s * 0.12, x, y - s * 0.15);
    ctx.fill();
  }
}

export function drawHUD(G, ctx) {
  const p = G.player;
  // --- top-left: portrait, health, hunger ---
  panel(ctx, 16, 14, 252, 86);
  ctx.fillStyle = '#8a3f16';
  ctx.beginPath(); ctx.arc(52, 57, 26, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e87f2e';
  ctx.beginPath(); ctx.arc(52, 57, 22, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(53, 54, 10, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a3f16';
  ctx.beginPath(); ctx.arc(52, 50, 12, 3.4, 6.1); ctx.fill();
  ctx.fillStyle = '#5f2c0d';
  ctx.fillRect(44, 66, 16, 8);
  drawHeart(ctx, 92, 40, 9);
  ctx.fillStyle = PARCH; ctx.font = '700 13px system-ui';
  ctx.fillText('HEALTH', 106, 45);
  ctx.textAlign = 'right'; ctx.fillText(String(Math.ceil(p.hp)), 258, 45); ctx.textAlign = 'left';
  bar(ctx, 90, 50, 168, 13, p.hp / 100, p.hp < 30 ? (Math.sin(G.time * 8) > 0 ? '#ff5340' : '#c22e1f') : '#e8503a');
  drawDrumstick(ctx, 92, 76, 10);
  ctx.fillStyle = PARCH; ctx.font = '700 13px system-ui';
  ctx.fillText('HUNGER', 106, 79);
  ctx.textAlign = 'right'; ctx.fillText(String(Math.ceil(p.hunger)), 258, 79); ctx.textAlign = 'left';
  bar(ctx, 90, 84 - 0, 168, 13, p.hunger / 100, p.hunger < 25 ? (Math.sin(G.time * 8) > 0 ? '#ffb35c' : '#c77f1f') : '#e8a04c');

  // --- top-center: day dial ---
  panel(ctx, VIEW_W / 2 - 118, 14, 236, 62);
  ctx.fillStyle = EMBER; ctx.font = '800 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`DAY ${G.day}`, VIEW_W / 2 - 30, 40);
  ctx.fillStyle = PARCH; ctx.font = '600 13px system-ui';
  ctx.fillText(phaseOf(G.cycle).toUpperCase(), VIEW_W / 2 - 30, 60);
  // Sun-moon dial: a dot travels the arc with the cycle.
  const cx = VIEW_W / 2 + 66; const cy = 52; const r = 21;
  ctx.strokeStyle = 'rgba(245,230,196,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.stroke();
  const a = -Math.PI * 0.75 + G.cycle * Math.PI * 2;
  const isNight = G.cycle >= 0.60 && G.cycle < 0.96;
  ctx.fillStyle = isNight ? '#dfe7ff' : '#ffd94d';
  ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 6.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = isNight ? '#8fa3d9' : '#ffb35c';
  ctx.font = '800 10px system-ui';
  ctx.fillText(isNight ? 'MOON' : 'SUN', cx, cy + 3.5);
  ctx.textAlign = 'left';

  // --- top-right: weather and tally ---
  panel(ctx, VIEW_W - 216, 14, 200, 62);
  ctx.fillStyle = PARCH; ctx.font = '700 13px system-ui';
  if (G.weather.raining) {
    ctx.fillStyle = '#9fc6ff';
    ctx.beginPath(); ctx.ellipse(VIEW_W - 188, 38, 13, 8, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(VIEW_W - 176, 34, 10, 7, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#9fc6ff'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(VIEW_W - 192 + i * 9, 48); ctx.lineTo(VIEW_W - 195 + i * 9, 56); ctx.stroke(); }
    ctx.fillStyle = PARCH;
    ctx.fillText('RAIN — fire fades fast', VIEW_W - 160, 44);
  } else {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(VIEW_W - 184, 40, 8, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const aa = (i / 8) * 6.29;
      ctx.beginPath(); ctx.moveTo(VIEW_W - 184 + Math.cos(aa) * 11, 40 + Math.sin(aa) * 11);
      ctx.lineTo(VIEW_W - 184 + Math.cos(aa) * 14.5, 40 + Math.sin(aa) * 14.5); ctx.stroke();
    }
    ctx.fillStyle = PARCH;
    ctx.fillText('CLEAR SKIES', VIEW_W - 160, 45);
  }
  ctx.fillStyle = EMBER; ctx.font = '700 12.5px system-ui';
  ctx.fillText(`Nights survived ${G.nights} · Felled ${G.kills}`, VIEW_W - 196, 66);

  drawThreatPips(G, ctx);
  drawDamageVignette(G, ctx);

  // --- bottom-left: objective ---
  panel(ctx, 16, VIEW_H - 96, 300, 80);
  ctx.fillStyle = EMBER; ctx.font = '800 12px system-ui';
  ctx.fillText('TONIGHT YOU NEED', 30, VIEW_H - 72);
  ctx.fillStyle = PARCH; ctx.font = '600 14.5px system-ui';
  wrapText(ctx, G.objective, 30, VIEW_H - 52, 272, 18);

  // --- bottom-center: hotbar ---
  const slots = [
    { item: 'wood', n: p.inv.wood, key: 'E gather' },
    { item: 'stone', n: p.inv.stone, key: '' },
    { item: 'berries', n: p.inv.berries, key: 'F eat' },
    { item: 'meat', n: p.inv.meat, key: 'R eat' },
    { item: 'shards', n: p.inv.shards, key: '◆ shards' },
    { item: 'flame', n: p.hasTorch || p.hasBlade ? '' : '—', key: p.hasBlade ? 'EMBER BLADE' : (p.hasTorch ? 'TORCH' : '') },
  ];
  const sw = 74; const total = slots.length * sw + (slots.length - 1) * 8;
  let sx = VIEW_W / 2 - total / 2;
  panel(ctx, sx - 10, VIEW_H - 96, total + 20, 80);
  for (const s of slots) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.strokeStyle = 'rgba(245,230,196,0.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(sx, VIEW_H - 86, sw, 58, 9); ctx.fill(); ctx.stroke();
    drawItemIcon(ctx, s.item, sx + 24, VIEW_H - 57, 17);
    ctx.fillStyle = PARCH; ctx.font = '800 19px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(String(s.n), sx + sw - 8, VIEW_H - 48);
    ctx.textAlign = 'left';
    if (s.key) { ctx.fillStyle = 'rgba(245,230,196,0.66)'; ctx.font = '600 10.5px system-ui'; ctx.fillText(s.key, sx + 8, VIEW_H - 34); }
    sx += sw + 8;
  }

  // --- banner, toast, floaters ---
  if (G.banner && G.banner.t < 3.6) {
    const a = G.banner.t < 0.3 ? G.banner.t / 0.3 : G.banner.t > 3 ? (3.6 - G.banner.t) / 0.6 : 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, a);
    panel(ctx, VIEW_W / 2 - 260, 96, 520, 56);
    ctx.fillStyle = EMBER; ctx.font = '800 21px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(G.banner.title, VIEW_W / 2, 122);
    ctx.fillStyle = PARCH; ctx.font = '600 13.5px system-ui';
    ctx.fillText(G.banner.sub, VIEW_W / 2, 142);
    ctx.restore(); ctx.textAlign = 'left';
  }
  if (G.toastT > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, G.toastT);
    ctx.font = '700 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(G.toast, VIEW_W / 2, VIEW_H - 116);
    ctx.restore(); ctx.textAlign = 'left';
  }
  // Danger pulse when a wolf is close in the dark.
  const wolfNear = G.wolves.some((w) => !w.felled && Math.hypot(w.x - p.x, w.y - p.y) < 210);
  if (wolfNear && G.cycle >= 0.55) {
    ctx.strokeStyle = `rgba(255,60,40,${0.25 + Math.sin(G.time * 5) * 0.15})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, VIEW_W - 10, VIEW_H - 10);
  }
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, y); line = ''; y += lh; }
    line += w + ' ';
  }
  ctx.fillText(line.trim(), x, y);
}

export function drawCraftPanel(G, ctx) {
  const w = 348; const x = VIEW_W - w - 16; let y = 96;
  panel(ctx, x, y, w, 478);
  ctx.fillStyle = EMBER; ctx.font = '800 17px system-ui';
  ctx.fillText('BUILD & CRAFT', x + 18, y + 32);
  ctx.fillStyle = 'rgba(245,230,196,0.7)'; ctx.font = '600 12px system-ui';
  ctx.fillText('Click a recipe, then click the ground to place it.', x + 18, y + 52);
  y += 64;
  RECIPES.forEach((r, i) => {
    const afford = canAfford(G.player, r);
    const selected = G.placing === r.id;
    ctx.fillStyle = selected ? 'rgba(255,179,92,0.20)' : 'rgba(0,0,0,0.35)';
    ctx.strokeStyle = selected ? EMBER : 'rgba(245,230,196,0.25)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.beginPath(); ctx.roundRect(x + 12, y, w - 24, 40, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = afford ? PARCH : 'rgba(245,230,196,0.45)';
    ctx.font = '800 13.5px system-ui';
    ctx.fillText(`${i + 1}. ${r.name}`, x + 24, y + 17);
    ctx.font = '600 10.5px system-ui';
    ctx.fillStyle = 'rgba(245,230,196,0.75)';
    const blurb = (r.id === 'roast' || r.id === 'roastmeat') && !litCampfireNear(G, 130) ? 'Needs a lit campfire near you to cook.' : r.blurb;
    ctx.fillText(blurb.slice(0, 46), x + 24, y + 32);
    // Cost icons on the right.
    let cx = x + w - 24;
    ctx.textAlign = 'right';
    for (const [item, n] of Object.entries(r.cost).reverse()) {
      ctx.fillStyle = G.player.inv[item] >= n ? '#9fe870' : '#ff7a6b';
      ctx.font = '800 12px system-ui';
      ctx.fillText(String(n), cx, y + 19);
      drawItemIcon(ctx, item, cx - 15, y + 13, 9);
      cx -= 48;
    }
    ctx.textAlign = 'left';
    G.craftRows[i] = { x: x + 12, y, w: w - 24, h: 40, id: r.id };
    y += 45;
  });
}

export function drawFloaters(G, ctx) {
  const cam = G.camera;
  ctx.font = '800 15px system-ui';
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    ctx.fillStyle = 'rgba(20,14,6,0.8)';
    const wdt = ctx.measureText(f.text).width + 14;
    ctx.beginPath(); ctx.roundRect(f.x - cam.x - wdt / 2, f.y - cam.y - 13, wdt, 21, 7); ctx.fill();
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y + 2);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawTitle(G, ctx) {
  ctx.fillStyle = 'rgba(10,14,8,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb35c';
  ctx.font = '900 84px system-ui';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 240);
  ctx.fillStyle = '#f5e6c4';
  ctx.font = '600 21px system-ui';
  ctx.fillText('Gather by day. Build before dusk. Keep the fire alive at night.', VIEW_W / 2, 282);
  panel(ctx, VIEW_W / 2 - 250, 330, 500, 128);
  ctx.fillStyle = '#f5e6c4'; ctx.font = '600 16.5px system-ui';
  ctx.fillText('WASD / arrows — move        E or click — gather & swing', VIEW_W / 2, 366);
  ctx.fillText('C — build & craft        F — eat berries        T — feed the fire', VIEW_W / 2, 396);
  ctx.fillText('The gloam wolves hunt in the dark. Firelight is life.', VIEW_W / 2, 426);
  ctx.fillStyle = '#ffb35c'; ctx.font = '800 20px system-ui';
  ctx.fillText('CLICK OR PRESS ANY KEY TO BEGIN', VIEW_W / 2, 520);
  ctx.textAlign = 'left';
}

export function drawGameOver(G, ctx) {
  ctx.fillStyle = 'rgba(8,6,14,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff7a6b'; ctx.font = '900 58px system-ui';
  ctx.fillText('THE FIRE WENT OUT', VIEW_W / 2, 250);
  ctx.fillStyle = '#f5e6c4'; ctx.font = '600 20px system-ui';
  ctx.fillText(`You survived ${G.nights} night${G.nights === 1 ? '' : 's'} and reached day ${G.day}.`, VIEW_W / 2, 300);
  ctx.fillText(`Gathered ${G.player.gathered} resources · built ${G.built} structures · felled ${G.kills} creatures`, VIEW_W / 2, 334);
  ctx.fillStyle = '#ffb35c'; ctx.font = '800 19px system-ui';
  ctx.fillText('CLICK TO TRY AGAIN', VIEW_W / 2, 420);
  ctx.textAlign = 'left';
}

// Threat pips: a red arrow on the screen edge for every hunter still
// off-screen, so danger is announced before it arrives.
function drawThreatPips(G, ctx) {
  if (!G.started || G.over) return;
  const p = G.player;
  const threats = [];
  for (const w of G.wolves) if (!w.felled) threats.push({ x: w.x, y: w.y, color: w.alpha ? '#ff2e1f' : '#ff5340' });
  for (const w of (G.wraiths || [])) if (!w.felled) threats.push({ x: w.x, y: w.y, color: '#7fb2ff' });
  for (const t of threats) {
    const sx = t.x - G.camera.x; const sy = t.y - G.camera.y;
    if (sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20) continue;
    const cx = Math.max(26, Math.min(VIEW_W - 26, sx));
    const cy = Math.max(96, Math.min(VIEW_H - 26, sy));
    const a = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.globalAlpha = 0.65 + Math.sin(G.time * 5) * 0.25;
    ctx.fillStyle = t.color;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

// A red edge-flash the moment the keeper is hurt, and a slow pulse while
// health is low: damage you can feel without reading the bar.
function drawDamageVignette(G, ctx) {
  const p = G.player;
  const hurt = Math.max(0, p.hurtT) / 0.35;
  const low = p.hp <= 30 && !p.dead ? 0.16 + Math.sin(G.time * 4.2) * 0.07 : 0;
  const a = Math.max(hurt * 0.34, low);
  if (a <= 0.01) return;
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.36, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.78);
  g.addColorStop(0, 'rgba(160,20,10,0)');
  g.addColorStop(1, `rgba(160,20,10,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
