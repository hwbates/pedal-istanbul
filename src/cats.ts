import * as T from "three";
import type { City } from "./world";
import { coats, kitty } from "./kitty";
import { pose } from "./ground";
import { crossing } from "./crossing.mjs";

const SEEN = 39;

export function streetCats(
  city: City,
  scene: T.Scene,
  pets: T.Vector3[],
  traffic: { x: number; z: number; speed: number; angle: number }[],
  shadow: (i: number, x: number, z: number, y: number) => void,
) {
  const cats = city.cats.map((cat, i) => {
    const { p, coat, angle } = cat;
    const root = new T.Group();
    // Fur is dear: a cat has its body only while it is near.
    let model: ReturnType<typeof kitty> | undefined,
      way = 0;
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
      way = 0;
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
      const far = Math.hypot(root.position.x - x, root.position.z - z);
      if (far > SEEN) {
        if (!model) return false;
        model.dispose();
        model = undefined;
        scene.remove(root);
        return true;
      }
      if (!model) {
        scene.add(root);
        model = kitty(root, coats[[0, 2, 1][coat]]);
        model.settle();
      }
      model.detail(far < 4 ? 0 : far < 13 ? 1 : 2);
      let speed = 0;
      const state = tick?.(dt, x, z, v, a, traffic);
      if (state) {
        const step = Math.hypot(
          state.x - root.position.x,
          state.z - root.position.z,
        );
        way += step;
        if (state.walking && dt > 0) speed = step / dt;
        place(state.x, state.z, state.y, state.heading);
        if (state.walking) pets.push(root.position);
      }
      model.animate(dt, { speed, turn: 0, way, air: false, rise: 0 });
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
