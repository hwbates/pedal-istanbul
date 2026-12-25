import * as T from "three";
import { pose } from "./ground";
import type { Act, Herd } from "./herd";
import { nap } from "./nap.mjs";
import { lite } from "./quality";
import type { City } from "./world";

const REACH = lite ? 45 : 62,
  NEAR = lite ? 9 : 16;

/** Street dogs, asleep by the wall more often than not. */
export function streetDogs(
  city: City,
  scene: T.Scene,
  beasts: Herd,
  shadowMaterial: T.Material,
) {
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    shadowMaterial,
    16,
  );
  shadows.frustumCulled = false;
  shadows.count = 0;
  scene.add(shadows);
  const start = () =>
    city.dogs.map((dog, i) => ({
      ...dog,
      size: 0.9 + ((i * 37) % 11) / 60,
      tick: nap(dog, city.seed ^ Math.imul(i + 3, 2654435761)),
      act: undefined as Act | undefined,
      last: undefined as Act | undefined,
      clock: (i * 1.7) % 9,
    }));
  let dogs = start();
  const bodies: [number, number, number, number][] = [];
  const scale = new T.Vector3();
  let riderX = 0,
    riderZ = 0;
  return {
    reset() {
      dogs = start();
    },
    /** A dog is as long as it is; one can always move away from it. */
    hit([x, z]: [number, number]) {
      return bodies.some(([a, b, s, c]) => {
        const d = (u: number, v: number) => {
          const along = Math.max(
            -0.3,
            Math.min(0.35, (u - a) * s + (v - b) * c),
          );
          return Math.hypot(u - a - along * s, v - b - along * c);
        };
        const now = d(x, z);
        return now < 0.3 && now < d(riderX, riderZ);
      });
    },
    tick(dt: number, x: number, z: number, cat: boolean) {
      riderX = x;
      riderZ = z;
      bodies.length = shadows.count = 0;
      for (const dog of dogs) {
        const dist = Math.hypot(dog.p[0] - x, dog.p[1] - z);
        if (dist > REACH + 22) continue;
        const now = dog.tick(dt, x, z, cat);
        const far = Math.hypot(now.x - x, now.z - z);
        if (far > REACH || shadows.count >= 16) continue;
        dog.clock += dt;
        const { does } = now;
        const amount = does === "walk" ? now.way / dog.size : dog.clock;
        const act: Act = [does, beasts.rounds("dog", does, amount)];
        if (dog.act && dog.act[0] !== does) dog.last = dog.act;
        dog.act = act;
        const share = Math.min(1, now.for / 0.7);
        const place = pose(city.terrain, now.x, now.z, now.angle, 0.154);
        const lying = does === "sleep" || does === "lie";
        shadows.setMatrixAt(
          shadows.count++,
          pose(city.terrain, now.x, now.z, now.angle, 0.166).scale(
            scale.set(does === "sleep" ? 1.05 : 0.62, 1, lying ? 1.35 : 1.15),
          ),
        );
        beasts.add(
          "dog",
          place.scale(scale.setScalar(dog.size)),
          dog.coat,
          far < NEAR,
          act,
          dog.last,
          dog.last ? share * share * (3 - 2 * share) : 1,
        );
        if (far < 5)
          bodies.push([now.x, now.z, Math.sin(now.angle), Math.cos(now.angle)]);
      }
      shadows.instanceMatrix.needsUpdate = true;
      return shadows.count > 0;
    },
  };
}
