import * as T from "three";
import { pose } from "./ground";
import { hound } from "./hound";
import { nap } from "./nap.mjs";
import { lite } from "./quality";
import type { City } from "./world";

const REACH = lite ? 40 : 58;

/** Street dogs, asleep by the wall more often than not. */
export function streetDogs(
  city: City,
  scene: T.Scene,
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
      seed: (i * 0.618034) % 1,
      heading: dog.angle,
      way: 0,
      // Fur is dear: a dog has its body only while it is near.
      model: undefined as ReturnType<typeof hound> | undefined,
    }));
  let dogs = start();
  const bodies: [number, number, number, number][] = [];
  const scale = new T.Vector3(),
    shift = new T.Matrix4();
  let riderX = 0,
    riderZ = 0;
  return {
    reset() {
      for (const dog of dogs) dog.model?.dispose();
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
        const now = dog.tick(dt, x, z, cat);
        const far = Math.hypot(now.x - x, now.z - z);
        if (far > REACH || shadows.count >= 16) {
          dog.model?.dispose();
          dog.model = undefined;
          continue;
        }
        const { does, angle } = now;
        dog.model ??= hound(scene, dog.coat, dog.seed, dog.legs);
        const { model } = dog;
        pose(city.terrain, now.x, now.z, angle, 0.154)
          .scale(scale.setScalar(dog.size))
          .decompose(
            model.root.position,
            model.root.quaternion,
            model.root.scale,
          );
        model.detail(far < 6 ? 0 : far < 17 ? 1 : 2);
        const turn = Math.atan2(
          Math.sin(dog.heading - angle),
          Math.cos(dog.heading - angle),
        );
        if (dt > 0)
          model.animate(
            dt,
            does,
            (now.way - dog.way) / dt / dog.size,
            turn / dt,
            cat && far < 4.5 && does === "stand" ? 1 : 0,
          );
        dog.heading = angle;
        dog.way = now.way;
        const lying = does === "sleep" || does === "lie";
        shadows.setMatrixAt(
          shadows.count++,
          pose(city.terrain, now.x, now.z, angle, 0.166)
            .multiply(
              shift.makeTranslation(
                does === "sleep" ? 0.12 * dog.legs : 0,
                0,
                0,
              ),
            )
            .scale(
              scale.set(does === "sleep" ? 1 : 0.66, 1, lying ? 1.45 : 1.25),
            ),
        );
        if (far < 5)
          bodies.push([now.x, now.z, Math.sin(now.angle), Math.cos(now.angle)]);
      }
      shadows.instanceMatrix.needsUpdate = true;
      return shadows.count > 0;
    },
  };
}
