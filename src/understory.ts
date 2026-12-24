import * as T from "three";
import { Batch } from "./batch";
import { heightAt } from "./terrain.mjs";
import { random } from "./math.mjs";
import type { City } from "./world";
type V = [number, number, number];
const tau = Math.PI * 2;

// World coordinates keep neighbouring crowns in the same gust. UV.y anchors
// each twig or blade at its base, including on sloping ground.
export function breeze(
  mat: T.Material,
  time: { value: number },
  strength: number,
) {
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => "breeze-" + compile.toString() + strength;
  mat.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.breezeTime = time;
    shader.vertexShader =
      "uniform float breezeTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 float wave = dot(position.xz,vec2(.43,.23));
 float gust = sin(wave-breezeTime*1.6)+.37*sin(2.1*wave-breezeTime*3.6+position.y);
 transformed.xz += vec2(.87,.46)*gust*uv.y*${strength.toFixed(5)};`,
      );
  };
  return mat;
}

export function understory(
  city: City,
  shrubs: T.Material,
  clock: { value: number },
) {
  const { wind, tufts } = city.vegetation;
  const solid = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const grass = breeze(solid.clone(), clock, 0.022 * wind);
  const point = (x: number, z: number, y: number): V => [
    x,
    heightAt(city.terrain, x, z) + y,
    z,
  ];
  return (trees: City["trees"]) => {
    const soil = new Batch(),
      blades = new Batch(),
      leaves = new Batch();
    for (const t of trees) {
      const r = random(Math.imul(city.seed ^ t.id, 0x27d4eb2d));
      const [x, z] = t.p,
        { ground, radius: R, patches } = t.bed;
      const paved = ground > 0.1;
      const tuft = (X: number, Z: number, y: number, scale: number) =>
        sprout(blades, city, r, X, Z, y, scale);
      if (R > 0.23) {
        const center = point(x, z, ground + 0.04);
        const ring = (a: number, d: number, y: number) =>
          point(x + Math.cos(a) * d, z + Math.sin(a) * d, ground + y);
        const count = 18;
        const edges = Array.from({ length: count }, (_, j) =>
          ring(
            (tau * j) / count,
            R * (paved ? 0.88 : 0.78 + 0.22 * r()),
            0.013,
          ),
        );
        for (let i = 0; i < count; i++) {
          const a = (tau * i) / count,
            b = (tau * (i + 1)) / count;
          const A = edges[i],
            B = edges[(i + 1) % count];
          soil.tri(
            center,
            B,
            A,
            new T.Color("#634632").multiplyScalar(0.7 + 0.45 * r()),
          );
          if (paved) {
            const c = new T.Color("#928778").multiplyScalar(0.74 + 0.35 * r());
            const C = ring(a, R, 0.044),
              D = ring(b, R, 0.044);
            soil.quad(A, B, D, C, c);
            soil.quad(
              C,
              D,
              ring(b, R, -0.17),
              ring(a, R, -0.17),
              c.multiplyScalar(0.6),
            );
          }
          if (i % 3 === 0) {
            const end = ring(a + 0.19, R * (0.62 + r() * 0.26), 0.034);
            const top = ring(a, 0.1, 0.18 + r() * 0.12);
            const c = new T.Color("#584334");
            soil.tri(top, ring(a - 0.46, 0.19, 0.023), end, c);
            soil.tri(
              top,
              end,
              ring(a + 0.46, 0.19, 0.023),
              c.clone().multiplyScalar(0.73),
            );
          }
        }
        for (let i = 0; i < Math.round(25 * tufts); i++) {
          const [u, , v] = ring(r() * tau, R * (0.46 + r() * 0.38), 0);
          tuft(u, v, ground + 0.027, (paved ? 0.08 : 0.15) * (0.6 + r()));
        }
      }
      for (const {
        p: [X, Z],
        size,
        bush,
      } of patches) {
        if (bush) {
          const c = new T.Color(r() < 0.52 ? "#6c843b" : "#457443");
          for (let i = 0; i < 20; i++) {
            const a = i * 2.4,
              s = size * (0.28 + 0.32 * r()),
              k = i / 20;
            const u = Math.cos(a),
              v = Math.sin(a);
            const [U, Y, V] = point(
              X + u * k * size * 0.56,
              Z + v * k * size * 0.56,
              -0.015,
            );
            const h = size * (1.45 - k * 0.67) * (0.78 + r() * 0.32);
            const dx = s * Math.cos(a + r()),
              dz = s * Math.sin(a + r());
            const topX = U + u * size * 0.18,
              topZ = V + v * size * 0.18;
            leaves.quad(
              [U - dx, Y, V - dz],
              [U + dx, Y, V + dz],
              [topX + dx, Y + h, topZ + dz],
              [topX - dx, Y + h, topZ - dz],
              c.clone().multiplyScalar(0.6 + 0.76 * r()),
            );
          }
        }
        for (let i = 0; i < Math.round(13 * tufts); i++) {
          const a = tau * r(),
            d = size * r();
          tuft(
            X + Math.cos(a) * d,
            Z + Math.sin(a) * d,
            0.004,
            0.09 + r() * 0.24,
          );
        }
      }
    }
    const group = new T.Group();
    for (const [batch, material] of [
      [soil, solid],
      [blades, grass],
      [leaves, shrubs],
    ] as const) {
      if (!batch.xyz.length) continue;
      const mesh = batch.mesh(material);
      mesh.castShadow = batch === leaves;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  };
}

function sprout(
  blades: Batch,
  city: City,
  r: () => number,
  X: number,
  Z: number,
  y: number,
  scale: number,
) {
  const root: V = [X, heightAt(city.terrain, X, Z) + y - 0.007, Z];
  const hue = new T.Color(r() < 0.24 ? "#b6a15a" : "#76843b");
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4 + r(),
      u = Math.cos(a),
      v = Math.sin(a),
      s = scale * (0.45 + r() * 0.63),
      w = s * 0.068;
    const tip: V = [X + u * s * 0.65, root[1] + s, Z + v * s * 0.65];
    blades.tri(
      [X - v * w, root[1], Z + u * w],
      [X + v * w, root[1], Z - u * w],
      tip,
      hue.clone().multiplyScalar(0.53 + r() * 0.85),
      0,
      0,
      1,
      0,
      0.5,
      1,
    );
    const n = blades.rgb.length;
    for (let i = n - 9; i < n - 3; i++) blades.rgb[i] *= 0.32;
  }
}

// Place short sparse clumps in pavement seams, independent of the tree grid.
export function seamGrass(
  city: City,
  scene: T.Scene,
  clock: { value: number },
) {
  const density = city.vegetation.tufts;
  if (!density) return;
  const mat = breeze(
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
    clock,
    0.011 * city.vegetation.wind,
  );
  type Cell = {
    x: number;
    z: number;
    points: [number, number, number, number][];
    mesh?: T.Mesh;
  };
  const cells = new Map<string, Cell>();
  for (const rings of city.sidewalks)
    for (const ring of rings) {
      ring.forEach(([x, z], i) => {
        const [u, v] = ring[(i + 1) % ring.length],
          length = Math.hypot(u - x, v - z);
        const r = random(
          Math.imul(Math.round(x * 100) ^ city.seed, 0x9e3779b1) ^
            Math.round(z * 100),
        );
        const interval = 5.3 / density;
        for (let s = r() * interval; s < length; s += interval * (0.5 + r())) {
          const X = x + ((u - x) * s) / length,
            Z = z + ((v - z) * s) / length;
          const key = Math.floor(X / 42) + "," + Math.floor(Z / 42);
          if (!cells.has(key))
            cells.set(key, {
              x: (Math.floor(X / 42) + 0.5) * 42,
              z: (Math.floor(Z / 42) + 0.5) * 42,
              points: [],
            });
          const cell = cells.get(key)!;
          const count = 2 + Math.floor(r() * 5);
          for (let j = 0; j < count; j++) {
            const along =
              Math.min(length, s + j * (0.028 + r() * 0.055)) / length;
            cell.points.push([
              x + (u - x) * along,
              z + (v - z) * along,
              0.058 + r() * 0.104,
              Math.floor(r() * 2 ** 32),
            ]);
          }
        }
      });
    }
  let lastX = Infinity,
    lastZ = Infinity;
  return (x: number, z: number) => {
    if (Math.hypot(lastX - x, lastZ - z) < 8) return;
    lastX = x;
    lastZ = z;
    for (const cell of cells.values()) {
      const distance = Math.hypot(cell.x - x, cell.z - z);
      if (!cell.mesh && distance < 70) {
        const batch = new Batch();
        for (const [u, v, size, seed] of cell.points)
          sprout(batch, city, random(seed), u, v, 0.156, size);
        cell.mesh = batch.mesh(mat);
        cell.mesh.receiveShadow = true;
        scene.add(cell.mesh);
      } else if (cell.mesh && distance > 90) {
        scene.remove(cell.mesh);
        cell.mesh.geometry.dispose();
        cell.mesh = undefined;
      }
    }
  };
}
