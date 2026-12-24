import { inside, near, blocked, random } from "../src/math.mjs";
const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const lerp = (p, q, t) => p.map((a, i) => a + (q[i] - a) * t);
export function populate(city, blocks, config) {
  const { roads, trees, water, cats, box, seed } = city;
  const walks = [],
    lanes = [];
  const { walkDensity, carSpacing, minDrive } = config.life;
  if (!(
    walkDensity >= 0 &&
    walkDensity <= 1 &&
    Number.isFinite(carSpacing) &&
    carSpacing >= 30 &&
    Number.isFinite(minDrive) &&
    minDrive >= 30
  ))
    throw Error("Geçersiz trafik yoğunluğu veya rota uzunluğu");
  const segments = roads.flatMap((r) =>
    r.p.slice(1).map((b, i) => ({ a: r.p[i], b, w: r.width / 2 })),
  );
  for (const road of roads) {
    const rng = random(seed ^ road.id ^ 735982);
    const w = road.width / 2;
    const lane = road.motor && w >= 2.3;
    const busy = road.name === config.start || road.kind === "pedestrian";
    const runs = [[], []];
    for (let j = 1; j < road.p.length; j++) {
      const a = road.p[j - 1],
        b = road.p[j],
        l = distance(a, b);
      if (l < 0.01) continue;
      const dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l;
      const point = (s, k) => [a[0] + dx * s - dz * k, a[1] + dz * s + dx * k];
      const left = Math.min(a[0], b[0]) - w - 4,
        right = Math.max(a[0], b[0]) + w + 4,
        top = Math.min(a[1], b[1]) - w - 4,
        bottom = Math.max(a[1], b[1]) + w + 4;
      const local = blocks.filter(
        (o) => o.X > left && o.x < right && o.Z > top && o.z < bottom,
      );
      const close = ({ p: [x, z] }) =>
        x >= left && x <= right && z >= top && z <= bottom;
      const obs = {
        cars: city.cars.filter(close),
        stops: city.stops.filter(close),
        lights: city.lights.filter(close),
      };
      const wood = trees.filter(close),
        pets = cats
          .flatMap((c) => (c.across ? [c.p, c.across] : [c.p]))
          .filter((p) => close({ p }));
      const streets = segments.filter(
        ({ a, b, w }) =>
          Math.max(a[0], b[0]) + w > left &&
          Math.min(a[0], b[0]) - w < right &&
          Math.max(a[1], b[1]) + w > top &&
          Math.min(a[1], b[1]) - w < bottom,
      );
      function clear(p, r) {
        const [x, z] = p;
        return (
          x > box[0] &&
          z > box[1] &&
          x < box[2] &&
          z < box[3] &&
          !local.some(
            (o) =>
              x > o.x - r &&
              x < o.X + r &&
              z > o.z - r &&
              z < o.Z + r &&
              (inside(p, o.p) ||
                o.p.some((q, i) => near(p, q, o.p[(i + 1) % o.p.length]) < r)),
          ) &&
          !wood.some((t) => distance(p, t.p) < r + 0.28) &&
          !water.some((poly) => inside(p, poly)) &&
          !blocked(obs, p)
        );
      }
      for (const side of [-1, 1]) {
        if (l > 6 && road.kind !== "primary_link") {
          let start = null;
          for (let s = 0.6; s <= l + 0.5; s += 0.5) {
            const p = point(s, side * (w + 0.43));
            if (
              s < l - 0.3 &&
              clear(p, 0.4) &&
              !streets.some((e) => near(p, e.a, e.b) < e.w + 0.27) &&
              !pets.some((q) => distance(p, q) < 0.52)
            ) {
              start ??= s;
              continue;
            }
            if (
              start !== null &&
              s - 0.5 - start >= 6 &&
              (busy || rng() < walkDensity)
            ) {
              const n = Math.ceil((s - start) / (busy ? 17 : 32));
              for (let k = 0; k < n; k++) {
                const step = (s - 0.5 - start) / n;
                const from = point(start + k * step, side * (w + 0.43)),
                  to = point(start + (k + 1) * step - 0.45, side * (w + 0.43));
                walks.push({
                  road: road.id,
                  p: rng() < 0.5 ? [from, to] : [to, from],
                  speed: 0.88 + rng() * 0.64,
                  phase: rng(),
                  style: Math.floor(rng() * 12),
                });
              }
            }
            start = null;
          }
        }
        if (
          !lane ||
          (road.oneway && road.oneway !== side) ||
          (!road.oneway && w < 3 && side === -1)
        )
          continue;
        const index = side === 1 ? 0 : 1,
          k = side * (w >= 3 ? 1.39 : 0.25);
        function flush() {
          const run = runs[index];
          if (run.length > minDrive + 6)
            lanes.push({
              road: road.id,
              p: (side === 1 ? run : run.reverse()).slice(3, -3),
              speed: (w >= 4 ? 7 : 4) + rng() * 1.8,
            });
          runs[index] = [];
        }
        const count = Math.ceil(l);
        for (let i = 0; i < count; i++) {
          const s = (l * i) / count,
            p = point(s, k);
          if (
            !clear(p, 1.24) ||
            [-1, 1].some((h) => blocked(obs, point(s, k + h * 1.03)))
          ) {
            flush();
            continue;
          }
          const prev = runs[index].at(-1);
          if (prev && distance(prev, p) > 1.8) flush();
          runs[index].push(p);
        }
        if (j === road.p.length - 1) flush();
      }
    }
  }
  // Reserve a corridor so active routes cannot intersect.
  const drives = [],
    reserved = new Map();
  for (const route of lanes.sort((a, b) => b.p.length - a.p.length)) {
    const cells = route.p.map(([x, z]) => [
      Math.floor(x / 3),
      Math.floor(z / 3),
    ]);
    if (
      route.p.some((p, i) => {
        const [x, z] = cells[i];
        for (let a = x - 1; a <= x + 1; a++)
          for (let b = z - 1; b <= z + 1; b++)
            if (reserved.get(a + "," + b)?.some((q) => distance(p, q) < 2.42))
              return true;
        return false;
      })
    )
      continue;
    cells.forEach((k, i) => {
      const key = k.join();
      if (!reserved.has(key)) reserved.set(key, []);
      reserved.get(key).push(route.p[i]);
    });
    const rng = random(seed ^ Math.floor(route.p[0][0] * 1000) ^ route.road);
    const count = Math.max(1, Math.floor(route.p.length / carSpacing));
    const vehicles = Array.from({ length: count }, (_, i) => ({
      phase: (i + 0.12 + 0.56 * rng()) / count,
      style: rng() < 0.23 ? 5 : Math.floor(rng() * 7),
    }));
    drives.push({ ...route, vehicles });
  }
  return { walks, drives };
}
