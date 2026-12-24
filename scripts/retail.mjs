import { near, inside, random, blocked } from "../src/math.mjs";

// Outward normal and distance select a frontage independently of the postal address.
export function retail(buildings, roads, config) {
  const aprons = [],
    deliveries = [];
  const segments = [];
  for (const r of roads)
    if (config.retail.streets.includes(r.name)) {
      r.finish = "granite";
      r.p.slice(1).forEach((b, i) => segments.push({ a: r.p[i], b, r }));
    }
  for (const building of buildings) {
    const { p, id } = building;
    let best;
    for (let i = 0; i < p.length; i++) {
      const [x, z] = p[i],
        [u, v] = p[(i + 1) % p.length],
        length = Math.hypot(u - x, v - z);
      if (length < 3.4 || building.faces[i] < 2) continue;
      const dx = (u - x) / length,
        dz = (v - z) / length;
      const point = (s, t) => [x + dx * s - dz * t, z + dz * s + dx * t];
      const mid = point(length / 2, 0);
      for (const { a, b, r } of segments) {
        const d = near(mid, a, b);
        if (
          d > r.width / 2 + (config.retail.fronts[id] ? 7 : 4.7) ||
          d < r.width / 2 - 0.22 ||
          near(point(length / 2, 1), a, b) > d - 0.83
        )
          continue;
        const score = Math.min(length, 12) - d;
        if (!best || score > best.score)
          best = { i, length, point, d, r, score };
      }
    }
    if (!best) continue;
    const { i, length, point, d, r } = best;
    aprons.push([
      point(-0.12, -0.05),
      point(length + 0.12, -0.05),
      point(length + 0.12, d),
      point(-0.12, d),
    ]);
    if (building.protected) continue;
    const override = config.retail.fronts[id];
    if (
      !override &&
      !building.shop &&
      random(Math.imul(id, 347) ^ config.seed)() > 0.79
    )
      continue;
    building.street = r.name;
    building.entrance = i;
    building.shop = true;
    building.retail = true;
    building.style = override?.style ?? building.style;
    building.display = d - r.width / 2 > 1.53;
    building.depot =
      length > 7 && (override?.depot ?? (id % 6 === 1 || id % 10 === 8));
    if (building.depot)
      deliveries.push({
        id,
        a: point(length - 0.76, 0),
        b: point(length - 0.76, d + 1),
      });
  }
  const terraces = [];
  for (const { a, b, r } of segments) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 8) continue;
    const dx = (b[0] - a[0]) / l,
      dz = (b[1] - a[1]) / l;
    for (let s = 4; s < l - 3; s += 5.5)
      for (const side of [1, -1]) {
        const k = side * (r.width / 2 + 2.03);
        const point = (u, t) => [
          a[0] + (s + u) * dx - (k + t) * dz,
          a[1] + (s + u) * dz + (k + t) * dx,
        ];
        const p = point(0, 0);
        if (
          roads.some((other) =>
            other.p.some(
              (v, j) => j && near(p, v, other.p[j - 1]) < other.width / 2 + 1.7,
            ),
          )
        )
          continue;
        if (
          buildings.some(
            (o) =>
              inside(p, o.p) ||
              o.p.some((v, j) => near(p, v, o.p[(j + 1) % o.p.length]) < 1.72),
          )
        )
          continue;
        if (deliveries.some((o) => near(p, o.a, o.b) < 2.4)) continue;
        if (
          !buildings.some(
            (o) =>
              o.retail &&
              o.p.some((v) => Math.hypot(p[0] - v[0], p[1] - v[1]) < 10),
          )
        )
          continue;
        aprons.push([
          point(-2.78, -k),
          point(2.78, -k),
          point(2.78, side * 1.09),
          point(-2.78, side * 1.09),
        ]);
        terraces.push({
          p,
          angle: Math.atan2(-dz, dx) + (side === -1 ? Math.PI : 0),
        });
      }
  }
  return { aprons, deliveries, terraces };
}
export function streetPosts(city, blocks, config) {
  if (!(config.retail.postSpacing >= 1)) throw Error("Geçersiz duba aralığı");
  const posts = [];
  const crossings = city.cats.filter((c) => c.across);
  const roads = city.roads.flatMap((r) =>
    r.p.slice(1).map((b, i) => ({ a: r.p[i], b, w: r.width / 2 })),
  );
  for (const r of city.roads)
    if (r.finish === "granite") {
      let start = 1.25;
      for (let i = 1; i < r.p.length; i++) {
        const [x, z] = r.p[i - 1],
          [u, v] = r.p[i],
          l = Math.hypot(u - x, v - z);
        if (!l) continue;
        const dx = (u - x) / l,
          dz = (v - z) / l;
        for (; start < l; start += config.retail.postSpacing) {
          for (const sign of [-1, 1]) {
            const k = sign * (r.width / 2 + 0.105);
            const p = [x + dx * start - dz * k, z + dz * start + dx * k];
            const [X, Z] = p;
            if (
              blocked(city, p) ||
              roads.some((s) => near(p, s.a, s.b) < s.w + 0.065) ||
              city.deliveries.some((o) => near(p, o.a, o.b) < 1.25) ||
              crossings.some((c) => near(p, c.p, c.across) < 0.35) ||
              city.cats.some((c) => near(p, c.p, c.p) < 0.39) ||
              city.trees.some((t) => near(p, t.p, t.p) < 0.55) ||
              blocks.some(
                (o) =>
                  X > o.x &&
                  X < o.X &&
                  Z > o.z &&
                  Z < o.Z &&
                  (inside(p, o.p) ||
                    o.p.some(
                      (a, j) => near(p, a, o.p[(j + 1) % o.p.length]) < 0.29,
                    )),
              )
            )
              continue;
            posts.push(p);
          }
        }
        start -= l;
      }
    }
  return posts;
}
