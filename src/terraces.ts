import * as T from "three";
import { heightAt } from "./terrain.mjs";
import type { City } from "./world";

// Tables stay level. Each leg reaches the actual pavement on a slope.
export function terraces(scene: T.Scene, city: City) {
  const mat = new T.MeshLambertMaterial();
  const bins = [
    new T.BoxGeometry(),
    new T.CylinderGeometry(0.5, 0.5, 1, 16),
    new T.SphereGeometry(0.5, 7, 5),
  ].map(
    (geo) =>
      new T.InstancedMesh(geo, mat, Math.max(1, city.terraces.length * 90)),
  );
  for (const m of bins) {
    m.count = 0;
    m.receiveShadow = m.castShadow = true;
    scene.add(m);
  }
  const steel = "#30332e",
    cream = "#ede5cb";
  city.terraces.forEach(({ p: [x, z], angle }, index) => {
    const wood = ["#9d5034", "#2a706c", "#bb813e"][index % 3];
    const root = new T.Matrix4().makeRotationY(angle).setPosition(x, 0, z);
    const floor = (s: number, t: number) =>
      heightAt(
        city.terrain,
        x + Math.cos(angle) * s + Math.sin(angle) * t,
        z - Math.sin(angle) * s + Math.cos(angle) * t,
      ) + 0.154;
    function add(
      kind: number,
      s: number,
      y: number,
      t: number,
      w: number,
      h: number,
      d: number,
      color: string,
      tilt = 0,
    ) {
      const m = bins[kind];
      m.setMatrixAt(
        m.count,
        new T.Matrix4()
          .makeRotationZ(tilt)
          .scale(new T.Vector3(w, h, d))
          .setPosition(s, y, t)
          .premultiply(root),
      );
      m.setColorAt(m.count++, new T.Color(color));
    }
    const table = floor(0, 0) + 0.766;
    add(1, 0, table, 0, 0.762, 0.054, 0.762, cream);
    add(1, 0, table - 0.032, 0, 0.771, 0.022, 0.771, steel);
    add(1, 0, table - 0.41, 0, 0.064, 0.77, 0.064, steel);
    add(1, 0, table - 0.747, 0, 0.425, 0.055, 0.425, steel);
    for (const side of [-1, 1]) {
      const s = side * 0.693,
        seat = floor(s, 0) + 0.452;
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const u = s + a * 0.174,
            v = b * 0.185,
            bottom = floor(u, v) - 0.019,
            top = seat + (a === side ? 0.446 : 0);
          add(1, u, (top + bottom) / 2, v, 0.031, top - bottom, 0.031, steel);
        }
      for (let j = -2; j <= 2; j++)
        add(0, s + j * 0.085, seat, 0, 0.076, 0.039, 0.444, wood);
      for (let j = 0; j < 3; j++)
        add(
          0,
          s + 0.18 * side,
          seat + 0.22 + j * 0.087,
          0,
          0.035,
          0.073,
          0.43,
          wood,
        );
      // Small tea glasses and saucers
      add(1, side * 0.235, table + 0.04, 0, 0.143, 0.019, 0.143, cream);
      add(1, side * 0.235, table + 0.093, 0, 0.058, 0.089, 0.058, "#892912");
      add(1, side * 0.235, table + 0.14, 0, 0.065, 0.009, 0.065, "#daa469");
    }
    const pot = floor(1.272, 0.2);
    add(1, 1.272, pot + 0.224, 0.2, 0.414, 0.49, 0.414, "#ac5337");
    add(1, 1.272, pot + 0.461, 0.2, 0.485, 0.09, 0.485, "#d67b4a");
    add(1, 1.272, pot + 0.51, 0.2, 0.426, 0.021, 0.426, "#51362a");
    for (let j = 0; j < 32; j++) {
      const q = j * 2.4,
        h = 0.62 + 0.31 * Math.sin(j * 3.72) ** 2;
      add(
        2,
        1.27 + 0.163 * Math.sin(q),
        pot + h,
        0.2 + 0.161 * Math.cos(q),
        0.128,
        0.459,
        0.158,
        ["#43632d", "#597732", "#76933b"][j % 3],
        -0.91 * Math.sin(q),
      );
      if (j % 3 === 0)
        add(
          2,
          1.27 + 0.19 * Math.sin(q),
          pot + h + 0.16,
          0.2 + 0.19 * Math.cos(q),
          0.096,
          0.089,
          0.089,
          "#cf4239",
        );
    }
  });
}
