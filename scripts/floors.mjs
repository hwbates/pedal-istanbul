import { inside, random } from "../src/math.mjs";

const size = (p) =>
  Math.abs(
    p.reduce((sum, [x, z], i) => {
      const [u, v] = p[(i + 1) % p.length];
      return sum + x * v - u * z;
    }, 0) / 2,
  );
export const areaOf = (areas, b) =>
  areas.find((a) => inside(b.p[0], a.ring))?.name;

// Match the share of buildings with five or more storeys in each mahalle. The
// inventory has no per-building record, so which ones rise is an estimate:
// larger plots first, blended with chance. Fixed heights still count.
export function raise(buildings, areas, known, config) {
  for (const { name, low, high } of areas) {
    const local = buildings.filter((b) => areaOf(areas, b) === name);
    const free = local.filter(
      (b) =>
        !known.has(b.id) &&
        !b.protected &&
        !b.reference &&
        !b.landmark &&
        !config.retail.streets.includes(b.street),
    );
    const tall = local.filter((b) => b.floors > 4).length;
    const wanted = Math.round((local.length * high) / (low + high)) - tall;
    const order = [...free].sort(
      (a, b) => size(a.p) - size(b.p) || a.id - b.id,
    );
    const ranked = order
      .filter((b) => b.floors <= 4)
      .map((b) => {
        const r = random(Math.imul(b.id ^ config.seed, 0x5bd1e995));
        const rank = order.indexOf(b) / order.length;
        return { b, score: rank + r() * 0.9, storey: r() };
      })
      .sort((a, b) => b.score - a.score || a.b.id - b.b.id);
    for (const { b, storey } of ranked.slice(0, Math.max(0, wanted)))
      b.floors = storey < 0.68 ? 5 : storey < 0.94 ? 6 : 7;
  }
}
