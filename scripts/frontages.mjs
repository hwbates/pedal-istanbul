import { inside, random } from "../src/math.mjs";

// Collect only features near an edge. Coordinates are metres east and south.
export function planFrontages(buildings, roads, config) {
  const rules = config.architecture,
    grid = new Map(),
    slots = [];
  function index(a, b, value, pad = 0) {
    const [x, z] = a,
      [X, Z] = b;
    for (
      let i = Math.floor((Math.min(x, X) - pad) / 20);
      i <= Math.floor((Math.max(x, X) + pad) / 20);
      i++
    )
      for (
        let j = Math.floor((Math.min(z, Z) - pad) / 20);
        j <= Math.floor((Math.max(z, Z) + pad) / 20);
        j++
      ) {
        const key = i + "," + j;
        if (!grid.has(key)) grid.set(key, { walls: [], streets: [] });
        grid.get(key)[value.p ? "walls" : "streets"].push(value);
      }
  }
  for (const r of roads)
    r.p
      .slice(1)
      .forEach((b, i) =>
        index(r.p[i], b, { a: r.p[i], b, name: r.name }, rules.streetRange),
      );
  for (const b of buildings) {
    const xs = b.p.map((v) => v[0]),
      zs = b.p.map((v) => v[1]);
    index(
      [Math.min(...xs), Math.min(...zs)],
      [Math.max(...xs), Math.max(...zs)],
      b,
      2,
    );
  }
  for (const b of buildings) {
    const p = b.p;
    if (
      p.reduce(
        (sum, [x, z], i) =>
          sum + x * p[(i + 1) % p.length][1] - z * p[(i + 1) % p.length][0],
        0,
      ) > 0
    )
      p.reverse();
    const rng = random(b.id ^ config.seed);
    rng();
    rng();
    b.style = Math.floor(rng() * 4);
    b.brick =
      b.material === "brick" || (!b.material && rng() < rules.brickFraction);
    let best = Infinity,
      closest = rules.streetRange;
    b.faces = p.map(([x, z], i) => {
      const [u, v] = p[(i + 1) % p.length],
        l = Math.hypot(u - x, v - z);
      if (l < 1.5) return 0;
      const dx = (u - x) / l,
        dz = (v - z) / l,
        mx = (x + u) / 2,
        mz = (z + v) / 2;
      const cell = grid.get(Math.floor(mx / 20) + "," + Math.floor(mz / 20));
      const blocked = (k, t) =>
        cell.walls.some(
          (w) =>
            w !== b && inside([x + k * dx - dz * t, z + k * dz + dx * t], w.p),
        );
      if (blocked(l * 0.5, 0.32)) return 0;
      let dist = rules.streetRange;
      for (const { a, b: end, name } of cell.streets) {
        const ax = end[0] - a[0],
          az = end[1] - a[1];
        const k = Math.max(
          0,
          Math.min(
            1,
            ((mx - a[0]) * ax + (mz - a[1]) * az) / (ax * ax + az * az || 1),
          ),
        );
        const X = a[0] + k * ax - mx,
          Z = a[1] + k * az - mz,
          d = Math.hypot(X, Z);
        if (name && d < closest) {
          closest = d;
          b.street = name;
        }
        if (d < dist && Z * dx - X * dz > d * 0.46) dist = d;
      }
      // 0 solid party wall, 1 exposed side, 2 street, 3 street with projecting bay
      if (dist >= rules.streetRange) return 1;
      if (l >= 2.2 && dist - Math.min(10, l) * 0.38 < best) {
        best = dist - Math.min(10, l) * 0.38;
        b.entrance = i;
      }
      if (
        l > 4.2 &&
        l < 13 &&
        dist > 2.3 &&
        b.floors >= 2 &&
        rng() < rules.bayFraction &&
        ![0.25, 0.5, 0.75].some((t) => blocked(l * t, 1))
      )
        return 3;
      return 2;
    });
    if (b.entrance === undefined && !b.faces.includes(1)) delete b.street;
    if (b.entrance === undefined || b.protected) b.shop = false;
    if (b.protected) continue;
    const i = b.faces.findIndex((type, j) => {
      const a = p[j],
        c = p[(j + 1) % p.length];
      return type === 1 && Math.hypot(a[0] - c[0], a[1] - c[1]) >= 6;
    });
    if (i < 0 || b.floors < 2) continue;
    const [x, z] = p[i],
      [u, v] = p[(i + 1) % p.length];
    const l = Math.hypot(u - x, v - z),
      nx = (z - v) / l,
      nz = (u - x) / l;
    // Human review is required for potential placements. Never activate automatically.
    if (
      [1, 2, 3].some((d) =>
        grid
          .get(Math.floor((x + u) / 40) + "," + Math.floor((z + v) / 40))
          .walls.some(
            (o) =>
              o !== b &&
              inside([(x + u) / 2 + d * nx, (z + v) / 2 + d * nz], o.p),
          ),
      )
    )
      continue;
    slots.push({
      id: "wall-" + b.id + "-" + i,
      building: b.id,
      edge: i,
      center: [(x + u) / 2, 3.7, (v + z) / 2],
      normal: [nx, nz],
      size: [4, 2],
      status: "candidate",
    });
  }
  return slots;
}
