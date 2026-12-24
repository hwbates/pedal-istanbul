import { inside, near, random } from "../src/math.mjs";
const round = (p) => p.map((n) => Math.round(n * 100) / 100);
const gap = (p, line) =>
  Math.min(...line.slice(1).map((b, i) => near(p, line[i], b)));

// Join mapped ways end to end; every way keeps its own direction.
function chain(ways) {
  const rest = [...ways],
    lines = [];
  while (rest.length) {
    const i = Math.max(
      0,
      rest.findIndex((w) => !rest.some((o) => o.at(-1) === w[0])),
    );
    const line = [...rest.splice(i, 1)[0]];
    for (;;) {
      const j = rest.findIndex((w) => w[0] === line.at(-1));
      if (j < 0) break;
      line.push(...rest.splice(j, 1)[0].slice(1));
    }
    lines.push(line);
  }
  return lines;
}
// OpenStreetMap coastlines keep the land on their left.
export function banks(connections) {
  const lines = chain(connections);
  const near = lines.find((l) => l[0][0] > 600 && l.at(-1)[0] < 550);
  const far = lines.find((l) => l !== near && l.length > 40);
  if (!near || !far) return;
  return { near, far };
}
export function tramway(data, osm, tags, nodes, box) {
  const rails = osm.way.filter((w) => tags(w).railway === "tram");
  const margin = 110;
  const within = ([x, z]) =>
    x > box[0] - margin &&
    x < box[2] + margin &&
    z > box[1] - margin &&
    z < box[3] + margin;
  const tracks = chain(rails.map((w) => w.nd.map((n) => nodes.get(n.ref)))).map(
    (line) => {
      // Mapped vertices are up to 150 m apart, so cut at two-metre steps.
      const fine = line.slice(1).flatMap((b, i) => {
        const a = line[i],
          n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
        return Array.from({ length: n }, (_, j) => [
          a[0] + ((b[0] - a[0]) * j) / n,
          a[1] + ((b[1] - a[1]) * j) / n,
        ]);
      });
      const first = fine.findIndex(within),
        last = fine.findLastIndex(within);
      return fine.slice(first, last + 1).map(round);
    },
  );
  if (tracks.length !== 2 || tracks.some((t) => t.length < 100))
    throw Error("Tramvay hattı eksik");
  const stops = osm.node
    .filter(
      (n) =>
        tags(n).railway === "tram_stop" && data.stations.includes(tags(n).name),
    )
    .map((n) => ({ name: tags(n).name, p: nodes.get(n.id) }));
  const platforms = osm.way
    .filter((w) => tags(w).railway === "platform")
    .map((w) => {
      const p = w.nd.slice(0, -1).map((n) => nodes.get(n.ref));
      const mid = [
        p.reduce((s, a) => s + a[0], 0) / p.length,
        p.reduce((s, a) => s + a[1], 0) / p.length,
      ];
      const track = tracks.reduce(
        (best, t, i) => (gap(mid, t) < gap(mid, tracks[best]) ? i : best),
        0,
      );
      // The long side next to the rails, running with the track on its right.
      const sides = p
        .map((a, i) => [a, p[(i + 1) % p.length]])
        .filter(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 30)
        .sort(
          (a, b) =>
            gap(a[0], tracks[track]) +
            gap(a[1], tracks[track]) -
            gap(b[0], tracks[track]) -
            gap(b[1], tracks[track]),
        );
      let [from, to] = sides[0];
      const l = Math.hypot(to[0] - from[0], to[1] - from[1]),
        n = [-(to[1] - from[1]) / l, (to[0] - from[0]) / l];
      const inward = (mid[0] - from[0]) * n[0] + (mid[1] - from[1]) * n[1];
      if (inward > 0) [from, to] = [to, from];
      const s = inward > 0 ? 1 : -1;
      // The survey is up to a metre out, so draw the edge up to the vehicle.
      const move = (q) => {
        const push = s * (1.46 - gap(q, tracks[track]));
        return round([q[0] + n[0] * push, q[1] + n[1] * push]);
      };
      const stop = stops.reduce((a, b) =>
        Math.hypot(a.p[0] - mid[0], a.p[1] - mid[1]) <
        Math.hypot(b.p[0] - mid[0], b.p[1] - mid[1])
          ? a
          : b,
      );
      return {
        name: stop.name,
        track,
        from: move(from),
        to: move(to),
        width: Math.round(Math.abs(inward) * 200) / 100,
      };
    });
  return { tracks, platforms };
}
// The Golden Horn ferry line, limited to what can be seen from the quay.
export function ferry({ ferry: id }, osm, nodes, box) {
  const way = osm.way.find((w) => +w.id === id);
  if (!way) throw Error("Vapur hattı bulunamadı");
  const p = way.nd.map((n) => nodes.get(n.ref)).filter(Boolean);
  const seen = ([x, z]) =>
    x > box[0] - 400 &&
    x < box[2] + 400 &&
    z > box[1] - 400 &&
    z < box[3] + 400;
  const first = p.findIndex(seen),
    last = p.findLastIndex(seen);
  return p.slice(first, last + 1).map(round);
}
export const onTram = (tram, p, margin) =>
  tram.tracks.some((t) => gap(p, t) < margin) ||
  tram.platforms.some(({ from, to, width }) => {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]),
      dx = (to[0] - from[0]) / l,
      dz = (to[1] - from[1]) / l,
      u = p[0] - from[0],
      v = p[1] - from[1];
    const s = u * dx + v * dz,
      t = v * dx - u * dz;
    return s > -1 && s < l + 1 && t < 1 && t > -width - margin / 2;
  });
export const corridor = ({ tracks, platforms }) => [
  ...tracks.map((p) => ({ p, width: 3.8 })),
  ...platforms.map(({ from, to, width }) => {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]),
      n = [(to[1] - from[1]) / l, -(to[0] - from[0]) / l];
    return {
      width,
      p: [from, to].map((q) => q.map((v, i) => v + (n[i] * width) / 2)),
    };
  }),
];
export function piers(data, buildings) {
  for (const { way } of data.piers) {
    const i = buildings.findIndex((b) => b.id === way);
    if (i >= 0) buildings.splice(i, 1);
  }
  return data.piers.map(({ way, ...pier }) => pier);
}
// Small boats tied up along the quay on either side of the Balat pier.
export function moorings({ boats }, bank, water, decks, seed) {
  const rng = random(seed ^ 5527),
    spots = [];
  for (let i = 1; i < bank.length; i++) {
    const [a, b] = bank[i - 1],
      [c, d] = bank[i],
      l = Math.hypot(c - a, d - b);
    if (l < 8 || Math.max(b, d) > boats.from || Math.min(b, d) < boats.to)
      continue;
    const dx = (c - a) / l,
      dz = (d - b) / l;
    for (let s = 4; s < l - 3.5; s += 8) {
      const at = (u, t) => [
        a + dx * (s + u) - dz * t,
        b + dz * (s + u) + dx * t,
      ];
      const hull = [at(-3.4, 1), at(3.4, 1), at(-3.4, 3.4), at(3.4, 3.4)];
      if (
        hull.every((p) => water.some((w) => inside(p, w))) &&
        !decks.some((o) => near(at(0, 2), o.from, o.to) < 9)
      )
        spots.push({
          p: round(at(0, 2.1 + rng() * 0.4)),
          angle: +(Math.atan2(dx, dz) + (rng() < 0.5 ? Math.PI : 0)).toFixed(3),
          style: Math.floor(rng() * 4),
        });
    }
  }
  while (spots.length > boats.count)
    spots.splice(Math.floor(rng() * spots.length), 1);
  return spots;
}
