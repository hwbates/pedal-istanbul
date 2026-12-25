import * as T from "three";
import {
  BUCKET,
  RELEASE,
  ROD,
  TIME,
  along,
  angler,
  floatAt,
  flown,
  haul,
  lineEnd,
  newDay,
  wait,
} from "./angler.mjs";
import { Batch } from "./batch";
import type { Clip } from "./crowd";
import { coats, kitty } from "./kitty";
import { random } from "./math.mjs";
import type { City } from "./world";

type V = [number, number, number];
const col = (s: string) => new T.Color(s);
const STYLE = 6; // male_adult_05: a beard and a waistcoat with many pockets
const LENGTH = 0.17;

/** A horse mackerel: green back, silver flank, yellow forked tail. */
function mackerel() {
  const batch = new Batch();
  const back = col("#3f6f6c"),
    flank = col("#c9d6d8"),
    belly = col("#f2f4ef"),
    fin = col("#c2b06a"),
    dark = col("#15191b");
  // Along the fish, from nose to tail: place, half height, half width.
  const rings = [
    [0, 0.002, 0.002],
    [0.06, 0.012, 0.008],
    [0.17, 0.021, 0.0135],
    [0.34, 0.025, 0.015],
    [0.55, 0.021, 0.012],
    [0.75, 0.011, 0.007],
    [0.88, 0.005, 0.0035],
  ];
  const N = 10;
  const point = (i: number, j: number): V => {
    const [k, h, w] = rings[i],
      a = (j / N) * Math.PI * 2;
    return [Math.sin(a) * w, Math.cos(a) * h, (0.5 - k) * LENGTH];
  };
  for (let i = 1; i < rings.length; i++)
    for (let j = 0; j < N; j++) {
      const up = Math.cos(((j + 0.5) / N) * Math.PI * 2);
      batch.quad(
        point(i - 1, j),
        point(i, j),
        point(i, j + 1),
        point(i - 1, j + 1),
        up > 0.45 ? back : up > -0.35 ? flank : belly,
      );
    }
  const z = (k: number) => (0.5 - k) * LENGTH;
  for (const s of [-1, 1]) {
    batch.tri(
      [0, 0.003, z(0.86)],
      [0, 0.029 * s, z(1.04)],
      [0, 0.004 * s, z(0.95)],
      fin,
    );
    batch.quad(
      [0.0118 * s, 0.006, z(0.075)],
      [0.0122 * s, 0.0025, z(0.09)],
      [0.0122 * s, 0.006, z(0.105)],
      [0.0118 * s, 0.0095, z(0.09)],
      dark,
    );
  }
  batch.tri([0, 0.023, z(0.3)], [0, 0.036, z(0.38)], [0, 0.021, z(0.46)], fin);
  batch.tri([0, 0.021, z(0.5)], [0, 0.026, z(0.54)], [0, 0.008, z(0.8)], fin);
  batch.tri([0, -0.02, z(0.55)], [0, -0.026, z(0.6)], [0, -0.008, z(0.8)], fin);
  const m = batch.mesh(new T.Material());
  return m.geometry;
}

/** What stands around him, in his own frame. */
function belongings(fish: T.BufferGeometry) {
  const batch = new Batch(),
    r = random(1977);
  const box = (
    [X, x]: number[],
    [Y, y]: number[],
    [Z, z]: number[],
    color: string,
  ) => {
    const k = col(color),
      p = (a: number, b: number, c: number): V => [
        a ? x : X,
        b ? y : Y,
        c ? z : Z,
      ];
    const f = (a: V, b: V, c: V, d: V) => batch.quad(a, b, c, d, k);
    f(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1));
    f(p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0));
    f(p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1));
    f(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0));
    f(p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0));
  };
  const rod = (a: V, b: V, w: number, color: string) => {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      way = B.clone().sub(A).normalize(),
      u = new T.Vector3(0.2, 0.4, 1).cross(way).normalize(),
      v = way.clone().cross(u);
    const q = (o: T.Vector3, j: number): V => {
      const t = (j / 6) * Math.PI * 2;
      return o
        .clone()
        .addScaledVector(u, Math.cos(t) * w)
        .addScaledVector(v, Math.sin(t) * w)
        .toArray();
    };
    for (let j = 0; j < 6; j++)
      batch.quad(q(A, j), q(A, j + 1), q(B, j + 1), q(B, j), col(color));
  };
  const drum = (
    [x, y, z]: V,
    rings: [number, number][],
    color: string,
    n = 20,
  ) => {
    const q = (i: number, j: number): V => {
      const t = (j / n) * Math.PI * 2;
      return [
        x + Math.cos(t) * rings[i][0],
        y + rings[i][1],
        z - Math.sin(t) * rings[i][0],
      ];
    };
    for (let i = 1; i < rings.length; i++)
      for (let j = 0; j < n; j++)
        batch.quad(
          q(i - 1, j),
          q(i - 1, j + 1),
          q(i, j + 1),
          q(i, j),
          col(color),
        );
  };
  // A folding stool with a canvas seat.
  for (const s of [-1, 1]) {
    rod([0.19 * s, 0, -0.19], [0.19 * s, 0.4, 0.11], 0.011, "#8b9093");
    rod([0.19 * s, 0, 0.13], [0.19 * s, 0.4, -0.19], 0.011, "#8b9093");
  }
  rod([-0.19, 0.4, 0.11], [0.19, 0.4, 0.11], 0.011, "#8b9093");
  rod([-0.19, 0.4, -0.19], [0.19, 0.4, -0.19], 0.011, "#8b9093");
  box([-0.19, 0.19], [0.385, 0.405], [-0.19, 0.11], "#2f4f7a");
  // The bucket, water, and what he has caught so far.
  const { x, z, r: R, h } = BUCKET;
  drum(
    [x, 0, z],
    [
      [R * 0.76, 0],
      [R * 0.97, h * 0.96],
      [R * 1.04, h * 0.96],
      [R * 1.04, h],
      [R * 0.95, h],
      [R * 0.86, h * 0.6],
    ],
    "#2f7fc0",
  );
  drum(
    [x, h * 0.72, z],
    [
      [R * 0.9, 0],
      [0, 0],
    ],
    "#54717a",
  );
  for (let k = 0; k < 9; k++) {
    const t = Math.PI + (k * Math.PI) / 9,
      e = t + Math.PI / 9,
      at = (a: number): V => [
        x + Math.cos(a) * R * 1.05,
        h * 0.94 + Math.sin(a) * 0.12,
        z + 0.02 - Math.sin(a) * 0.09,
      ];
    rod(at(t), at(e), 0.004, "#c4c8ca");
  }
  const place = new T.Matrix4(),
    turn = new T.Quaternion(),
    p = new T.Vector3(),
    xyz = fish.attributes.position,
    rgb = fish.attributes.color;
  for (let k = 0; k < 6; k++) {
    turn.setFromEuler(
      new T.Euler(r() * 0.7 - 0.35, r() * 6.3, Math.PI / 2 + r() * 0.5),
    );
    place.compose(
      new T.Vector3(
        x + (r() - 0.5) * 0.12,
        h * 0.73 + k * 0.006,
        z + (r() - 0.5) * 0.12,
      ),
      turn,
      new T.Vector3(1, 1, 1),
    );
    for (let i = 0; i < xyz.count; i++) {
      batch.xyz.push(
        ...p.fromBufferAttribute(xyz, i).applyMatrix4(place).toArray(),
      );
      batch.rgb.push(rgb.getX(i), rgb.getY(i), rgb.getZ(i));
      batch.uv.push(0, 0);
    }
  }
  // Tackle box, a glass of tea on it, a flask, a cloth.
  box([0.4, 0.8], [0, 0.19], [-0.19, 0.09], "#8a3b2e");
  box([0.385, 0.815], [0.19, 0.24], [-0.2, 0.1], "#a94d3b");
  box([0.55, 0.65], [0.24, 0.258], [-0.06, -0.04], "#d8d3c6");
  box([0.57, 0.63], [0.1, 0.16], [0.09, 0.102], "#d8c27a");
  drum(
    [0.71, 0.24, 0.02],
    [
      [0.036, 0],
      [0.04, 0.006],
      [0.02, 0.009],
      [0.02, 0.012],
      [0.017, 0.035],
      [0.0225, 0.075],
      [0, 0.066],
    ],
    "#9c3a14",
    12,
  );
  drum(
    [0.95, 0, -0.1],
    [
      [0.052, 0],
      [0.054, 0.21],
      [0.036, 0.235],
      [0.036, 0.3],
      [0, 0.302],
    ],
    "#456b4d",
  );
  const mesh = batch.mesh(
    new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      shadowSide: T.BackSide,
    }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

const JOINTS = 9;
/** What one hears of him. */
export type Tackle = (kind: "plop" | "splash" | "slap" | "munch") => void;

/** The angler, his rod, his fish and the cat that he already knows. */
export function quayside(scene: T.Scene, city: City) {
  const place = angler(city);
  if (!place) return;
  const body = new T.Matrix4()
    .makeRotationY(place.yaw)
    .setPosition(place.x, place.y, place.z);
  const actor = {
    place: body,
    style: STYLE,
    clip: "fish" as Clip,
    turn: 0,
    x: place.x,
    z: place.z,
  };
  const day = newDay(),
    rest = floatAt(place.y);
  let kit:
    | {
        root: T.Group;
        rod: T.InstancedMesh;
        line: T.Line;
        bob: T.Mesh;
        fish: T.Mesh;
      }
    | undefined;
  let friend: ReturnType<typeof kitty> | undefined;
  const den = new T.Group();
  den.position.set(place.friend.x, place.y - 0.16, place.friend.z);
  den.rotation.y = place.friend.yaw;
  let heard = 0,
    clock = 0;

  function build() {
    const root = new T.Group();
    root.matrixAutoUpdate = false;
    root.matrix.copy(body);
    const shape = mackerel();
    root.add(belongings(shape));
    const rod = new T.InstancedMesh(
      new T.CylinderGeometry(0.8, 1, 1, 7),
      new T.MeshLambertMaterial(),
      JOINTS + 2,
    );
    rod.castShadow = true;
    rod.frustumCulled = false;
    for (let i = 0; i < JOINTS + 2; i++)
      rod.setColorAt(
        i,
        col(i < 1 ? "#3a2f28" : i > JOINTS - 1 ? "#33383c" : "#7a2f22"),
      );
    root.add(rod);
    const line = new T.Line(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(13 * 3), 3),
      ),
      new T.LineBasicMaterial({
        color: "#eef3f4",
        transparent: true,
        opacity: 0.55,
      }),
    );
    line.frustumCulled = false;
    root.add(line);
    const bob = new T.Mesh(
      new T.SphereGeometry(0.035, 12, 8).scale(1, 1.5, 1),
      new T.MeshLambertMaterial({ color: "#e2452c" }),
    );
    root.add(bob);
    const fish = new T.Mesh(
      shape,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.32,
        metalness: 0.15,
        side: T.DoubleSide,
      }),
    );
    fish.castShadow = true;
    fish.rotation.order = "YXZ";
    scene.add(fish);
    scene.add(root);
    return { root, rod, line, bob, fish };
  }

  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    size = new T.Vector3();
  function draw(k: NonNullable<typeof kit>, cat?: { x: number; z: number }) {
    const landing = day.stage === "haul",
      u = landing ? day.time / TIME.haul : 0,
      tug =
        day.stage === "bite"
          ? Math.min(1, day.time * 3) *
            (0.55 + 0.45 * Math.sin(day.time * 17) * Math.sin(day.time * 5))
          : 0,
      { angle } = haul(u);
    const heavy = landing && u < RELEASE;
    const bend =
      0.1 +
      0.42 * tug +
      (heavy ? 0.45 * Math.sin(Math.PI * Math.min(1, u / 0.42)) : 0);
    const joint = (i: number) =>
      along(angle, (ROD.length * i) / JOINTS, bend * (i / JOINTS));
    const stick = (i: number, from: number[], to: number[], w: number) => {
      a.fromArray(from);
      b.fromArray(to).sub(a);
      const l = b.length();
      q.setFromUnitVectors(up, b.normalize());
      m.compose(a.addScaledVector(b, l / 2), q, size.set(w, l, w));
      k.rod.setMatrixAt(i, m);
    };
    for (let i = 0; i < JOINTS; i++)
      stick(i, joint(i), joint(i + 1), 0.013 * (1 - (i / JOINTS) * 0.78));
    // The reel hangs below the grip.
    const reel = along(angle, 0.29);
    stick(
      JOINTS,
      [reel[0] - 0.035, reel[1] - 0.055, reel[2]],
      [reel[0] + 0.035, reel[1] - 0.055, reel[2]],
      0.034,
    );
    stick(JOINTS + 1, reel, [reel[0], reel[1] - 0.05, reel[2]], 0.007);
    k.rod.instanceMatrix.needsUpdate = true;

    const tip = joint(JOINTS),
      end = landing ? lineEnd(u, rest) : [...rest];
    if (!landing || u > 0.98) {
      end[1] += Math.sin(clock * 1.7) * 0.018 - 0.14 * tug;
      end[0] += Math.sin(clock * 0.6) * 0.05;
    }
    const slack = heavy ? 0.02 : landing ? 0.3 : 0.16 * (1 - tug),
      points = k.line.geometry.attributes.position;
    for (let i = 0; i <= 12; i++) {
      const v = i / 12;
      points.setXYZ(
        i,
        tip[0] + (end[0] - tip[0]) * v,
        tip[1] + (end[1] - tip[1]) * v - 4 * slack * v * (1 - v),
        tip[2] + (end[2] - tip[2]) * v,
      );
    }
    points.needsUpdate = true;
    k.bob.position.set(end[0], end[1] + (heavy ? 0.13 : 0.02), end[2]);

    // The fish: on the line, through the air, on the stones, in the cat.
    const { fish } = k,
      since = flown(day);
    fish.visible = heavy ? u > 0.06 : !!day.spot;
    fish.scale.setScalar(1);
    if (heavy && !day.spot) {
      fish.position.set(end[0], end[1] - 0.06, end[2]).applyMatrix4(body);
      fish.rotation.set(
        -Math.PI / 2 + Math.sin(clock * 23) * 0.35,
        place!.yaw + Math.sin(clock * 9) * 0.6,
        Math.sin(clock * 19) * 0.3,
      );
    } else if (day.spot && since !== undefined) {
      const { spot } = day,
        t = Math.min(1, since / TIME.fly);
      a.fromArray(haul(RELEASE).hand).applyMatrix4(body);
      b.set(spot.x, spot.y + 0.016, spot.z);
      fish.position.lerpVectors(a, b, t);
      fish.position.y += 0.55 * 4 * t * (1 - t);
      const lying = day.stage === "haul" ? 0 : day.time;
      const flap =
        t === 1 && day.stage !== "eat"
          ? Math.max(0, Math.sin(clock * 21)) *
            Math.max(0, Math.sin(clock * 2.3)) *
            Math.max(0, 1 - lying / 7)
          : 0;
      fish.position.y += flap * 0.035;
      fish.rotation.set(
        (1 - t) * 9 + flap * 0.35,
        Math.PI - spot.angle + flap * 0.3,
        Math.PI / 2,
      );
      // It gets shorter from the head while it is eaten.
      if (day.eaten > 0) {
        const left = 1 - 0.8 * day.eaten;
        fish.scale.set(1, 1, left);
        if (cat)
          fish.position.x += Math.sin(clock * 15) * 0.004 * Number(left < 1);
      }
    }
  }

  return {
    ...place,
    actor,
    day,
    /** `cat` is undefined for whoever rides by. True while there is something to see. */
    tick(
      dt: number,
      x: number,
      z: number,
      cat: Parameters<typeof wait>[3],
      ground: (x: number, z: number, y?: number) => number,
      hear: Tackle,
    ) {
      const far = Math.hypot(place.x - x, place.z - z);
      if (far > 75) {
        if (kit) kit.root.visible = kit.fish.visible = false;
        return false;
      }
      kit ??= build();
      kit.root.visible = true;
      clock += dt;
      const before = { stage: day.stage, time: day.time, eaten: day.eaten };
      wait(day, dt, place, cat, ground);
      const landing = day.stage === "haul";
      actor.clip = landing ? "land" : "fish";
      actor.turn = landing
        ? Math.min(0.999, day.time / TIME.haul)
        : day.stage === "bite"
          ? 0
          : day.stage === "wait"
            ? (day.time / TIME.fish) % 1
            : (day.time / TIME.fish) % 1;
      if (far < 25) {
        const passed = (s: number) =>
          landing && before.time < s * TIME.haul && day.time >= s * TIME.haul;
        if (day.stage === "bite" && before.stage === "wait") hear("plop");
        if (passed(0.06)) hear("splash");
        if (passed(RELEASE + TIME.fly / TIME.haul)) hear("slap");
        if (passed(0.97)) hear("plop");
        if (day.stage === "eat" && (heard -= dt) < 0) {
          heard = 0.24 + Math.random() * 0.16;
          hear("munch");
        }
      }
      draw(kit, cat);
      if (far > 34) {
        if (friend) {
          friend.dispose();
          friend = undefined;
          scene.remove(den);
        }
      } else {
        if (!friend) {
          scene.add(den);
          friend = kitty(den, coats[2]);
          friend.settle();
        }
        friend.detail(far < 5 ? 0 : far < 12 ? 1 : 2);
        friend.animate(dt, { speed: 0, turn: 0, air: false, rise: 0 });
      }
      return true;
    },
  };
}
