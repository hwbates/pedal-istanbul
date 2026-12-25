import { planJobs } from "./courier.mjs";
import { onSteps, planSteps, stepWalls } from "./steps.mjs";
import { publicExtract } from "./osm-cache.mjs";
import { understory } from "./understory.mjs";
import { crownProfile, daylight } from "../src/canopy.mjs";
import { bayCount, planFacades } from "../src/facades.mjs";
import { applyReferences, wallGap } from "./references.mjs";
import { businesses } from "./businesses.mjs";
import { retail, streetPosts } from "./retail.mjs";
import { populate } from "./life.mjs";
import { strays } from "./strays.mjs";
import { elevation } from "./elevation.mjs";
import { heightAt } from "../src/terrain.mjs";
import {
  parking,
  streetFurniture,
  cats,
  pavements,
  fitRoads,
} from "./streets.mjs";
import { raise } from "./floors.mjs";
import {
  banks,
  corridor,
  ferry,
  moorings,
  onTram,
  piers,
  tramway,
} from "./shore.mjs";
import { groundHouse, placeHouses } from "./houses.mjs";
import { planFrontages } from "./frontages.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { XMLParser } from "fast-xml-parser";
import { random, inside, near } from "../src/math.mjs";
const config = JSON.parse(readFileSync("data/config.json"));
const {
  bbox,
  origin: [lon, lat],
  seed,
  facades,
  roadWidths,
  species,
} = config;
const project = (x, y) => [
  Math.round((x - lon) * 111320 * Math.cos((lat * Math.PI) / 180) * 100) / 100,
  Math.round((lat - y) * 111132 * 100) / 100,
];
const file = "data/balat.osm.gz";
const url = "https://api.openstreetmap.org/api/0.6/map?bbox=" + bbox.join(",");
const refresh = process.argv.includes("--refresh");
const refreshOSM = refresh || process.argv.includes("--osm");
const xml = refreshOSM
  ? await (async () => {
      const res = await fetch(url);
      if (!res.ok) throw Error(res.status);
      return publicExtract(await res.text());
    })()
  : gunzipSync(readFileSync(file)).toString();
const { osm } = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  isArray: (k) => ["tag", "nd", "way", "node"].includes(k),
}).parse(xml);
if (
  !osm?.way?.length ||
  bbox.some(
    (v, i) =>
      v !== Number(osm.bounds[["minlon", "minlat", "maxlon", "maxlat"][i]]),
  )
)
  throw Error("Harita sınırı uyuşmuyor. --refresh kullanın.");
const tags = (w) => Object.fromEntries((w.tag || []).map(({ k, v }) => [k, v]));
const nodes = new Map(osm.node.map((n) => [n.id, project(n.lon, n.lat)]));
const roads = [],
  buildings = [],
  parks = [],
  water = [],
  trees = [];
// Hand-modelled landmarks, plus every mapped mosque. Small neighbourhood
// mosques usually carry a tiled roof; the larger ones are domed.
function landmark(id, t, p) {
  if (config.landmarks[id]) return config.landmarks[id];
  if (t.building !== "mosque") return;
  const area = Math.abs(
    p.reduce((sum, [x, z], i) => {
      const [u, v] = p[(i + 1) % p.length];
      return sum + x * v - u * z;
    }, 0) / 2,
  );
  return { kind: "mosque", roof: area > 260 ? "dome" : "tile" };
}
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const connections = [],
  known = new Set();
for (const w of osm.way) {
  const t = tags(w),
    p = w.nd.map((n) => nodes.get(n.ref)),
    id = +w.id,
    r = random(seed ^ id);
  if (p.length < 2) continue;
  if (t.natural === "coastline") connections.push(p);
  if (roadWidths[t.highway] && t.area !== "yes" && t.access !== "private")
    roads.push({
      id,
      p,
      name: t.name || "",
      measured: !!parseFloat(t.width),
      kind: t.highway,
      motor:
        [
          "primary",
          "secondary",
          "tertiary",
          "residential",
          "unclassified",
          "living_street",
        ].includes(t.highway) &&
        !["no", "private", "delivery", "emergency"].includes(
          t.motorcar ?? t.motor_vehicle ?? t.vehicle ?? t.access,
        ),
      oneway:
        t.oneway === "-1"
          ? -1
          : ["1", "true", "yes"].includes(t.oneway) ||
              t.junction === "roundabout"
            ? 1
            : 0,
      surface:
        t.surface ||
        (["primary", "primary_link", "secondary", "tertiary"].includes(
          t.highway,
        )
          ? "asphalt"
          : "paving_stones"),
      width: clamp(parseFloat(t.width) || roadWidths[t.highway], 1, 14),
    });
  if (p.length < 4 || p[0] !== p.at(-1)) continue;
  p.pop();
  if (t.building && t.building !== "no") {
    if (t["building:levels"] || t.height) known.add(id);
    const floors = clamp(
      Math.round(
        +t["building:levels"] || parseFloat(t.height) / 3.2 || 2 + r() * 2.6,
      ),
      1,
      12,
    );
    buildings.push({
      p,
      id,
      floors,
      color:
        t["building:colour"]?.match(/^#[a-f0-9]{6}$/i)?.[0] ||
        facades[Math.floor(r() * facades.length)],
      material: t["building:material"],
      landmark: landmark(id, t, p),
      protected: !!(
        config.landmarks[id] ||
        t.historic ||
        t.heritage ||
        t.religion ||
        t.amenity === "place_of_worship" ||
        ["mosque", "church", "synagogue", "school"].includes(t.building)
      ),
      shop: (!!t.shop || r() < 0.32) && !config.landmarks[id],
    });
  }
  if (
    ["park", "garden", "playground"].includes(t.leisure) ||
    ["grass", "forest", "cemetery"].includes(t.landuse)
  )
    parks.push(p);
  if (t.natural === "water") water.push(p);
}
// Large mosques are mapped as relations around an open courtyard.
const ways = new Map(osm.way.map((w) => [w.id, w]));
for (const relation of [osm.relation ?? []].flat()) {
  const t = tags(relation);
  if (t.building !== "mosque") continue;
  // Join open member ways end to end until the outline closes.
  const open = [relation.member]
    .flat()
    .filter((m) => m.role === "outer" && ways.has(m.ref))
    .map((m) => ways.get(m.ref).nd.map((n) => n.ref));
  while (open.length) {
    const ring = open.shift();
    while (ring[0] !== ring.at(-1)) {
      const i = open.findIndex((w) => [w[0], w.at(-1)].includes(ring.at(-1)));
      if (i < 0) break;
      const [next] = open.splice(i, 1);
      if (next[0] !== ring.at(-1)) next.reverse();
      ring.push(...next.slice(1));
    }
    if (ring.length < 4 || ring[0] !== ring.at(-1)) continue;
    const p = ring.slice(1).map((ref) => nodes.get(ref)),
      id = +relation.id;
    if (p.some((q) => !q)) continue;
    buildings.push({
      p,
      id,
      floors: 3,
      color: "#e8d3ae",
      material: "stone",
      landmark: landmark(id, t, p),
      protected: true,
      shop: false,
    });
  }
}
const houses = JSON.parse(readFileSync("data/houses.json"));
placeHouses(houses, buildings);
// The Golden Horn lies between its two mapped banks.
const shore = banks(connections);
if (!shore) throw Error("Haliç kıyısı bulunamadı");
water.push([...shore.near, ...shore.far]);
const edge = JSON.parse(readFileSync("data/shore.json"));
const decks = piers(edge, buildings);
const box = [...project(bbox[0], bbox[3]), ...project(bbox[2], bbox[1])];
const tram = tramway(edge, osm, tags, nodes, box);
const within = ([x, z]) => x > box[0] && x < box[2] && z > box[1] && z < box[3];
const tree = (p, id, source, speciesName) => {
  const rng = random(seed ^ id),
    pick = (a) => a[Math.floor(rng() * a.length)],
    range = ([a, b]) => +(a + rng() * (b - a)).toFixed(2);
  const kind = species[speciesName] ? speciesName : pick(Object.keys(species)),
    s = species[kind];
  trees.push({
    id,
    p,
    source,
    kind,
    h: range(s.height),
    w: range(s.width),
    color: pick(s.colors),
    shape: s.shape,
    crown: crownProfile(id, seed, s),
  });
};
for (const n of osm.node)
  if (tags(n).natural === "tree")
    tree(nodes.get(n.id), +n.id, "osm", tags(n)["species:tr"]);
const blocks = buildings.map(({ p }) => ({
  p,
  x: Math.min(...p.map((a) => a[0])) - 1,
  X: Math.max(...p.map((a) => a[0])) + 1,
  z: Math.min(...p.map((a) => a[1])) - 1,
  Z: Math.max(...p.map((a) => a[1])) + 1,
}));
// Apply the same local alignment to every way sharing the junction.
for (const { at, offset } of config.retail.adjustments) {
  const adjusted = at.map((n, i) => Math.round((n + offset[i]) * 100) / 100);
  for (const r of roads)
    r.p = r.p.map((p) => (p[0] === at[0] && p[1] === at[1] ? adjusted : p));
}
fitRoads(roads, blocks);
const segments = roads.flatMap((road) =>
  road.p.slice(1).map((b, i) => ({ a: road.p[i], b, width: road.width })),
);
const rng = random(seed);
const groves = parks
  .map((poly) => {
    const xs = poly.map((p) => p[0]),
      zs = poly.map((p) => p[1]);
    const x = Math.min(...xs),
      z = Math.min(...zs),
      w = Math.max(...xs) - x,
      h = Math.max(...zs) - z;
    return { x, z, w, h, poly };
  })
  .filter((g) => g.w * g.h > 480);
const busNodes = osm.node
  .filter((n) => tags(n).highway === "bus_stop")
  .map((n) => ({
    source: nodes.get(n.id),
    name: tags(n).name || "Balat",
    id: +n.id,
  }));
const terrain = await elevation(
  config,
  box,
  water,
  process.argv.includes("--dem") || refresh,
);
const flights = planSteps(osm, {
  tags,
  nodes,
  roads,
  blocks,
  water,
  terrain,
  box,
  config: config.steps,
});
const views = buildings.filter(
  (b) => b.landmark && b.landmark.kind !== "mosque",
);
let count = 0;
const target = Number(
  process.argv.find((a) => a.startsWith("--trees="))?.slice(8) ??
    config.treeCount,
);
if (!Number.isInteger(target) || target < 0)
  throw Error("Geçersiz ağaç sayısı");
// Reserve up to nine percent for open plots behind the shopping streets.
// Try planting beyond the sidewalk, using the same exclusion tests below.
const plots = [];
const plotRng = random(seed ^ 7381);
for (const road of roads.filter((r) =>
  config.retail.streets.includes(r.name),
)) {
  road.p.slice(1).forEach(([u, v], i) => {
    const [a, b] = road.p[i],
      len = Math.hypot(u - a, v - b);
    for (let d = 2; d < len; d += 4.2) {
      for (const sign of [-1, 1])
        for (const offset of [3.8, 10, 17]) {
          const k = sign * (road.width / 2 + offset + plotRng() * 2);
          plots.push([
            a + ((u - a) * d - (v - b) * k) / len,
            b + ((v - b) * d + (u - a) * k) / len,
          ]);
        }
    }
  });
}
// Shuffle before drawing so long streets share the budget across all ways.
for (let i = plots.length - 1; i > 0; i--) {
  const j = Math.floor(plotRng() * (i + 1));
  [plots[i], plots[j]] = [plots[j], plots[i]];
}
const reserved = Math.floor(target * 0.09);
for (let i = 0; count < target && i < target * 80; i++) {
  const { a, b, width } = segments[Math.floor(rng() * segments.length)],
    t = rng(),
    dx = b[0] - a[0],
    dz = b[1] - a[1],
    k =
      ((rng() < 0.5 ? -1 : 1) * (width / 2 + 0.68 + rng() * 0.45)) /
      Math.hypot(dx, dz);
  let x = +(a[0] + t * dx - k * dz).toFixed(2),
    z = +(a[1] + t * dz + k * dx).toFixed(2),
    p = [x, z];
  const plot = count >= target - reserved && plots.pop();
  if (plot) {
    x = +plot[0].toFixed(2);
    z = +plot[1].toFixed(2);
    p = [x, z];
  } else if (groves.length && i % 2 === 0) {
    const g = groves[Math.floor(rng() * groves.length)];
    x = +(g.x + rng() * g.w).toFixed(2);
    z = +(g.z + rng() * g.h).toFixed(2);
    p = [x, z];
    if (!inside(p, g.poly)) continue;
  }
  if (busNodes.some((n) => Math.hypot(n.source[0] - x, n.source[1] - z) < 5))
    continue;
  if (
    !within(p) ||
    water.some((poly) => inside(p, poly)) ||
    trees.some((o) => Math.hypot(o.p[0] - x, o.p[1] - z) < 6)
  )
    continue;
  if (
    blocks.some(
      (o) =>
        x > o.x &&
        x < o.X &&
        z > o.z &&
        z < o.Z &&
        (inside(p, o.p) ||
          o.p.some((v, j) => near(p, v, o.p[(j + 1) % o.p.length]) < 1)),
    )
  )
    continue;
  if (
    segments.some((s) => near(p, s.a, s.b) < s.width / 2 + (plot ? 2.5 : 0.45))
  )
    continue;
  if (onTram(tram, p, 3.6) || onSteps(flights, p, 0.9)) continue;
  // Invented trees must not hide the fronts of the modelled landmarks.
  if (
    views.some((b) =>
      b.p.some((v, j) => near(p, v, b.p[(j + 1) % b.p.length]) < 12),
    )
  )
    continue;
  tree(
    p,
    -1 - i,
    "generated",
    plot || (i % 2 === 0 && rng() < 0.72) ? "çınar" : undefined,
  );
  count++;
}
if (count !== target) throw Error("Uygun ağaç alanı yetersiz");
const start = roads
  .filter((r) => r.name === config.start && r.p.length >= 3 && within(r.p[1]))
  .sort((a, b) => b.p.length - a.p.length)[0];
if (!start) throw Error("Başlangıç yolu bulunamadı");
const slots = planFrontages(buildings, roads, config);
const {
  aprons,
  deliveries: plannedDeliveries,
  terraces,
} = retail(buildings, roads, config);
const shopStats = businesses(osm, tags, nodes, buildings, blocks, roads);
const walls = applyReferences(
  JSON.parse(readFileSync("data/frontages.json")),
  buildings,
  aprons,
);
walls.push(...stepWalls(flights, config.steps, blocks));
const areas = JSON.parse(readFileSync("data/neighbourhoods.json")).areas.map(
  (a) => ({ ...a, ring: a.ring.map((q) => project(...q)) }),
);
raise(buildings, areas, known, config);
planFacades(buildings, config.seed);
for (const wall of walls)
  for (const [i, p] of (wall.trees ?? []).entries()) {
    if (
      !buildings.some((b) => inside(p, b.p)) &&
      !trees.some((t) => near(p, t.p, t.p) < 3) &&
      !segments.some((s) => near(p, s.a, s.b) < s.width / 2 + 1)
    ) {
      tree(p, -(wall.after * 10 + i), "reference", "çınar");
    }
  }
const deliveries = plannedDeliveries.filter((d) =>
  buildings.some((b) => b.id === d.id && b.depot),
);
const furniture = streetFurniture(busNodes, roads, blocks, water, trees, box);
for (const b of buildings) {
  const i = b.entrance ?? 0,
    a = b.p[i],
    end = b.p[(i + 1) % b.p.length];
  if (b.landmark?.kind === "house") groundHouse(b, terrain);
  const levels = b.p.flatMap(([x, z], index) => {
    const [u, v] = b.p[(index + 1) % b.p.length];
    const count = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 2));
    return Array.from({ length: count }, (_, j) =>
      heightAt(terrain, x + ((u - x) * j) / count, z + ((v - z) * j) / count),
    );
  });
  const len = Math.hypot(a[0] - end[0], a[1] - end[1]);
  const bays = bayCount(len, b.facade);
  const f =
    b.shop && len > 3.3
      ? 1 - 0.73 / len
      : b.style % 2
        ? 0.5 / bays
        : 1 - 0.5 / bays;
  b.base = heightAt(
    terrain,
    a[0] + (end[0] - a[0]) * f,
    a[1] + (end[1] - a[1]) * f,
  );
  b.bottom = Math.min(...levels, b.base) - 0.55;
  b.floors = Math.max(
    b.floors,
    Math.ceil((Math.max(...levels) - b.base + 1.8) / 3.25),
  );
}
for (const slot of slots)
  slot.center[1] += heightAt(terrain, slot.center[0], slot.center[2]);
const cars = parking(roads, blocks, furniture, box, seed).filter(
  (c) => !deliveries.some((o) => near(c.p, o.a, o.b) < 3.4),
);
const city = {
  daylight: daylight(config.daylight),
  terrain,
  walls,
  ...furniture,
  cars,
  terraces: terraces.filter(
    ({ p }) =>
      wallGap(walls, p) > 1.75 &&
      ![...trees, ...furniture.stops, ...furniture.lights].some(
        (o) => Math.hypot(p[0] - o.p[0], p[1] - o.p[1]) < 1.7,
      ) &&
      !water.some((w) => inside(p, w)),
  ),
  deliveries,
  stairs: houses.stairs,
  steps: flights,
  tram,
  piers: decks,
  shore,
  ferry: ferry(edge, osm, nodes, box),
  boats: moorings(edge, shore.near, water, decks, seed),
  sidewalks: pavements(roads, aprons, corridor(tram)),
  cats: cats(roads, blocks, trees, water, config, { cars, ...furniture }),
  slots,
  seed,
  box,
  origin: config.origin,
  url,
  start: start.id,
  roads,
  buildings,
  parks,
  water,
  trees,
};
understory(
  city,
  [
    ...segments,
    // Weeds keep off the treads as they keep off the cobbles.
    ...flights.flatMap((f) =>
      f.edge.flatMap((row) =>
        row.slice(1).map((r, i) => {
          const mid = ([a, b, c, d]) => [(a + c) / 2, (b + d) / 2];
          return {
            a: mid(row[i]),
            b: mid(r),
            width: Math.hypot(r[0] - r[2], r[1] - r[3]),
          };
        }),
      ),
    ),
  ],
  config.vegetation,
);
city.posts = streetPosts(city, blocks, config);
Object.assign(city, populate(city, blocks, config));
// Nobody strolls lengthwise through the steps or along the rails.
city.walks = city.walks.filter(
  ({ p }) =>
    !p.some((q) => onTram(tram, q, 2.4)) &&
    ![0, 0.25, 0.5, 0.75, 1].some((f) =>
      onSteps(
        flights,
        p[0].map((v, k) => v + (p[1][k] - v) * f),
        0.3,
      ),
    ) &&
    !houses.stairs.some((s) =>
      [0, 0.25, 0.5, 0.75, 1].some(
        (f) =>
          near(
            [
              p[0][0] + (p[1][0] - p[0][0]) * f,
              p[0][1] + (p[1][1] - p[0][1]) * f,
            ],
            s.from,
            s.to,
          ) < 3.2,
      ),
    ),
);
{
  // Neither dogs nor pigeons settle on steps or rails.
  const flat = ({ p }) =>
    !onTram(tram, p, 3) &&
    !onSteps(flights, p, 1) &&
    !houses.stairs.some((s) => near(p, s.from, s.to) < 3.2);
  const { dogs, pigeons } = strays(city, blocks);
  // Around corners the line of another street may cross theirs.
  const alone = ({ p, to = p }) =>
    [0, 0.25, 0.5, 0.75, 1].every((f) => {
      const q = p.map((v, k) => v + (to[k] - v) * f);
      return flat({ p: q }) && !city.walks.some((w) => near(q, ...w.p) < 0.5);
    });
  city.dogs = dogs.filter(alone);
  city.pigeons = pigeons.filter(flat);
}
city.jobs = planJobs(city, config.courier);
if (refreshOSM) writeFileSync(file, gzipSync(xml));
writeFileSync(
  process.env.CITY_OUTPUT || "public/balat.json",
  JSON.stringify(city),
);
console.log({
  shopStats,
  terraces: city.terraces.length,
  shops: buildings.filter((b) => b.retail).length,
  posts: city.posts.length,
  depots: deliveries.length,
  walks: city.walks.length,
  drives: city.drives.length,
  vehicles: city.drives.flatMap((d) => d.vehicles).length,
  candidates: slots.length,
  cats: city.cats.length,
  crossings: city.cats.filter((c) => c.across).length,
  dogs: city.dogs.length,
  pigeons: city.pigeons.length,
  buildings: buildings.length,
  roads: roads.length,
  parks: parks.length,
  water: water.length,
  trees: trees.length,
  start: start.name,
});
