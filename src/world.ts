import { bookshop } from "./bookshop";
import { quayside } from "./quayside";
import { rooftops } from "./rooftops";
import { wires } from "./wires";
import { seamGrass } from "./understory";
import { wallWeather } from "./patina";
import { mineral, weathering } from "./weathering";
import { random } from "./math.mjs";
import { verge, gutter } from "./verge";
import { boundaryWalls, type Wall } from "./wall";
import { labels } from "./vodina";
import { bunting } from "./mektep";
import { steps, type Flight } from "./steps";
import type { Reference } from "./reference";
import type { Business } from "./businesses";
import { near } from "./math.mjs";
import { terraces } from "./terraces";
import { pavers, posts } from "./pavers";
import { pedestrians } from "./people";
import { groundGrid, type Terrain } from "./ground";
import { drape } from "./terrain.mjs";
import { contact } from "./contact";
import { rails, shoreline } from "./shore";
import { trams } from "./tram";
import { stairs, type HouseLook, type Stairs } from "./houses";
import { parking } from "./cars";
import { streetFurniture } from "./furniture";
import { foliage, foliageMaterial } from "./foliage";
import { streetCats } from "./cats";
import { streetDogs } from "./dogs";
import { herd } from "./herd";
import earcut from "earcut";
import * as T from "three";
import { watchman } from "./watchman";
import { Batch } from "./batch";
import { architecture } from "./buildings";
import type { Bounce } from "./bounce";
import { glazing } from "./glazing";
import { masonry } from "./materials";
type V = [number, number, number];

export type P = [number, number];
export type Road = {
  p: P[];
  name: string;
  width: number;
  id: number;
  surface: string;
  finish?: string;
};
import { paint } from "./progress";
export type City = {
  jobs: import("./orders").Job[];
  origin: P;
  walls: Wall[];
  posts: P[];
  terraces: { p: P; angle: number }[];
  walks: { p: [P, P]; speed: number; phase: number; style: number }[];
  drives: {
    p: P[];
    speed: number;
    vehicles: { style: number; phase: number }[];
  }[];

  daylight: ReturnType<typeof import("./canopy.mjs").daylight>;
  terrain: Terrain;
  cars: { p: P; angle: number; variant: number }[];
  lights: { p: P; angle: number }[];
  stops: { p: P; angle: number; name: string; panel: string }[];
  seed: number;
  box: number[];
  roads: Road[];
  start: number;
  cats: { p: P; across?: P; width: number; coat: number; angle: number }[];
  /** Lying by a wall; some stroll to a second place and back. */
  dogs: { p: P; to?: P; angle: number; coat: number; legs: number }[];
  pigeons: { p: P; n: number; along: number }[];
  stairs: Stairs[];
  steps: Flight[];
  tram: {
    tracks: P[][];
    platforms: {
      name: string;
      track: number;
      from: P;
      to: P;
      width: number;
    }[];
  };
  piers: { name: string; from: P; to: P; depth: number; hut: number }[];
  shore: { near: P[]; far: P[] };
  ferry: P[];
  boats: { p: P; angle: number; style: number }[];
  sidewalks: P[][][];
  parks: P[][];
  water: P[][];
  buildings: {
    id: number;
    p: P[];
    base: number;
    bottom: number;
    floors: number;
    color: string;
    shop: boolean;
    reference?: Reference;
    businesses?: Business[];
    retail?: boolean;
    depot?: boolean;
    display?: boolean;
    street?: string;
    style: number;
    faces: number[];
    entrance?: number;
    brick: boolean;
    landmark?: {
      kind:
        | "lisesi"
        | "stefan"
        | "yorgi"
        | "patrikhane"
        | "fethiye"
        | "ahrida"
        | "selim"
        | "nisanci"
        | "mosque"
        | "tahta"
        | "hamam"
        | "kose"
        | "incir"
        | "yuvarlak"
        | "house";
      roof?: "dome" | "tile" | "gable";
      wall?: "stone" | "brick" | "plaster";
      grid?: [number, number];
      minarets?: 0;
      // Distance of a street wall in front of the entrance edge.
      yard?: number;
    } & Partial<HouseLook>;
    facade: {
      finish: keyof typeof import("./facades.mjs").finishes;
      spacing: number;
      reveal: number;
      arch: boolean;
      interior: number;
      sash: number;
      trim: number;
      lintel: number;
      paint: number;
      canopy: number;
      label: number;
    };
  }[];
  vegetation: { wind: number; shrubs: number; tufts: number; litter: number };
  trees: {
    bed: {
      radius: number;
      ground: number;
      patches: { p: P; size: number; bush: boolean }[];
    };
    p: P;
    id: number;
    color: string;
    h: number;
    w: number;
    kind: string;
    crown: ReturnType<typeof import("./canopy.mjs").crownProfile>;
    shape: string;
  }[];
};
export async function world(
  city: City,
  scene: T.Scene,
  sky: T.Texture,
  glow: Bounce,
) {
  const { shadow, material } = contact(scene, city);
  streetFurniture(city, scene);
  posts(scene, city);
  const scatter = verge(scene, city);
  terraces(scene, city);
  const traffic = await parking(city, scene, sky, material);
  const people = pedestrians(scene, city, material);
  const fisher = quayside(scene, city);
  if (fisher) people.actors.push(fisher.actor);
  const guard = watchman(city);
  if (guard) people.actors.push(guard.actor);
  const beasts = herd(scene);
  const dogs = streetDogs(city, scene, material);
  const pets: T.Vector3[] = [];
  let time = 0;
  const leaves = foliageMaterial();
  const { updateTrees, clock } = foliage(city, scene, leaves);
  const updateSeams = seamGrass(city, scene, clock);
  const grain = mineral(city.seed),
    patina = wallWeather(city.terrain, grain);
  stairs(scene, city);
  steps(scene, city);
  bunting(scene, city);
  wires(scene, city, clock);
  const shop = bookshop(scene, city),
    damlar = rooftops(scene, city);
  labels(scene, city);
  const coast = shoreline(city, scene, sky);
  const line = trams(city, scene, sky);
  people.actors.push(...line.actors);
  boundaryWalls(scene, city, leaves, patina);
  const showCats = streetCats(city, scene, pets, traffic.active, shadow);
  const [update, stone, asphalt, grass, path] = await Promise.all([
    architecture(city, scene, leaves, patina, glazing(glow, sky)),
    masonry("cobblestone_floor_01", 2.12, 0.88),
    masonry("asphalt_02", 4.5, 0.5),
    masonry("aerial_grass_rock", 7, 0.63),
    masonry("grass_path_2", 6, 0.5),
  ]);
  await paint();
  const age = weathering(city, grain);
  const mats = [
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
    age(stone, "road"),
    age(pavers(false), "walk"),
    age(asphalt, "asphalt"),
    age(grass, "earth"),
    age(pavers(true), "road"),
    gutter(),
    age(
      new T.MeshStandardMaterial({
        side: T.DoubleSide,
        vertexColors: true,
        roughness: 0.84,
      }),
      "curb",
    ),
  ];
  const cells = new Map<string, Map<number, Batch>>();
  function batch([x, z]: P, i = 0) {
    const key = Math.floor(x / 75) + "," + Math.floor(z / 75);
    if (!cells.has(key)) cells.set(key, new Map());
    const map = cells.get(key)!;
    if (!map.has(i)) map.set(i, new Batch());
    return map.get(i)!;
  }
  const col = (s: string) => new T.Color(s);
  const base = groundGrid(city.terrain, city.shore);
  path.vertexColors = false;
  age(path, "earth");
  const ground = new T.Mesh(base, path);

  ground.receiveShadow = true;
  scene.add(ground);
  for (const p of city.parks) batch(p[0], 4).flat(p, 0.01, col("#fffde7"));
  rails(city, batch);
  const network = city.roads.flatMap((road) =>
    road.p.slice(1).map((end, i) => ({ road, a: road.p[i], end })),
  );
  for (const { p, width, surface, finish, id } of city.roads) {
    const wear = random(city.seed ^ id);
    const paved = surface === "asphalt";
    if (finish === "granite" && !paved) {
      let phase = 0;
      for (let i = 1; i < p.length; i++) {
        const [x, z] = p[i - 1],
          [u, v] = p[i],
          l = Math.hypot(u - x, v - z);
        if (!l) continue;
        const dx = (u - x) / l,
          dz = (v - z) / l;
        const at = (s: number, k: number, y = 0.051): V => [
          x + dx * s - dz * k,
          y,
          z + dz * s + dx * k,
        ];
        const r = width / 2;
        const g = batch(p[i], 5),
          white = col("#ffffff");
        g.tri(
          at(0, -r),
          at(0, r),
          at(l, r),
          white,
          -r,
          phase,
          r,
          phase,
          r,
          phase + l,
        );
        g.tri(
          at(0, -r),
          at(l, r),
          at(l, -r),
          white,
          -r,
          phase,
          r,
          phase + l,
          -r,
          phase + l,
        );
        for (const side of [-1, 1]) {
          const k = r * side;
          const edge = batch(p[i]),
            curb = batch(p[i], 7);
          const dust = batch(p[i], 6);
          dust.quad(
            at(0, k, 0.0525),
            at(l, k, 0.0525),
            at(l, k - side * 0.42, 0.0525),
            at(0, k - side * 0.42, 0.0525),
            white,
            l / 1.8,
            1,
          );

          for (let s = 0; s < l; s += 0.68) {
            const end = Math.min(l, s + 0.671);
            const [X, , Z] = at((s + end) / 2, k);
            if (
              network.some(
                (e) =>
                  e.road.p !== p &&
                  near([X, Z], e.a, e.end) < e.road.width / 2 + 0.32,
              )
            )
              continue;
            const tone = col(
              wear() < 0.22 ? "#c6beb1" : "#b3aea7",
            ).multiplyScalar(0.81 + 0.34 * wear());
            const bevel = 0.012 + wear() ** 4 * 0.036;
            const top = 0.165 + 0.008 * wear(),
              face = k - side * 0.009;
            const inner = k + side * bevel;
            curb.quad(
              at(s, inner, top),
              at(end, inner, top),
              at(end, k + side * 0.15, 0.157),
              at(s, k + side * 0.15, 0.157),
              tone,
            );
            curb.quad(
              at(s, face, top - bevel),
              at(end, face, top - bevel),
              at(end, inner, top),
              at(s, inner, top),
              tone.clone().multiplyScalar(1.12),
            );
            curb.quad(
              at(s, face, top - bevel),
              at(end, face, top - bevel),
              at(end, face, 0.05),
              at(s, face, 0.05),
              tone.clone().multiplyScalar(0.76),
            );
          }
          for (let s = 4; s < l - 1; s += 13) {
            for (let j = 0; j < 11; j++) {
              const a = s + j * 0.037;
              edge.quad(
                at(a, k, 0.057),
                at(a + 0.034, k, 0.057),
                at(a + 0.034, k - side * 0.24, 0.057),
                at(a, k - side * 0.24, 0.057),
                col(j % 2 ? "#343638" : "#686460"),
              );
            }
          }
        }
        phase += l;
      }
    }
    if (paved && width >= 7) {
      let phase = 0;
      p.slice(1).forEach(([x, z], i) => {
        const [a, b] = p[i],
          len = Math.hypot(x - a, z - b);
        if (!len) return;
        const dx = (x - a) / len,
          dz = (z - b) / len;
        const point = (t: number, k: number): V => [
          a + t * dx - k * dz,
          0.06,
          b + t * dz + k * dx,
        ];
        for (let j = -phase; j < len; j += 6) {
          const lo = Math.max(0, j),
            hi = Math.min(j + 2.65, len);
          if (lo < hi)
            batch([a, b]).quad(
              point(lo, -0.064),
              point(lo, 0.064),
              point(hi, 0.064),
              point(hi, -0.064),
              col("#d4d2c6"),
            );
        }
        phase = (phase + len) % 6;
      });
    }
    for (const [r, y, m, color] of [
      [
        width / 2,
        paved ? 0.054 : 0.045,
        paved ? 3 : finish === "granite" ? 5 : 1,
        "#ffffff",
      ],
    ] as const) {
      for (let i = 0; i < p.length; i++) {
        const [x, z] = p[i],
          g = batch(p[i], m);
        const pts: P[] = Array.from({ length: 12 }, (_, j) => [
          x + r * Math.sin((j * Math.PI) / 6),
          z + r * Math.cos((j * Math.PI) / 6),
        ]);
        g.flat(pts, y, col(color));
        if (!i) continue;
        const [a, b] = p[i - 1],
          f = r / Math.hypot(x - a, z - b),
          u = (z - b) * f,
          v = (a - x) * f;
        if (Number.isFinite(u))
          g.flat(
            [
              [x + u, z + v],
              [x - u, z - v],
              [a - u, b - v],
              [a + u, b + v],
            ],
            y,
            col(color),
          );
      }
    }
  }
  for (const rings of city.sidewalks) {
    const points = rings.flat(),
      holes: number[] = [];
    let n = 0;
    for (const ring of rings) {
      if (n) holes.push(n);
      n += ring.length;
      ring.forEach(([x, z], i) => {
        const [u, v] = ring[(i + 1) % ring.length];
        batch([x, z], 7).quad(
          [x, 0.006, z],
          [u, 0.006, v],
          [u, 0.154, v],
          [x, 0.154, z],
          col("#837d75"),
        );
      });
    }
    const idx = earcut(points.flat(), holes);
    const concrete = col("#f9f3eb");
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = idx.slice(i, i + 3).map((j) => points[j]);
      batch(a, 2).tri(
        [a[0], 0.154, a[1]],
        [b[0], 0.154, b[1]],
        [c[0], 0.154, c[1]],
        concrete,
        ...a,
        ...b,
        ...c,
      );
    }
  }
  // Seasonal bunting along narrow shopping streets. Cables sag between facades.
  const pennants = ["#f1593b", "#ffc439", "#34b6af", "#fb8183", "#fff2c8"];
  for (const road of city.roads) {
    if (
      road.finish === "granite" ||
      !road.name.endsWith("Caddesi") ||
      road.width > 6
    )
      continue;
    road.p.slice(1).forEach(([x, z], i) => {
      const [a, b] = road.p[i],
        len = Math.hypot(x - a, z - b);
      const g = batch([a, b]),
        dx = (x - a) / len,
        dz = (z - b) / len;
      for (let j = 7; j < len; j += 16) {
        const point = (k: number, h = 0): V => [
          a + dx * j + dz * k,
          5.7 + 0.038 * k * k + h,
          b + dz * j - dx * k,
        ];
        for (let t = -12; t < 12; t++) {
          const k = t * 0.5;
          g.quad(
            point(k),
            point(k + 0.5),
            point(k + 0.5, 0.024),
            point(k, 0.024),
            col("#443744"),
          );
          if (Math.abs(k) < 3.6)
            g.tri(
              point(k),
              point(k + 0.43),
              point(k + 0.22, -0.58),
              col(pennants[(t + 12 + i) % 5]),
            );
        }
      }
    });
  }
  for (const map of cells.values())
    for (const [idx, b] of map) {
      const mesh = (drape(city.terrain, b, new Batch()) as Batch).mesh(
        mats[idx],
      );
      mesh.castShadow = idx === 0;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  return {
    hit: (from: P, p: P, heading: number) =>
      traffic.hit(from, p, heading) ||
      line.hit(p) ||
      people.hit(p) ||
      dogs.hit(p),
    /** People stand in the way of a cat, too; a tram it may enter. */
    tram: line,
    bump: (p: P) => people.hit(p) || dogs.hit(p),
    beasts,
    shop,
    damlar,
    fisher,
    guard,
    riders: people.riders,
    actors: people.actors,
    cars: traffic.active,
    lots: traffic.lots,
    roofs: traffic.roofs,
    noises: {
      cars: traffic.active,
      trams: line.vehicles,
      people: people.heard,
      ferry: coast.ferry,
    },
    resetLife(x: number, z: number) {
      time = 0;
      traffic.reset(x, z);
      line.reset(x, z);
      showCats(0, 0, 0, 0, 0, true);
      dogs.reset();
    },
    animate(
      dt: number,
      x: number,
      z: number,
      v: number,
      angle: number,
      delivery: import("./orders").Delivery,
      aboard = false,
      /** Height of the paws, for a cat. */
      paws?: number,
      /** The same for somebody on foot. */
      feet?: number,
    ) {
      time += dt;
      clock.value = time;
      pets.length = 0;
      const cats = showCats(dt, x, z, v, angle);
      // Cars brake for the watchman as they do for a cat.
      if (guard?.on) pets.push(new T.Vector3(guard.actor.x, 0, guard.actor.z));
      beasts.begin();
      const high = paws !== undefined && !!damlar?.aloft(x, z, paws);
      const awake = dogs.tick(dt, x, z, paws !== undefined && !high);
      const cars = traffic.tick(dt, x, z, pets, aboard || high);
      const riding = line.tick(dt, x, z, paws ?? feet);
      const walking = people.tick(dt, time, x, z, v, angle, delivery);
      coast.flow(time, x, z);
      const cosy = shop?.tick(dt, x, z);
      const party = damlar?.tick(dt, x, z, paws);
      return (
        cosy ||
        party ||
        awake ||
        cats ||
        riding ||
        cars ||
        walking ||
        city.vegetation.wind > 0
      );
    },
    update(x: number, z: number) {
      traffic.showCars(x, z);
      coast.view(x, z);
      scatter(x, z);
      updateTrees(x, z);
      updateSeams?.(x, z);
      update(x, z);
    },
  };
}
