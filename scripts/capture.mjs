import { readFileSync, writeFileSync } from "node:fs";
import { near, inside } from "../src/math.mjs";
const city = JSON.parse(readFileSync("public/balat.json"));
const street = process.argv[2] || "Vodina Caddesi";
const ways = city.roads.filter((r) => r.name === street);
if (!ways.length) throw Error("Cadde bulunamadı");
const [lon, lat] = city.origin;
const gps = ([x, z]) => ({
  lat: +(lat - z / 111132).toFixed(7),
  lon: +(lon + x / (111320 * Math.cos((lat * Math.PI) / 180))).toFixed(7),
});
const segments = [];
let length = 0;
const pending = new Set(ways);
let endpoint;
while (pending.size) {
  const way =
    [...pending].find((r) => r.p[0].join() === endpoint) ??
    [...pending].find(
      (r) =>
        ![...pending].some((other) => other.p.at(-1).join() === r.p[0].join()),
    ) ??
    [...pending][0];
  pending.delete(way);
  endpoint = way.p.at(-1).join();
  way.p.slice(1).forEach((b, i) => {
    const a = way.p[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz);
    if (l)
      segments.push({
        way: way.id,
        a,
        b,
        dx: dx / l,
        dz: dz / l,
        length,
        l,
        width: way.width,
      });
    length += l;
  });
}
const shots = [];
for (const b of city.buildings) {
  if (!b.shop || b.protected || b.entrance === undefined) continue;
  const edge = b.entrance,
    a = b.p[edge],
    end = b.p[(edge + 1) % b.p.length];
  const dx = end[0] - a[0],
    dz = end[1] - a[1],
    width = Math.hypot(dx, dz);
  if (width <= 3.3) continue;
  const mid = [a[0] + dx / 2, a[1] + dz / 2];
  let best;
  for (const s of segments) {
    const t = Math.max(
      0,
      Math.min(s.l, (mid[0] - s.a[0]) * s.dx + (mid[1] - s.a[1]) * s.dz),
    );
    const point = [s.a[0] + t * s.dx, s.a[1] + t * s.dz];
    const X = mid[0] - point[0],
      Z = mid[1] - point[1],
      distance = Math.hypot(X, Z);
    if (
      distance < 0.5 ||
      distance > s.width / 2 + 7 ||
      X * dz - Z * dx < 0.7 * width * distance ||
      (best && best.distance <= distance)
    )
      continue;
    best = { s, t, point, X, Z, distance };
  }
  if (!best) continue;
  const { s, t, point, X, Z } = best;
  const side = s.dx * Z - s.dz * X > 0 ? 1 : -1;
  const sidewalk = [
    point[0] + side * s.dz * (s.width / 2 + 0.44),
    point[1] - side * s.dx * (s.width / 2 + 0.44),
  ];
  const business = b.businesses ?? [];
  const flags = [];
  if (b.reference) flags.push("existing-reference");
  if (business.length !== 1)
    flags.push(business.length ? "multiple-businesses" : "no-osm-business");
  if (b.street !== street) flags.push("check-street");
  if (
    !city.sidewalks.some(
      ([ring, ...holes]) =>
        inside(sidewalk, ring) && !holes.some((h) => inside(sidewalk, h)),
    ) ||
    city.buildings.some(
      (o) =>
        inside(sidewalk, o.p) ||
        o.p.some((p, i) => near(sidewalk, p, o.p[(i + 1) % o.p.length]) < 0.3),
    )
  )
    flags.push("check-viewpoint");
  const heading =
    (Math.atan2(mid[0] - sidewalk[0], sidewalk[1] - mid[1]) * 180) / Math.PI;
  shots.push({
    way: s.way,
    metres: +(s.length + t).toFixed(1),
    side: side === 1 ? "right" : "left",
    building: b.id,
    edge,
    anchor: a,
    target: gps(mid),
    suggestedView: gps(sidewalk),
    heading: Math.round(heading + 360) % 360,
    businesses: business.map(({ source, name, kind }) => ({
      source,
      name,
      kind,
    })),
    flags,
  });
}
shots.sort((a, b) => a.metres - b.metres);
const file = process.argv[3] || "data/vodina-capture.json";
if (!file.endsWith("-capture.json"))
  throw Error("Çıktı adı -capture.json ile bitmeli");
writeFileSync(file, JSON.stringify({ street, shots }, null, 2) + "\n");
console.log(
  file,
  shots.length,
  shots.filter((s) => !s.flags.length).length,
  shots.filter((s) => s.flags.includes("existing-reference")),
);
