/**
 * The second-hand bookshop on Vodina Caddesi that only a cat can enter: its
 * door stands ajar. The shop is invented; no business is mapped there.
 *
 * Its own frame: s runs along the front of the house, t out of it (so the room
 * lies at negative t), heights count from the base of the house.
 */
import { heightAt } from "./terrain.mjs";

export const NOOK = 525496407;
export const FLOOR = 0.12,
  CEILING = 2.95;
export const ROOM = { s0: 0.2, s1: 5.83, t0: -7.6, t1: -0.2 };
export const DOOR = { s0: 4.755, s1: 5.845, top: 2.5 };
/** Height of the desk, as the glass of tea of tea.mjs wants it. */
export const DESK = 0.785;

/**
 * What stands in the room: s0, s1, t0, t1, height above the floor. A cat gets
 * onto everything that has a height; the rest reaches the ceiling.
 */
export const furniture = {
  left: [0.2, 0.54, -7.6, -0.85, Infinity],
  back: [0.54, 5.49, -7.6, -7.26, Infinity],
  right: [5.49, 5.83, -4.5, -1.55, Infinity],
  corner: [5.49, 5.83, -7.6, -6.1, Infinity],
  // Lower shelves over a cabinet: the way up for whoever can jump.
  loft: [5.49, 5.83, -6.1, -4.5, 2.1],
  cabinet: [4.95, 5.49, -6.1, -4.5, 1.12],
  crate: [4.45, 4.95, -4.95, -4.5, 0.46],
  bench: [0.54, 4.62, -0.68, -0.2, 0.44],
  table: [2.0, 3.45, -3.95, -2.3, 0.8],
  pile: [1.55, 1.95, -3.0, -2.62, 0.4],
  desk: [1.25, 3.05, -6.35, -5.72, DESK],
  door: [5.7, 5.83, -1.3, -0.2, Infinity],
};
export const SELLER = { s: 2.1, t: -6.65 };
export const RADIO = { s: 1.52, t: -6.02 };
/** The cat of the house sits in the window. */
export const WINDOW = { s: 2.45, t: -0.43 };

/** @param {any} city */
export function nook(city) {
  const b = city.buildings.find((o) => o.id === NOOK);
  if (!b) return;
  const o = b.p[b.entrance],
    q = b.p[(b.entrance + 1) % b.p.length],
    l = Math.hypot(q[0] - o[0], q[1] - o[1]),
    dx = (q[0] - o[0]) / l,
    dz = (q[1] - o[1]) / l;
  /** @returns {[number, number]} */
  const at = (s, t) => [o[0] + dx * s - dz * t, o[1] + dz * s + dx * t];
  /** @returns {[number, number]} */
  const local = (x, z) => [
    (x - o[0]) * dx + (z - o[1]) * dz,
    -(x - o[0]) * dz + (z - o[1]) * dx,
  ];
  const floor = b.base + FLOOR;
  const boxes = Object.values(furniture);
  const PAW = 0.07;
  /** Undefined where the house is as closed as any other. */
  function ground(x, z) {
    const [s, t] = local(x, z);
    if (t < ROOM.t0 || t > 0.15) return;
    if (t > ROOM.t1 - 0.02) {
      if (s < DOOR.s0 + 0.1 || s > DOOR.s1 - 0.13) return;
      return t < 0.02
        ? floor
        : Math.max(floor, heightAt(city.terrain, x, z) + 0.154);
    }
    if (s < ROOM.s0 + PAW || s > ROOM.s1 - PAW) return;
    if (Math.hypot(s - SELLER.s, t - SELLER.t) < 0.34) return Infinity;
    let y = 0;
    for (const [s0, s1, t0, t1, h] of boxes) {
      // Tops end where they end; walls keep the whiskers out.
      const more = h === Infinity ? PAW : 0;
      if (s > s0 - more && s < s1 + more && t > t0 - more && t < t1 + more)
        y = Math.max(y, h);
    }
    return floor + y;
  }
  function inside(x, z) {
    const [s, t] = local(x, z);
    return s > ROOM.s0 && s < ROOM.s1 && t > ROOM.t0 && t < ROOM.t1;
  }
  return {
    building: b,
    base: b.base,
    floor,
    at,
    local,
    ground,
    inside,
    /** Yaw of somebody who looks out into the street. */
    outward: Math.atan2(-dz, dx),
    /** What is overhead, for leaps and for the eye that follows. */
    roof(x, z) {
      const [s, t] = local(x, z);
      if (s < ROOM.s0 || s > ROOM.s1 || t < ROOM.t0 || t > 0.1) return Infinity;
      return b.base + (t > ROOM.t1 ? DOOR.top : CEILING);
    },
  };
}
