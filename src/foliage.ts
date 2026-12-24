import { breeze, understory } from "./understory";
import { heightAt } from "./terrain.mjs";
import * as T from "three";
import { random } from "./math.mjs";
import type { City } from "./world";
import { Batch } from "./batch";

type V = [number, number, number];
const tau = Math.PI * 2;

// Branches and leaves share a cutout texture in the colour and shadow passes.
export function foliageMaterial(kind = "vine") {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!,
    r = random(3401);
  const needle = kind === "servi",
    plane = kind === "çınar";
  function leaf(x: number, y: number, angle: number) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    const scale = 0.62 + r() * 0.75;
    g.scale(scale * (needle ? 0.45 : 1), scale);
    const value = 139 + r() * 114;
    g.fillStyle = "rgb(" + value + "," + value + "," + value * 0.94 + ")";
    g.beginPath();
    if (plane) {
      for (const [u, v] of [
        [0, 9],
        [-7, 7],
        [-6, 3],
        [-13, -1],
        [-8, -2],
        [-9, -9],
        [-4, -6],
        [0, -15],
        [4, -7],
        [10, -10],
        [8, -3],
        [13, -1],
        [6, 3],
        [7, 8],
      ])
        g.lineTo(u, v);
    } else g.ellipse(0, 0, 7, needle ? 19 : 10, 0, 0, tau);
    g.fill();
    g.strokeStyle = "#ffffdf66";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 9);
    g.lineTo(0, -8);
    g.stroke();
    g.restore();
  }
  function twig(
    x: number,
    y: number,
    a: number,
    length: number,
    depth: number,
  ) {
    const X = x + Math.cos(a) * length,
      Y = y + Math.sin(a) * length;
    g.strokeStyle = depth > 1 ? "#594a37" : "#827856";
    g.lineWidth = 0.9 + depth * 1.15;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
    if (depth) {
      for (let i = -1; i <= 1; i++)
        twig(
          X,
          Y,
          a + i * (0.45 + r() * 0.55) + r() * 0.33 - 0.165,
          length * (0.57 + r() * 0.19),
          depth - 1,
        );
    } else {
      for (let i = 0; i < (needle ? 7 : plane ? 3 : 4); i++) {
        const dx = r() * 54 - 27,
          dy = r() * 48 - 24;
        leaf(X + dx, Y + dy, a + Math.PI * 0.5 + dx * 0.06);
      }
    }
  }
  g.translate(256, 504);
  g.scale(needle ? 0.62 : 0.79, 0.985);
  for (let k = -1; k <= 1; k++) twig(0, 0, -Math.PI * 0.5 + k * 0.65, 133, 4);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new T.MeshLambertMaterial({
    map,
    alphaTest: needle ? 0.35 : 0.425,
    side: T.DoubleSide,
    vertexColors: true,
  });
  // Thin leaves transmit a warm fraction of the *unoccluded* sun. The light
  // supplied by Three already includes the directional shadow visibility.
  mat.onBeforeCompile = (shader) => {
    const chunk = T.ShaderChunk.lights_lambert_pars_fragment.replace(
      "vec3 irradiance = dotNL * directLight.color;",
      `float incidence=dot(geometryNormal,directLight.direction);
 float forwardLight=pow(max(dot(-geometryViewDir,directLight.direction),0.),4.);
 vec3 transmit=vec3(1.0,.91,.48)*max(-incidence,0.)*(.52+.62*forwardLight);
 vec3 irradiance=(vec3(.16+.84*dotNL)+transmit)*directLight.color;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_lambert_pars_fragment>",
      chunk,
    );
  };
  return mat;
}

// Mottled bark, vertical fissures and the lighter patches of shedding planes.
function bark() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!,
    r = random(1066);
  g.fillStyle = "#928675";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 780; i++) {
    const x = r() * 512,
      y = r() * 512,
      radius = 3 + 26 * r();
    g.fillStyle = [
      "#534c427c",
      "#d7d1b490",
      "#56584499",
      "#cec0a5ac",
      "#66544c77",
    ][Math.floor(r() * 5)];
    g.beginPath();
    for (let j = 0; j < 14; j++) {
      const a = (tau * j) / 14,
        d = radius * (0.47 + r() * 0.69);
      g.lineTo(x + d * Math.cos(a), y + 1.5 * d * Math.sin(a));
    }
    g.fill();
  }
  for (let i = 0; i < 4200; i++) {
    const x = r() * 512,
      y = r() * 512;
    g.strokeStyle = r() < 0.55 ? "#332c2744" : "#f5ebda38";
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 4 * r() - 2, y + 14);
    g.lineTo(x - 1, y + 15 + r() * 30);
    g.stroke();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.008,
    roughness: 0.96,
    vertexColors: true,
    side: T.DoubleSide,
  });
}

export function foliage(city: City, scene: T.Scene, leaves: T.Material) {
  const clock = { value: 0 };
  const windy = (kind: string, amount: number) =>
    breeze(foliageMaterial(kind), clock, amount * city.vegetation.wind);
  const beds = understory(city, windy("vine", 0.038), clock);
  const wood = bark(),
    materials = new Map<string, T.Material>([["vine", leaves]]);
  type Tree = City["trees"][number];
  type Cell = {
    x: number;
    z: number;
    trees: Tree[];
    root?: T.Group;
    bed?: T.Group;
  };
  const grid = new Map<string, Cell>();
  const size = 48;
  for (const tree of city.trees) {
    const X = Math.floor(tree.p[0] / size),
      Z = Math.floor(tree.p[1] / size),
      key = X + "," + Z;
    if (!grid.has(key))
      grid.set(key, { x: (X + 0.5) * size, z: (Z + 0.5) * size, trees: [] });
    grid.get(key)!.trees.push(tree);
  }
  function make(trees: Tree[]) {
    const cell = new Map<T.Material, Batch>();
    for (const tree of trees) {
      const {
        p: [x, z],
        color,
        w,
        h,
        id,
        shape,
        kind,
        crown,
      } = tree;
      if (!materials.has(kind)) materials.set(kind, windy(kind, 0.074));
      const mat = materials.get(kind)!;
      if (!cell.has(wood)) cell.set(wood, new Batch());
      if (!cell.has(mat)) cell.set(mat, new Batch());
      const trunk = cell.get(wood)!,
        cards = cell.get(mat)!;
      const y = heightAt(city.terrain, x, z);
      const r = random(Math.imul(id ^ city.seed, 16777619)),
        spire = shape === "spire";
      const { fork, phase, lean, density, warmth } = crown;
      const barkTint = new T.Color(kind === "çınar" ? "#dfd8c1" : "#a68670");
      const start: V = [x, y - 0.12, z];
      const at = (k: number): V => [
        x + h * lean * (k * Math.cos(phase) + 0.19 * Math.sin(k * 8)),
        y + h * k,
        z + h * lean * k * Math.sin(phase),
      ];
      // Rings are perpendicular to the branch, including near-horizontal limbs.
      function limb(a: V, b: V, width: number, end: number, sides = 5, v = 0) {
        const axis = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
          length = axis.length();
        axis.normalize();
        const side = new T.Vector3()
          .crossVectors(
            axis,
            Math.abs(axis.z) > 0.94
              ? new T.Vector3(1, 0, 0)
              : new T.Vector3(0, 0, 1),
          )
          .normalize();
        const up = new T.Vector3().crossVectors(axis, side);
        const ring = (p: V, t: number, d: number): V => {
          const u = d * Math.cos(t),
            s = d * Math.sin(t);
          return [
            p[0] + side.x * u + up.x * s,
            p[1] + side.y * u + up.y * s,
            p[2] + side.z * u + up.z * s,
          ];
        };
        for (let j = 0; j < sides; j++) {
          const t = (j * tau) / sides,
            q = ((j + 1) * tau) / sides;
          const A = ring(a, t, width),
            B = ring(a, q, width),
            C = ring(b, q, end),
            D = ring(b, t, end);
          const tone = barkTint.clone().multiplyScalar(0.78 + 0.28 * r());
          const u = j / sides,
            U = (j + 1) / sides,
            V = v + length * 0.73;
          trunk.tri(A, B, C, tone, u, v, U, v, U, V);
          trunk.tri(A, C, D, tone, u, v, U, V, u, V);
        }
      }
      const radius = h * (spire ? 0.014 : 0.022);
      limb(start, at(0.065), radius * 1.52, radius, 10);
      limb(at(0.065), at(fork), radius, radius * 0.78, 10, 0.065 * h * 0.73);
      limb(at(fork), at(0.63), radius * 0.78, radius * 0.42, 8);
      limb(at(0.63), at(0.94), radius * 0.42, 0.015, 6);
      const count = Math.round((spire ? 18 : 16) * density);
      const green = new T.Color(color),
        gold = new T.Color("#daa042");
      for (let i = 0; i < count; i++) {
        const k = i / count,
          a = phase + i * 2.39996 + (r() - 0.5) * 0.61;
        const f = fork + k * (0.79 - fork);
        const lo = f < 0.63 ? fork : 0.63,
          hi = f < 0.63 ? 0.63 : 0.94;
        const end = at(hi);
        const base = at(lo).map(
          (q, i) => q + ((end[i] - q) * (f - lo)) / (hi - lo),
        ) as V;
        const reach =
          w *
          (spire
            ? 0.36 * (1 - k)
            : (0.24 + 0.16 * r()) * Math.sin(0.69 + 2.19 * k));
        const dx = Math.cos(a) * reach,
          dz = Math.sin(a) * reach;
        const elbow: V = [
          base[0] + dx * 0.49,
          base[1] + h * (0.039 + 0.055 * r()),
          base[2] + dz * 0.49,
        ];
        const tip: V = [
          base[0] + dx,
          base[1] + h * (0.102 + 0.058 * r()),
          base[2] + dz,
        ];
        limb(base, elbow, radius * (0.41 - 0.21 * k), 0.028);
        limb(elbow, tip, 0.03, 0.009);
        const tint = green.clone().lerp(gold, warmth * (0.12 + r() * 0.86));
        const size = spire
          ? h * 0.193
          : Math.min(w * 0.355, h * 0.207) * (0.77 + r() * 0.41);
        for (let j = 0; j < 4; j++) {
          const spin = a + j * 1.49 + r() * 0.5;
          const half = spire ? w * 0.23 : size * (0.52 + r() * 0.29);
          const q = half * Math.cos(spin),
            s = half * Math.sin(spin);
          const source = j === 0 ? elbow : tip;
          const X = source[0],
            Y = source[1],
            Z = source[2];
          const out = spire ? 0.06 : size * (0.21 + r() * 0.48);
          const u = X + Math.cos(a + j * 0.94) * out,
            v = Z + Math.sin(a + j * 0.94) * out;
          const skew = size * (r() - 0.5) * 0.74,
            rise = Math.min(y + h - Y, size * (0.61 + r() * 0.5));
          cards.quad(
            [X - q, Y, Z - s],
            [X + q, Y, Z + s],
            [u + q, Y + rise + skew, v + s],
            [u - q, Y + rise - skew, v - s],
            tint.clone().multiplyScalar(0.72 + r() * 0.54 + 0.37 * k),
          );
        }
      }
    }
    const root = new T.Group();
    for (const [mat, batch] of cell) {
      const mesh = batch.mesh(mat);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    }
    scene.add(root);
    return root;
  }
  let lastX = Infinity,
    lastZ = Infinity;
  return {
    clock,
    updateTrees: (x: number, z: number) => {
      if (Math.hypot(x - lastX, z - lastZ) < 12) return;
      lastX = x;
      lastZ = z;
      for (const cell of grid.values()) {
        const distance = Math.hypot(x - cell.x, z - cell.z);
        if (!cell.bed && distance < 88) {
          cell.bed = beds(cell.trees);
          scene.add(cell.bed);
        }
        if (cell.bed && distance > 110) {
          scene.remove(cell.bed);
          for (const mesh of cell.bed.children)
            if (mesh instanceof T.Mesh) mesh.geometry.dispose();
          cell.bed = undefined;
        }
        if (!cell.root && distance < 207) cell.root = make(cell.trees);
        if (cell.root && distance > 247) {
          scene.remove(cell.root);
          for (const mesh of cell.root.children)
            if (mesh instanceof T.Mesh) mesh.geometry.dispose();
          cell.root = undefined;
        }
      }
    },
  };
}
