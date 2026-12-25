import * as T from "three";
import { carried, newCat, stalk } from "./stalk.mjs";
import type { Paws } from "./prowl";

type Seat = { x: number; z: number; angle: number };
type Place = {
  ground: (x: number, z: number, y?: number) => number;
  /** Whatever stops a person and not a cat. */
  shut: (x: number, z: number) => boolean;
  cabin: (x: number, z: number, y: number) => Seat | undefined;
};
const EYE = 1.64,
  WIDE = 0.24;
const ring = Array.from({ length: 6 }, (_, i) => [
  Math.sin((i * Math.PI) / 3) * WIDE,
  Math.cos((i * Math.PI) / 3) * WIDE,
]);

/** Somebody on foot, seen through their own eyes. */
export function stroll(
  cam: T.PerspectiveCamera,
  { ground, shut, cabin }: Place,
  start: Seat,
) {
  // Shoulders need more room than whiskers.
  function floor(x: number, z: number, y: number) {
    if (shut(x, z)) return Infinity;
    const h = ground(x, z, y);
    return ring.some(([u, v]) => ground(x + u, z + v, y) > y + 0.55)
      ? Infinity
      : h;
  }
  const y0 = ground(start.x, start.z);
  const self = newCat(start.x, start.z, start.angle, y0 < Infinity ? y0 : 0);
  self.gait = { walk: 1.5, run: 3.9, back: -0.9 };
  self.deep = 0.5;
  let car: Seat | undefined,
    seat = { x: 0, z: 0, angle: 0 },
    eye = self.y,
    look = -0.03,
    beat = 0,
    sway = 0;
  return {
    self,
    floor,
    tick(dt: number, input: Omit<Paws, "jump">) {
      if (car)
        carried(self, car, seat, (x: number, z: number, y: number) => {
          const h = ground(x, z, y);
          return h < Infinity ? h : undefined;
        });
      const before = self.way;
      stalk(self, { ...input, jump: false }, dt, floor);
      car = cabin(self.x, self.z, self.y);
      if (car) seat = { x: car.x, z: car.z, angle: car.angle };
      eye = T.MathUtils.damp(eye, self.y, 11, dt);
      if (Math.abs(eye - self.y) > 1) eye = self.y;
      beat += (self.way - before) * (input.run ? 2.7 : 4.2);
      sway = T.MathUtils.damp(
        sway,
        Math.min(1, Math.abs(self.speed) / 1.5),
        8,
        dt,
      );
      cam.position.set(
        self.x + Math.cos(self.angle) * Math.sin(beat) * 0.012 * sway,
        eye + EYE + Math.sin(beat * 2) * 0.019 * sway,
        self.z + Math.sin(self.angle) * Math.sin(beat) * 0.012 * sway,
      );
      cam.rotation.set(look, -self.angle, 0, "YXZ");
    },
    drag(dx: number, dy: number) {
      self.angle += dx * 0.005;
      look = T.MathUtils.clamp(look + dy * 0.004, -1.1, 0.9);
    },
  };
}
