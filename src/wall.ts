import type { WallWeather } from "./patina";
import * as T from "three";
import { Batch } from "./batch";
import { heightAt } from "./terrain.mjs";
import { random } from "./math.mjs";
import type { City, P } from "./world";
export type Wall = {
  p: P[];
  height: number;
  highSection?: number;
  gate?: string;
  // A garden wall without the gate section and railing.
  plain?: boolean;
};
type V = [number, number, number];
function limestone() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext("2d")!,
    r = random(154);
  g.fillStyle = "#756352";
  g.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 18; j++) {
    const h = 1024 / 18,
      y = j * h;
    for (let x = -r() * 97; x < 1024;) {
      const w = 45 + r() * 126,
        t = 139 + r() * 62;
      g.fillStyle = "rgb(" + t + "," + (t - 21) + "," + (t - 42) + ")";
      g.beginPath();
      g.roundRect(x, y + 1, w - 2, h - 2, r() * 8 + 1);
      g.fill();
      const shade = g.createLinearGradient(x, y, x, y + h);
      shade.addColorStop(0, "#ffefd47d");
      shade.addColorStop(0.17, "#fff1");
      shade.addColorStop(0.8, "#0000");
      shade.addColorStop(1, "#392c1e88");
      g.fillStyle = shade;
      g.fill();
      x += w;
    }
  }
  for (let i = 0; i < 8500; i++) {
    const x = r() * 1024,
      y = r() * 1024;
    g.fillStyle = r() < 0.5 ? "#55382819" : "#ffefce29";
    g.fillRect(x, y, 1 + r() * 23, r() * 6);
  }
  const img = g.getImageData(0, 0, 1024, 1024);
  for (let i = 0; i < img.data.length; i += 4) {
    const t = r() * 56 - 28;
    for (let k = 0; k < 3; k++) img.data[i + k] += t;
  }
  g.putImageData(img, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.setScalar(0.233);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.042,
    side: T.DoubleSide,
    vertexColors: true,
  });
}
export function boundaryWalls(
  scene: T.Scene,
  city: City,
  leaves: T.Material,
  patina: WallWeather,
) {
  if (!city.walls.length) return;
  const stone = new Batch(),
    vines = new Batch(),
    r = random(city.seed ^ 342);
  const boxes: [T.Matrix4, T.Color][] = [];
  for (const wall of city.walls)
    wall.p.slice(1).forEach(([u, v], i) => {
      const [x, z] = wall.p[i],
        l = Math.hypot(u - x, v - z),
        dx = (u - x) / l,
        dz = (v - z) / l;
      const low = wall.plain || i > 0;
      const h = low ? wall.height : wall.highSection!;
      function pt(s: number, y: number, t = 0): V {
        const X = x + dx * s - dz * t,
          Z = z + dz * s + dx * t;
        return [X, heightAt(city.terrain, X, Z) + y, Z];
      }
      function box(
        s: number,
        y: number,
        t: number,
        w: number,
        H: number,
        d: number,
        tint: string,
        tilt = 0,
      ) {
        const m = new T.Matrix4().makeRotationY(Math.atan2(-dz, dx));
        if (tilt) m.multiply(new T.Matrix4().makeRotationX(tilt));
        boxes.push([
          m.scale(new T.Vector3(w, H, d)).setPosition(...pt(s, y, t)),
          new T.Color(tint),
        ]);
      }
      for (let j = 0; j < l; j += 0.6) {
        const end = Math.min(j + 0.6, l),
          s = (j + end) / 2;
        const a = pt(j, -0.3),
          b = pt(end, -0.3),
          c = pt(end, h),
          d = pt(j, h);
        const tint = new T.Color("#fff4e7");
        stone.tri(a, b, c, tint, j, 0, end, 0, end, h + 0.3);
        stone.tri(a, c, d, tint, j, 0, end, h + 0.3, j, h + 0.3);
        box(s, h - 0.01, -0.14, end - j + 0.01, 0.192, 0.452, "#aa9277");
        box(s, h * 0.5, -0.18, end - j + 0.03, h + 0.1, 0.332, "#96806b");
        if (low && !wall.plain) {
          box(s, h + 0.35, -0.13, 0.027, 0.741, 0.027, "#35473c");
          box(s, h + 0.635, -0.13, end - j + 0.012, 0.03, 0.034, "#35473c");
        }
        if (!low || r() < 0.48)
          for (let k = 0; k < 8; k++) {
            const start = s + r() - 0.5,
              fall = r() * 1.39,
              depth = 0.14 + r() * 0.29;
            vines.quad(
              pt(start - 0.63, h + 0.52, 0.08),
              pt(start + 0.63, h + 0.52, 0.08),
              pt(start + 0.48, h - fall, depth),
              pt(start - 0.48, h - fall, depth),
              new T.Color(["#537b36", "#48612c", "#867c38"][k % 3]),
            );
          }
      }
      if (low) return;
      const iron = "#47312a",
        red = wall.gate!;
      const count = Math.ceil(l / 1.52),
        step = l / count;
      for (let j = 0; j < count; j++) {
        const s = (j + 0.5) * step;
        box(s, 1.48, 0.073, step + 0.012, 2.925, 0.12, red);
        box(s, 2.968, 0.708, step + 0.03, 0.095, 1.49, "#84342a", 0.207);
        box(s, 2.81, 1.389, step + 0.009, 0.444, 0.081, red);
        box(s, 3.046, 1.39, step + 0.016, 0.062, 0.123, "#74302b");
        box(s, 2.58, 1.39, step + 0.016, 0.074, 0.12, "#79322a");
      }
      for (let j = 0; j <= count; j++) {
        box(j * step, 1.49, 0.178, 0.092, 3.02, 0.116, "#672d24");
        box(j * step, 2.81, 1.445, 0.065, 0.507, 0.065, "#642c23", 0.23);
      }
      for (const s of [0.075, l - 0.075]) {
        box(s, 1.475, 0.555, 0.118, 2.948, 0.118, iron);
        box(s, 2.27, 0.907, 0.092, 0.086, 1.27, iron, -0.81);
      }
      for (const s of [0.94, l * 0.5, l - 0.94]) {
        box(s, 4.452, 0.03, 1.36, 2.15, 0.157, "#8b7056");
        box(s, 4.452, 0.124, 1.087, 1.878, 0.04, "#413c30");
        for (let k = -2; k <= 2; k++)
          box(s + k * 0.204, 4.45, 0.238, 0.028, 1.87, 0.034, iron);
        for (let k = -2; k <= 2; k++)
          box(s, 4.45 + k * 0.35, 0.228, 1.16, 0.028, 0.038, iron);
        box(s, 5.546, 0.123, 1.426, 0.117, 0.25, "#bea88a");
      }
    });
  const solid = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    boxes.length,
  );
  boxes.forEach(([m, t], i) => {
    solid.setMatrixAt(i, m);
    solid.setColorAt(i, t);
  });
  for (const mesh of [
    solid,
    stone.mesh(patina(limestone())),
    vines.mesh(leaves),
  ]) {
    mesh.receiveShadow = mesh.castShadow = true;
    scene.add(mesh);
  }
}
