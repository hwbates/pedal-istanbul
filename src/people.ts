import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { night } from "./hour";
import { crowd, type Clip } from "./crowd";
import { sidestep, walker } from "./motion.mjs";
import { pose } from "./ground";
import { lite } from "./quality";
import { heightAt } from "./terrain.mjs";
import { TOP, guests, sip } from "./tea.mjs";
import { DESK, SELLER, nook } from "./nook.mjs";
import type { City } from "./world";

/** A tea glass with its narrow waist, two thirds full. */
function glasses(count: number) {
  const outline = [
    [0, 0],
    [0.019, 0],
    [0.0225, 0.01],
    [0.0215, 0.022],
    [0.0165, 0.04],
    [0.0175, 0.052],
    [0.0225, 0.068],
    [0.0225, 0.068],
    [0.0245, 0.086],
    [0.0225, 0.086],
    [0.0205, 0.069],
    [0, 0.0685],
  ].map(([x, y]) => new T.Vector2(x, y - 0.043));
  const geo = new T.LatheGeometry(outline, 12);
  const color = new Float32Array(geo.attributes.position.count * 3);
  const tea = new T.Color("#8f2c0f"),
    rim = new T.Color("#e9ded0"),
    top = new T.Color("#b5511d");
  for (let i = 0; i < color.length / 3; i++) {
    const k = i % outline.length;
    (k < 7 ? tea : k < 11 ? rim : top).toArray(color, i * 3);
  }
  geo.setAttribute("color", new T.BufferAttribute(color, 3));
  const mesh = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.18 }),
    count,
  );
  mesh.frustumCulled = false;
  return mesh;
}

const REACH = lite ? 56 : 72,
  NEAR = lite ? 9 : 17,
  ROOM = 160;
// Gentle dyes: they multiply the colours of the clothes.
const dyes = [
  [1, 1, 1],
  [0.78, 0.86, 1.02],
  [1.05, 0.9, 0.76],
  [0.82, 0.94, 0.82],
  [0.98, 0.78, 0.76],
  [0.66, 0.68, 0.74],
];

export function pedestrians(
  scene: T.Scene,
  city: City,
  shadowMaterial: T.Material,
) {
  const people = crowd(scene);
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    shadowMaterial,
    ROOM,
  );
  shadows.frustumCulled = false;
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(shadows);
  // What a customer waits with, and the parcel once it is handed over.
  const boxes = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    64,
  );
  boxes.frustumCulled = false;
  scene.add(boxes);
  const cap = mergeGeometries([
    new T.CylinderGeometry(0.118, 0.1, 0.055, 18).translate(0, 0, 0),
    new T.CylinderGeometry(0.1, 0.1, 0.045, 18).translate(0, -0.045, 0),
    new T.CylinderGeometry(0.1, 0.105, 0.008, 18, 1, false, -1.1, 2.2)
      .rotateX(0.22)
      .translate(0, -0.062, 0.05),
  ]);
  const caps = new T.InstancedMesh(
    cap,
    new T.MeshLambertMaterial({ color: "#1a2233" }),
    4,
  );
  caps.count = 0;
  caps.frustumCulled = false;
  scene.add(caps);
  const root = new T.Matrix4(),
    local = new T.Matrix4(),
    scale = new T.Vector3(),
    color = new T.Color();
  function box(
    tint: string,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    if (boxes.count >= 64) return;
    local.makeScale(w, h, d).setPosition(0, y, z).premultiply(root);
    boxes.setMatrixAt(boxes.count, local);
    boxes.setColorAt(boxes.count++, color.set(tint));
  }
  const seats = guests(city).map((g) => {
    const y = heightAt(city.terrain, g.x, g.z) + 0.154,
      [u, v] = city.terraces[g.table].p;
    return {
      ...g,
      y,
      table: heightAt(city.terrain, u, v) + 0.154 - y,
    };
  });
  const shop = nook(city);
  if (shop) {
    // The bookseller drinks his tea behind the desk.
    const [x, z] = shop.at(SELLER.s, SELLER.t);
    seats.push({
      x,
      z,
      y: shop.floor,
      angle: shop.outward,
      table: DESK - TOP,
      side: 1,
      style: 9,
      phase: 0.4,
      clip: "tea",
    });
  }
  const cups = glasses(Math.max(1, seats.length));
  scene.add(cups);
  const pour = new T.Euler(),
    glass = new T.Quaternion();
  /** One guest and the glass, on the table or in the hand. */
  function sitter(g: (typeof seats)[number], time: number, dist: number) {
    root.makeRotationY(g.angle).setPosition(g.x, g.y, g.z);
    const u = (time / (g.clip === "tea" ? 10.5 : 7.5) + g.phase) % 1;
    people.add(
      root,
      g.style,
      0,
      0,
      g.clip,
      u,
      dist < NEAR,
      dyes[Math.floor(g.phase * 41) % dyes.length],
    );
    const {
      lift,
      tilt,
      glass: p,
    } = sip(g.clip === "tea" ? u : 0, people.mouth(g.style) ?? [0, 1.2, 0.1]);
    local
      .makeRotationFromQuaternion(
        glass.setFromEuler(pour.set(-0.75 * tilt, 0, 0)),
      )
      .setPosition(p[0], p[1] + g.table * (1 - lift), p[2])
      .premultiply(root);
    cups.setMatrixAt(cups.count++, local);
  }
  // How far each walker has stepped aside for the bicycle.
  const aside = city.walks.map((): [number, number] => [0, 0]);
  const bodies: [number, number][] = [];
  // Friends on a bicycle, drawn with everybody else.
  const riders: { place: T.Matrix4; style: number; turn: number }[] = [];
  // Those who have a part of their own to play.
  const actors: {
    place: T.Matrix4;
    style: number;
    clip: Clip;
    turn: number;
    x: number;
    z: number;
    /** In a tram, where src/cabin.mjs keeps the seat. */
    aboard?: boolean;
    /** Metres walked, and how much of a stride it is, 0..1. */
    meters?: number;
    walking?: number;
    dye?: number[];
    /** The peaked cap of a watchman. */
    cap?: boolean;
  }[] = [];
  const heard: { id: number; x: number; z: number; beat: number }[] = [];
  let riderX = 0,
    riderZ = 0;
  return {
    /** Those close enough to hear; two steps to a stride. */
    heard,
    riders,
    actors,
    /** Riding into somebody stops the bicycle; riding away never does. */
    hit([x, z]: [number, number]) {
      return bodies.some(([a, b]) => {
        const d = Math.hypot(a - x, b - z);
        return d < 0.52 && d < Math.hypot(a - riderX, b - riderZ);
      });
    },
    tick(
      dt: number,
      time: number,
      X: number,
      Z: number,
      speed: number,
      heading: number,
      delivery: import("./orders").Delivery,
    ) {
      riderX = X;
      riderZ = Z;
      heard.length =
        bodies.length =
        shadows.count =
        boxes.count =
        caps.count =
          0;
      people.begin();
      for (const r of riders)
        people.add(r.place, r.style, 0, 0, "ride", r.turn, true, dyes[0]);
      for (const a of actors) {
        const dist = Math.hypot(a.x - X, a.z - Z);
        if (dist < 6 && !a.aboard) bodies.push([a.x, a.z]);
        if (dist < REACH)
          people.add(
            a.place,
            a.style,
            a.meters ?? 0,
            a.walking ?? 0,
            a.clip,
            a.turn,
            dist < NEAR,
            a.dye ?? dyes[0],
          );
        if (dist < REACH && a.cap && people.crown(a.style, a.place, local))
          caps.setMatrixAt(caps.count++, local);
      }
      caps.instanceMatrix.needsUpdate = true;
      cups.count = 0;
      const late = night.value > 0;
      for (const g of seats) {
        // Only the bookseller is still up.
        if (late && g.style !== 9) continue;
        const dist = Math.hypot(g.x - X, g.z - Z);
        if (dist < REACH) sitter(g, time, dist);
      }
      cups.instanceMatrix.needsUpdate = true;
      const job = delivery.job;
      const n = job?.recipients.length ?? 0;
      for (let k = 0; k < n + city.walks.length; k++) {
        const receiver = job?.recipients[k];
        const current = receiver && k === delivery.index;
        const served = receiver && k < delivery.index;
        if (late && !receiver && (k - n) % 9) continue;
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
            X < Math.min(a[0], b[0]) - REACH ||
            X > Math.max(a[0], b[0]) + REACH ||
            Z < Math.min(a[1], b[1]) - REACH ||
            Z > Math.max(a[1], b[1]) + REACH
          )
            continue;
          motion = walker(route, time);
          if (
            job?.recipients.some(
              ({ p }) => Math.hypot(p[0] - motion.x, p[1] - motion.z) < 0.68,
            )
          )
            continue;
          const step = aside[k - n];
          sidestep(step, motion, { x: X, z: Z, speed, heading }, dt);
          motion.x += step[0];
          motion.z += step[1];
        }
        const { x, z, angle, stride, weight } = motion;
        const dist = Math.hypot(x - X, z - Z);
        if (dist > REACH || shadows.count >= ROOM) continue;
        if (dist < 6) bodies.push([x, z]);
        if (dist < 10)
          heard.push({ id: k - n, x, z, beat: Math.floor(stride / Math.PI) });
        const style = receiver?.style ?? route.style,
          phase = receiver ? k * 0.37 : route.phase;
        const y = heightAt(city.terrain, x, z) + 0.154;
        shadows.setMatrixAt(
          shadows.count++,
          pose(city.terrain, x, z, angle, 0.165).scale(
            scale.set(0.89, 1, 1.12),
          ),
        );
        const size = receiver ? 1 : 0.96 + phase * 0.08;
        root
          .makeRotationY(angle)
          .scale(scale.setScalar(size))
          .setPosition(x, y, z);
        people.add(
          root,
          style + (receiver ? 0 : Math.floor(phase * 7)),
          stride / 5.2 / size,
          weight,
          current ? "wave" : served ? "hold" : "idle",
          current ? time * 0.45 : time * 0.37 + phase * 5,
          dist < NEAR,
          dyes[Math.floor(phase * 41) % dyes.length],
        );
        if (current) {
          const y = 2.24 + 0.065 * Math.sin(time * 3);
          box("#ffb72e", y, 0, 0.31, 0.26, 0.23);
          box("#fff3c9", y, 0, 0.065, 0.27, 0.24);
        }
        if (served && job) {
          box(job.parcel, 1.14, 0.4, 0.36, 0.26, 0.26);
          box("#fff1c9", 1.14, 0.4, 0.062, 0.267, 0.267);
        }
      }
      people.end();
      for (const m of [shadows, boxes]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
      return shadows.count > 0 || cups.count > 0 || riders.length > 0;
    },
  };
}
