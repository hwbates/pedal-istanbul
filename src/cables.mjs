import { heightAt } from "./terrain.mjs";
import { random } from "./math.mjs";

export const STOREY = 3.25;
/** Where a cable leaves the lamp post. */
export const POST = 6.1;
/** Nothing hangs lower than this over the street. */
export const CLEAR = 4.7;

/** Height of a cable at u (0 to 1) of its way. */
export const hang = ({ a, b, sag }, u) =>
  a[1] + (b[1] - a[1]) * u - 4 * sag * u * (1 - u);

/**
 * The cables over the streets of Balat: from house to house across the road,
 * from lamp to lamp, and from a lamp to the house behind it.
 * @param {any} city
 * @returns {{ a: [number, number, number], b: [number, number, number], sag: number, radius: number }[]}
 */
export function cables(city) {
  const rng = random(city.seed ^ 0x5ca1ab1e);
  // Walls by the squares of a grid they touch, so that a look stays short.
  const CELL = 12,
    grid = new Map();
  for (const b of city.buildings)
    b.p.forEach((p, i) => {
      const q = b.p[(i + 1) % b.p.length],
        wall = { b, p, q };
      const cell = (v) => Math.floor(v / CELL);
      for (
        let x = cell(Math.min(p[0], q[0]));
        x <= cell(Math.max(p[0], q[0]));
        x++
      )
        for (
          let z = cell(Math.min(p[1], q[1]));
          z <= cell(Math.max(p[1], q[1]));
          z++
        ) {
          const key = x + "," + z;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(wall);
        }
    });
  function near([x, z], dx, dz, far) {
    const found = new Set();
    const cell = (v) => Math.floor(v / CELL);
    for (
      let i = cell(Math.min(x, x + dx * far));
      i <= cell(Math.max(x, x + dx * far));
      i++
    )
      for (
        let j = cell(Math.min(z, z + dz * far));
        j <= cell(Math.max(z, z + dz * far));
        j++
      )
        for (const w of grid.get(i + "," + j) ?? []) found.add(w);
    return found;
  }
  /** Some lanes and lamps are mapped under a house. */
  function indoors([x, z]) {
    const odd = new Map();
    for (const w of near([x, z], 1, 0, 150)) {
      const [a, b] = w.p,
        [c, d] = w.q;
      if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a)
        odd.set(w.b, !odd.get(w.b));
    }
    return [...odd.values()].some(Boolean);
  }
  /** The first wall seen from a point within `far` metres. */
  function look([x, z], dx, dz, far) {
    let best;
    for (const w of near([x, z], dx, dz, far)) {
      const ex = w.q[0] - w.p[0],
        ez = w.q[1] - w.p[1],
        d = dx * ez - dz * ex;
      if (Math.abs(d) < 1e-9) continue;
      const px = w.p[0] - x,
        pz = w.p[1] - z;
      const t = (px * ez - pz * ex) / d,
        s = (px * dz - pz * dx) / d;
      if (t > 0 && t < (best?.t ?? far) && s >= 0 && s <= 1)
        best = { t, b: w.b, at: [x + dx * t, z + dz * t] };
    }
    return best;
  }
  const roof = (b) => b.base + b.floors * STOREY;
  const list = [];
  /** Hangs a few cables side by side, if they leave enough room below. */
  function span(p, h, q, k, n) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 2.5) return;
    const dx = (q[0] - p[0]) / l,
      dz = (q[1] - p[1]) / l;
    const made = [];
    for (let i = 0; i < n; i++) {
      const drop = i * (0.14 + rng() * 0.2),
        off = (rng() - 0.5) * 0.3 * Math.min(1, i);
      const c = {
        a: [p[0] - dz * off, h - drop, p[1] + dx * off],
        b: [q[0] - dz * off, k - drop, q[1] + dx * off],
        sag: l * (0.018 + rng() * 0.03),
        radius: [0.015, 0.01, 0.02][Math.floor(rng() * 3)],
      };
      for (let u = 0.1; u < 0.95; u += 0.1)
        if (
          hang(c, u) -
            heightAt(
              city.terrain,
              c.a[0] + (c.b[0] - c.a[0]) * u,
              c.a[2] + (c.b[2] - c.a[2]) * u,
            ) <
          CLEAR
        )
          return;
      // Beside the first cable there may be the corner of another house.
      if (look([c.a[0] + dx * 0.3, c.a[2] + dz * 0.3], dx, dz, l - 0.6))
        continue;
      made.push(c);
    }
    list.push(...made);
  }

  for (const road of city.roads) {
    if (road.width > 9 || road.kind === "steps") continue;
    let left = 6 + rng() * 8;
    for (let i = 1; i < road.p.length; i++) {
      const [x, z] = road.p[i - 1],
        l = Math.hypot(road.p[i][0] - x, road.p[i][1] - z);
      if (!l) continue;
      const dx = (road.p[i][0] - x) / l,
        dz = (road.p[i][1] - z) / l;
      for (; left < l; left += 6 + rng() * 11) {
        const at = [x + dx * left, z + dz * left];
        // Seldom straight across.
        const turn = Math.PI / 2 + (rng() - 0.5) * 0.9;
        const ux = dx * Math.cos(turn) - dz * Math.sin(turn),
          uz = dx * Math.sin(turn) + dz * Math.cos(turn);
        const one = look(at, ux, uz, 11),
          two = look(at, -ux, -uz, 11);
        if (!one || !two || one.b === two.b || indoors(at)) continue;
        if (one.b.landmark || two.b.landmark) continue;
        const ground = heightAt(city.terrain, ...at);
        const high = (b) =>
          Math.min(roof(b) - 0.55, ground + 5.9 + rng() * 3.4);
        span(
          one.at,
          high(one.b),
          two.at,
          high(two.b),
          1 + Math.floor(rng() * 4),
        );
      }
      left -= l;
    }
  }
  const top = (p) => heightAt(city.terrain, ...p) + POST;
  city.lights.forEach(({ p }, i) => {
    if (indoors(p)) return;
    const q = city.lights[i + 1]?.p;
    const l = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 0;
    if (l > 8 && l < 46 && !look(p, (q[0] - p[0]) / l, (q[1] - p[1]) / l, l))
      span(p, top(p), q, top(q), 2);
    if (rng() < 0.45) return;
    let wall;
    for (let a = 0; a < 16; a++) {
      const hit = look(
        p,
        Math.cos((a * Math.PI) / 8),
        Math.sin((a * Math.PI) / 8),
        15,
      );
      if (hit && !hit.b.landmark && hit.t > 1.5 && hit.t < (wall?.t ?? 99))
        wall = hit;
    }
    if (wall)
      span(p, top(p), wall.at, Math.min(roof(wall.b) - 0.5, top(p) + 0.8), 1);
  });
  return list;
}
