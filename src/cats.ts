import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { City } from "./world";

import { pose } from "./ground";
import { crossing } from "./crossing.mjs";
function tabby(coat: number, walking = false) {
  const fur = ["#bd682f", "#393938", "#a28166"][coat],
    stripe = ["#873812", "#202023", "#584639"][coat],
    cream = "#f5e7d3";
  const pieces: T.BufferGeometry[] = [];
  function place(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: string,
    rx = 0,
    rz = 0,
  ) {
    const geom = g.index ? g.toNonIndexed() : g;
    geom.rotateX(rx);
    geom.rotateZ(rz);
    geom.translate(x, y, z);
    const rgb = new T.Color(color),
      buf = new Float32Array(geom.getAttribute("position").count * 3);
    for (let i = 0; i < buf.length; i += 3) rgb.toArray(buf, i);
    geom.setAttribute("color", new T.BufferAttribute(buf, 3));
    pieces.push(geom);
  }
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    tilt = 0,
  ) {
    place(new T.SphereGeometry(1, 12, 8).scale(w, h, d), x, y, z, color, tilt);
  }
  if (!walking) {
    oval(0, 0.16, -0.035, 0.115, 0.165, 0.148, fur, 0.32);
    oval(0, 0.245, 0.036, 0.093, 0.152, 0.092, fur, 0.28);
    oval(0, 0.238, 0.091, 0.066, 0.114, 0.046, cream, 0.13);
  }
  oval(0, 0.395, 0.08, 0.112, 0.098, 0.096, fur);
  for (const s of [-1, 1]) {
    if (!walking) {
      oval(s * 0.085, 0.104, -0.058, 0.059, 0.103, 0.122, fur, 0.13);
      oval(s * 0.052, 0.133, 0.102, 0.031, 0.117, 0.031, fur, -0.1);
      oval(s * 0.056, 0.03, 0.122, 0.037, 0.03, 0.051, cream);
    }
    place(
      new T.ConeGeometry(0.056, 0.122, 5),
      s * 0.073,
      0.475,
      0.076,
      fur,
      -0.19,
      -s * 0.23,
    );
    place(
      new T.ConeGeometry(0.031, 0.076, 4),
      s * 0.076,
      0.477,
      0.1,
      "#b9786f",
      -0.2,
      -s * 0.23,
    );
    oval(s * 0.045, 0.407, 0.166, 0.019, 0.017, 0.011, "#a0b450");
    oval(s * 0.045, 0.407, 0.176, 0.007, 0.014, 0.004, "#161313");
    oval(s * 0.049, 0.412, 0.18, 0.004, 0.004, 0.003, "#ffffff");
    oval(s * 0.022, 0.366, 0.167, 0.034, 0.025, 0.022, cream);
    for (let j = 0; j < 3; j++)
      oval(s * 0.088, 0.356 + j * 0.021, 0.126, 0.017, 0.006, 0.019, stripe);
  }
  oval(0, 0.377, 0.19, 0.014, 0.008, 0.006, "#78403a");
  for (let j = -1; j <= 1; j++)
    oval(j * 0.023, 0.461, 0.143, 0.007, 0.031, 0.009, stripe, -0.66);
  if (walking) {
    for (const part of pieces) part.translate(0, -0.069, 0.142);
    oval(0, 0.235, 0, 0.095, 0.099, 0.22, fur);
    oval(0, 0.257, 0.145, 0.084, 0.11, 0.078, cream);
  }
  const path = new T.CatmullRomCurve3(
    (walking
      ? [
          [0, 0.25, -0.16],
          [0.02, 0.31, -0.27],
          [0.025, 0.43, -0.32],
          [0, 0.5, -0.36],
          [-0.02, 0.48, -0.405],
        ]
      : [
          [0, 0.09, -0.15],
          [0.168, 0.05, -0.138],
          [0.202, 0.032, 0.02],
          [0.145, 0.025, 0.161],
          [0.037, 0.026, 0.196],
        ]
    ).map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  place(new T.TubeGeometry(path, 20, 0.023, 7, false), 0, 0, 0, fur);
  for (let i = 1; i < 7; i++) {
    const v = path.getPoint(i / 7);
    oval(v.x, v.y, v.z, 0.024, 0.024, 0.024, stripe);
  }
  return mergeGeometries(pieces);
}

export function streetCats(
  city: City,
  scene: T.Scene,
  pets: T.Vector3[],
  traffic: { x: number; z: number; speed: number; angle: number }[],
  shadow: (i: number, x: number, z: number, y: number) => void,
) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const models = [0, 1, 2].map((i) => [tabby(i), tabby(i, true)]);
  const paw = new T.CapsuleGeometry(0.027, 0.148, 4, 7).translate(0, -0.095, 0);
  const socks = new T.MeshLambertMaterial({ color: "#eee0cc" });
  const cats = city.cats.map((cat, i) => {
    const { p, coat, angle } = cat;
    const root = new T.Group(),
      mesh = new T.Mesh(models[coat][0], mat);
    root.add(mesh);
    mesh.receiveShadow = true;
    const legs = new T.Group();
    if (cat.across)
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const leg = new T.Mesh(paw, socks);
          leg.position.set(side * 0.052, 0.191, end * 0.13);
          legs.add(leg);
        }
    root.add(legs);
    scene.add(root);
    function place(x: number, z: number, y: number, heading: number) {
      pose(city.terrain, x, z, heading, y).decompose(
        root.position,
        root.quaternion,
        root.scale,
      );
      shadow(i, x, z, y);
    }
    const reset = () => {
      place(...p, 0.154, angle);
      mesh.geometry = models[coat][0];
      mesh.position.y = 0;
      legs.visible = root.visible = false;
      return cat.across
        ? crossing(
            { ...cat, across: cat.across },
            city.seed ^ Math.imul(i + 1, 2654435761),
          )
        : null;
    };
    let tick = reset();
    return (
      dt: number,
      x: number,
      z: number,
      v: number,
      a: number,
      restart: boolean,
    ) => {
      if (restart) {
        tick = reset();
        return true;
      }
      const visible =
        (root.position.x - x) ** 2 + (root.position.z - z) ** 2 < 39 ** 2;
      const changed = visible !== root.visible;
      root.visible = visible;
      if (!tick || !visible) return changed;
      const state = tick(dt, x, z, v, a, traffic);
      if (!state) return changed;
      const { walking, phase } = state;
      place(state.x, state.z, state.y, state.heading);
      if (walking) pets.push(root.position);
      legs.visible = walking;
      mesh.geometry = models[coat][Number(walking)];
      mesh.position.y = walking ? 0.011 * Math.sin(phase * 2) : 0;
      legs.children.forEach(
        (leg, j) =>
          (leg.rotation.x =
            (j === 0 || j === 3 ? 1 : -1) * 0.55 * Math.sin(phase)),
      );
      return true;
    };
  });
  return (
    dt: number,
    x: number,
    z: number,
    v: number,
    a: number,
    restart = false,
  ) => {
    let changed = false;
    for (const run of cats) if (run(dt, x, z, v, a, restart)) changed = true;
    return changed;
  };
}
