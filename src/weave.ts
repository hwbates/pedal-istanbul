import * as T from "three";
import { random } from "./math.mjs";

// A shared woven canvas swatch, projected in local metres before merging parts.
export function weave() {
  const r = random(217);
  const size = 128,
    data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const yarn =
        Math.sin(((x + y) * Math.PI) / 4) * Math.cos(((x - y) * Math.PI) / 8);
      const v = Math.round(173 + yarn * 48 + 62 * (r() - 0.5));
      data.set([v, v, v, 255], (y * size + x) * 4);
    }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new T.MeshPhongMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: 0.00045,
    shininess: 9,
    specular: 0x17191a,
  });
}
