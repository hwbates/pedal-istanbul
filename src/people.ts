import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { walker } from "./motion.mjs";
import { heightAt } from "./terrain.mjs";
import type { City } from "./world";
import { pose } from "./ground";

const coats = [
  "#993f35",
  "#20635e",
  "#254270",
  "#de962f",
  "#c2d5df",
  "#482c48",
  "#b3736a",
  "#354333",
  "#efe1c3",
  "#393742",
  "#657e98",
  "#974952",
];
const trousers = ["#272737", "#364969", "#76604d", "#24292d"];
const skin = ["#cf936e", "#a46343", "#eab78e", "#ca8d68"];
const hair = ["#362824", "#211e20", "#523127", "#88807a", "#753f28"];
export function pedestrians(
  scene: T.Scene,
  city: City,
  shadowMaterial: T.Material,
) {
  const mat = new T.MeshLambertMaterial();
  const batch = (
    geometry: T.BufferGeometry,
    material: T.Material,
    n: number,
  ) => {
    const mesh = new T.InstancedMesh(geometry, material, n);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  };
  const boxes = batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.19), mat, 4096);
  const spheres = batch(new T.SphereGeometry(0.5, 10, 8), mat, 2048);
  const shadows = batch(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    shadowMaterial,
    160,
  );
  // Radius profiles are normalized to the animated segment extents.
  const profile = (points: number[][], count: number) =>
    batch(
      new T.LatheGeometry(
        points.map(([y, r]) => new T.Vector2(r, y)),
        12,
      ),
      mat,
      count,
    );
  const jacket = profile(
    [
      [-0.5, 0],
      [-0.5, 0.39],
      [-0.45, 0.47],
      [-0.29, 0.48],
      [-0.2, 0.453],
      [0.06, 0.492],
      [0.27, 0.51],
      [0.37, 0.49],
      [0.43, 0.42],
      [0.49, 0.24],
      [0.5, 0],
    ],
    160,
  );
  const limb = profile(
    [
      [-0.5, 0],
      [-0.486, 0.3],
      [-0.44, 0.37],
      [-0.37, 0.36],
      [-0.24, 0.41],
      [0.13, 0.48],
      [0.26, 0.5],
      [0.385, 0.47],
      [0.47, 0.32],
      [0.5, 0],
    ],
    1280,
  );
  const all = [boxes, spheres, shadows, jacket, limb];
  const root = new T.Matrix4(),
    local = new T.Matrix4(),
    scale = new T.Vector3(),
    color = new T.Color();
  function part(
    mesh: T.InstancedMesh,
    tint: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    local
      .makeRotationX(tilt)
      .scale(scale.set(w, h, d))
      .setPosition(x, y, z)
      .premultiply(root);
    mesh.setMatrixAt(mesh.count, local);
    mesh.setColorAt(mesh.count++, color.set(tint));
  }
  return (
    time: number,
    X: number,
    Z: number,
    delivery: import("./orders").Delivery,
  ) => {
    for (const m of all) m.count = 0;
    const job = delivery.job;
    const n = job?.recipients.length ?? 0;
    for (let k = 0; k < n + city.walks.length; k++) {
      const receiver = job?.recipients[k];
      const current = receiver && k === delivery.index;
      const served = receiver && k < delivery.index;
      const route = city.walks[k - n];
      let motion: ReturnType<typeof walker>;
      if (receiver) {
        const [x, z] = receiver.p;
        motion = {
          x,
          z,
          angle: Math.atan2(X - x, Z - z),
          stride: 0,
          weight: 0,
        };
      } else {
        const [a, b] = route.p;
        if (
          X < Math.min(a[0], b[0]) - 64 ||
          X > Math.max(a[0], b[0]) + 64 ||
          Z < Math.min(a[1], b[1]) - 64 ||
          Z > Math.max(a[1], b[1]) + 64
        )
          continue;
        motion = walker(route, time);
        if (
          job?.recipients.some(
            ({ p }) => Math.hypot(p[0] - motion.x, p[1] - motion.z) < 0.68,
          )
        )
          continue;
      }
      const { x, z, angle, stride, weight } = motion;
      const dist = (x - X) ** 2 + (z - Z) ** 2;
      if (dist > 64 ** 2 || shadows.count >= 160) continue;
      const i = receiver?.style ?? route.style,
        coat = coats[i],
        pants = trousers[i % 4],
        face = skin[(i * 3) % 4],
        cap = hair[i % 5];
      const size = receiver ? 1 : 0.92 + route.phase * 0.15;
      const wave = Math.sin(stride) * weight;
      const y = heightAt(city.terrain, x, z) + 0.154;
      shadows.setMatrixAt(
        shadows.count++,
        pose(city.terrain, x, z, angle, 0.165).scale(scale.set(0.89, 1, 1.12)),
      );
      root
        .makeRotationY(angle)
        .scale(scale.setScalar(size))
        .setPosition(x, y, z);

      if (current) {
        const y = 2.14 + 0.065 * Math.sin(time * 3);
        part(boxes, "#ffb72e", 0, y, 0, 0.31, 0.26, 0.23);
        part(boxes, "#fff3c9", 0, y, 0, 0.065, 0.27, 0.24);
      }
      if (served && job) {
        part(boxes, job.parcel, 0, 1.17, 0.29, 0.39, 0.29, 0.275);
        part(boxes, "#fff1c9", 0, 1.17, 0.29, 0.062, 0.297, 0.284);
      }
      const bob = 0.026 * (1 - wave * wave) * weight;
      const long = i % 4 === 1;
      part(jacket, coat, 0, 1.16 + bob, 0, 0.41, 0.614, 0.27, 0.045);
      if (long) part(boxes, coat, 0, 0.842 + bob, 0, 0.423, 0.369, 0.294);
      part(spheres, face, 0, 1.61 + bob, 0.03, 0.218, 0.284, 0.249);
      part(spheres, cap, 0, 1.69 + bob, 0.009, 0.239, 0.194, 0.263);
      part(boxes, face, 0, 1.46 + bob, 0, 0.137, 0.17, 0.139);
      if (i % 3 === 1)
        part(spheres, cap, 0, 1.55 + bob, -0.056, 0.27, 0.365, 0.18);
      if (i % 3 === 0)
        part(boxes, "#75402c", 0, 1.2 + bob, -0.164, 0.312, 0.402, 0.157);
      if (i % 4 === 2)
        part(boxes, pants, 0, 1.695 + bob, 0.112, 0.265, 0.032, 0.198);
      if (dist < 23 ** 2) {
        part(boxes, "#824d40", 0, 1.553 + bob, 0.139, 0.053, 0.008, 0.011);
        if (i % 4 === 0)
          part(spheres, cap, 0, 1.542 + bob, 0.065, 0.202, 0.123, 0.183);
        if (i % 3 === 1) {
          part(boxes, "#e6bc78", 0, 1.431 + bob, 0.037, 0.31, 0.085, 0.247);
          part(
            boxes,
            "#e6bc78",
            -0.083,
            1.309 + bob,
            0.147,
            0.092,
            0.261,
            0.045,
          );
        } else {
          part(boxes, "#ede2d3", 0, 1.175 + bob, 0.127, 0.012, 0.495, 0.013);
          part(boxes, coat, -0.09, 1.284 + bob, 0.127, 0.105, 0.084, 0.019);
        }
        part(spheres, face, 0, 1.593 + bob, 0.149, 0.043, 0.06, 0.04);
        part(boxes, coat, 0, 1.431 + bob, 0, 0.25, 0.073, 0.215);
        for (const side of [-1, 1]) {
          part(
            spheres,
            face,
            side * 0.112,
            1.599 + bob,
            0.02,
            0.045,
            0.078,
            0.048,
          );
          part(
            boxes,
            cap,
            side * 0.047,
            1.658 + bob,
            0.138,
            0.049,
            0.009,
            0.013,
          );
          part(
            spheres,
            "#352726",
            side * 0.047,
            1.635 + bob,
            0.141,
            0.022,
            0.018,
            0.014,
          );
          if (i % 3 === 0)
            part(
              boxes,
              "#613d33",
              side * 0.139,
              1.32 + bob,
              0.119,
              0.037,
              0.249,
              0.032,
            );
        }
      }
      for (const side of [-1, 1]) {
        const swing = side * wave * 0.374,
          flex = Math.max(0, -side * Math.cos(stride)) * 0.53 * weight;
        const kneeZ = -0.4 * Math.sin(swing - flex * 0.4),
          kneeY = 0.88 + bob - 0.4 * Math.cos(swing - flex * 0.4);
        const footZ = kneeZ - 0.4 * Math.sin(swing + flex * 0.6);
        const footY =
          0.061 +
          flex * 0.15 +
          (heightAt(
            city.terrain,
            x + Math.sin(angle) * footZ,
            z + Math.cos(angle) * footZ,
          ) -
            y +
            0.154) /
            size;
        part(
          limb,
          pants,
          side * 0.098,
          (0.88 + bob + kneeY) / 2,
          kneeZ / 2,
          0.158,
          0.486,
          0.177,
          swing - flex * 0.4,
        );
        part(
          limb,
          pants,
          side * 0.098,
          (kneeY + footY) / 2,
          (kneeZ + footZ) / 2,
          0.131,
          Math.hypot(kneeY - footY, kneeZ - footZ) + 0.077,
          0.143,
          Math.atan2(kneeZ - footZ, kneeY - footY),
        );
        part(
          boxes,
          i % 2 ? "#e1d8c6" : "#25232a",
          side * 0.098,
          footY,
          footZ + 0.047,
          0.127,
          0.105,
          0.256,
        );
        part(
          boxes,
          "#6d6760",
          side * 0.098,
          footY - 0.044,
          footZ + 0.047,
          0.13,
          0.033,
          0.258,
        );
        if (served) {
          part(limb, coat, side * 0.218, 1.23, 0.06, 0.12, 0.36, 0.14, -0.45);
          part(
            limb,
            coat,
            side * 0.203,
            1.075,
            0.208,
            0.107,
            0.31,
            0.12,
            -1.55,
          );
          part(spheres, face, side * 0.166, 1.08, 0.361, 0.106, 0.118, 0.122);
          continue;
        }
        if (current && side === 1) {
          const tilt = 0.38 * Math.sin(time * 5);
          part(limb, coat, 0.222, 1.36, 0.136, 0.136, 0.35, 0.14, -1.57);
          part(
            limb,
            coat,
            0.222,
            1.49,
            0.28 + 0.135 * Math.sin(tilt),
            0.116,
            0.329,
            0.117,
            tilt,
          );
          part(
            spheres,
            face,
            0.222,
            1.36 + 0.31 * Math.cos(tilt),
            0.28 + 0.31 * Math.sin(tilt),
            0.113,
            0.17,
            0.103,
          );
          continue;
        }
        const arm = -swing * 0.83 - 0.09;
        const elbow = 0.292 * Math.cos(arm),
          tip = -0.292 * Math.sin(arm);
        part(
          limb,
          coat,
          side * 0.211,
          1.37 + bob - elbow / 2,
          tip / 2,
          0.127,
          0.378,
          0.149,
          arm,
        );
        const hand = tip - 0.235 * Math.sin(arm - 0.29);
        part(
          limb,
          coat,
          side * 0.213,
          1.37 + bob - elbow - 0.106,
          (tip + hand) / 2,
          0.113,
          0.296,
          0.119,
          arm - 0.29,
        );
        part(
          spheres,
          face,
          side * 0.213,
          1.37 + bob - elbow - 0.246,
          hand,
          0.096,
          0.142,
          0.107,
        );
        if (!receiver && side === 1 && i % 3 === 2) {
          part(boxes, "#a17a51", 0.293, 0.731 + bob, hand, 0.03, 0.211, 0.133);
          part(boxes, "#d6ac76", 0.301, 0.534 + bob, hand, 0.151, 0.297, 0.306);
        }
      }
    }
    for (const m of all) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    return shadows.count > 0;
  };
}
