// Small living details: burst particles (chips, leaves, embers, splashes)
// and the floating text that makes a pickup or a bite read instantly.

export function createParticles() {
  const list = [];
  return {
    list,
    burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 30 + Math.random() * 90;
        list.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.55 + Math.random() * 0.4, t: 0, color, size: 2 + Math.random() * 3 });
      }
    },
    ember(x, y) {
      list.push({ x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * 12, vy: -34 - Math.random() * 30, life: 1.1, t: 0, color: '#ffb35c', size: 1.6 + Math.random() * 1.8 });
    },
    update(dt) {
      for (const pt of list) {
        pt.t += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 130 * dt;
      }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].t > list[i].life) list.splice(i, 1);
    },
  };
}

export function updateFloaters(G, dt) {
  for (const f of G.floaters) { f.t += dt; f.y -= 26 * dt; }
  G.floaters = G.floaters.filter((f) => f.t < 1.5);
}
