import * as T from "three";
import { random } from "./math.mjs";
import { pose } from "./ground";
import type { City } from "./world";

// Small clusters gather against the curb, with occasional wind-blown outliers.
// Only refresh the nearby instances after crossing a cell boundary.
export function verge(scene: T.Scene, city: City) {
  const leaf = new T.BufferGeometry();
  const rim = [
    [0, -0.062],
    [0.015, -0.025],
    [0.034, -0.016],
    [0.023, 0.001],
    [0.042, 0.014],
    [0.022, 0.016],
    [0.015, 0.038],
    [0, 0.045],
    [-0.022, 0.035],
    [-0.035, 0.009],
    [-0.021, 0.001],
    [-0.034, -0.015],
    [-0.013, -0.024],
  ];
  const pos: number[] = [],
    color: number[] = [];
  rim.forEach(([x, z], i) => {
    const [u, v] = rim[(i + 1) % rim.length];
    pos.push(0, 0.008, 0, u, 0.002, v, x, 0.002, z);
    color.push(1, 1, 0.9, 0.68, 0.59, 0.48, 0.72, 0.62, 0.5);
  });
  leaf.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  leaf.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  leaf.computeVertexNormals();
  const mesh = new T.InstancedMesh(
    leaf,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    5200,
  );
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const clusters: {
    x: number;
    z: number;
    angle: number;
    seed: number;
    y: number;
    side: number;
  }[] = [];
  for (const road of city.roads) {
    if (road.width < 2.6) continue;
    const r = random(road.id + city.seed);
    const y =
      road.surface === "asphalt"
        ? 0.057
        : road.finish === "granite"
          ? 0.054
          : 0.048;
    road.p.slice(1).forEach(([u, v], i) => {
      const [a, b] = road.p[i],
        angle = Math.atan2(v - b, u - a),
        len = Math.hypot(u - a, v - b);
      for (const side of [-1, 1])
        for (let d = 0.35 + r() * 2; d < len; d += 1.4 + r() * 4.7) {
          const x =
            a + Math.cos(angle) * d - (Math.sin(angle) * side * road.width) / 2;
          const z =
            b + Math.sin(angle) * d + (Math.cos(angle) * side * road.width) / 2;
          clusters.push({
            x,
            z,
            y,
            angle,
            side,
            seed: Math.floor(r() * 2 ** 31),
          });
        }
    });
  }
  const palette = [
    "#9b612d",
    "#c89a39",
    "#876035",
    "#ab7445",
    "#998241",
    "#704633",
    "#d0ac5f",
    "#e9b53c",
    "#c7782c",
    "#e6c458",
  ].map((c) => new T.Color(c));
  const scale = new T.Vector3();
  let lastX = Infinity,
    lastZ = Infinity;
  return (X: number, Z: number) => {
    if (Math.hypot(lastX - X, lastZ - Z) < 7) return;
    lastX = X;
    lastZ = Z;
    mesh.count = 0;
    const litter = city.vegetation.litter;
    for (const t of city.trees) {
      const [x, z] = t.p;
      if (t.kind === "servi" || Math.hypot(x - X, z - Z) > 34) continue;
      const { ground, radius } = t.bed;
      const r = random(Math.imul(city.seed ^ t.id, 0x632be59b));
      for (
        let i = 0;
        i < Math.round(litter * (t.kind === "çınar" ? 44 : 23)) &&
        mesh.count < mesh.instanceMatrix.count;
        i++
      ) {
        const a = r() * Math.PI * 2,
          d =
            radius * (0.41 + 0.45 * r()) +
            (ground < 0.1 && i % 3 === 0 ? r() * 1.25 : 0);
        const s = 0.62 + r() * 0.94;
        const offset =
          ground + (d < radius ? 0.046 - (0.027 * d) / radius : 0.006);
        mesh.setMatrixAt(
          mesh.count,
          pose(
            city.terrain,
            x + d * Math.cos(a),
            z + d * Math.sin(a),
            r() * 6.28,
            offset,
          ).scale(scale.set(s, s, s)),
        );
        mesh.setColorAt(
          mesh.count++,
          palette[Math.floor(r() * palette.length)],
        );
      }
    }
    for (const c of clusters) {
      if ((c.x - X) ** 2 + (c.z - Z) ** 2 > 36 ** 2) continue;
      const r = random(c.seed);
      const nearTree = city.trees.some(
        (t) =>
          t.kind !== "servi" && (c.x - t.p[0]) ** 2 + (c.z - t.p[1]) ** 2 < 36,
      );
      const count = Math.round(
        litter * (nearTree ? 3.4 : 0.78) * (3 + 17 * r() ** 2),
      );
      for (
        let j = 0;
        j < count && mesh.count < mesh.instanceMatrix.count;
        j++
      ) {
        const along = (r() - 0.5) * 3.75,
          inset = (0.048 + r() ** 3 * (j % 7 === 0 ? 1.9 : 0.38)) * c.side;
        const x = c.x + along * Math.cos(c.angle) + inset * Math.sin(c.angle);
        const z = c.z + along * Math.sin(c.angle) - inset * Math.cos(c.angle);
        const size = 0.66 + 0.98 * r();
        mesh.setMatrixAt(
          mesh.count,
          pose(city.terrain, x, z, r() * Math.PI * 2, c.y).scale(
            scale.set(size * 0.89, size, size),
          ),
        );
        mesh.setColorAt(
          mesh.count++,
          palette[Math.floor(r() * palette.length)],
        );
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
}

export function gutter() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!,
    r = random(1824);
  const shade = g.createLinearGradient(0, 128, 0, 0);
  shade.addColorStop(0, "#1b1715dc");
  shade.addColorStop(0.12, "#32282476");
  shade.addColorStop(0.5, "#372e281d");
  shade.addColorStop(1, "#30281e00");
  g.fillStyle = shade;
  g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 2800; i++) {
    g.fillStyle = r() < 0.25 ? "#c1ae974a" : "#211b1881";
    const y = 128 - 126 * r() ** 3;
    g.fillRect(r() * 512, y, 1 + r() * 3, 1 + r() * 1.6);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  map.wrapS = T.RepeatWrapping;
  return new T.MeshBasicMaterial({
    map,
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    depthWrite: false,
  });
}
