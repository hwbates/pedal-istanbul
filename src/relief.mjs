import { heightAt } from "./terrain.mjs";

// The neighbourhood as a height map, one texel per metre. `top` is the highest
// solid thing over a point, `floor` the bare ground below it. Trees are left out:
// the shadow map already carries them.
export function relief(city) {
  const [x0, z0, x1, z1] = city.box;
  const w = Math.ceil(x1 - x0),
    h = Math.ceil(z1 - z0);
  const top = new Float32Array(w * h),
    floor = new Float32Array(w * h),
    owner = new Int32Array(w * h).fill(-1);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      top[i + j * w] = floor[i + j * w] = heightAt(
        city.terrain,
        x0 + i + 0.5,
        z0 + j + 0.5,
      );
  city.buildings.forEach((b, index) => {
    const roof = b.base + b.floors * 3.25;
    const zs = b.p.map((q) => q[1]);
    const from = Math.max(0, Math.ceil(Math.min(...zs) - z0 - 0.5)),
      to = Math.min(h - 1, Math.floor(Math.max(...zs) - z0 - 0.5));
    for (let j = from; j <= to; j++) {
      const z = z0 + j + 0.5;
      const cuts = [];
      b.p.forEach(([x, y], i) => {
        const [u, v] = b.p[(i + 1) % b.p.length];
        if (y > z !== v > z) cuts.push(x + ((z - y) / (v - y)) * (u - x));
      });
      cuts.sort((a, c) => a - c);
      for (let k = 1; k < cuts.length; k += 2) {
        const last = Math.min(w - 1, Math.floor(cuts[k] - x0 - 0.5));
        for (
          let i = Math.max(0, Math.ceil(cuts[k - 1] - x0 - 0.5));
          i <= last;
          i++
        )
          if (roof > top[i + j * w]) {
            top[i + j * w] = roof;
            owner[i + j * w] = index;
          }
      }
    }
  });
  return { x0, z0, w, h, top, floor, owner };
}

/** Whether the sun reaches a point `above` the ground; `sun` points towards it. */
export function sunlit(map, x, z, [dx, dy, dz], above = 0.5) {
  const run = Math.hypot(dx, dz);
  const at = (u, v) => {
    const i = Math.floor(u - map.x0),
      j = Math.floor(v - map.z0);
    return i < 0 || j < 0 || i >= map.w || j >= map.h ? -1 : i + j * map.w;
  };
  const here = at(x, z);
  if (here < 0) return true;
  const y = map.floor[here] + above;
  for (let t = 1; t <= 40; t++) {
    const k = at(x + (dx / run) * t, z + (dz / run) * t);
    if (k >= 0 && map.top[k] > y + (dy / run) * t) return false;
  }
  return true;
}
