import { inside, near, random } from "../src/math.mjs";

export function understory(city, segments, options) {
  const { wind, shrubs, tufts, litter } = options;
  if (
    ![wind, shrubs, tufts, litter].every(
      (v) => Number.isFinite(v) && v >= 0 && v <= 3,
    )
  )
    throw Error("Geçersiz bitki örtüsü ayarı");
  const bounds = (rings) => {
    const p = rings[0],
      xs = p.map((q) => q[0]),
      zs = p.map((q) => q[1]);
    const a = Math.min(...xs),
      b = Math.max(...xs),
      c = Math.min(...zs),
      d = Math.max(...zs);
    return {
      rings,
      close: ([x, z], r) =>
        x >= a - r && x <= b + r && z >= c - r && z <= d + r,
    };
  };
  const paths = city.sidewalks.map(bounds);
  const obstacles = [...city.water, ...city.buildings.map((b) => b.p)].map(
    (p) => bounds([p]),
  );
  const contains = (p, { rings }) =>
    inside(p, rings[0]) && !rings.slice(1).some((r) => inside(p, r));
  const touches = (p, r, obj) =>
    obj.close(p, r) &&
    (contains(p, obj) ||
      obj.rings.some((poly) =>
        poly.some((v, i) => near(p, v, poly[(i + 1) % poly.length]) < r),
      ));
  for (const t of city.trees) {
    const p = t.p,
      r = random(Math.imul(t.id ^ city.seed, 0x85ebca6b));
    const nearby = paths.filter((o) => o.close(p, 6)),
      solid = obstacles.filter((o) => o.close(p, 6));
    const roads = segments.filter((s) => near(p, s.a, s.b) < s.width / 2 + 6);
    const pavement = nearby.some((o) => contains(p, o));
    const ground = pavement
      ? 0.154
      : city.parks.some((poly) => inside(p, poly))
        ? 0.01
        : 0;
    const clear = (q, d) =>
      !roads.some((s) => near(q, s.a, s.b) < s.width / 2 + d) &&
      !solid.some((o) => touches(q, d, o)) &&
      !nearby.some((o) => touches(q, d, o)) &&
      !city.terraces.some((o) => near(q, o.p, o.p) < d + 1.2);
    const patches = [];
    const radius = Math.min(
      pavement ? 0.49 : 0.93,
      ...roads.map((s) => near(p, s.a, s.b) - s.width / 2 - 0.07),
    );
    t.bed = { ground, radius: +Math.max(0, radius).toFixed(2), patches };
    if (pavement) continue;
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2,
        d = 0.97 + r() * 3.7;
      const q = p.map(
        (v, j) => +(v + d * (j ? Math.sin(a) : Math.cos(a))).toFixed(2),
      );
      const bush = i < Math.round(4 * shrubs),
        size = +(bush ? 0.42 + r() * 0.49 : 0.2 + r() * 0.23).toFixed(2);
      if (
        !clear(q, size + 0.13) ||
        patches.some((o) => near(o.p, q, q) < (size + o.size) * 0.8)
      )
        continue;
      patches.push({ p: q, size, bush });
    }
  }
  city.vegetation = options;
}
