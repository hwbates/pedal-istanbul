export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function inside([x, y], p) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [c, d] = p[j];
    if (b > y != d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}
export function near([x, z], [a, b], [c, d]) {
  const dx = c - a,
    dz = d - b,
    t = Math.max(
      0,
      Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)),
    );
  return Math.hypot(x - a - t * dx, z - b - t * dz);
}

export function blocked(city, [x, z]) {
  function hit({ p, angle }, w, l) {
    const dx = x - p[0],
      dz = z - p[1];
    if (dx * dx + dz * dz > 12) return false;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    return Math.abs(dx * c - dz * s) < w && Math.abs(dx * s + dz * c) < l;
  }
  return (
    city.cars.some((o) => hit(o, 1.08, 2.38)) ||
    city.stops.some((o) => hit(o, 2, 0.88)) ||
    city.lights.some((o) => (o.p[0] - x) ** 2 + (o.p[1] - z) ** 2 < 0.17)
  );
}
/** Finger offset to -1..1: a small dead zone, then finer steering near it. */
export function axis(offset, range) {
  const dead = 0.08;
  const travel = Math.min(1, Math.abs(offset) / range);
  if (!(travel > dead)) return 0;
  return Math.sign(offset) * ((travel - dead) / (1 - dead)) ** 1.4;
}
