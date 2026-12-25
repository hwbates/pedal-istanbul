/**
 * Bicycles that somebody left in the street, and where one leans one's own.
 * The places are invented; they only have to be free.
 */
import { inside, near, random } from "./math.mjs";

export const paints = [
  "#c8372d",
  "#e3a52b",
  "#2f6fb3",
  "#3b7f4a",
  "#e8e2d2",
  "#7a4b8c",
  "#e2733a",
  "#26292e",
];
/** The one that the ride begins on. */
export const OWN = "#0d5558";
const APART = 85;

/** Metres from a point to the nearest house front, wall or trunk. */
export function space(city, p) {
  let least = Infinity;
  const edge = (a, b) => (least = Math.min(least, near(p, a, b)));
  for (const { p: ring } of city.buildings) {
    if (Math.abs(ring[0][0] - p[0]) + Math.abs(ring[0][1] - p[1]) > 160)
      continue;
    if (inside(p, ring)) return 0;
    ring.forEach((q, i) => edge(q, ring[(i + 1) % ring.length]));
  }
  for (const w of city.walls) w.p.slice(1).forEach((q, i) => edge(w.p[i], q));
  const dot = (q, r) =>
    (least = Math.min(least, Math.hypot(q[0] - p[0], q[1] - p[1]) - r));
  for (const o of city.trees) dot(o.p, 0.3);
  for (const o of city.lights) dot(o.p, 0.1);
  for (const o of city.posts) dot(o, 0.1);
  for (const o of city.cars) dot(o.p, 1.9);
  for (const o of city.stops) dot(o.p, 1.9);
  for (const o of city.terraces) dot(o.p, 1.7);
  return least;
}
/** How far a point lies outside the nearest carriageway; negative on it. */
export function verge(city, p, skip) {
  let least = Infinity;
  for (const r of city.roads)
    r.p.slice(1).forEach((q, i) => {
      if (r !== skip) least = Math.min(least, near(p, r.p[i], q) - r.width / 2);
    });
  return least;
}
const wet = (city, p) => city.water.some((w) => inside(p, w));
const rails = (city, p) =>
  city.tram.tracks.some((t) => t.slice(1).some((q, i) => near(p, t[i], q) < 7));

/**
 * @param {any} city
 * @param {(p: [number, number]) => boolean} free
 * @returns {{ x: number, z: number, angle: number, paint: string }[]}
 */
export function strays(city, free = () => true) {
  const next = random(city.seed ^ 0x51c7),
    list = [];
  const [x0, z0, x1, z1] = city.box;
  // The first ones go where the ride begins.
  const [hx, hz] = city.roads.find((r) => r.id === city.start).p[1];
  const away = ({ p }) => {
    const [x, z] = p[p.length >> 1];
    return Math.hypot(x - hx, z - hz);
  };
  for (const road of [...city.roads].sort((a, b) => away(a) - away(b))) {
    if (!road.name) continue;
    for (let i = 1; i < road.p.length; i++) {
      const a = road.p[i - 1],
        b = road.p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 5) continue;
      const dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l;
      for (const side of next() < 0.5 ? [1, -1] : [-1, 1]) {
        const s = l * (0.3 + 0.4 * next()),
          t = side * (road.width / 2 + 0.42);
        /** @type {[number, number]} */
        const p = [a[0] + dx * s - dz * t, a[1] + dz * s + dx * t];
        if (p[0] < x0 + 9 || p[0] > x1 - 9 || p[1] < z0 + 9 || p[1] > z1 - 9)
          continue;
        if (list.some((o) => Math.hypot(o.x - p[0], o.z - p[1]) < APART))
          continue;
        const tips = [-0.8, 0.8].map((k) => [p[0] + dx * k, p[1] + dz * k]);
        if (
          verge(city, p, road) < 0.35 ||
          tips.some((q) => space(city, q) < 0.42) ||
          space(city, p) < 0.42 ||
          wet(city, p) ||
          rails(city, p) ||
          !free(p)
        )
          continue;
        list.push({
          x: p[0],
          z: p[1],
          angle: Math.atan2(dx, -dz) + (next() < 0.5 ? Math.PI : 0),
          paint: paints[list.length % paints.length],
        });
        break;
      }
    }
  }
  return list;
}

/**
 * Where a rider who gets off at p leaves the bicycle: at the side of the road
 * if that is within a few steps, otherwise right there.
 * @param {any} city
 * @param {[number, number]} p
 * @param {(p: [number, number]) => boolean} free
 */
export function kerb(city, p, angle, free) {
  if (verge(city, p) > 0.1) return { x: p[0], z: p[1], angle };
  let best;
  for (let r = 0.4; r <= 4; r += 0.3)
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      /** @type {[number, number]} */
      const q = [p[0] + Math.sin(a) * r, p[1] - Math.cos(a) * r];
      const out = verge(city, q);
      if (out < 0.1 || out > 0.9 || !free(q)) continue;
      if (space(city, q) < 0.42 || wet(city, q)) continue;
      // Rather to the right, where one rides.
      const cost = r + (Math.sin(a - angle) < 0 ? 0.8 : 0);
      if (!best || cost < best.cost) best = { cost, x: q[0], z: q[1], angle };
    }
  return best ? { x: best.x, z: best.z, angle } : { x: p[0], z: p[1], angle };
}
