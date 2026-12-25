/**
 * The way over the roofs: up a ladder that somebody built for the cats on
 * Vodina Caddesi, along the terrace, over Yıldırım Caddesi on a plank, to the
 * roof from which one sees the Haliç. Only a cat gets there.
 */
import { heightAt } from "./terrain.mjs";
import { inside, near } from "./math.mjs";

export const STOREY = 3.25;
/** How far the felt lies above the last storey, clear of the bare roof. */
const SLAB = 0.2;
export const KERB = 0.2;

const LADDER = 527404955,
  BRIDGE = [527404957, 525496371];
export const MEETING = 525496374;
/** Every roof that a cat may walk on. The other houses stay closed. */
export const ROOFS = [
  527404960,
  527404959,
  527404958,
  BRIDGE[0],
  527404956,
  763975288,
  LADDER,
  527404954,
  527404953,
  527404952,
  763975289,
  BRIDGE[1],
  525496372,
  525496373,
  MEETING,
  525496375,
];

/**
 * What stands on the roofs: house, edge that it is measured from, metres along
 * the edge and out of it (so negative), size along, across and up, kind.
 * @type {[number, number, number, number, number, number, number, string][]}
 */
const things = [
  [LADDER, 4, 3.4, -3.6, 0.55, 0.55, 1.15, "chimney"],
  [LADDER, 4, 1.0, -5.4, 0.95, 0.95, 1.3, "tank"],
  [763975288, 3, 0.75, -4.4, 0.5, 0.5, 1.05, "chimney"],
  [763975288, 3, 3.5, -8.2, 1.7, 1.5, 1.95, "hut"],
  [527404956, 3, 0.9, -6.6, 1.1, 1.9, 1.15, "solar"],
  [527404956, 3, 3.3, -2.2, 0.3, 0.3, 0.34, "tin"],
  [BRIDGE[0], 3, 3.4, -4.2, 0.5, 0.5, 1.1, "chimney"],
  [BRIDGE[0], 3, 1.0, -2.4, 0.95, 0.95, 1.3, "tank"],
  [527404958, 3, 2.9, -5.2, 1.2, 1.9, 1.5, "coop"],
  [527404959, 3, 0.8, -3.1, 0.5, 0.5, 1.1, "chimney"],
  [527404954, 3, 3.4, -4.0, 1.7, 1.5, 1.95, "hut"],
  [527404954, 3, 0.8, -7.5, 1.1, 1.9, 1.15, "solar"],
  [527404953, 3, 2.4, -7.0, 0.95, 0.95, 1.3, "tank"],
  [527404953, 3, 4.4, -2.8, 0.5, 0.5, 1.1, "chimney"],
  [763975289, 3, 1.6, -5.6, 1.1, 1.9, 1.15, "solar"],
  [BRIDGE[1], 6, 3.0, -4.4, 0.5, 0.5, 1.1, "chimney"],
  [525496372, 0, 0.9, -5.6, 0.95, 0.95, 1.3, "tank"],
  [MEETING, 4, 2.42, -2.75, 1.8, 0.72, 0.42, "sofa"],
  [MEETING, 4, 4.35, -3.3, 0.5, 0.5, 1.1, "chimney"],
  [MEETING, 4, 0.45, -1.9, 0.3, 0.3, 0.34, "tin"],
  [MEETING, 4, 0.45, -2.35, 0.3, 0.3, 0.34, "tin"],
  [525496375, 2, 2.2, -4.2, 1.7, 1.5, 1.95, "hut"],
];

/** Who sits up there: along the edge towards the water, back from it, coat. */
const guests = [
  [0.75, -0.62, 2],
  [1.5, -0.55, 0],
  [3.3, -0.55, 1],
  [4.05, -0.66, 0],
  [2.0, -2.68, 1],
  [2.85, -2.66, 2],
];
/** The cushion that they keep free. */
const FREE = [2.42, -0.6];

/** @param {any} city */
export function eaves(city) {
  const houses = new Map();
  for (const b of city.buildings)
    if (ROOFS.includes(b.id))
      houses.set(b.id, { b, top: b.base + b.floors * STOREY + SLAB });
  if (houses.size < ROOFS.length) return;

  /** Along the edge of a house and out of it. */
  function frame(id, edge) {
    const { p } = houses.get(id).b,
      o = p[edge],
      q = p[(edge + 1) % p.length],
      l = Math.hypot(q[0] - o[0], q[1] - o[1]),
      dx = (q[0] - o[0]) / l,
      dz = (q[1] - o[1]) / l;
    return {
      l,
      /** Turns x along the edge and z out of it. */
      yaw: Math.atan2(-dz, dx),
      /** The heading of a cat that looks out. */
      heading: Math.atan2(-dz, -dx),
      /** @returns {[number, number]} */
      at: (s, t) => [o[0] + dx * s - dz * t, o[1] + dz * s + dx * t],
    };
  }
  const top = (id) => houses.get(id).top;

  const props = things.map(([id, edge, s, t, w, d, h, kind]) => {
    const f = frame(id, edge),
      [x, z] = f.at(s, t);
    return { id, kind, x, z, y: top(id), yaw: f.yaw, w, d, h };
  });

  // Five leaps of one height, from the pavement to the roof.
  const wall = frame(LADDER, 4),
    foot = wall.at(wall.l / 2, 0.6),
    street = heightAt(city.terrain, ...foot) + 0.154,
    rise = (top(LADDER) - street) / 5;
  // Far enough off the wall for the eye behind the cat to miss the windows.
  /** @type {[number, number, number, string][]} */
  const rungs = [
    [0.75, 0.9, 0.6, "crate"],
    [2.15, 0.8, 0.62, "shelf"],
    [3.55, 0.86, 0.44, "cooler"],
    [2.15, 0.8, 0.62, "shelf"],
  ];
  const ledges = rungs.map(([s, w, d, kind], i) => {
    const [x, z] = wall.at(s, 0.42);
    return { kind, x, z, y: street + rise * (i + 1), yaw: wall.yaw, w, d };
  });

  // The plank lies on both roofs.
  const [from, to] = [frame(BRIDGE[0], 1), frame(BRIDGE[1], 6)];
  const near1 = from.at(from.l * 0.55, -0.55),
    far1 = to.at(to.l * 0.52, -0.5);
  const length = Math.hypot(far1[0] - near1[0], far1[1] - near1[1]);
  const bridge = {
    a: [near1[0], top(BRIDGE[0]) + 0.05, near1[1]],
    b: [far1[0], top(BRIDGE[1]) + KERB + 0.05, far1[1]],
    length,
    w: 0.5,
  };

  const view = frame(MEETING, 4);
  const spot = ([s, t]) => {
    const [x, z] = view.at(s, t);
    return { x, z, y: top(MEETING), heading: view.heading };
  };
  const meeting = {
    ...spot(FREE),
    yaw: view.yaw,
    guests: guests.map(([s, t, coat]) => ({
      ...spot([s, t]),
      y: top(MEETING) + (t < -2 ? 0.42 : 0.05),
      coat,
    })),
  };

  /** Within something that stands turned by yaw. */
  function on(o, x, z, more = 0) {
    const s = Math.sin(o.yaw),
      c = Math.cos(o.yaw),
      dx = x - o.x,
      dz = z - o.z;
    return (
      Math.abs(dx * c - dz * s) < o.w / 2 + more &&
      Math.abs(dx * s + dz * c) < o.d / 2 + more
    );
  }
  /** Height of the plank, or nothing beside it. */
  function plank(x, z) {
    const { a, b, w } = bridge,
      dx = (b[0] - a[0]) / length,
      dz = (b[2] - a[2]) / length,
      u = (x - a[0]) * dx + (z - a[2]) * dz,
      v = (z - a[2]) * dx - (x - a[0]) * dz;
    if (u < 0 || u > length || Math.abs(v) > w / 2) return -Infinity;
    return a[1] + ((b[1] - a[1]) * u) / length;
  }
  /** Edges where the roof ends: those with a window or a door below. */
  const edges = new Map();
  for (const [id, { b }] of houses)
    edges.set(
      id,
      b.p.flatMap((p, i) =>
        b.faces[i] ? [[p, b.p[(i + 1) % b.p.length]]] : [],
      ),
    );

  // One lands where one looks, if there is something to land on.
  const [hx, hz] = wall.at(2.15, -0.75);
  const landings = [...ledges, { x: hx, z: hz, y: top(LADDER) }];
  return {
    houses,
    props,
    ledges,
    bridge,
    meeting,
    edges,
    frame,
    wall,
    street,
    /** Height of the roof of one of the houses, with what stands on it. */
    roof(id, x, z) {
      if (!houses.has(id)) return Infinity;
      let y = top(id);
      if (edges.get(id).some(([p, q]) => near([x, z], p, q) < 0.14)) y += KERB;
      for (const o of props)
        if (o.id === id && on(o, x, z, 0.04)) y = Math.max(y, o.y + o.h);
      return y;
    },
    /**
     * What hangs over the street. One passes below it: `y` is where the cat
     * is, and nothing further above it than its paws reach counts.
     */
    hung(x, z, y = Infinity, reach = 0.5) {
      let best = plank(x, z);
      if (best > y + reach) best = -Infinity;
      for (const o of ledges)
        if (o.y > best && (o.kind === "crate" || o.y <= y + reach))
          if (on(o, x, z)) best = o.y;
      return best;
    },
    /** The heading away from the wall, for whoever sits on the ladder. */
    outward: (x, z, y) =>
      ledges.some((o) => Math.abs(o.y - y) < 0.25 && on(o, x, z, 0.1))
        ? wall.heading
        : undefined,
    /** Squares that `hung` can say something about. */
    spans: [
      ...ledges.map((o) => [[o.x, o.z]]),
      [
        [bridge.a[0], bridge.a[2]],
        [bridge.b[0], bridge.b[2]],
      ],
    ],
    /** The landing that a cat means when it leaps. */
    leap({ x, z, y, angle }) {
      let best,
        least = 0.95;
      for (const o of landings) {
        const up = o.y - y,
          far = Math.hypot(o.x - x, o.z - z);
        if (up < 0.3 || up > 1.6 || far > 3 || far < 0.05) continue;
        const off = Math.atan2(o.x - x, z - o.z) - angle,
          miss = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
        if (miss < least) [best, least] = [o, miss];
      }
      return best && { x: best.x, z: best.z, y: best.y };
    },
    /** Up here rather than in the street. */
    aloft: (x, z, y) =>
      y > heightAt(city.terrain, x, z) + 4 &&
      (plank(x, z) > -Infinity ||
        [...houses.values()].some(({ b }) => inside([x, z], b.p))),
  };
}
