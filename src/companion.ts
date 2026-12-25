import * as T from "three";
import { grade, heightAt } from "./terrain.mjs";
import type { City } from "./world";

// Local forward is -Z. The frame sits on the road and the cranks drive the feet.
export function companion(scene: T.Scene, terrain: City["terrain"]) {
  const root = new T.Group();
  root.visible = false;
  const dark = 0x202937,
    frame = 0x16bfb9,
    steel = 0xb8c6c2,
    orange = 0xf86132,
    skin = 0xbc805d;
  const sphere = new T.SphereGeometry(1, 12, 9),
    tube = new T.CylinderGeometry(1, 1, 1, 8);
  const up = new T.Vector3(0, 1, 0);
  function mesh(geo: T.BufferGeometry, color: number, parent = root) {
    const obj = new T.Mesh(geo, new T.MeshLambertMaterial({ color }));
    obj.castShadow = true;
    obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }
  type V = [number, number, number];
  function oval(c: number, p: V, size: V) {
    const o = mesh(sphere, c);
    o.position.set(...p);
    o.scale.set(...size);
    return o;
  }
  function place(o: T.Mesh, a: V, b: V, r: number) {
    const d = new T.Vector3(...b).sub(new T.Vector3(...a));
    o.scale.set(r, d.length(), r);
    o.position.set(...a).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(up, d.normalize());
  }
  function rod(c: number, a: V, b: V, r = 0.022) {
    const o = mesh(tube, c);
    place(o, a, b, r);
    return o;
  }
  const wheels = [-0.54, 0.54].map((z) => {
    const wheel = new T.Group();
    wheel.position.set(0, 0.34, z);
    root.add(wheel);
    for (const [radius, width, color] of [
      [0.32, 0.024, dark],
      [0.29, 0.009, steel],
    ]) {
      mesh(new T.TorusGeometry(radius, width, 7, 32), color, wheel).rotation.y =
        Math.PI / 2;
    }
    for (let i = 0; i < 6; i++)
      mesh(new T.BoxGeometry(0.005, 0.58, 0.005), steel, wheel).rotation.x =
        (i * Math.PI) / 6;
    return wheel;
  });
  const seat: V = [0, 0.92, 0.15],
    crank: V = [0, 0.34, 0.035],
    head: V = [0, 0.91, -0.41];
  for (const [a, b] of [
    [seat, crank],
    [head, crank],
    [head, seat],
  ])
    rod(frame, a, b);
  rod(dark, head, [0, 1.03, -0.46]);
  rod(dark, [-0.32, 1.03, -0.46], [0.32, 1.03, -0.46]);
  oval(dark, [0, 0.95, 0.14], [0.12, 0.04, 0.155]);
  oval(steel, crank, [0.065, 0.106, 0.106]);
  oval(dark, [0, 1, 0.135], [0.195, 0.132, 0.157]);
  oval(orange, [0, 1.245, -0.005], [0.213, 0.338, 0.145]).rotation.x = -0.44;
  oval(dark, [0, 1.29, 0.112], [0.165, 0.226, 0.085]).rotation.x = -0.44;
  oval(frame, [0, 1.315, 0.18], [0.14, 0.045, 0.036]).rotation.x = -0.44;
  rod(skin, [0, 1.4, -0.115], [0, 1.54, -0.176], 0.071);
  oval(skin, [0, 1.59, -0.2], [0.117, 0.143, 0.128]);
  oval(dark, [0, 1.625, -0.235], [0.122, 0.039, 0.123]);
  oval(frame, [0, 1.705, -0.194], [0.149, 0.093, 0.18]);
  oval(0xffedc0, [0, 1.721, -0.194], [0.037, 0.082, 0.182]);
  const legs = [-1, 1].map((s) => {
    const rear: V = [s * 0.047, 0.34, 0.54];
    rod(frame, seat, rear, 0.014);
    rod(frame, crank, rear, 0.013);
    rod(dark, head, [s * 0.043, 0.34, -0.54], 0.017);
    const elbow: V = [s * 0.239, 1.196, -0.226],
      grip: V = [s * 0.25, 1.04, -0.46];
    rod(orange, [s * 0.157, 1.405, -0.09], elbow, 0.069);
    rod(skin, elbow, grip, 0.046);
    oval(dark, grip, [0.057, 0.054, 0.074]);
    const hip: V = [s * 0.105, 1, 0.12];
    const thigh = mesh(tube, dark),
      shin = mesh(tube, 0x374760),
      foot = oval(0xf6e3bb, hip, [0.06, 0.05, 0.126]);
    return (phase: number) => {
      const ankle: V = [
        s * 0.105,
        0.42 + s * 0.163 * Math.cos(phase),
        0.074 - s * 0.163 * Math.sin(phase),
      ];
      const dy = hip[1] - ankle[1],
        dz = hip[2] - ankle[2],
        len = Math.hypot(dy, dz);
      const k = Math.sqrt(Math.max(0, 0.392 ** 2 - len ** 2 / 4)) / len;
      const knee: V = [
        s * 0.112,
        ankle[1] + dy / 2 + dz * k,
        ankle[2] + dz / 2 - dy * k,
      ];
      place(thigh, hip, knee, 0.082);
      place(shin, knee, ankle, 0.057);
      foot.position.set(ankle[0], ankle[1] - 0.036, ankle[2] - 0.046);
    };
  });
  let phase = 0;
  scene.add(root);
  return {
    root,
    move(x: number, z: number, angle: number, meters: number) {
      root.position.set(x, heightAt(terrain, x, z), z);
      root.rotation.set(
        Math.atan(grade(terrain, x, z, angle)),
        -angle,
        0,
        "YXZ",
      );
      phase += meters;
      for (const wheel of wheels) wheel.rotation.x = -phase / 0.34;
      for (const leg of legs) leg(phase * 1.55);
    },
  };
}
