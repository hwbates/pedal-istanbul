import C from "clipper-lib";
import { near, inside, random, blocked } from "../src/math.mjs";

// Estimate usable width only for streets without an explicit OSM width.
export function fitRoads(roads, blocks) {
  for (const r of roads) {
    if (r.measured || r.width < 3 || r.width > 6) continue;
    const widths = [];
    r.p.slice(1).forEach(([x, z], i) => {
      const [a, b] = r.p[i],
        length = Math.hypot(x - a, z - b);
      if (length < 1) return;
      for (let s = 2; s < length; s += 8) {
        const p = [a + ((x - a) * s) / length, b + ((z - b) * s) / length],
          gap = [7, 7];
        for (const block of blocks) {
          if (
            block.x > p[0] + 7 ||
            block.X < p[0] - 7 ||
            block.z > p[1] + 7 ||
            block.Z < p[1] - 7
          )
            continue;
          block.p.forEach((q, j) => {
            const side =
              (q[0] - p[0]) * (z - b) > (q[1] - p[1]) * (x - a) ? 0 : 1;
            gap[side] = Math.min(
              gap[side],
              near(p, q, block.p[(j + 1) % block.p.length]),
            );
          });
        }
        widths.push(gap[0] + gap[1]);
      }
    });
    if (widths.length) {
      const gap = widths.sort((a, b) => a - b)[
        Math.floor(widths.length * 0.17)
      ];
      r.width = Math.min(
        r.width,
        Math.max(2.55, Math.round((gap - 1.25) * 10) / 10),
      );
    }
  }
}
// `clear` holds strips such as tram tracks that kerbs must not cross.
export function pavements(roads, aprons = [], clear = []) {
  const paths = (extra, roads) => {
    const result = [];
    for (const { width, p } of roads) {
      const offset = new C.ClipperOffset(2, 4),
        out = [];
      offset.AddPath(
        p.map(([x, z]) => ({ X: Math.round(x * 100), Y: Math.round(z * 100) })),
        C.JoinType.jtRound,
        C.EndType.etOpenRound,
      );
      offset.Execute(out, 100 * (width / 2 + extra));
      result.push(...out);
    }
    return result;
  };
  const c = new C.Clipper(),
    result = new C.PolyTree();
  c.AddPaths(paths(0.98, roads), C.PolyType.ptSubject, true);
  for (const apron of aprons) {
    const path = apron.map(([x, z]) => ({
      X: Math.round(x * 100),
      Y: Math.round(z * 100),
    }));
    if (!C.Clipper.Orientation(path)) path.reverse();
    c.AddPath(path, C.PolyType.ptSubject, true);
  }
  c.AddPaths(paths(0, [...roads, ...clear]), C.PolyType.ptClip, true);
  if (
    !c.Execute(
      C.ClipType.ctDifference,
      result,
      C.PolyFillType.pftNonZero,
      C.PolyFillType.pftNonZero,
    )
  )
    throw Error("Kaldırım üretilemedi");
  return C.JS.PolyTreeToExPolygons(result).map((p) =>
    [p.outer, ...p.holes].map((ring) =>
      ring.map(({ X, Y }) => [X / 100, Y / 100]),
    ),
  );
}
export function cats(roads, blocks, trees, water, config, obstacles) {
  const result = [];
  for (const road of roads) {
    if (!road.name || road.width < 2.5 || road.width > 6) continue;
    const rng = random(road.id ^ config.seed);
    for (let i = 1; i < road.p.length; i++) {
      const [x, z] = road.p[i - 1],
        [u, v] = road.p[i],
        length = Math.hypot(u - x, v - z),
        dx = (u - x) / length,
        dz = (v - z) / length;
      for (
        let s = 4;
        s < length;
        s += road.name === config.start ? 5 : config.catSpacing
      ) {
        if (road.name !== config.start && rng() > 0.25) continue;
        const sign = rng() < 0.5 ? 1 : -1;
        for (const side of [sign, -sign]) {
          const k = side * (road.width / 2 + 0.39),
            a = x + s * dx - dz * k,
            b = z + s * dz + dx * k,
            p = [a, b];
          if (
            water.some((poly) => inside(p, poly)) ||
            blocks.some(
              (o) =>
                a > o.x &&
                a < o.X &&
                b > o.z &&
                b < o.Z &&
                (inside(p, o.p) ||
                  o.p.some(
                    (q, j) => near(p, q, o.p[(j + 1) % o.p.length]) < 0.46,
                  )),
            )
          )
            continue;
          if (
            trees.some((t) => Math.hypot(t.p[0] - a, t.p[1] - b) < 0.68) ||
            result.some((t) => Math.hypot(t.p[0] - a, t.p[1] - b) < 20)
          )
            continue;
          if (
            roads.some((r) =>
              r.p.some(
                (q, j) => j && near(p, q, r.p[j - 1]) < r.width / 2 + 0.24,
              ),
            )
          )
            continue;
          if (blocked(obstacles, p)) continue;
          const local = blocks.filter(
            (o) => o.X > a - 11 && o.x < a + 11 && o.Z > b - 11 && o.z < b + 11,
          );
          let across;
          for (const shift of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
            if (s + shift < 0.5 || s + shift > length - 0.5) continue;
            const q = [
              a + 2 * dz * k + dx * shift,
              b - 2 * dx * k + dz * shift,
            ];
            if (
              roads.some((r) =>
                r.p.some(
                  (v, j) => j && near(q, v, r.p[j - 1]) < r.width / 2 + 0.21,
                ),
              )
            )
              continue;
            let clear = true;
            for (let j = 0; j <= 40; j++) {
              const t = [a + ((q[0] - a) * j) / 40, b + ((q[1] - b) * j) / 40];
              if (
                blocked(obstacles, t) ||
                trees.some(
                  (o) => Math.hypot(t[0] - o.p[0], t[1] - o.p[1]) < 0.45,
                ) ||
                water.some((o) => inside(t, o)) ||
                local.some(
                  (o) =>
                    inside(t, o.p) ||
                    o.p.some(
                      (v, i) => near(t, v, o.p[(i + 1) % o.p.length]) < 0.26,
                    ),
                )
              ) {
                clear = false;
                break;
              }
            }
            if (clear) {
              across = q;
              break;
            }
          }
          result.push({
            p,
            across,
            width: road.width,
            angle: Math.atan2(dz * side - dx, -dx * side - dz),
            coat: Math.floor(rng() * 3),
          });
          break;
        }
      }
    }
  }
  return result;
}

// Snap the shelter to the nearest suitable roadside, retaining the source node.
export function streetFurniture(nodes, roads, blocks, water, trees, box) {
  const stops = [],
    lights = [];
  const free = ([x, z], margin) =>
    x > box[0] &&
    x < box[2] &&
    z > box[1] &&
    z < box[3] &&
    !water.some((p) => inside([x, z], p)) &&
    !trees.some((t) => Math.hypot(t.p[0] - x, t.p[1] - z) < margin + 0.25) &&
    !blocks.some(
      (o) =>
        x > o.x &&
        x < o.X &&
        z > o.z &&
        z < o.Z &&
        (inside([x, z], o.p) ||
          o.p.some(
            (p, i) => near([x, z], p, o.p[(i + 1) % o.p.length]) < margin,
          )),
    ) &&
    !roads.some((r) =>
      r.p.some(
        (p, i) => i && near([x, z], p, r.p[i - 1]) < r.width / 2 + margin,
      ),
    );
  const segments = [];
  for (const r of roads) {
    if (r.width < 6) continue;
    let spacing = 12;
    r.p.slice(1).forEach(([u, v], i) => {
      const [x, z] = r.p[i],
        length = Math.hypot(u - x, v - z);
      if (!length) return;
      const dx = (u - x) / length,
        dz = (v - z) / length;
      segments.push({ x, z, dx, dz, length, r });
      for (; spacing < length; spacing += 28) {
        const p = [
          x + dx * spacing - dz * (r.width / 2 + 0.51),
          z + dz * spacing + dx * (r.width / 2 + 0.51),
        ];
        if (
          free(p, 0.18) &&
          !lights.some((l) => Math.hypot(p[0] - l.p[0], p[1] - l.p[1]) < 15)
        )
          lights.push({ p, angle: Math.atan2(-dz, dx) });
      }
      spacing -= length;
    });
  }
  for (const node of nodes) {
    let best = 20,
      chosen;
    for (const { x, z, dx, dz, length, r } of segments) {
      const [a, b] = node.source;
      const at = Math.max(0, Math.min(length, (a - x) * dx + (b - z) * dz));
      const X = x + dx * at,
        Z = z + dz * at,
        d = Math.hypot(X - a, Z - b);
      if (d > best) continue;
      const side = (a - X) * dz - (b - Z) * dx > 0 ? 1 : -1;
      const p = [
        X + dz * side * (r.width / 2 + 0.93),
        Z - dx * side * (r.width / 2 + 0.93),
      ];
      if (
        ![-1.7, 0, 1.7].every((s) => free([p[0] + dx * s, p[1] + dz * s], 0.56))
      )
        continue;
      if (lights.some((l) => Math.hypot(p[0] - l.p[0], p[1] - l.p[1]) < 2.2))
        continue;
      chosen = {
        ...node,
        p,
        angle: Math.atan2(-dz * side, dx * side),
        road: r.id,
        panel: "stop-" + node.id,
      };
      best = d;
    }
    if (
      chosen &&
      !stops.some(
        (o) => Math.hypot(o.p[0] - chosen.p[0], o.p[1] - chosen.p[1]) < 5,
      )
    )
      stops.push(chosen);
  }
  return { lights, stops };
}

export function parking(roads, blocks, furniture, box, seed) {
  const cars = [];
  for (const r of roads) {
    if (r.width < 5 || r.kind.endsWith("_link")) continue;
    const rng = random(seed ^ r.id);
    rng();
    for (let i = 1; i < r.p.length; i++) {
      const [x, z] = r.p[i - 1],
        [a, b] = r.p[i],
        len = Math.hypot(a - x, b - z);
      if (len < 18) continue;
      const dx = (a - x) / len,
        dz = (b - z) / len;
      const side = rng() < 0.5 ? 1 : -1;
      for (let t = 8; t < len - 7; t += 6.4) {
        if (rng() < 0.45) continue;
        const k = side * (r.width / 2 - 1.08),
          X = x + t * dx - k * dz,
          Z = z + t * dz + k * dx;
        if (X < box[0] || X > box[2] || Z < box[1] || Z > box[3]) continue;
        if (
          furniture.stops.some(
            ({ p }) => Math.hypot(p[0] - X, p[1] - Z) < 13,
          ) ||
          cars.some(({ p }) => Math.hypot(p[0] - X, p[1] - Z) < 5.7)
        )
          continue;
        if (
          roads.some(
            (o) =>
              o !== r &&
              o.p.some(
                (p, j) => j && near([X, Z], p, o.p[j - 1]) < o.width / 2 + 4.6,
              ),
          )
        )
          continue;
        if (
          blocks.some(
            (o) =>
              X > o.x - 2 &&
              X < o.X + 2 &&
              Z > o.z - 2 &&
              Z < o.Z + 2 &&
              [-1.6, 0, 1.6].some((f) => {
                const q = [X + f * dx, Z + f * dz];
                return (
                  inside(q, o.p) ||
                  o.p.some(
                    (v, j) => near(q, v, o.p[(j + 1) % o.p.length]) < 1.28,
                  )
                );
              }),
          )
        )
          continue;
        cars.push({
          p: [X, Z],
          angle: Math.atan2(dx * side, dz * side),
          variant: Math.floor(rng() * 7),
        });
      }
    }
  }
  return cars;
}
