import { blocked, inside, near, random } from "../src/math.mjs";

/**
 * Dogs beside the walls of the pavements, clear of the line that people walk
 * along, and the places in the street where pigeons gather.
 */
export function strays(city, blocks) {
  const { roads, trees, water, cats, posts, terraces, box, seed } = city;
  const rng = random(seed ^ 7741);
  const far = (p, list, r) =>
    !list.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < r);
  const lamps = trees.map((t) => t.p).concat(posts);
  const tables = terraces.map((t) => t.p);
  const sleeping = cats.flatMap((c) => (c.across ? [c.p, c.across] : [c.p]));
  const open = ([x, z], r) =>
    x > box[0] + 5 &&
    z > box[1] + 5 &&
    x < box[2] - 5 &&
    z < box[3] - 5 &&
    !water.some((w) => inside([x, z], w)) &&
    !blocks.some(
      (o) =>
        x > o.x - r &&
        x < o.X + r &&
        z > o.z - r &&
        z < o.Z + r &&
        (inside([x, z], o.p) ||
          o.p.some((q, i) => near([x, z], q, o.p[(i + 1) % o.p.length]) < r)),
    ) &&
    far([x, z], lamps, r + 0.25) &&
    far([x, z], tables, r + 1.2) &&
    !blocked(city, [x, z]);
  const offRoad = (p, r) =>
    !roads.some((o) =>
      o.p.some((q, i) => i && near(p, o.p[i - 1], q) < o.width / 2 + r),
    );
  const dogs = [],
    pigeons = [];
  for (const road of roads) {
    if (!road.name || road.kind.startsWith("primary")) continue;
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]],
        length = Math.hypot(b[0] - a[0], b[1] - a[1]),
        dx = (b[0] - a[0]) / length,
        dz = (b[1] - a[1]) / length;
      const at = (s, k) => [a[0] + dx * s - dz * k, a[1] + dz * s + dx * k];
      for (let s = 3; s < length - 3; s += 4) {
        const side = rng() < 0.5 ? 1 : -1,
          k = side * (road.width / 2 + 1.12);
        const p = at(s, k);
        const free = (q) => open(q, 0.42) && offRoad(q, 0.6);
        if (
          far(
            p,
            dogs.map((d) => d.p),
            78,
          ) &&
          far(p, sleeping, 1.6) &&
          free(p)
        ) {
          let end = s;
          while (
            end + 0.5 < length - 1 &&
            end - s < 22 &&
            free(at(end + 0.5, k)) &&
            far(at(end + 0.5, k), sleeping, 0.8)
          )
            end += 0.5;
          const turned = rng() < 0.5;
          const dog = {
            p,
            angle: Math.atan2(dx, dz) + (turned ? Math.PI : 0),
            coat: Math.floor(rng() * 5),
            // Asleep, its legs point away from the wall.
            legs: turned ? -side : side,
          };
          if (end - s > 7) dog.to = at(end, k);
          dogs.push(dog);
        }
        // Pigeons need air above them and a street without much traffic.
        if (
          road.kind !== "tertiary" &&
          road.kind !== "secondary" &&
          length > 14 &&
          s > 6 &&
          s < length - 6
        ) {
          const q = at(s, (rng() - 0.5) * road.width * 0.4);
          if (
            open(q, 1.35) &&
            far(
              q,
              pigeons.map((f) => f.p),
              62,
            ) &&
            far(q, sleeping, 3)
          )
            pigeons.push({
              p: q,
              n: 5 + Math.floor(rng() * 8),
              along: Math.atan2(dx, dz),
            });
        }
      }
    }
  }
  return { dogs, pigeons };
}
