// Emberfall: boot, the day-night clock, weather, wolf pressure, input and
// the frame loop. Everything else lives in its own file; this one conducts.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_SECONDS, NIGHT_START, NIGHT_END } from './config.js';
import { makeRandom } from './random.js';
import { generateWorld, updateWorld } from './world.js';
import { createPlayer, updatePlayer, trySwing, eatBerry, eatMeat } from './player.js';
import { createMoths, updateMoths, spawnWolf, updateWolves, createBoars, updateBoars, spawnWraith, updateWraiths } from './creatures.js';
import { craft, feedFire, updateStructures } from './crafting.js';
import { createParticles, updateFloaters } from './fx.js';
import { bakeGround, drawWorld, phaseOf } from './render.js';
import { drawHUD, drawCraftPanel, drawFloaters, drawTitle, drawGameOver } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let G = null;

function init(seed) {
  const rand = makeRandom(seed);
  const world = generateWorld(rand);
  // Local playtesting hook: only with ?debug in the URL.
  setTimeout(() => { if (new URLSearchParams(location.search).has('debug')) window.__emberfall = G; }, 0);
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW_W; lightCanvas.height = VIEW_H;
  G = {
    rand, world, time: 0, cycle: 0.10, prevCycle: 0.10, day: 1,
    player: createPlayer(world.camp.x, world.camp.y),
    moths: createMoths(rand, world), wolves: [], boars: [], wraiths: [], structures: [],
    floaters: [], particles: createParticles(),
    keys: { left: false, right: false, up: false, down: false },
    camera: { x: 0, y: 0 }, lightCanvas,
    groundCanvas: bakeGround(world),
    weather: { raining: false, timer: rand.range(35, 60), drops: [] },
    banner: null, toast: '', toastT: 0,
    nights: 0, kills: 0, built: 0,
    craftOpen: false, placing: null, craftRows: [],
    started: false, over: false, audio: createAudio(),
    spawnT: 6, wraithT: 30, wolfSpawns: 0, shakeT: 0, objective: 'Chop wood, raise walls and light the campfire before dusk.',
  };
  G.boars = createBoars(G);
  for (let i = 0; i < 130; i++) G.weather.drops.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H, s: 620 + Math.random() * 260 });
  window.__emberfall = G;
  return G;
}

function setBanner(title, sub) { G.banner = { title, sub, t: 0 }; }

function updateObjective() {
  const p = G.player;
  const hasFire = G.structures.some((s) => s.kind === 'campfire');
  const phase = phaseOf(G.cycle);
  if (phase === 'Night') G.objective = 'Stay in the firelight until dawn. Feed the fire with wood (T).';
  else if (!hasFire && p.inv.wood < 5) G.objective = 'Chop pine and oak for 5 wood, then build a Campfire (C).';
  else if (!hasFire) G.objective = 'Open Build (C) and place your Campfire before dusk.';
  else if (!p.hasTorch) G.objective = 'Craft a Torch (C) — its glow keeps wolves off you anywhere.';
  else if (p.inv.berries < 2) G.objective = 'Pick berries from red bushes so hunger never empties.';
  else G.objective = 'Raise Palisade Walls before night. Wolves cannot cross them.';
}

function update(dt) {
  if (G.shotMode) return; // A staged scene holds its exact composed frame.
  G.time += dt;
  if (!G.started || G.over) return;
  G.prevCycle = G.cycle;
  G.cycle += dt / DAY_SECONDS;
  if (G.cycle >= 1) {
    G.cycle -= 1;
    G.day += 1;
    G.nights += 1;
    setBanner(`DAWN OF DAY ${G.day}`, 'You survived the night. Gather, rebuild, prepare again.');
  }
  const crossed = (mark) => G.prevCycle < mark && G.cycle >= mark;
  if (crossed(0.47)) setBanner('DUSK FALLS', 'The gloam wolves are waking. Get to your fire.');
  if (crossed(NIGHT_START)) { setBanner(`NIGHT ${G.day}`, 'Stay in the firelight. Keep the fire fed.'); G.audio.howl(); }
  if (crossed(NIGHT_END - 0.06)) setBanner('FIRST LIGHT', 'Dawn is close. Hold on.');

  // Weather: clear spells and rain spells alternate.
  G.weather.timer -= dt;
  if (G.weather.timer <= 0) {
    G.weather.raining = !G.weather.raining;
    G.weather.timer = G.weather.raining ? G.rand.range(18, 32) : G.rand.range(40, 75);
    if (G.weather.raining) setBanner('RAIN MOVES IN', 'Rain eats the fire twice as fast. Shelter if you can.');
  }
  if (G.weather.raining) {
    for (const d of G.weather.drops) {
      d.y += d.s * dt; d.x -= 130 * dt;
      if (d.y > VIEW_H) { d.y = -16; d.x = Math.random() * (VIEW_W + 120); }
    }
  }

  // Creature pressure: wolves and wraiths own the night, boars own the day.
  const phase = phaseOf(G.cycle);
  if (phase === 'Night') {
    G.spawnT -= dt;
    const alive = G.wolves.filter((w) => !w.felled).length;
    if (G.spawnT <= 0 && alive < 2 + G.day) {
      G.wolfSpawns += 1;
      const alphaDue = G.day >= 2 && G.wolfSpawns % 3 === 0 && !G.wolves.some((w) => w.alpha && !w.felled);
      spawnWolf(G, alphaDue);
      if (alphaDue) setBanner('THE ALPHA STIRS', 'A bigger shadow moves with the pack tonight.');
      G.spawnT = G.rand.range(6, 11);
    }
    G.wraithT -= dt;
    if (G.wraithT <= 0 && G.wraiths.length < 1 + Math.floor(G.day / 2)) {
      spawnWraith(G);
      G.wraithT = G.rand.range(24, 38);
    }
  } else if (phase === 'Dawn' || phase === 'Day') {
    // Daylight does not vanish the pack: it runs for the treeline and is
    // gone once it is far away. Wraiths simply unmake in the light.
    for (const w of G.wolves) if (!w.felled) w.fleeT = Math.max(w.fleeT, 0.4);
    G.wolves = G.wolves.filter((w) => w.felled || Math.hypot(w.x - G.player.x, w.y - G.player.y) < 1080);
    G.wraiths = [];
  }

  // Screen shake decays; damage in creatures.js sets it off.
  if (G.player.hurtT > 0.3) G.shakeT = Math.max(G.shakeT, 0.32);
  G.shakeT = Math.max(0, G.shakeT - dt);

  updatePlayer(G, dt);
  updateWorld(G.world, dt);
  updateStructures(G, dt);
  updateWolves(G, dt);
  updateBoars(G, dt, phase !== 'Night');
  updateWraiths(G, dt);
  updateMoths(G, dt);
  G.particles.update(dt);
  updateFloaters(G, dt);
  if (G.banner) G.banner.t += dt;
  G.toastT = Math.max(0, G.toastT - dt);
  updateObjective();
  G.camera.x = clamp(G.player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  G.camera.y = clamp(G.player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
}

function draw() {
  drawWorld(G, ctx);
  drawFloaters(G, ctx);
  drawHUD(G, ctx);
  if (G.craftOpen && !G.over) drawCraftPanel(G, ctx);
  if (G.placing) {
    ctx.fillStyle = 'rgba(26,19,12,0.85)';
    ctx.font = '700 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Click the ground to place — right-click or Esc to cancel', VIEW_W / 2, 84);
    ctx.textAlign = 'left';
  }
  if (!G.started) drawTitle(G, ctx);
  if (G.over) drawGameOver(G, ctx);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// ---- input ----
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
};
window.addEventListener('keydown', (e) => {
  if (!G) return;
  G.audio.unlock();
  if (!G.started) { G.started = true; return; }
  if (G.over) return;
  const dir = KEYMAP[e.code];
  if (dir) { G.keys[dir] = true; e.preventDefault(); return; }
  if (e.code === 'KeyE' || e.code === 'Space') { trySwing(G); e.preventDefault(); }
  else if (e.code === 'KeyF') eatBerry(G);
  else if (e.code === 'KeyR') eatMeat(G);
  else if (e.code === 'KeyT') { if (!feedFire(G)) showToast(); }
  else if (e.code === 'KeyC') { G.craftOpen = !G.craftOpen; G.placing = null; }
  else if (e.code === 'Escape') { G.craftOpen = false; G.placing = null; }
  else if (e.code.startsWith('Digit')) {
    const i = Number(e.code.slice(5)) - 1;
    const ids = ['campfire', 'torch', 'wall', 'leanto', 'trap', 'lantern', 'roast', 'roastmeat', 'blade'];
    if (G.craftOpen && ids[i]) chooseRecipe(ids[i]);
  }
});
window.addEventListener('keyup', (e) => {
  const dir = KEYMAP[e.code];
  if (dir && G) G.keys[dir] = false;
});

function showToast() { G.toastT = 2.4; }
// Crafting sets G.toast when an action cannot be done; watch for a new
// message and give it its on-screen time.
let lastToast = '';
setInterval(() => { if (G && G.toast !== lastToast) { lastToast = G.toast; G.toastT = 2.4; } }, 200);

function chooseRecipe(id) {
  if (id === 'roast' || id === 'torch' || id === 'roastmeat' || id === 'blade') {
    if (craft(G, id, 0, 0)) { /* instant recipes apply at once */ }
    else showToast();
    return;
  }
  G.placing = id;
}

canvas.addEventListener('mousedown', (e) => {
  if (!G) return;
  G.audio.unlock();
  if (!G.started) { G.started = true; return; }
  if (G.over) { init(G.rand.int(1, 99999)); G.started = true; return; }
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (VIEW_W / rect.width);
  const my = (e.clientY - rect.top) * (VIEW_H / rect.height);
  if (e.button === 2) { G.placing = null; return; }
  if (G.craftOpen) {
    for (const row of G.craftRows) {
      if (mx >= row.x && mx <= row.x + row.w && my >= row.y && my <= row.y + row.h) { chooseRecipe(row.id); return; }
    }
  }
  if (G.placing) {
    const wx = mx + G.camera.x; const wy = my + G.camera.y;
    if (craft(G, G.placing, wx, wy)) { if (!e.shiftKey) G.placing = null; }
    else showToast();
    return;
  }
  // Face the click and swing.
  G.player.face = mx + G.camera.x >= G.player.x ? 1 : -1;
  trySwing(G);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- boot ----
init(Number(params.get('seed') ?? 7));
const shot = params.get('shot');
if (shot) { G.shotMode = true; G.time = 2.4; stageShot(G, shot); }
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
