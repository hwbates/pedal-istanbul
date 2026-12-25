import { inside, near } from "./math.mjs";
import { heightAt } from "./terrain.mjs";
import { NOOK, nook } from "./nook.mjs";
import { ROOFS, eaves } from "./eaves.mjs";
import { KERB, angler } from "./angler.mjs";
import { platform } from "./cabin.mjs";
import type { City, P } from "./world";

/** A car one can stand on; `lid` gives its height along its length. */
export type Lid = {
  x: number;
  z: number;
  angle: number;
  lid: (along: number) => number;
};
type Box = { x: number; X: number; z: number; Z: number };
const box = (p: P[], more = 0): Box => ({
  x: Math.min(...p.map((a) => a[0])) - more,
  X: Math.max(...p.map((a) => a[0])) + more,
  z: Math.min(...p.map((a) => a[1])) - more,
  Z: Math.max(...p.map((a) => a[1])) + more,
});
const within = (b: Box, x: number, z: number) =>
  x > b.x && x < b.X && z > b.z && z < b.Z;
const CELL = 16;

/** The heights that a cat finds: streets, pavements, steps, cars and tables. */
export function perches(
  city: City,
  barriers: [P, P][],
  parked: Lid[],
  moving: Lid[],
  /** The inside of a tram, which goes wherever it likes. */
  cabin?: { ground: (x: number, z: number) => number | undefined },
) {
  type Test = (x: number, z: number, base: number, y?: number) => number;
  // Everything lies in the squares of a grid that it touches.
  const grid = new Map<string, Test[]>();
  function add(b: Box, test: Test) {
    for (let i = Math.floor(b.x / CELL); i <= Math.floor(b.X / CELL); i++)
      for (let j = Math.floor(b.z / CELL); j <= Math.floor(b.Z / CELL); j++) {
        const key = i + "," + j;
        if (!grid.has(key)) grid.set(key, []);
        grid
          .get(key)!
          .push((x, z, base, y) =>
            within(b, x, z) ? test(x, z, base, y) : -Infinity,
          );
      }
  }
  const round = ([a, b]: P, r: number) =>
    add(box([[a, b]], r), (x, z) =>
      (a - x) ** 2 + (b - z) ** 2 < r * r ? Infinity : -Infinity,
    );
  const line = (p: P, q: P, r: number, top = Infinity) =>
    add(box([p, q], r), (x, z, base) =>
      near([x, z], p, q) < r ? base + top : -Infinity,
    );

  const shop = nook(city),
    high = eaves(city);
  for (const { p, id } of city.buildings)
    add(box(p, 0.14), (x, z) =>
      inside([x, z], p) ||
      p.some((q, i) => near([x, z], q, p[(i + 1) % p.length]) < 0.14)
        ? (id === NOOK && shop?.ground(x, z)) ||
          (high && ROOFS.includes(id) ? high.roof(id, x, z) : Infinity)
        : -Infinity,
    );
  for (const { from, to, width } of city.tram.platforms) {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]),
      dx = (to[0] - from[0]) / l,
      dz = (to[1] - from[1]) / l;
    add(box([from, to], width), (x, z, base) => {
      const u = x - from[0],
        v = z - from[1];
      return base + platform(l, width, u * dx + v * dz, u * dz - v * dx);
    });
  }
  // The stones along the water stand a little higher.
  city.shore.near.slice(1).forEach((q, i) => {
    const p = city.shore.near[i];
    const open = city.tram.tracks.some((t) => t.some((o) => near(o, p, q) < 4));
    if (!open) line(p, q, KERB.width, KERB.height);
  });
  const man = angler(city);
  if (man) add(box([[man.x, man.z]], 1), man.solid);
  // Shelves on a wall and a plank over the street: one may be below them.
  for (const span of high?.spans ?? [])
    add(box(span as P[], 0.7), (x, z, _base, y) => high!.hung(x, z, y));
  for (const [p, q] of barriers) line(p, q, 0.16);
  for (const w of city.walls)
    w.p.slice(1).forEach((q, i) => {
      const low = w.plain || i > 0;
      line(w.p[i], q, 0.26, low ? w.height : w.highSection!);
    });
  for (const { p } of city.trees) round(p, 0.3);
  for (const p of city.posts) round(p, 0.13);
  for (const { p } of city.lights) round(p, 0.16);
  for (const { p, angle } of city.stops) {
    const s = Math.sin(angle),
      c = Math.cos(angle);
    add(box([p], 2.2), (x, z) => {
      const dx = x - p[0],
        dz = z - p[1];
      return Math.abs(dx * c - dz * s) < 1.9 && Math.abs(dx * s + dz * c) < 0.75
        ? Infinity
        : -Infinity;
    });
  }
  for (const p of city.water)
    add(box(p), (x, z) => (inside([x, z], p) ? Infinity : -Infinity));
  for (const rings of city.sidewalks)
    add(box(rings[0]), (x, z, base) =>
      inside([x, z], rings[0]) &&
      !rings.slice(1).some((hole) => inside([x, z], hole))
        ? base + 0.154
        : -Infinity,
    );
  for (const r of city.roads)
    r.p
      .slice(1)
      .forEach((q, i) =>
        line(r.p[i], q, r.width / 2, r.finish ? 0.052 : 0.045),
      );
  for (const flight of city.steps)
    flight.edge.forEach((row, i) => {
      for (let j = 1; j < row.length; j++) {
        const a = row[j - 1],
          b = row[j];
        const tread: P[] = [
          [a[0], a[1]],
          [b[0], b[1]],
          [b[2], b[3]],
          [a[2], a[3]],
        ];
        add(box(tread), (x, z) =>
          inside([x, z], tread) ? flight.y[i] : -Infinity,
        );
      }
    });
  // Tables, chairs and the flower pot of a tea house.
  for (const { p, angle } of city.terraces) {
    const s = Math.sin(angle),
      c = Math.cos(angle);
    add(box([p], 1.7), (x, z, base) => {
      const u = (x - p[0]) * c - (z - p[1]) * s,
        v = (x - p[0]) * s + (z - p[1]) * c;
      if (Math.hypot(u, v) < 0.4) return base + 0.95;
      if (Math.abs(Math.abs(u) - 0.69) < 0.23 && Math.abs(v) < 0.23)
        return base + 0.63;
      return Math.hypot(u - 1.27, v - 0.2) < 0.24 ? Infinity : -Infinity;
    });
  }

  function top(car: Lid, x: number, z: number, base: number) {
    const dx = x - car.x,
      dz = z - car.z;
    if (dx * dx + dz * dz > 9) return -Infinity;
    const s = Math.sin(car.angle),
      c = Math.cos(car.angle);
    const side = dx * c - dz * s,
      along = dx * s + dz * c;
    if (Math.abs(side) > 0.88) return -Infinity;
    const h = car.lid(along);
    return h > 0 ? base + h : -Infinity;
  }
  for (const car of parked)
    add(box([[car.x, car.z]], 3), (x, z, base) => top(car, x, z, base));

  /** `at` is the height of whoever asks; without it, what is on top. */
  function ground(x: number, z: number, at?: number) {
    const [left, up, right, down] = city.box;
    // Its floor also counts where it crosses the water.
    const deck = at === undefined ? undefined : cabin?.ground(x, z);
    if (deck !== undefined) return deck;
    if (x < left || x > right || z < up || z > down) return Infinity;
    const base = heightAt(city.terrain, x, z);
    let y = base + 0.005;
    const key = Math.floor(x / CELL) + "," + Math.floor(z / CELL);
    for (const test of grid.get(key) ?? [])
      y = Math.max(y, test(x, z, base, at));
    for (const car of moving) y = Math.max(y, top(car, x, z, base));
    return y;
  }
  /** The moving car under a cat, if it sits on one. */
  const ride = (x: number, z: number, y: number) =>
    moving.find((car) => {
      const base = heightAt(city.terrain, x, z);
      const h = top(car, x, z, base);
      return h > base + 0.4 && Math.abs(h - y) < 0.15;
    });
  return {
    ground,
    ride,
    roof: shop?.roof ?? (() => Infinity),
    leap: high?.leap,
    outward: high?.outward,
  };
}
