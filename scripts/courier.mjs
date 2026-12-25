import { heightAt } from "../src/terrain.mjs";
import { blocked, inside, near } from "../src/math.mjs";

// A recipe follows the centreline of one OSM way. Indices include the pickup.
export function planJobs(city, recipes) {
  return recipes.map(({ title, road, nodes, parcel }) => {
    const way = city.roads.find((r) => r.id === road);
    const [start] = nodes;
    const end = nodes.at(-1);
    const step = Math.sign(end - start);
    if (
      !way ||
      !step ||
      nodes.some(
        (i, k) =>
          !Number.isInteger(i) ||
          !way.p[i] ||
          (k && (i - nodes[k - 1]) * step <= 0),
      )
    )
      throw Error("Invalid courier route: " + title);
    const path = way.p.slice(Math.min(start, end), Math.max(start, end) + 1);
    if (step < 0) path.reverse();
    let meters = 0,
      climb = 0;
    for (const [i, p] of path.entries()) {
      const [x, z] = p,
        [l, t, r, b] = city.box;
      if (
        x < l ||
        x > r ||
        z < t ||
        z > b ||
        blocked(city, p) ||
        city.water.some((poly) => inside(p, poly))
      )
        throw Error("Blocked courier route: " + title);
      if (!i) continue;
      const prev = path[i - 1];
      meters += Math.hypot(x - prev[0], z - prev[1]);
      climb += Math.max(
        0,
        heightAt(city.terrain, x, z) - heightAt(city.terrain, ...prev),
      );
    }
    const stops = nodes.slice(1).map((i) => Math.abs(i - start));
    if (
      stops.some(
        (i, j) =>
          Math.hypot(
            path[i][0] - path[stops[j - 1] ?? 0][0],
            path[i][1] - path[stops[j - 1] ?? 0][1],
          ) < 15,
      )
    )
      throw Error("Courier stops too close: " + title);
    const recipients = stops.map((i, j) =>
      recipient(city, way, path[i - 1], path[i], j),
    );
    return {
      title,
      recipients,
      parcel,
      seconds: Math.ceil(4 + meters / 5 + climb * 0.8 + 2 * stops.length),
      bonus: 25 * stops.length,
      street: way.name,
      path,
      stops,
      meters: Math.round(meters),
      points: 50 * stops.length + 10 * Math.round(meters / 20 + climb / 2),
    };
  });
}

// Search both sides, keeping the receiver on the pavement near the road target.
function recipient(city, way, [a, b], [x, z], index) {
  const len = Math.hypot(x - a, z - b),
    dx = (x - a) / len,
    dz = (z - b) / len;
  const nearby = city.buildings.filter((o) =>
    o.p.some(([u, v]) => Math.hypot(u - x, v - z) < 20),
  );
  for (const shift of [
    0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 2.8, -2.8, 3.5, -3.5, 4.2, -4.2,
  ]) {
    for (const side of [1, -1]) {
      for (const offset of [0.68, 1.02, 0.4, 1.45, 1.9, 2.4]) {
        const gap = (way.width / 2 + offset) * side;
        const p = [x + shift * dx - gap * dz, z + shift * dz + gap * dx];
        if (
          !city.sidewalks.some(
            ([outer, ...holes]) =>
              inside(p, outer) && !holes.some((h) => inside(p, h)),
          )
        )
          continue;
        if (
          blocked(city, p) ||
          city.water.some((poly) => inside(p, poly)) ||
          nearby.some(
            ({ p: ring }) =>
              inside(p, ring) ||
              ring.some(
                (q, i) => near(p, q, ring[(i + 1) % ring.length]) < 0.46,
              ),
          ) ||
          city.walls.some((w) =>
            w.p.some((q, i) => i && near(p, q, w.p[i - 1]) < 0.55),
          ) ||
          city.posts.some(([u, v]) => Math.hypot(u - p[0], v - p[1]) < 0.52) ||
          city.trees.some(
            (o) => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < 0.8,
          ) ||
          city.terraces.some(
            (o) => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < 1.8,
          )
        )
          continue;
        return { p, style: (way.id + index * 5) % 12 };
      }
    }
  }
  throw Error("Missing pavement for courier stop " + way.name + " " + index);
}
