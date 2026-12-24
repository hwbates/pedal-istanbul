import { inside, near } from "../src/math.mjs";
import { heightAt } from "../src/terrain.mjs";

const round = (v) => Math.round(v * 100) / 100;
const PITCH = 0.25;

// Even samples along a way, with its corners eased so that the treads fan out
// around a bend instead of crossing each other.
function samples(p) {
  const at = [0];
  p.slice(1).forEach(([x, z], i) =>
    at.push(at[i] + Math.hypot(x - p[i][0], z - p[i][1])),
  );
  const total = at.at(-1);
  const locate = (s) => {
    s = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < p.length - 1 && at[i] < s) i++;
    const f = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
    return [0, 1].map((k) => p[i - 1][k] + (p[i][k] - p[i - 1][k]) * f);
  };
  const n = Math.max(2, Math.round(total / PITCH));
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (total * i) / n,
      r = Math.min(1.6, s, total - s);
    const q = [-1, -0.5, 0, 0.5, 1].map((k) => locate(s + k * r));
    const a = locate(s - 1.6),
      b = locate(s + 1.6),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return {
      p: [0, 1].map((k) => q.reduce((sum, v) => sum + v[k], 0) / 5),
      // Left of the way, seen while walking along it.
      n: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l],
    };
  });
}

// Mapped `highway=steps`, clipped to the free ground between the buildings.
// A tread starts wherever the terrain has climbed one riser.
export function planSteps(
  osm,
  { tags, nodes, roads, blocks, water, terrain, box, config },
) {
  const flights = [];
  const solid = (p, d) =>
    blocks.some(
      (o) =>
        p[0] > o.x - d &&
        p[0] < o.X + d &&
        p[1] > o.z - d &&
        p[1] < o.Z + d &&
        (inside(p, o.p) ||
          o.p.some((q, j) => near(p, q, o.p[(j + 1) % o.p.length]) < d)),
    );
  const street = (p) =>
    roads.some((r) =>
      r.p.some((q, j) => j && near(p, q, r.p[j - 1]) < r.width / 2 + 1.02),
    );
  for (const w of osm.way) {
    const t = tags(w);
    const id = +w.id;
    // Stairs below ground belong to underpasses that the game does not have.
    if (t.highway !== "steps" || config.underground.includes(id)) continue;
    const look = config.ways[id] ?? {},
      want = look.width ?? (parseFloat(t.width) || config.width);
    let run = [];
    const runs = [run];
    for (const s of samples(w.nd.map((n) => nodes.get(n.ref)))) {
      const [x, z] = s.p;
      const free =
        x > box[0] &&
        x < box[2] &&
        z > box[1] &&
        z < box[3] &&
        !street(s.p) &&
        !solid(s.p, 0.1) &&
        !water.some((o) => inside(s.p, o));
      const gap = [1, -1].map((k) => {
        let d = 0;
        while (
          free &&
          d < want - 0.3 &&
          // On a cross slope a wide tread would stand proud of the ground.
          (d < 0.7 ||
            Math.abs(
              heightAt(terrain, x + s.n[0] * k * d, z + s.n[1] * k * d) -
                heightAt(terrain, x, z),
            ) < 0.17) &&
          !solid([x + s.n[0] * k * (d + 0.1), z + s.n[1] * k * (d + 0.1)], 0.1)
        )
          d += 0.1;
        return d;
      });
      if (free && gap[0] + gap[1] > 1) run.push({ ...s, gap });
      else if (run.length) runs.push((run = []));
    }
    for (const run of runs) {
      if (run.length * PITCH < 2.5) continue;
      if (heightAt(terrain, ...run[0].p) > heightAt(terrain, ...run.at(-1).p)) {
        run.reverse();
        for (const s of run) {
          s.n = s.n.map((v) => -v);
          s.gap.reverse();
        }
      }
      const line = run.map((s, i) => {
        const [l, r] = [0, 1].map((k) =>
          Math.min(
            ...run.slice(Math.max(0, i - 3), i + 4).map((o) => o.gap[k]),
          ),
        );
        // Beside a wall the flight keeps its width by moving over.
        const a = Math.min(l, Math.max(want / 2, want - r)),
          b = Math.min(r, want - a);
        const [x, z] = s.p,
          [u, v] = s.n;
        return [x + u * a, z + v * a, x - u * b, z - v * b].map(round);
      });
      const height = (i) => heightAt(terrain, ...run[i].p);
      const cuts = [0];
      let level = height(0);
      for (let i = 1; i < run.length - 1; i++) {
        const length = (i - cuts.at(-1)) * PITCH;
        if (Math.abs(height(i) - level) >= config.riser && length >= 0.3) {
          cuts.push(i);
          level = height(i);
        }
      }
      cuts.push(run.length - 1);
      // The elevation grid is too coarse for some short flights; a flat slab
      // would say nothing about them.
      if (cuts.length < 5) continue;
      const lines = cuts.map((i) => line[i]);
      flights.push({
        id,
        name: t.name || "",
        handrail: !!look.handrail,
        ...(look.paint && { paint: look.paint }),
        // Treads sit just above the ground at their highest corner.
        y: cuts.slice(1).map((end, k) => {
          let y = -Infinity;
          for (let i = cuts[k]; i <= end; i++)
            for (const f of [0, 0.5, 1]) {
              const [a, b, c, d] = line[i];
              y = Math.max(
                y,
                heightAt(terrain, a + (c - a) * f, b + (d - b) * f),
              );
            }
          return round(y + 0.045);
        }),
        // Outline between two treads, so that long treads still follow a bend.
        edge: cuts.slice(1).map((end, k) => {
          const out = [];
          for (let i = cuts[k]; i < end; i += 4) out.push(line[i]);
          out.push(line[end]);
          return out;
        }),
        ends: [lines[0], lines.at(-1)],
      });
    }
  }
  return flights;
}
export const onSteps = (flights, p, d = 0) =>
  flights.some((f) =>
    f.edge.some((row) =>
      row.some(
        ([a, b, u, v], i) =>
          near(p, [a, b], [u, v]) < d ||
          (i &&
            inside(p, [
              row[i - 1].slice(0, 2),
              [a, b],
              [u, v],
              row[i - 1].slice(2),
            ])),
      ),
    ),
  );

// Garden walls beside a flight, `from`..`to` metres from its foot. They run so
// that the dressed face looks at the steps, then may turn along the street.
export function stepWalls(flights, config, blocks) {
  return Object.entries(config.ways).flatMap(([id, look]) => {
    const flight = flights.find((f) => f.id === +id);
    if (!flight) return [];
    const rows = flight.edge.flatMap((row, i) => (i ? row.slice(1) : row));
    const at = [0];
    const mid = ([a, b, c, d]) => [(a + c) / 2, (b + d) / 2];
    rows.slice(1).forEach((r, i) => {
      const [p, q] = [mid(rows[i]), mid(r)];
      at.push(at[i] + Math.hypot(q[0] - p[0], q[1] - p[1]));
    });
    return (look.walls ?? []).map(({ side, from, to, height, turn = [] }) => {
      const p = [];
      rows.forEach((row, i) => {
        if (at[i] < from || at[i] > to) return;
        const [a, b, c, d] =
          side === "left" ? row : [2, 3, 0, 1].map((k) => row[k]);
        const l = Math.hypot(a - c, b - d);
        const q = [a + ((a - c) / l) * 0.12, b + ((b - d) / l) * 0.12].map(
          round,
        );
        if (
          p.length &&
          Math.hypot(q[0] - p.at(-1)[0], q[1] - p.at(-1)[1]) < 1.4
        )
          return;
        if (
          blocks.some(
            (o) =>
              inside(q, o.p) ||
              o.p.some((v, j) => near(q, v, o.p[(j + 1) % o.p.length]) < 0.45),
          )
        )
          return;
        p.push(q);
      });
      if (side === "right") p.reverse();
      return { p: [...p, ...turn], height, plain: true };
    });
  });
}
