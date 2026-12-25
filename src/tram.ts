import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { heightAt } from "./terrain.mjs";
import { consist, tramway } from "./trams.mjs";
import { sign } from "./furniture";
import type { City, P } from "./world";

// Five-section low-floor tram in the navy T5 livery, drawn from photographs.
type V = [number, number, number];
type Section = { x: number; z: number; front: P; rear: P };
type Vehicle = { on: boolean; speed: number; sections: Section[] };
const navy = "#1c2f6e",
  glass = "#18212b",
  white = "#e9ebec",
  aqua = "#58cfc4";

function section(length: number, cab: boolean) {
  const xyz: number[] = [],
    rgb: number[] = [];
  const tone = new T.Color();
  function quad(a: V, b: V, c: V, d: V, color: string) {
    tone.set(color);
    for (const p of [a, b, c, a, c, d]) {
      xyz.push(...p);
      rgb.push(tone.r, tone.g, tone.b);
    }
  }
  // Half profile: half-width, height, setback of the nose, colour below it.
  const profile: [number, number, number, string][] = [
    [1.16, 0.24, 0.3, navy],
    [1.32, 0.5, 0.06, navy],
    [1.325, 1.02, 0, navy],
    [1.3, 2.78, 0.72, glass],
    [1.2, 3.14, 0.95, white],
    [0.92, 3.4, 1.2, white],
  ];
  const half = length / 2;
  const nose = 1.5;
  for (const s of [-1, 1]) {
    for (let i = 1; i < profile.length; i++) {
      const [x, y, k] = profile[i - 1],
        [X, Y, K, color] = profile[i];
      const end = cab ? half - nose : half;
      const at = (w: number, h: number, z: number): V => [s * w, h, z];
      quad(
        at(x, y, -half),
        at(x, y, end),
        at(X, Y, end),
        at(X, Y, -half),
        color,
      );
      if (cab) {
        const tip = 0.74;
        quad(
          at(x, y, end),
          at(x * tip, y, half - k),
          at(X * tip, Y, half - K),
          at(X, Y, end),
          color,
        );
        if (s > 0)
          quad(
            [-x * tip, y, half - k],
            [x * tip, y, half - k],
            [X * tip, Y, half - K],
            [-X * tip, Y, half - K],
            color,
          );
      }
    }
    // Doors, window posts and the lighter skirt line on each side.
    const strip = (z: number, w: number, y: number, h: number, color: string) =>
      quad(
        [s * 1.331, y, z - w / 2],
        [s * 1.331, y, z + w / 2],
        [s * (y + h > 1.4 ? 1.315 : 1.331), y + h, z + w / 2],
        [s * (y + h > 1.4 ? 1.315 : 1.331), y + h, z - w / 2],
        color,
      );
    const usable = cab ? length - nose - 0.6 : length - 0.5,
      mid = cab ? -nose / 2 : 0;
    strip(mid, usable, 0.98, 0.05, "#3e58a6");
    const doors = cab ? [mid - 0.9] : length > 6 ? [-1.55, 1.55] : [];
    for (const z of doors) {
      strip(z, 1.42, 0.36, 2.34, "#0f151c");
      for (const e of [-0.35, 0.35]) strip(z + e, 0.56, 0.6, 1.95, "#33414c");
    }
    for (let z = mid - usable / 2; z <= mid + usable / 2; z += 1.45)
      if (!doors.some((d) => Math.abs(d - z) < 0.8))
        strip(z, 0.07, 1.05, 1.68, "#0b0f13");
    if (cab) {
      // Red slash behind the windscreen and the aqua line round the nose.
      quad(
        [s * 1.335, 1.15, half - nose - 0.42],
        [s * 1.335, 1.15, half - nose - 0.06],
        [s * 1.312, 2.72, half - nose - 0.3],
        [s * 1.312, 2.72, half - nose - 0.55],
        "#d8322f",
      );
      const z = half + 0.012;
      quad(
        [0, 1.02, z],
        [s * 0.985, 1.02, z],
        [s * 0.985, 1.16, z - 0.05],
        [0, 1.16, z - 0.05],
        aqua,
      );
      quad(
        [s * 0.86, 0.5, z - 0.05],
        [s * 0.985, 0.5, z - 0.05],
        [s * 0.985, 1.02, z],
        [s * 0.86, 1.02, z],
        aqua,
      );
      quad(
        [s * 0.985, 1.02, z],
        [s * 1.33, 1.02, half - nose],
        [s * 1.335, 1.13, half - nose],
        [s * 0.985, 1.16, z - 0.05],
        aqua,
      );
      quad(
        [s * 0.62, 0.68, z],
        [s * 0.82, 0.68, z],
        [s * 0.82, 0.84, z],
        [s * 0.62, 0.84, z],
        "#f6f3d8",
      );
    }
  }
  // Roof and floor.
  const end = cab ? half - nose : half;
  quad(
    [-0.92, 3.4, -half],
    [0.92, 3.4, -half],
    [0.92, 3.4, end],
    [-0.92, 3.4, end],
    white,
  );
  if (cab)
    quad(
      [-0.92, 3.4, end],
      [0.92, 3.4, end],
      [0.68, 3.4, half - 1.2],
      [-0.68, 3.4, half - 1.2],
      white,
    );
  quad(
    [-1.16, 0.24, -half],
    [1.16, 0.24, -half],
    [1.16, 0.24, end],
    [-1.16, 0.24, end],
    "#0d0f12",
  );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  const parts = [g];
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    color: string,
  ) => {
    const b = new T.BoxGeometry(w, h, l).toNonIndexed().translate(x, y, z);
    b.deleteAttribute("uv");
    const c = new T.Color(color);
    b.setAttribute(
      "color",
      new T.Float32BufferAttribute(
        Array.from({ length: b.getAttribute("position").count }, () => [
          c.r,
          c.g,
          c.b,
        ]).flat(),
        3,
      ),
    );
    parts.push(b);
  };
  // Concertina joint, roof equipment and wheels.
  block(0, 1.72, -half - 0.12, 2.36, 2.9, 0.3, "#15181b");
  if (!cab) block(0, 3.52, 0, 1.5, 0.24, length * 0.6, "#c4c8ca");
  if (cab || length > 6)
    for (const z of [-0.9, 0.9]) block(0, 0.27, z, 1.6, 0.4, 0.62, "#17191b");
  return mergeGeometries(parts)!;
}

export function trams(city: City, scene: T.Scene, sky: T.Texture) {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 60,
    specular: 0x4a5058,
    envMap: sky,
    combine: T.MixOperation,
    reflectivity: 0.09,
  });
  const cache = new Map<string, T.BufferGeometry>();
  const lines = tramway(city.tram);
  const vehicles = (lines.vehicles as Vehicle[]).map((tram, k) => {
    const panel = sign(512, 96, (c) => {
      c.fillStyle = "#0d1013";
      c.fillRect(0, 0, 512, 96);
      c.fillStyle = "#ffc62e";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "bold 64px monospace";
      c.fillText(k ? "T5 EMİNÖNÜ" : "T5 ALİBEYKÖY", 256, 52, 470);
    });
    const meshes = consist.map(({ length, cab, back }) => {
      const key = length + "," + cab;
      if (!cache.has(key)) cache.set(key, section(length, cab));
      const mesh = new T.Mesh(cache.get(key)!, material);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      if (cab) {
        const led = new T.Mesh(new T.PlaneGeometry(1.35, 0.24), panel);
        led.position.set(0, 2.56, length / 2 - 0.57);
        led.rotation.x = -0.39;
        mesh.add(led);
        const lights = new T.Mesh(
          new T.PlaneGeometry(1.5, 0.08),
          new T.MeshBasicMaterial({ color: back ? "#e0332c" : "#fff6d8" }),
        );
        lights.position.set(0, 0.6, length / 2 + 0.02);
        mesh.add(lights);
      }
      scene.add(mesh);
      return mesh;
    });
    return { tram, meshes };
  });
  const z = new T.Vector3(),
    x = new T.Vector3(),
    y = new T.Vector3();
  return {
    reset: lines.reset,
    hit: lines.hit,
    vehicles: lines.vehicles as Vehicle[],
    tick(dt: number, px: number, pz: number) {
      lines.tick(dt, px, pz);
      let near = false;
      for (const { tram, meshes } of vehicles)
        tram.sections.forEach((s, i) => {
          const mesh = meshes[i];
          mesh.visible = tram.on && Math.hypot(s.x - px, s.z - pz) < 210;
          if (!mesh.visible) return;
          near = true;
          const [a, b] = [s.rear, s.front];
          const p = heightAt(city.terrain, a[0], a[1]),
            q = heightAt(city.terrain, b[0], b[1]);
          z.set(b[0] - a[0], q - p, b[1] - a[1]).normalize();
          if (consist[i].back) z.negate();
          x.set(0, 1, 0).cross(z).normalize();
          y.copy(z).cross(x);
          mesh.matrix
            .makeBasis(x, y, z)
            .setPosition(s.x, (p + q) / 2 + 0.06, s.z);
        });
      return near;
    },
  };
}
