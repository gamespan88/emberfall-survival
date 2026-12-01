// Crafting and building: recipes turn gathered wood, stone and berries into
// the structures that answer the night — fire, torch, walls and shelter.

import { RECIPES, FIRE_FUEL_MAX, ROAST_HUNGER, ROAST_HEAL, ROAST_MEAT_HUNGER, ROAST_MEAT_HEAL } from './config.js';

export function canAfford(player, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => player.inv[item] >= n);
}

export function litCampfireNear(G, range) {
  return G.structures.find((s) => s.kind === 'campfire' && s.fuel > 0 && Math.hypot(s.x - G.player.x, s.y - G.player.y) < range);
}

export function craft(G, recipeId, placeX, placeY) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  const p = G.player;
  if (!recipe || !canAfford(p, recipe)) return false;
  if (recipeId === 'roast') {
    if (!litCampfireNear(G, 130)) { G.toast = 'Roasting needs a lit campfire near you'; return false; }
    pay(p, recipe);
    p.hunger = Math.min(100, p.hunger + ROAST_HUNGER);
    p.hp = Math.min(100, p.hp + ROAST_HEAL);
    G.floaters.push({ x: p.x, y: p.y - 58, text: `+${ROAST_HUNGER} FOOD  +${ROAST_HEAL} HP`, color: '#9fe870', t: 0 });
    G.audio?.eat();
    return true;
  }
  if (recipeId === 'torch') {
    if (p.hasTorch) { G.toast = 'You already carry a torch'; return false; }
    pay(p, recipe);
    p.hasTorch = true;
    G.floaters.push({ x: p.x, y: p.y - 58, text: 'TORCH LIT', color: '#ffb35c', t: 0 });
    G.audio?.craft();
    return true;
  }
  if (recipeId === 'roastmeat') {
    if (!litCampfireNear(G, 130)) { G.toast = 'Roasting needs a lit campfire near you'; return false; }
    pay(p, recipe);
    p.hunger = Math.min(100, p.hunger + ROAST_MEAT_HUNGER);
    p.hp = Math.min(100, p.hp + ROAST_MEAT_HEAL);
    G.floaters.push({ x: p.x, y: p.y - 58, text: `+${ROAST_MEAT_HUNGER} FOOD  +${ROAST_MEAT_HEAL} HP`, color: '#9fe870', t: 0 });
    G.audio?.eat();
    return true;
  }
  if (recipeId === 'blade') {
    if (p.hasBlade) { G.toast = 'The Ember Blade is already yours'; return false; }
    pay(p, recipe);
    p.hasBlade = true;
    G.floaters.push({ x: p.x, y: p.y - 58, text: 'EMBER BLADE FORGED', color: '#ffb35c', t: 0 });
    G.particles.burst(p.x, p.y - 24, '#ffb35c', 14);
    G.audio?.craft();
    return true;
  }
  // Placed structures: campfire, wall, lean-to, spike trap, lantern post.
  pay(p, recipe);
  const s = { kind: recipeId, x: placeX, y: placeY, fuel: recipeId === 'campfire' ? FIRE_FUEL_MAX * 0.8 : 0, builtT: 0 };
  G.structures.push(s);
  G.built += 1;
  G.floaters.push({ x: placeX, y: placeY - 52, text: recipe.name.toUpperCase() + ' BUILT', color: '#ffd97a', t: 0 });
  G.particles.burst(placeX, placeY - 10, '#d9b380', 10);
  G.audio?.craft();
  return true;
}

function pay(player, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) player.inv[item] -= n;
}

export function updateStructures(G, dt) {
  for (const s of G.structures) {
    s.builtT += dt;
    if (s.kind === 'trap') s.cd = Math.max(0, (s.cd || 0) - dt);
    if (s.kind === 'campfire' && s.fuel > 0) {
      const mult = G.weather.raining ? 2.1 : 1;
      s.fuel = Math.max(0, s.fuel - (100 / 95) * mult * dt);
      if (s.fuel === 0) G.toast = 'The campfire died. The dark is coming closer.';
    }
  }
}

export function feedFire(G) {
  const p = G.player;
  const fire = G.structures.find((s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 110);
  if (!fire) { G.toast = 'No campfire near to feed'; return false; }
  if (p.inv.wood <= 0) { G.toast = 'You need wood to feed the fire'; return false; }
  p.inv.wood -= 1;
  fire.fuel = Math.min(FIRE_FUEL_MAX, fire.fuel + 34);
  G.floaters.push({ x: fire.x, y: fire.y - 64, text: '+FUEL', color: '#ffb35c', t: 0 });
  G.audio?.craft();
  return true;
}
