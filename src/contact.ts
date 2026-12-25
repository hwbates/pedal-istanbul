import { pose } from "./ground";
import * as T from "three";
import type { City } from "./world";

// Soft contact at tyre and paw level, independent of the direction of the sun.
export function contact(scene: T.Scene, city: City) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!,
    gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 63);
  gradient.addColorStop(0, "rgba(25,20,23,.77)");
  gradient.addColorStop(0.56, "rgba(25,20,23,.52)");
  gradient.addColorStop(1, "rgba(25,20,23,0)");
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const blob = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
    }),
    city.cars.length + city.cats.length + city.trees.length,
  );
  let i = 0;
  for (const {
    p: [x, z],
    angle,
  } of city.cars)
    blob.setMatrixAt(
      i++,
      pose(city.terrain, x, z, angle, 0.064).scale(new T.Vector3(3.29, 1, 6.1)),
    );
  for (const {
    p: [x, z],
  } of city.cats)
    blob.setMatrixAt(
      i++,
      pose(city.terrain, x, z, 0, 0.161).scale(new T.Vector3(0.72, 1, 0.69)),
    );
  for (const {
    p: [x, z],
  } of city.trees)
    blob.setMatrixAt(
      i++,
      pose(city.terrain, x, z, 0, 0.023).scale(new T.Vector3(1.46, 1, 1.35)),
    );
  scene.add(blob);
  return {
    material: blob.material,
    shadow: (index: number, x: number, z: number, y: number) => {
      blob.setMatrixAt(
        city.cars.length + index,
        pose(city.terrain, x, z, 0, y + 0.007).scale(
          new T.Vector3(0.72, 1, 0.69),
        ),
      );
      blob.instanceMatrix.needsUpdate = true;
    },
  };
}
