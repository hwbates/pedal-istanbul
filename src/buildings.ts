import { dwellings } from "./glazing";
import type { WallWeather } from "./patina";
import { shopRoom } from "./shopRoom";
import { skin, fanlight } from "./recess";
import { finishes, bayCount, shopPaints } from "./facades.mjs";
import { referenceAtlas, storefront } from "./reference";
import {
  fallbackSign,
  businessSigns,
  displays,
  displayIndex,
} from "./businesses";
import { depotMaterial, depot, goods } from "./retail";
import { heightAt } from "./terrain.mjs";
import { NOOK } from "./nook.mjs";
import { plaques } from "./placards";
import * as T from "three";
import { random } from "./math.mjs";
import type { City, P } from "./world";
import { Batch } from "./batch";
import { detailed, landmark, silhouette } from "./landmarks";
import { joinery, masonry } from "./materials";

type V = [number, number, number];
type Building = City["buildings"][number];
type Item = [T.Matrix4, T.Color];
const iron = "#263337";
const colors = ["#23564e", "#613326", "#30495a", "#863a30"];
const trims = [
  "#e4dabc",
  "#c9ad89",
  "#ede6d5",
  "#c9b394",
  "#e5dfce",
  "#917763",
];
const wallIndex = { lime: 0, brick: 1, stone: 11, timber: 12, aged: 13 };
const cube = new T.BoxGeometry();
const solid = new T.MeshLambertMaterial();
const col = (s: string) => new T.Color(s);
export async function architecture(
  city: City,
  scene: T.Scene,
  leaves: T.Material,
  patina: WallWeather,
  glass: T.Material,
) {
  const [plaster, brick, stone, timber, aged] = await Promise.all(
    [
      finishes.lime,
      finishes.brick,
      finishes.stone,
      finishes.timber,
      finishes.aged,
    ].map(([name, scale, relief, tint]) =>
      masonry(String(name), Number(scale), Number(relief), Boolean(tint), true),
    ),
  );
  const observed = referenceAtlas(city),
    signs = plaques(city),
    shops = businessSigns(city);
  const surfaces = [
    patina(plaster, 0.8),
    patina(brick),
    joinery(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    signs.mat,
    leaves,
    depotMaterial(),
    shops.material,
    displays(),
    observed.material,
    glass,
    patina(stone),
    patina(timber),
    patina(aged, 1),
  ];
  const cells = new Map<
    string,
    {
      x: number;
      z: number;
      buildings: Building[];
      outline?: T.Mesh;
      group?: T.Group;
    }
  >();
  const size = 42;
  for (const b of city.buildings) {
    const x = Math.floor(b.p[0][0] / size) * size + size / 2,
      z = Math.floor(b.p[0][1] / size) * size + size / 2,
      key = x + "," + z;
    if (!cells.has(key)) cells.set(key, { x, z, buildings: [] });
    cells.get(key)!.buildings.push(b);
  }
  // Bake a cheap silhouette once. Haze obscures the transition to the
  // detailed street meshes, but the skyline still occludes distant sky.
  const outlineMat = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
  });
  for (const cell of cells.values()) {
    const batch = new Batch();
    const model = silhouette(batch);
    for (const b of cell.buildings) {
      if (b.landmark) {
        landmark(b, model);
        continue;
      }
      const h = b.base + b.floors * 3.25;
      const tint = col(b.brick ? "#aa7460" : b.color);
      batch.flat(b.p, h, col("#99553a"));
      b.p.forEach(([x, z], i) => {
        const [X, Z] = b.p[(i + 1) % b.p.length];
        batch.quad(
          [x, b.bottom, z],
          [X, b.bottom, Z],
          [X, h, Z],
          [x, h, z],
          tint,
        );
      });
    }
    const mesh = batch.mesh(outlineMat);
    mesh.visible = false;
    scene.add(mesh);
    cell.outline = mesh;
  }
  function make(buildings: Building[]) {
    const root = new T.Group();
    const batches = surfaces.map(() => new Batch());
    const items: Item[] = [];
    const model = detailed(batches);
    for (const b of buildings) {
      if (b.landmark) {
        landmark(b, model);
        continue;
      }
      build(
        b,
        batches,
        items,
        city.seed,
        signs.draw,
        city.terrain,
        shops.draw,
        observed.panel,
      );
    }
    batches.forEach((g, i) => {
      if (!g.xyz.length) return;
      const mesh = g.mesh(surfaces[i]);
      if (surfaces[i] === glass) dwellings(mesh.geometry);
      mesh.receiveShadow = true;
      mesh.castShadow = i !== 2 && i !== 10;
      root.add(mesh);
    });
    if (items.length) {
      const boxes = new T.InstancedMesh(cube, solid, items.length);
      items.forEach(([matrix, color], i) => {
        boxes.setMatrixAt(i, matrix);
        boxes.setColorAt(i, color);
      });
      boxes.castShadow = boxes.receiveShadow = true;
      root.add(boxes);
    }
    scene.add(root);
    return root;
  }
  // A hysteresis band keeps a corner from being rebuilt when the rider turns around.
  let a = Infinity,
    b = Infinity;
  return (x: number, z: number) => {
    if (Math.hypot(x - a, z - b) < 8) return;
    a = x;
    b = z;
    for (const cell of cells.values()) {
      const d = Math.hypot(x - cell.x, z - cell.z);
      if (d < 172 && !cell.group) cell.group = make(cell.buildings);
      if (d > 210 && cell.group) {
        scene.remove(cell.group);
        for (const mesh of cell.group.children) {
          if (mesh instanceof T.InstancedMesh) mesh.dispose();
          else if (mesh instanceof T.Mesh) mesh.geometry.dispose();
        }
        cell.group = undefined;
      }
      if (cell.outline) cell.outline.visible = !cell.group && d < 300;
    }
  };
}

function build(
  b: Building,
  batches: Batch[],
  items: Item[],
  seed: number,
  sign: ReturnType<typeof plaques>["draw"],
  terrain: City["terrain"],
  drawShop: ReturnType<typeof businessSigns>["draw"],
  panel: ReturnType<typeof referenceAtlas>["panel"],
) {
  const { p, floors, style, id, facade } = b;
  const { finish, sash, lintel, canopy } = facade;
  const plaster = col(b.color).lerp(col("#ad9d87"), b.reference ? 0 : 0.12);
  const wall = batches[wallIndex[finish]],
    paint =
      finish === "brick"
        ? col("#ffe6c9").multiplyScalar(1.31)
        : finish === "stone"
          ? col("#fff2dd").multiplyScalar(1.17)
          : plaster;
  const trim = trims[facade.trim],
    dark = b.shop ? shopPaints[facade.paint] : colors[sash],
    h = floors * 3.25;
  const [, , panels, plain] = batches;
  plain.flat(p, b.base + h + 0.14, col("#99553a"));
  p.forEach(([x, z], i) => {
    const [u, v] = p[(i + 1) % p.length],
      l = Math.hypot(u - x, v - z);
    if (l < 0.01) return;
    const r = random(seed ^ id ^ Math.imul(i, 2654435761));
    const dx = (u - x) / l,
      dz = (v - z) / l,
      angle = Math.atan2(-dz, dx);
    const pt = (s: number, y: number, t = 0): V => [
      x + dx * s - dz * t,
      y + b.base,
      z + dz * s + dx * t,
    ];
    function box(
      s: number,
      y: number,
      t: number,
      w: number,
      height: number,
      depth: number,
      color: string,
      tilt = 0,
    ) {
      const matrix = new T.Matrix4().makeRotationY(angle);
      if (tilt) matrix.multiply(new T.Matrix4().makeRotationX(tilt));
      matrix.scale(new T.Vector3(w, height, depth));
      matrix.setPosition(...pt(s, y, t));
      items.push([matrix, col(color)]);
    }
    function face(
      s: number,
      y: number,
      t: number,
      w: number,
      height: number,
      index: number,
    ) {
      const a = pt(s - w / 2, y, t),
        b = pt(s + w / 2, y, t),
        c = pt(s + w / 2, y + height, t),
        d = pt(s - w / 2, y + height, t);
      const U = (index % 4) / 4 + 0.002,
        V = 0.752 - Math.floor(index / 4) * 0.25,
        q = 0.246;
      const color = col("#ffffff");
      panels.tri(a, b, c, color, U, V, U + q, V, U + q, V + q);
      panels.tri(a, c, d, color, U, V, U + q, V + q, U, V + q);
    }
    const type = b.faces[i],
      entrance = b.entrance === i,
      shop = entrance && b.shop && l > 3.3,
      // One shop is a real room, see bookshop.ts.
      real = shop && id === NOOK;
    // Darken masonry at the plinth and underneath the cornice.
    const grain = random(Math.imul(id ^ seed, 7919) + i);
    const U = grain() * 13,
      V = grain() * 9;
    const shell = skin(pt, p, i, plain);
    const ys = [0, 0.62, h - 0.65, h + 0.13],
      shades = [0.43, 1, 1, 0.51];
    if (type < 2)
      for (let j = 0; j < 3; j++) {
        const lo = ys[j],
          hi = ys[j + 1],
          a = pt(0, lo),
          c = pt(l, hi);
        const start = wall.rgb.length;
        wall.tri(
          a,
          pt(l, lo),
          c,
          paint,
          U,
          lo + V,
          l + U,
          lo + V,
          l + U,
          hi + V,
        );
        wall.tri(a, c, pt(0, hi), paint, U, lo + V, l + U, hi + V, U, hi + V);
        for (let k = 0; k < 18; k++)
          wall.rgb[start + k] *=
            shades[j + ([2, 4, 5].includes(Math.floor(k / 3)) ? 1 : 0)];
      }
    const low = b.bottom - b.base;
    const masonryColor = col("#99897a");
    const plinth = batches[11];
    const foundation = skin(pt, p, i, plain);
    const closeBase = () =>
      foundation.surface(plinth, 0, l, low, 0, 0, masonryColor, U, 0);
    if (!type) {
      closeBase();
      return;
    }

    const ground = (s: number, t = 0) =>
      heightAt(terrain, x + dx * s - dz * t, z + dz * s + dx * t) - b.base;
    if (low < -2 && l > 2) {
      const bays = Math.max(1, Math.floor(l / 2.35));
      for (let j = 0; j < bays; j++) {
        const s = ((j + 0.5) * l) / bays;
        const sill = Math.max(ground(s - 0.65), ground(s + 0.65)) + 0.49;
        for (let top = -0.44; top - sill > 0.74; top -= 2.85) {
          const H = Math.min(1.57, top - sill);
          const back = foundation.recess(
            s,
            top - H,
            1.01,
            H,
            0,
            facade.reveal,
            trim,
          );
          face(s, top - H, back, 1.01, H, style);
          for (const d of [-1, 1]) {
            box(s + d * 0.55, top - H / 2, 0.058, 0.1, H, 0.13, trim);
            box(
              s,
              top - H / 2 + d * (H / 2 + 0.05),
              0.074,
              1.3,
              0.1,
              0.2,
              trim,
            );
          }
        }
      }
    }
    closeBase();
    const garden = random(id * 109 + i + seed);
    function plant(
      s: number,
      y: number,
      t: number,
      width: number,
      drop: number,
    ) {
      const foliage = batches[5];
      // Layer tilted sprays over one continuous vine or stem.
      const step = Math.max(2, Math.ceil(Math.abs(drop) / 0.22));
      const lean = (garden() - 0.5) * 0.24;
      box(
        s + lean / 2,
        y + drop / 2,
        t,
        0.023,
        Math.abs(drop),
        0.023,
        "#535732",
      );
      for (let k = 0; k < step; k++) {
        const f = k / step;
        const center = s + lean * f + Math.sin(k * 0.76) * 0.064;
        const spread = width * (0.57 + 0.42 * garden()) * (1 - 0.36 * f);
        for (let j = 0; j < 3; j++) {
          const q = (garden() - 0.5) * 1.82;
          const w = spread * (0.65 + garden() * 0.64);
          const depth = t + 0.047 * j;
          const base = y + drop * f;
          const rise = Math.sign(drop) * (0.49 + garden() * 0.24);
          const side = Math.sin(q) * 0.36;
          const tilt = Math.sin(q) * w * 0.4;
          const paint = col(
            ["#7b9938", "#507031", "#95b454", "#507734"][
              Math.floor(garden() * 4)
            ],
          );
          const ax = Math.cos(j * 1.3 + f) * w * 0.43,
            az = Math.sin(j * 1.3 + f) * w * 0.38;
          foliage.quad(
            pt(center - ax, base + tilt, depth - az),
            pt(center + ax, base - tilt, depth + az),
            pt(center + side + ax, base + rise - tilt, depth + az + 0.13),
            pt(center + side - ax, base + rise + tilt, depth - az + 0.13),
            paint,
          );
        }
      }
    }
    if (type === 1 && l > 1.6 && h > 5 && l < 14) {
      for (let s = 0.28; s < l; s += 0.53)
        plant(s, h, 0.16, 0.9, -(0.55 + garden() * 3.9));
      if (l < 5) plant(0.18, h, 0.22, 0.65, -h * 0.84);
    }
    garden();
    garden();
    if (!shop && type >= 2 && l > 3.5 && garden() < 0.29) {
      const spot = l - 0.36,
        floor = ground(spot, 0.31) + 0.12;
      box(spot, floor + 0.26, 0.31, 0.405, 0.475, 0.39, "#90472c");
      box(spot, floor + 0.504, 0.31, 0.47, 0.075, 0.45, "#bc6844");
      box(spot, floor + 0.546, 0.31, 0.4, 0.013, 0.4, "#503f2a");
      plant(spot, floor + 0.48, 0.26, 0.73, 0.55 + garden() * 0.38);
    }
    box(l / 2, h - 0.06, 0.08, l + 0.05, 0.19, 0.42, "#553d30");
    box(l / 2, h + 0.065, 0.1, l + 0.08, 0.12, 0.56, "#a65137");
    if (!entrance) {
      const baseTone = col("#938779");
      plinth.quad(
        pt(0, 0.035, 0.075),
        pt(l, 0.035, 0.075),
        pt(l, 0.425, 0.075),
        pt(0, 0.425, 0.075),
        baseTone,
        l,
        0.39,
      );
      plinth.quad(
        pt(0, 0.425, 0.075),
        pt(l, 0.425, 0.075),
        pt(l, 0.425),
        pt(0, 0.425),
        baseTone,
        l,
        0.075,
      );
      for (const s of [0, l])
        plinth.quad(
          pt(s, 0.035),
          pt(s, 0.035, 0.075),
          pt(s, 0.425, 0.075),
          pt(s, 0.425),
          baseTone,
          0.075,
          0.39,
        );
    }
    if (type === 1) {
      if (l > 1.65 && l < 4.8 && b.street && b.faces.some((f) => f > 1)) {
        box(l / 2, 2.57, 0.03, 1.25, 0.34, 0.055, "#632221");
        sign(batches[4], b.street, pt, l / 2, 2.41);
        // Wrought-iron wall light with a rain cap.
        box(l / 2, 3.5, 0.24, 0.048, 0.055, 0.5, iron);
        box(l / 2, 3.4, 0.46, 0.04, 0.2, 0.04, iron);
        box(l / 2, 3.3, 0.46, 0.34, 0.061, 0.34, iron);
        box(l / 2, 3.12, 0.46, 0.22, 0.33, 0.22, "#ffd999");
        box(l / 2, 2.94, 0.46, 0.28, 0.05, 0.28, iron);
        for (const side of [-1, 1])
          for (const face of [-1, 1])
            box(
              l / 2 + side * 0.116,
              3.12,
              0.46 + face * 0.116,
              0.022,
              0.34,
              0.022,
              iron,
            );
        if (floors >= 2) {
          box(l * 0.45, 4.68, 0.17, 0.88, 0.57, 0.34, "#cfcbc0");
          for (let line = 0; line < 13; line++)
            box(
              l * 0.45 - 0.1,
              4.46 + line * 0.036,
              0.347,
              0.58,
              0.018,
              0.022,
              "#5f6261",
            );
          box(l * 0.45 + 0.32, 4.82, 0.35, 0.106, 0.063, 0.016, "#6c8b93");
          box(0.12, 2.44, 0.072, 0.05, 4.83, 0.064, "#a79e91");
          box(l * 0.225, 4.84, 0.072, l * 0.45 - 0.19, 0.05, 0.064, "#a79e91");
        }
      }
      return;
    }
    const n = bayCount(l, facade),
      span = l / n;
    const door = style % 2 ? 0 : n - 1;
    const bay = type === 3,
      projection = 0.68;
    const bayW = Math.min(l - 0.48, span * Math.min(n, 3));
    const first = Math.floor((n - Math.min(n, 3)) / 2),
      mid = (first + Math.min(n, 3) / 2) * span;
    if (bay) {
      const draw = (
        s: number,
        y: number,
        t: number,
        w: number,
        H: number,
        D: number,
        color: string,
      ) => box(s, y, t, w, H, D, color);
      // Carry the PBR surface around both returns of the projecting bay.
      const left = mid - bayW / 2,
        right = mid + bayW / 2;
      const rim = [
        [left, 0],
        [left, projection],
        [right, projection],
        [right, 0],
      ];
      for (let k = 1; k < rim.length; k++) {
        if (k === 2) continue;
        const [start, d] = rim[k - 1],
          [end, e] = rim[k];
        wall.quad(
          pt(start, 3.25, d),
          pt(end, 3.25, e),
          pt(end, h, e),
          pt(start, h, d),
          paint,
          Math.hypot(end - start, e - d),
          h - 3.25,
        );
      }
      draw(mid, 3.24, 0.35, bayW + 0.17, 0.18, 0.87, trim);
      draw(mid, h - 0.11, 0.39, bayW + 0.3, 0.16, 1, "#63412e");
      for (const sign of [-1, 1]) {
        const s = mid + sign * (bayW / 2 - 0.055);
        draw(s, (h + 3.25) / 2, 0.69, 0.11, h - 3.25, 0.12, trim);
        box(s, 2.93, 0.32, 0.13, 0.14, 0.88, trim, -0.75);
      }
    }
    for (let k = 1; k < floors; k++) {
      if (lintel !== 3 || k === 1)
        box(l / 2, 3.25 * k, 0.04, l, lintel === 1 ? 0.18 : 0.09, 0.17, trim);
      if (lintel === 1)
        box(l / 2, 3.25 * k - 0.128, 0.061, l, 0.035, 0.17, "#927b62");
      if (bay) box(mid, 3.25 * k, 0.69, bayW, 0.125, 0.16, trim);
    }
    if (l > 3) box(0.125, h / 2, 0.085, 0.085, h, 0.09, "#585451");
    if (entrance && !shop && l > 4.4 && b.street && r() < 0.22) {
      const m = style % 2 ? span * 0.5 : l - span * 0.5;
      sign(batches[4], b.street, pt, l - m, 2.78);
    }
    function display(
      s: number,
      width: number,
      bottom: number,
      top: number,
      displayStyle: number,
      kind?: string,
    ) {
      const back = shell.recess(
        s,
        bottom,
        width,
        top - bottom,
        0,
        real ? 0.2 : facade.interior,
        "#826955",
      );
      if (!real)
        shopRoom(
          pt,
          box,
          plain,
          id ^ Math.floor(s * 109),
          s,
          width,
          back,
          displayStyle,
          kind,
        );
      const pane = (side: number, y: number) =>
        pt(s + (side * width) / 2, y, 0.081);
      batches[10].quad(
        pane(-1, bottom),
        pane(1, bottom),
        pane(1, top),
        pane(-1, top),
        col("#fff"),
      );
      return back;
    }
    if (shop && b.reference) {
      storefront(b.reference, l, pt, box, ground, batches[9], panel, display);
    } else if (shop) {
      const tenants = b.businesses;
      const signboards = tenants ?? [fallbackSign(style, facade, id)];
      if (b.retail) {
        if (b.depot) depot(l, pt, box, batches[6]);
        if (b.display && !tenants) goods(b.id, style, l, box, ground);
        // Nothing to stumble over where the door stands open.
        const kerb = real ? l - 1.4 : l - 0.25;
        box(0.125 + kerb / 2, 0.187, 0.117, kerb, 0.21, 0.23, dark);
        box(l / 2, 2.526, 0.132, l - 0.16, 0.08, 0.28, "#d1aa6a");
        for (
          let j = 0.57;
          j < l - 1.4 && canopy !== 4 && canopy !== 1;
          j += 1.43 + facade.lintel * 0.17
        ) {
          box(j, 2.31, 0.236, 0.025, 0.315, 0.025, iron);
          box(j, 2.194, 0.236, 0.177, 0.038, 0.171, iron);
          box(j, 2.13, 0.236, 0.136, 0.117, 0.145, "#ffde99");
        }
      }

      // A two-sided hanging sign is readable along the axis of the street.
      if (l > 3.9 && !b.depot && canopy !== 2 && canopy !== 4) {
        const mount = l - 0.41;
        box(mount, 3.025, 0.59, 0.05, 0.05, 1.21, iron);
        box(mount, 2.78, 0.83, 0.065, 0.37, 0.75, dark);
        for (const side of [-1, 1]) {
          const va = mount + 0.037 * side;
          const L = 0.83 + side * 0.36,
            R = 0.83 - side * 0.36;
          const a = pt(va, 2.615, L),
            b = pt(va, 2.615, R),
            c = pt(va, 2.95, R),
            d = pt(va, 2.95, L);
          drawShop(batches[7], signboards[signboards.length - 1], a, b, c, d);
        }
      }
      const w = l - 0.34;
      const count = Math.max(
          tenants?.length ?? 1,
          Math.round((w - 1.12) / 2.4),
        ),
        size = (w - 1.12) / count;
      for (let j = 0; j < count; j++) {
        const center = 0.17 + (j + 0.5) * size;
        if (b.depot && j === Math.floor(count / 2)) {
          face(center, 0.155, 0.044, 1.25, 2.35, 4 + style);
          for (const side of [-1, 1]) {
            box(center + side * 0.68, 1.3, 0.087, 0.135, 2.42, 0.18, dark);
            box(
              center + side * (size / 4 + 0.35),
              1.3,
              0.062,
              Math.max(0.02, (size - 1.4) / 2),
              2.4,
              0.08,
              dark,
            );
          }
          box(center, 0.165, 0.21, 1.42, 0.27, 0.48, "#82776c");
        } else {
          const tenant = tenants?.[Math.floor((j * tenants.length) / count)];
          const span = size / 2 - 0.025;
          const rear = display(
            center,
            span * 2,
            0.51,
            2.46,
            tenant?.style ?? style,
            tenant?.kind,
          );
          box(center, 0.326, 0.012, size, 0.365, 0.085, dark);
          box(center, 2.49, 0.026, size, 0.063, 0.13, dark);
          for (const offset of [-span, 0, span])
            box(center + offset, 1.46, 0.114, 0.055, 2.06, 0.106, dark);
          box(center, 0.51, 0.128, size, 0.072, 0.21, dark);
          box(center, 0.555, 0.174, size, 0.012, 0.119, "#ad8b60");
          if (real) continue;
          if ((tenant?.style ?? style) === 2) {
            face(
              center,
              0.12,
              rear,
              span * 2,
              2.38,
              12 + ((facade.label + j) % 4),
            );
            box(center, 1.01, 0.096, size - 0.04, 0.063, 0.106, "#754831");
            box(center, 1.044, 0.101, size - 0.04, 0.009, 0.116, "#be9259");
            if (j === 0 && size > 1.4) {
              box(
                center - size * 0.28,
                0.67,
                0.215,
                0.33,
                0.32,
                0.285,
                "#9c5d44",
              );
              plant(center - size * 0.28, 0.76, 0.22, 0.47, 0.48);
            }
            continue;
          }
          if (
            tenant?.style === 3 &&
            !["craft", "pottery", "gift"].includes(tenant.kind)
          ) {
            const u = displayIndex(tenant.kind) * 0.25 + 0.002;
            const a = pt(center - span, 0.12, rear),
              b = pt(center + span, 0.12, rear),
              c = pt(center + span, 2.5, rear),
              d = pt(center - span, 2.5, rear);
            const tint = col("#ffffff");
            batches[8].tri(a, b, c, tint, u, 0, u + 0.246, 0, u + 0.246, 1);
            batches[8].tri(a, c, d, tint, u, 0, u + 0.246, 1, u, 1);
          } else
            face(
              center,
              0.12,
              rear,
              span * 2,
              2.38,
              8 + (tenant?.style ?? style),
            );
        }
      }
      const threshold = shell.recess(l - 0.73, 0.08, 1.09, 2.43, 0, 0.23, dark);
      if (!real) face(l - 0.73, 0.08, threshold, 1.09, 2.43, 4 + style);
      box(
        l - 0.73,
        0.137,
        threshold / 2,
        1.105,
        0.079,
        Math.abs(threshold) + 0.095,
        "#857667",
      );
      box(l / 2, 2.852, 0.065, w, 0.65, 0.16, dark);
      {
        const span = w / signboards.length;
        signboards.forEach((tenant, k) => {
          const s = 0.17 + (k + 0.5) * span,
            half =
              Math.min(
                span - 0.065,
                Math.max(2.36, (tenant.name || tenant.label).length * 0.195),
                4.15,
              ) / 2;
          drawShop(
            batches[7],
            tenant,
            pt(s - half, 2.562, 0.155),
            pt(s + half, 2.562, 0.155),
            pt(s + half, 3.147, 0.155),
            pt(s - half, 3.147, 0.155),
          );
        });
      }
      for (let j = 0; j <= count; j++)
        box(0.17 + j * size, 1.28, 0.07, 0.092, 2.47, 0.19, dark);
      // Independent canopy cuts. Keep clear of the lettering and pedestrian heads.
      if (canopy === 4) {
        box(l / 2, 2.49, 0.193, w + 0.07, 0.075, 0.43, "#453930");
        box(l / 2, 2.445, 0.393, w, 0.024, 0.038, "#c6a16e");
      } else {
        const reach = [0.83, 0.96, 0.68, 0.91][canopy],
          drop = [0.21, 0.27, 0.13, 0.25][canopy];
        const striped = canopy === 1 || canopy === 3;
        const count = striped ? Math.ceil(w / (canopy === 3 ? 0.2 : 0.32)) : 1;
        for (let j = 0; j < count; j++) {
          const center = 0.17 + ((j + 0.5) * w) / count,
            c = j % 2 ? "#e5d5b8" : dark;
          box(
            center,
            2.55 - drop / 2,
            0.08 + reach / 2,
            w / count,
            0.044,
            Math.hypot(reach, drop),
            c,
            Math.atan2(drop, reach),
          );
          const hem = 2.55 - drop;
          box(center, hem - 0.067, 0.08 + reach, w / count, 0.142, 0.033, c);
          if (canopy === 1) {
            const lip = (f: number) =>
              pt(
                center + (f * w) / count,
                hem - 0.13 - 0.066 * Math.cos(f * Math.PI),
                0.08 + reach,
              );
            for (let k = 0; k < 6; k++)
              plain.tri(
                pt(center, hem - 0.08, 0.08 + reach),
                lip(k / 6 - 0.5),
                lip((k + 1) / 6 - 0.5),
                col(c),
              );
          }
        }
        if (!striped)
          box(l / 2, 2.414 - drop, 0.1 + reach, w, 0.018, 0.018, "#dfbc82");
        for (const sign of [-1, 1])
          box(
            l / 2 + sign * (w / 2 - 0.12),
            2.31,
            0.08 + reach * 0.44,
            0.03,
            0.036,
            reach * 0.92,
            iron,
            -0.19,
          );
      }
    }
    for (let level = shop ? 1 : 0; level < floors; level++) {
      for (let j = 0; j < n; j++) {
        const s = (j + 0.5) * span,
          y = level * 3.25;
        const t =
          bay && level > 0 && Math.abs(s - mid) < bayW / 2 ? projection : 0;
        const isDoor = entrance && level === 0 && j === door;
        const arched = isDoor && facade.arch && span > 1.73;
        const w = Math.min(
            span * 0.62,
            isDoor ? 1.27 : [1.05, 1.25, 1.18, 0.94][sash],
          ),
          H = isDoor ? (arched ? 2.165 : 2.46) : [1.83, 1.52, 1.9, 1.74][sash],
          base = y + (isDoor ? 0.245 : 2.54 - H);
        const frame = isDoor ? trim : sash === 1 ? "#bfa98b" : trim;
        if (!isDoor && level > 0 && sash === 2 && w >= 1) {
          // Narrow wrought-iron Juliet rail with two wall brackets.
          box(s, base - 0.04, t + 0.24, w + 0.37, 0.114, 0.51, trim);
          for (let k = 0; k <= 9; k++)
            box(
              s + (k / 9 - 0.5) * (w + 0.24),
              base + 0.333,
              t + 0.456,
              0.021,
              0.72,
              0.023,
              iron,
            );
          box(s, base + 0.71, t + 0.456, w + 0.31, 0.041, 0.055, iron);
          for (const side of [-1, 1])
            box(
              s + (side * (w + 0.24)) / 2,
              base + 0.71,
              t + 0.263,
              0.04,
              0.04,
              0.4,
              iron,
            );
        }
        const rise = arched ? Math.min(w * 0.41, 0.46) : 0;
        const back = shell.recess(
          s,
          base,
          w,
          H,
          t,
          isDoor ? 0.32 : facade.reveal,
          frame,
          rise,
        );
        if (arched) {
          fanlight(pt, plain, s, base + H, w, rise, back, frame);
          box(s, base + H, back + 0.018, w, 0.058, 0.044, dark);
        }
        face(
          s,
          base,
          back,
          w,
          H,
          isDoor ? 4 + style : r() < 0.57 ? sash : Math.floor(r() * 4),
        );
        for (const sign of [-1, 1])
          box(
            s + sign * (w / 2 + 0.046),
            base + H / 2,
            t + 0.068,
            0.1,
            H + 0.13,
            0.14,
            frame,
          );
        if (!arched)
          box(s, base + H + 0.065, t + 0.085, w + 0.32, 0.13, 0.21, frame);
        if (!arched && (lintel === 0 || lintel === 2)) {
          box(s, base + H + 0.15, t + 0.105, w + 0.42, 0.06, 0.285, frame);
          if (lintel === 2)
            box(s, base + H + 0.105, t + 0.177, 0.183, 0.257, 0.12, "#d9c8a7");
        }
        if (!isDoor) {
          // Recessed meeting rail and casement stile sit just above the glazing.
          const joinery = facade.trim % 2 ? "#49382e" : "#cbc4b1";
          box(s, base + H * 0.5, back + 0.026, 0.035, H, 0.034, joinery);
          box(s, base + H * 0.69, back + 0.026, w, 0.035, 0.035, joinery);
          const pane = (offset: number, dy: number) =>
            pt(s + offset * (w / 2 - 0.04), base + dy, back + 0.009);
          batches[10].quad(
            pane(-1, 0.055),
            pane(1, 0.055),
            pane(1, H - 0.055),
            pane(-1, H - 0.055),
            col("#fff"),
          );
        }
        box(
          s,
          base - (isDoor ? 0.144 : 0.047),
          t + 0.105,
          w + 0.31,
          isDoor ? 0.29 : 0.1,
          isDoor ? 0.43 : 0.285,
          frame,
        );
        if (isDoor) {
          for (const direction of [-1, 1]) {
            const post = s + direction * (w / 2 + 0.087);
            box(post, base + H / 2, 0.097, 0.137, H, 0.213, frame);
            box(post, base + 0.17, 0.116, 0.179, 0.34, 0.256, frame);
            box(post, base + H - 0.045, 0.119, 0.202, 0.12, 0.274, frame);
          }
          if (!arched)
            box(s, base + H + 0.147, 0.154, w + 0.56, 0.087, 0.39, frame);
          if (!arched)
            box(s, base + H + 0.21, 0.159, w + 0.59, 0.043, 0.42, "#554439");
          box(
            s + w * 0.308,
            base + H * 0.444,
            back + 0.04,
            0.032,
            0.225,
            0.063,
            "#cb9c53",
          );
          box(
            s,
            base - 0.022,
            back / 2,
            w,
            0.042,
            Math.abs(back) + 0.025,
            "#9e9182",
          );
          box(s + w / 2 + 0.26, 1.56, 0.047, 0.16, 0.26, 0.052, iron);
          box(s + w / 2 + 0.26, 1.6, 0.08, 0.09, 0.04, 0.023, "#d6be86");
          continue;
        }
        if ((level === 0 && sash !== 2) || sash === 3) {
          for (let k = 0; k <= 7; k++)
            box(
              s + (k / 7 - 0.5) * w,
              base + 0.54,
              t + 0.145,
              0.021,
              1.12,
              0.027,
              iron,
            );
          for (const a of [0.13, 1.05])
            box(s, base + a, t + 0.145, w + 0.12, 0.035, 0.044, iron);
        } else if (sash === 0 && span > 2.22) {
          for (const side of [-1, 1]) {
            const at = s + side * (w / 2 + 0.31);
            box(at, base + H / 2, t + 0.053, 0.36, H, 0.085, dark);
            for (let k = 1; k < 12; k++)
              box(
                at,
                base + (k * H) / 12,
                t + 0.11,
                0.326,
                0.038,
                0.052,
                "#37746b",
              );
          }
        }
        if (level && r() < 0.23) {
          plant(s, base + 0.14, t + 0.235, 0.65, 0.39);
          box(s, base + 0.064, t + 0.226, w * 0.8, 0.17, 0.21, "#954c31");
          for (let k = 0; k < 7; k++) {
            const at = s + (k - 3) * 0.112;
            box(
              at,
              base + 0.19 + r() * 0.06,
              t + 0.22,
              0.134,
              0.16,
              0.18,
              k % 2 ? "#52703c" : "#384c26",
            );
            if (k % 2)
              box(
                at,
                base + 0.3 + r() * 0.05,
                t + 0.24,
                0.095,
                0.08,
                0.076,
                "#cb3e51",
              );
          }
        }
      }
    }
    shell.surface(wall, 0, l, 0, h + 0.13, 0, paint, U, V);
    if (bay)
      shell.surface(
        wall,
        mid - bayW / 2,
        mid + bayW / 2,
        3.25,
        h,
        projection,
        paint,
        U,
        V,
      );
  });
}
