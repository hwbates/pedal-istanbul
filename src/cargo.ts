import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// All rails are one draw call. The parcel stack is reused between rides.
export function cargo(bars: T.Group, capacity: number) {
  const rack = new T.Group();
  bars.add(rack);
  rack.position.set(0, -0.082, -0.253);
  const steel = new T.MeshPhongMaterial({ color: 0x1c373b, shininess: 45 });
  const rails: T.BufferGeometry[] = [];
  function rail(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    rails.push(new T.BoxGeometry(w, h, d).translate(x, y, z));
  }
  for (const side of [-1, 1]) {
    rail(side * 0.085, -0.014, 0.163, 0.012, 0.017, 0.222);
    for (const y of [-0.051, -0.012, 0.028, 0.071]) {
      const width = y === 0.071 ? 0.009 : 0.004;
      rail(0, y, side * 0.09, 0.316, width, width);
      rail(side * 0.156, y, 0, width, width, 0.18);
    }
    for (let i = -5; i <= 5; i++)
      rail(0.031 * i, 0.01, side * 0.09, 0.004, 0.12, 0.004);
    for (let i = -2; i <= 2; i++)
      rail(side * 0.156, 0.01, 0.03 * i, 0.004, 0.12, 0.004);
  }
  rail(0, -0.053, 0, 0.31, 0.006, 0.18);
  rack.add(new T.Mesh(mergeGeometries(rails), steel));
  const kraft = new T.MeshLambertMaterial(),
    tape = new T.MeshLambertMaterial({ color: 0xffe0a0 });
  const label = new T.MeshLambertMaterial({ color: 0xfffae6 });
  const card = new RoundedBoxGeometry(0.09, 0.115, 0.135, 2, 0.005);
  const parcels = Array.from({ length: capacity }, (_, i) => {
    const box = new T.Mesh(card, kraft);
    const strip = new T.Mesh(new T.BoxGeometry(0.018, 0.116, 0.136), tape);
    const tag = new T.Mesh(new T.BoxGeometry(0.024, 0.002, 0.044), label);
    tag.position.set(0.026, 0.058, 0.016);
    box.add(strip, tag);
    box.rotation.y = i % 2 ? 0.046 : -0.04;
    rack.add(box);
    return box;
  });
  return (count: number, color: string) => {
    rack.visible = count > 0;
    if (!count) return;
    kraft.color.set(color);
    const visible = Math.min(3, count);
    parcels.forEach((box, i) => {
      box.visible = i < count;
      box.position.set(
        ((i % 3) - (visible - 1) / 2) * 0.099,
        0.009 + Math.floor(i / 3) * 0.116,
        0,
      );
    });
  };
}
