import { drive, inCar } from "./motion.mjs";
import { pose } from "./ground";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { City } from "./world";

const palette = [
  "#dad8cc",
  "#416379",
  "#713939",
  "#e8e3de",
  "#34393f",
  "#f4ac1e",
  "#7c8d98",
];
const tyre = "#191b1d",
  steel = "#aeb4b6",
  windowColor = "#324658";
function car(variant: number) {
  const pieces: T.BufferGeometry[] = [],
    paint = palette[variant],
    van = variant === 3;
  const roof = van ? 1.86 : 1.46;
  function add(geo: T.BufferGeometry, color: string) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute("uv");
    const count = g.getAttribute("position").count,
      rgb = new Float32Array(count * 3),
      tone = new T.Color(color);
    for (let i = 0; i < count; i++) tone.toArray(rgb, i * 3);
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    pieces.push(g);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    color: string,
    r = 0,
  ) {
    const g = r
      ? new RoundedBoxGeometry(w, h, l, 1, r)
      : new T.BoxGeometry(w, h, l);
    add(g.translate(x, y, z), color);
  }
  box(0, 0.61, 0, 1.76, 0.69, 4.3, paint, 0.16);
  box(0, 0.367, 0, 1.79, 0.135, 4.32, tyre, 0.042);
  // Sloped windows above the belt line.
  const back = van ? -1.98 : -1.55,
    top = van ? -1.93 : variant % 2 ? -0.96 : -1.4;
  const profile = [
    [0.86, back],
    [0.86, 1.41],
    [roof, 0.51],
    [roof, top],
  ];
  const shape = new T.Shape(profile.map(([y, z]) => new T.Vector2(z, y)));
  const cabin = new T.ExtrudeGeometry(shape, {
    depth: 1.614,
    bevelEnabled: false,
  });
  cabin.translate(0, 0, -0.807).rotateY(-Math.PI / 2);
  const position = cabin.getAttribute("position");
  for (let i = 0; i < position.count; i++)
    if (position.getY(i) > 1) position.setX(i, position.getX(i) * 0.886);
  cabin.computeVertexNormals();
  add(cabin, windowColor);
  box(0, roof, (top + 0.51) / 2, 1.49, 0.085, 0.6 - top, paint, 0.041);
  for (const s of [-1, 1]) {
    box(s * 0.766, (roof + 0.87) / 2, -0.31, 0.065, roof - 0.86, 0.109, tyre);
    box(s * 0.813, 0.936, -0.055, 0.04, 0.033, 2.54, steel);
    box(s * 0.889, 0.49, 0, 0.027, 0.042, 2.02, tyre);
    box(s * 0.595, 0.752, -2.173, 0.27, 0.048, 0.012, "#ed6440");
    for (const t of [0.24, 0.37, 0.5, 0.63, 0.76]) {
      const z = back + (top - back) * t;
      box(
        0,
        0.86 + t * (roof - 0.86),
        z - 0.009,
        1.416,
        0.009,
        0.013,
        "#454950",
      );
    }

    box(s * 0.886, 0.94, 0.84, 0.194, 0.117, 0.225, paint, 0.046);
    box(s * 0.605, 0.752, -2.138, 0.417, 0.16, 0.061, "#bf1818", 0.02);
    box(s * 0.59, 0.747, 2.132, 0.425, 0.145, 0.056, "#f5f2c5", 0.021);
    for (const z of [-1.36, 1.33]) {
      for (const [radius, x, width, color] of [
        [0.322, 0.767, 0.246, tyre],
        [0.199, 0.896, 0.022, steel],
        [0.124, 0.914, 0.024, "#5b6466"],
      ] as const)
        add(
          new T.CylinderGeometry(radius, radius, width, 16)
            .rotateZ(Math.PI / 2)
            .translate(s * x, 0.371, z),
          color,
        );
    }
    for (const z of [-1.03, 0.01])
      box(s * 0.881, 0.785, z, 0.036, 0.04, 0.16, steel);
  }
  for (const z of [-2.158, 2.158]) {
    box(0, 0.618, z, 0.514, 0.122, 0.017, "#e1e5db");
    box(-0.226, 0.62, z * 1.005, 0.05, 0.119, 0.012, "#31548c");
  }
  if (variant === 5) {
    box(0, roof + 0.119, -0.16, 0.48, 0.16, 0.21, "#ffbe27", 0.035);
    for (const z of [-0.27, -0.05])
      for (let i = 0; i < 5; i++)
        box((i - 2) * 0.065, roof + 0.12, z, 0.036, 0.076, 0.01, tyre);
  }
  return mergeGeometries(pieces);
}
export function parking(
  city: City,
  scene: T.Scene,
  sky: T.Texture,
  shadowMaterial: T.Material,
) {
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 42,
    specular: 0x565963,
    envMap: sky,
    combine: T.MixOperation,
    reflectivity: 0.085,
  });
  const models = palette.map((_, i) => car(i));
  const cars = city.cars.map(({ p, variant, angle }) => {
    const mesh = new T.Mesh(models[variant], mat);
    mesh.applyMatrix4(pose(city.terrain, ...p, angle, 0));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  const lanes = city.drives.map(drive);
  const active = lanes.flatMap((l) => l.cars);
  const brakeMat = new T.MeshBasicMaterial({ color: 0xff3b21 });
  const light = new T.BoxGeometry(0.39, 0.108, 0.024);
  const traffic = active.map((car) => {
    const mesh = new T.Mesh(models[car.style], mat);
    mesh.visible = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    const brakes = new T.Group();
    for (const side of [-1, 1]) {
      const lamp = new T.Mesh(light, brakeMat);
      lamp.position.set(side * 0.605, 0.75, -2.171);
      brakes.add(lamp);
    }
    mesh.add(brakes);
    return { car, mesh, brakes };
  });
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    shadowMaterial,
    Math.max(1, active.length),
  );
  shadows.frustumCulled = false;
  scene.add(shadows);
  return {
    active,
    reset(x: number, z: number) {
      for (const lane of lanes) lane.reset(x, z);
    },
    hit([x, z]: [number, number]) {
      return active.some((car) => inCar(car, x, z));
    },
    tick(dt: number, x: number, z: number, pets: T.Vector3[]) {
      for (const lane of lanes) lane.tick(dt, x, z, pets);
      shadows.count = 0;
      const size = new T.Vector3(3.29, 1, 6.1);
      for (const { mesh, car, brakes } of traffic) {
        mesh.visible = (car.x - x) ** 2 + (car.z - z) ** 2 < 115 ** 2;
        if (!mesh.visible) continue;
        brakes.visible = car.speed < 3;
        const m = pose(city.terrain, car.x, car.z, car.angle, 0);
        m.decompose(mesh.position, mesh.quaternion, mesh.scale);
        m.elements[13] += 0.064;
        shadows.setMatrixAt(shadows.count++, m.scale(size));
      }
      shadows.instanceMatrix.needsUpdate = true;
      return shadows.count > 0;
    },
    showCars(x: number, z: number) {
      for (const m of cars)
        m.visible = Math.hypot(x - m.position.x, z - m.position.z) < 124;
    },
  };
}
