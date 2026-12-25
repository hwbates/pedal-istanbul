/** Lamps on the walls of streets that have no posts, and the watchman's round. */
import { near } from "./math.mjs";
import { heightAt } from "./terrain.mjs";

/** How far the lamp hangs out from its wall, and its height above the street. */
export const ARM = 1.2,
  HIGH = 4.6;
const SPACING = 21;

/** The light of a post hangs out over the road. */
export const postHead = (terrain, { p, angle }) => ({
  x: p[0] - Math.sin(angle) * 1.6,
  y: heightAt(terrain, p[0], p[1]) + 6.45,
  z: p[1] - Math.cos(angle) * 1.6,
});

/**
 * Where they hang: x and z on the wall, `angle` points out over the street
 * (sine for x, cosine for z), y is the height of the lamp.
 */
export function lanterns(city) {
  const CELL = 30,
    grid = new Map();
  const key = (x, z) => Math.floor(x / CELL) + "," + Math.floor(z / CELL);
  for (const b of city.buildings)
    b.p.forEach((a, i) => {
      const c = b.p[(i + 1) % b.p.length];
      const cells = new Set();
      const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 10) || 1;
      for (let k = 0; k <= n; k++)
        cells.add(
          key(a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n),
        );
      for (const at of cells) {
        if (!grid.has(at)) grid.set(at, []);
        grid.get(at).push({ a, c, floors: b.floors });
      }
    });
  /** The first wall that a line from the middle of the street meets. */
  function wall(x, z, dx, dz, reach) {
    let best;
    const i = Math.floor(x / CELL),
      j = Math.floor(z / CELL);
    for (let u = i - 1; u <= i + 1; u++)
      for (let v = j - 1; v <= j + 1; v++)
        for (const { a, c, floors } of grid.get(u + "," + v) ?? []) {
          const ex = c[0] - a[0],
            ez = c[1] - a[1],
            det = dx * ez - dz * ex;
          if (Math.abs(det) < 1e-6) continue;
          const t = ((a[0] - x) * ez - (a[1] - z) * ex) / det,
            s = ((a[0] - x) * dz - (a[1] - z) * dx) / det;
          if (s < 0 || s > 1 || t < 0 || t > (best?.t ?? reach)) continue;
          best = { t, floors, ex, ez };
        }
    return best;
  }
  const list = [],
    posts = city.lights.map((l) => postHead(city.terrain, l));
  let side = 1;
  for (const road of city.roads) {
    if (road.width > 9) continue;
    let left = 7;
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!l) continue;
      const dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l;
      let s = left;
      // Where nothing can hang, the next few metres are tried.
      for (; s < l; s += 4) {
        const x = a[0] + dx * s,
          z = a[1] + dz * s;
        if (posts.some((p) => Math.hypot(p.x - x, p.z - z) < 17)) continue;
        if (list.some((p) => Math.hypot(p.x - x, p.z - z) < 16)) continue;
        for (const way of [side, -side]) {
          const u = -dz * way,
            v = dx * way,
            hit = wall(x, z, u, v, road.width / 2 + 5);
          // One storey is too low, and a corner seen edge-on is no wall.
          if (!hit || hit.floors < 2 || hit.t < 1) continue;
          const size = Math.hypot(hit.ex, hit.ez);
          if (Math.abs(hit.ex * u + hit.ez * v) / size > 0.6) continue;
          list.push({
            x: x + u * hit.t,
            z: z + v * hit.t,
            y: heightAt(city.terrain, x, z) + HIGH,
            angle: Math.atan2(-u, -v),
          });
          side = -way;
          s += SPACING - 4;
          break;
        }
      }
      left = s - l;
    }
  }
  return list;
}

/** A round through the quiet streets, back to where it began. */
export function patrol(city) {
  const nodes = new Map();
  const id = (p) => p.join();
  const busy = city.drives.map((d) => {
    const xs = d.p.map((p) => p[0]),
      zs = d.p.map((p) => p[1]);
    return {
      p: d.p,
      box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
    };
  });
  const home = city.roads.find((r) => r.id === city.start).p[1];
  const wide = (p) => Math.hypot(p[0] - home[0], p[1] - home[1]);
  const cars = ([x, z]) =>
    busy.some(
      ({ p, box: [a, b, c, d] }) =>
        x > a - 3 &&
        x < c + 3 &&
        z > b - 3 &&
        z < d + 3 &&
        p.some((q, i) => i && near([x, z], p[i - 1], q) < 2.5),
    );
  const spot = (p) => {
    if (!nodes.has(id(p))) nodes.set(id(p), { p, to: [] });
    return nodes.get(id(p));
  };
  for (const road of city.roads)
    road.p.slice(1).forEach((b, i) => {
      const a = road.p[i];
      if (wide(a) > 260 || wide(b) > 260) return;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.01) return;
      const steep =
        Math.abs(heightAt(city.terrain, ...a) - heightAt(city.terrain, ...b)) /
        l;
      let cost = l;
      if (cars([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) cost *= 6;
      if (steep > 0.16) cost *= 5;
      if (!road.motor) cost *= 4;
      const edge = [id(a), id(b)].sort().join("|");
      spot(a).to.push({ n: spot(b), l, cost, edge });
      spot(b).to.push({ n: spot(a), l, cost, edge });
    });
  function way(from, to, used) {
    const best = new Map([[from, { cost: 0 }]]),
      done = new Set();
    for (;;) {
      let n, cost;
      for (const [k, v] of best)
        if (!done.has(k) && (cost === undefined || v.cost < cost))
          [n, cost] = [k, v.cost];
      if (!n) return;
      if (n === to) break;
      done.add(n);
      for (const e of n.to) {
        const c = cost + e.cost * (used.has(e.edge) ? 8 : 1);
        if (c < (best.get(e.n)?.cost ?? Infinity))
          best.set(e.n, { cost: c, from: n, e });
      }
    }
    const steps = [];
    for (let n = to; n !== from; n = best.get(n).from)
      steps.push([n, best.get(n).e]);
    return steps.reverse();
  }
  const start = nodes.get(id(home));
  const ring = [...nodes.values()].filter(
    ({ p, to }) => to.length > 2 && wide(p) > 90 && wide(p) < 170,
  );
  const towards = (a) =>
    ring
      .map((n) => ({
        n,
        off: Math.abs(
          Math.sin((Math.atan2(n.p[0] - home[0], n.p[1] - home[1]) - a) / 2),
        ),
      }))
      .sort((a, b) => a.off - b.off)[0]?.n;
  let best;
  for (let k = 0; k < 8; k++) {
    const a = towards((k * Math.PI) / 4),
      b = towards((k * Math.PI) / 4 + 1.5);
    if (!a || !b || a === b) continue;
    const used = new Set(),
      path = [home];
    let cost = 0,
      ok = true;
    for (const [from, to] of [
      [start, a],
      [a, b],
      [b, start],
    ]) {
      const steps = way(from, to, used);
      if (!steps) {
        ok = false;
        break;
      }
      for (const [n, e] of steps) {
        path.push(n.p);
        cost += e.cost * (used.has(e.edge) ? 3 : 1);
        used.add(e.edge);
      }
    }
    if (ok && (!best || cost < best.cost)) best = { cost, path };
  }
  if (!best) return;
  const { path } = best,
    marks = [0];
  for (let i = 1; i < path.length; i++)
    marks.push(
      marks[i - 1] +
        Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]),
    );
  const length = marks[marks.length - 1];
  return {
    path,
    length,
    /** The place after so many metres; `angle` as for people. */
    at(d) {
      d = ((d % length) + length) % length;
      let i = 1;
      while (i < marks.length - 1 && marks[i] < d) i++;
      const [a, b] = [path[i - 1], path[i]],
        t = (d - marks[i - 1]) / (marks[i] - marks[i - 1] || 1);
      return {
        x: a[0] + (b[0] - a[0]) * t,
        z: a[1] + (b[1] - a[1]) * t,
        angle: Math.atan2(b[0] - a[0], b[1] - a[1]),
      };
    },
  };
}
