/**
 * Inside the T5: its floor, doors and seats, and the platform it stops at.
 * Lengths are metres in the frame of one section, u across and v along it, as
 * src/saloon.ts draws them. The seating is a likeness, not a survey.
 */
import { SEAT } from "./tea.mjs";
import { consist, joint } from "./trams.mjs";

/** Height of the floor and of the ceiling above the rails. */
export const FLOOR = 0.36,
  CEILING = 2.76;
/** Half the room between the walls, and how far the sill of a door reaches. */
export const ROOM = 1.17,
  SILL = 1.63,
  HULL = 1.45;
export const DOOR = { half: 0.71, top: 2.6 };
/** The driver sits behind this wall. */
export const BULKHEAD = 1.4;
/** What the mesh of a section stands above the ground. */
export const LIFT = 0.06;

const kindOf = ({ length, cab }) => (cab ? "cab" : length > 6 ? "wide" : "mid");
/** Middles of the doors along each kind of section. */
export const doors = { cab: [-1.65], wide: [-1.55, 1.55], mid: [] };
/**
 * Rows of seats: where, and which way one looks.
 * @type {Record<string, [number, number][]>}
 */
export const rows = {
  cab: [
    [-3.12, 1],
    [-0.5, 1],
    [1.0, -1],
  ],
  mid: [
    [-2.12, 1],
    [-0.46, -1],
    [0.46, 1],
    [2.12, -1],
  ],
  wide: [
    [-2.98, 1],
    [2.98, -1],
  ],
};
export const BENCH = { u: 0.78, width: 0.8, depth: 0.46, back: 0.25 };
export const poles = {
  cab: [],
  mid: [],
  wide: [
    [-0.42, 0],
    [0.42, 0],
  ],
};
/** Section, place and seat of those who ride along, and how they look. */
export const company = [
  [
    { section: 1, u: 0.98, row: 0, style: 8 },
    { section: 2, u: -0.98, row: 1, style: 1 },
    { section: 3, u: -0.6, row: 2, style: 9 },
    { section: 0, u: 0.98, row: 1, style: 4 },
  ],
  [
    { section: 1, u: 0.6, row: 1, style: 9 },
    { section: 2, u: 0.98, row: 0, style: 4 },
    { section: 3, u: 0.98, row: 3, style: 8 },
    { section: 4, u: -0.98, row: 1, style: 1 },
  ],
];

/**
 * Height above the rails at a point of section `i`: Infinity in a wall,
 * undefined outside the tram. `open` tells how far its doors are open.
 */
export function within(i, u, v, open, riders = []) {
  const { length, cab, back } = consist[i],
    kind = kindOf(consist[i]),
    half = length / 2,
    w = Math.abs(u);
  if (v < -half - joint / 2 - 0.02) return;
  if (v > half + (cab ? 0.15 : joint / 2 + 0.02)) return;
  // The platform is on the right all along the line.
  const sill =
    open > 0.75 &&
    (back ? u > 0 : u < 0) &&
    doors[kind].some((d) => Math.abs(v - d) < DOOR.half - 0.1);
  if (w > (sill ? SILL : HULL)) return;
  if (cab && v > BULKHEAD - 0.08) return Infinity;
  if (w > ROOM) return sill ? FLOOR : Infinity;
  if (w > 0.95 && (v < -half || (!cab && v > half))) return Infinity;
  for (const [a, b] of poles[kind])
    if (Math.hypot(u - a, v - b) < 0.08) return Infinity;
  for (const [n, [at, way]] of rows[kind].entries()) {
    const k = (v - at) * way;
    if (Math.abs(w - BENCH.u) > BENCH.width / 2 || k > BENCH.depth / 2)
      continue;
    if (k < -BENCH.back - 0.05) continue;
    if (k < -BENCH.back + 0.05) return Infinity;
    if (
      riders.some(
        (r) => r.section === i && r.row === n && Math.abs(r.u - u) < 0.23,
      )
    )
      return Infinity;
    return FLOOR + SEAT;
  }
  return FLOOR;
}

/** All trams as something to stand in; `height(x, z)` is the ground. */
export function cabin(vehicles, height) {
  function find(x, z) {
    for (const [k, tram] of vehicles.entries()) {
      if (!tram.on) continue;
      let best;
      for (const [i, s] of tram.sections.entries()) {
        const dx = x - s.x,
          dz = z - s.z;
        if (dx * dx + dz * dz > 25) continue;
        const sin = Math.sin(s.angle),
          cos = Math.cos(s.angle);
        const u = dx * cos - dz * sin,
          v = dx * sin + dz * cos,
          over = Math.abs(v) - consist[i].length / 2;
        if (Math.abs(u) < SILL && (!best || over < best.over))
          best = { k, i, u, v, over, tram, section: s };
      }
      if (best) return best;
    }
  }
  /** Height of the rails below a point of a section. */
  function rails({ i, v, section: { front, rear } }) {
    const p = height(rear[0], rear[1]),
      q = height(front[0], front[1]),
      { back, length } = consist[i];
    return p + (q - p) * (0.5 + ((back ? -1 : 1) * v) / length) + LIFT;
  }
  const at = (x, z) => {
    const spot = find(x, z);
    if (!spot) return;
    const h = within(spot.i, spot.u, spot.v, spot.tram.doors, company[spot.k]);
    if (h === undefined) return;
    return { ...spot, base: rails(spot), y: rails(spot) + h };
  };
  return {
    ground: (x, z) => at(x, z)?.y,
    ceiling(x, z) {
      const spot = at(x, z);
      return spot ? spot.base + CEILING : Infinity;
    },
    /** Which tram somebody at this height is in, and whether in its door. */
    aboard(x, z, y) {
      const spot = at(x, z);
      if (!spot || y < spot.base + 0.2 || y > spot.base + CEILING) return;
      if (spot.y === Infinity) return;
      return {
        tram: spot.k,
        section: spot.section,
        door: Math.abs(spot.u) > 0.85,
      };
    },
  };
}

/** Height of a platform and the length of the ramps at its ends. */
export const DECK = 0.3,
  RAMP = 1.6;
export const deckAt = (s, l) =>
  DECK * Math.max(0, Math.min(1, s / RAMP, (l - s) / RAMP));
/** What a cat finds `t` metres behind the edge of a platform, `s` along it. */
export function platform(l, width, s, t) {
  if (s < 0 || s > l || t < 0 || t > width) return -Infinity;
  const back = width - t;
  if (s > 0.35 && s < l - 0.35 && back < 0.17) return Infinity;
  for (const f of [0.13, 0.37, 0.63, 0.87]) {
    const a = s - f * l,
      b = back - 0.42;
    if (Math.abs(a) < 2.25 && Math.abs(b) < 0.08) return Infinity;
    if (Math.abs(Math.abs(a) - 2.2) < 0.09 && b > -0.1 && b < 1.05)
      return Infinity;
    if (Math.abs(a - 0.5) < 1.4 && b > 0.08 && b < 0.68) return DECK + 0.49;
  }
  for (const f of [0.25, 0.75])
    if (Math.abs(s - f * l - 3) < 0.88 && back > 0.15 && back < 0.85)
      return Infinity;
  return deckAt(s, l);
}
