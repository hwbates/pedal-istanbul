import { near } from "../src/math.mjs";
export function applyReferences(data, buildings, aprons) {
  const matched = new Set();
  for (const { building, edge, anchor, business, ...look } of data.fronts) {
    const b = buildings.find((b) => b.id === building);
    if (
      !b ||
      b.protected ||
      b.entrance !== edge ||
      !b.shop ||
      !b.p[edge] ||
      near(anchor, b.p[edge], b.p[edge]) > 0.3 ||
      (b.businesses?.length &&
        (!business ||
          b.businesses.length !== 1 ||
          b.businesses[0].source !== business))
    ) {
      console.warn("Cephe gözden geçirilmeli", building);
      continue;
    }
    b.color = look.plaster;
    b.brick = false;
    b.depot = false;
    b.reference = {
      ...look,
      source: data.source,
      name: b.businesses?.[0].name || look.name,
    };
    matched.add(building);
  }
  const walls = data.walls.filter(
    (w) =>
      matched.has(w.after) &&
      w.p.length >= 2 &&
      w.p.every((p, i) => !i || near(p, w.p[i - 1], w.p[i - 1]) > 0.1),
  );
  for (const wall of walls)
    wall.p.slice(1).forEach(([u, v], i) => {
      const [x, z] = wall.p[i],
        scale = 3 / Math.hypot(u - x, v - z),
        dx = (u - x) * scale,
        dz = (v - z) * scale;
      aprons.push([
        [x, z],
        [u, v],
        [u - dz, v + dx],
        [x - dz, z + dx],
      ]);
    });
  return walls;
}
export function wallGap(walls, p) {
  return Math.min(
    Infinity,
    ...walls.flatMap((w) => w.p.slice(1).map((q, i) => near(p, q, w.p[i]))),
  );
}
