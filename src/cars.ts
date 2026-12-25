import { blocks, drive } from "./motion.mjs";
import { pose } from "./ground";
import * as T from "three";
import { fleet, kinds, type Kind } from "./fleet";
import { lite } from "./quality";
import type { City } from "./world";

// Most cars in the city are white, grey or black.
const paints = [
  "#e9e9e6",
  "#e9e9e6",
  "#f1f0ea",
  "#a9adb0",
  "#74797d",
  "#3a3e42",
  "#17191b",
  "#1f3f66",
  "#7d1a1c",
  "#5c6a72",
  "#9a8c78",
];
const NEAR = lite ? 14 : 34,
  FAR = 124,
  MOVING = 115;

/** Which car stands for a numbered one from the map, and what it wears. */
function dressed(variant: number, place: number) {
  const pick = Math.abs(Math.round(place * 7.3)) % 997;
  const kind: Kind =
    variant === 5
      ? "taxi"
      : variant === 3
        ? "van"
        : variant === 6
          ? pick % 3
            ? "hatch"
            : "tall"
          : variant === 1
            ? "hatch"
            : variant === 2
              ? "tall"
              : "sedan";
  // The taxi brings its own yellow.
  const paint = paints[pick % (kind === "van" ? 6 : paints.length)];
  return { kind, paint: new T.Color(paint), plate: pick % 7 };
}
type Dressed = ReturnType<typeof dressed>;

export async function parking(
  city: City,
  scene: T.Scene,
  sky: T.Texture,
  shadowMaterial: T.Material,
) {
  const models = await fleet(sky);
  const parked = city.cars.map(({ p, variant, angle }) => ({
    p,
    look: dressed(variant, p[0] + p[1]),
    matrix: pose(city.terrain, ...p, angle, 0),
  }));
  const lanes = city.drives.map(drive);
  const active = lanes.flatMap((l) => l.cars);
  const traffic = active.map((car, i) => ({
    car,
    look: dressed(car.style, i * 31 + car.phase),
  }));

  function batch(kind: Kind, near: boolean, room: number, still: boolean) {
    const { mat, near: fine, far } = models[kind];
    const geo = new T.BufferGeometry();
    const source = near ? fine : far;
    for (const [name, a] of Object.entries(source.attributes))
      geo.setAttribute(name, a);
    geo.setIndex(source.index);
    const dress = new T.InstancedBufferAttribute(new Float32Array(room * 4), 4),
      motion = new T.InstancedBufferAttribute(new Float32Array(room * 2), 2);
    geo.setAttribute("dress", dress);
    geo.setAttribute("motion", motion);
    const mesh = new T.InstancedMesh(geo, mat, room);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = still;
    scene.add(mesh);
    return {
      clear: () => void (mesh.count = 0),
      add(m: T.Matrix4, { paint, plate }: Dressed, roll: number, stop: number) {
        if (mesh.count >= room) return;
        const i = mesh.count++;
        mesh.setMatrixAt(i, m);
        dress.setXYZW(i, paint.r, paint.g, paint.b, plate);
        motion.setXY(i, roll, stop);
      },
      send() {
        for (const a of [mesh.instanceMatrix, dress, motion])
          a.needsUpdate = true;
        mesh.visible = mesh.count > 0;
      },
    };
  }
  const row = (list: { look: Dressed }[], still: boolean) =>
    Object.fromEntries(
      kinds.map((kind) => {
        const room = Math.max(
          1,
          list.filter(({ look }) => look.kind === kind).length,
        );
        return [
          kind,
          [batch(kind, false, room, still), batch(kind, true, room, still)],
        ];
      }),
    ) as Record<Kind, ReturnType<typeof batch>[]>;
  const standing = row(parked, true),
    moving = row(traffic, false);
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    shadowMaterial,
    Math.max(1, active.length),
  );
  shadows.frustumCulled = false;
  scene.add(shadows);
  let shownX = Infinity,
    shownZ = Infinity;
  return {
    active,
    reset(x: number, z: number) {
      for (const lane of lanes) lane.reset(x, z);
    },
    hit(from: [number, number], to: [number, number], heading: number) {
      return active.some((car) => blocks(car, from, to, heading));
    },
    tick(dt: number, x: number, z: number, pets: T.Vector3[]) {
      for (const lane of lanes) lane.tick(dt, x, z, pets);
      shadows.count = 0;
      const size = new T.Vector3(3.29, 1, 6.1);
      for (const pair of Object.values(moving)) for (const b of pair) b.clear();
      for (const { car, look } of traffic) {
        const away = Math.hypot(car.x - x, car.z - z);
        if (away > MOVING) continue;
        const m = pose(city.terrain, car.x, car.z, car.angle, 0);
        moving[look.kind][away < NEAR ? 1 : 0].add(
          m,
          look,
          (car.d / 0.32) % (Math.PI * 2),
          car.speed < 3 ? 1 : 0,
        );
        m.elements[13] += 0.064;
        shadows.setMatrixAt(shadows.count++, m.scale(size));
      }
      for (const pair of Object.values(moving)) for (const b of pair) b.send();
      shadows.instanceMatrix.needsUpdate = true;
      return shadows.count > 0;
    },
    showCars(x: number, z: number) {
      if (Math.hypot(x - shownX, z - shownZ) < 1.5) return;
      shownX = x;
      shownZ = z;
      for (const pair of Object.values(standing))
        for (const b of pair) b.clear();
      for (const { p, look, matrix } of parked) {
        const away = Math.hypot(x - p[0], z - p[1]);
        if (away < FAR)
          standing[look.kind][away < NEAR ? 1 : 0].add(matrix, look, 0, 0);
      }
      for (const pair of Object.values(standing))
        for (const b of pair) b.send();
    },
  };
}
