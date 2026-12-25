/** Tea at a table: who sits where, and the way of a glass to the mouth. */
import { random } from "./math.mjs";

/** Height of a chair, and how far the glass stands in front of its middle. */
export const SEAT = 0.472,
  GLASS = 0.403,
  TOP = 0.785;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The moment of the clip at which the glass is at the lips. */
export const RIM = 0.33;

/**
 * u runs 0..1 through the clip. `reach` is how much the hand is at the glass,
 * `lift` how far it has come up; `glass` is the middle of the glass, seen from
 * the chair: x to the left, y up from the pavement, z ahead.
 */
export function sip(u, mouth) {
  const reach = smooth(0.02, 0.12, u) * (1 - smooth(0.54, 0.64, u)),
    lift = smooth(0.13, 0.27, u) * (1 - smooth(0.39, 0.53, u)),
    tilt = smooth(0.24, 0.31, u) * (1 - smooth(0.36, 0.42, u));
  const stand = [0, TOP + 0.045, GLASS];
  const lips = [mouth[0], mouth[1] - 0.026, mouth[2] + 0.052];
  // It comes up before it comes closer.
  const near = lift ** 1.5;
  return {
    reach,
    lift,
    tilt,
    glass: [
      stand[0] + (lips[0] - stand[0]) * near,
      stand[1] + (lips[1] - stand[1]) * lift,
      stand[2] + (lips[2] - stand[2]) * near,
    ],
  };
}

/**
 * Two chairs at every table; some stay empty, and few drink alone.
 * @param {{ seed: number, terraces: { p: [number, number], angle: number }[] }} city
 * @returns {{ table: number, side: number, x: number, z: number, angle: number, style: number, phase: number, clip: 'tea' | 'chat' }[]}
 */
export function guests(city) {
  const r = random(city.seed ^ 7717);
  return city.terraces.flatMap(({ p, angle }, table) => {
    const company = r();
    const first = r() < 0.5 ? 1 : -1;
    const sides =
      company < 0.1 ? [] : company < 0.3 ? [first] : [first, -first];
    const style = Math.floor(r() * 10);
    return sides.map((side, i) => ({
      table,
      side,
      x: p[0] + Math.cos(angle) * side * 0.693,
      z: p[1] - Math.sin(angle) * side * 0.693,
      // Looking across the table.
      angle: angle - (side * Math.PI) / 2,
      style: (style + i * (3 + Math.floor(r() * 4))) % 10,
      phase: r(),
      // One tells a story while the other drinks.
      clip: i === 0 || r() < 0.45 ? "tea" : "chat",
    }));
  });
}
