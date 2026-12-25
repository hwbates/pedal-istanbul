import { random } from "./math.mjs";

/**
 * The day of a street dog: it sleeps, sits up, sniffs, and if it has somewhere
 * to go it strolls there and lies down again.
 * @param {{ p: [number, number], to?: [number, number], angle: number }} dog
 * @param {number} seed
 */
export function nap({ p, to, angle }, seed) {
  const rng = random(seed);
  const dog = { x: p[0], z: p[1], angle, does: "sleep", for: 0, way: 0 };
  const length = to ? Math.hypot(to[0] - p[0], to[1] - p[1]) : 0;
  let there = false,
    left = 0;
  function rest() {
    const r = rng();
    dog.does = r < 0.5 ? "sleep" : r < 0.74 ? "lie" : r < 0.9 ? "sit" : "stand";
    left = (dog.does === "stand" ? 6 : 18) + rng() * 30;
  }
  rest();
  left *= rng();
  /** `cat`: a cat this near is worth getting up for. */
  return (dt, x, z, cat = false) => {
    const before = dog.does;
    const dx = x - dog.x,
      dz = z - dog.z,
      far = Math.hypot(dx, dz);
    left -= dt;
    if (dog.does === "walk") {
      const goal = there ? p : to;
      const u = goal[0] - dog.x,
        v = goal[1] - dog.z,
        gap = Math.hypot(u, v);
      const heading = Math.atan2(u, v);
      const swing = Math.atan2(
        Math.sin(heading - dog.angle),
        Math.cos(heading - dog.angle),
      );
      dog.angle += swing * (1 - Math.exp(-5 * dt));
      // It waits for whoever stands in its way.
      const blocked = far < 1.1 && dx * u + dz * v > 0;
      const step = blocked
        ? 0
        : Math.min(gap, 0.95 * dt) * Math.max(0, Math.cos(swing));
      if (gap < 0.05) {
        there = !there;
        dog.does = "sniff";
        left = 4 + rng() * 4;
      } else {
        dog.x += (u / gap) * step;
        dog.z += (v / gap) * step;
        dog.way += step;
      }
    } else if (cat && far < 4.5 && dog.does !== "sleep") {
      dog.does = "stand";
      const heading = Math.atan2(dx, dz);
      dog.angle +=
        Math.atan2(
          Math.sin(heading - dog.angle),
          Math.cos(heading - dog.angle),
        ) *
        (1 - Math.exp(-4 * dt));
      left = Math.max(left, 3);
    } else if (left <= 0) {
      if (dog.does !== "sniff" && length && rng() < 0.6) dog.does = "walk";
      else rest();
    }
    dog.for = dog.does === before ? dog.for + dt : 0;
    return dog;
  };
}
