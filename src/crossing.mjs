import { random, near } from "./math.mjs";

// Only count time while the player is in the neighbourhood.
export function crossing({ p, across: q, width }, seed) {
  const rng = random(seed);
  const dx = q[0] - p[0],
    dz = q[1] - p[1],
    length = Math.hypot(dx, dz);
  const duration = length / (1.15 + 0.55 * rng());
  let wait = 3 + rng() * 6,
    progress = 0,
    direction = 1,
    walking = false;
  /** @param {Array<{x:number,z:number,speed:number,angle:number}>} traffic */
  return (dt, x, z, speed, angle, traffic = []) => {
    if (!walking) {
      wait -= dt;
      if (wait > 0) return;
      // Check the rider's predicted position against the path before stepping out.
      for (let t = 0; t <= duration + 0.5; t += 0.09) {
        if (
          near(
            [x + Math.sin(angle) * t * speed, z - Math.cos(angle) * t * speed],
            p,
            q,
          ) < 1.6
        ) {
          wait = 0.6;
          return;
        }
      }
      if (
        traffic.some((c) => near([c.x, c.z], p, q) < 3.2 + c.speed * duration)
      ) {
        wait = 0.6;
        return;
      }
      walking = true;
    }
    progress = Math.min(1, Math.max(0, progress + (direction * dt) / duration));
    if (progress === 1 || progress === 0) {
      walking = false;
      direction *= -1;
      wait = 15 + 27 * rng();
    }
    const curb = Math.min(progress, 1 - progress) * (width + 0.78);
    const y = 0.054 + 0.1 * Math.max(0, Math.min(1, (0.51 - curb) / 0.24));
    return {
      x: p[0] + progress * dx,
      z: p[1] + progress * dz,
      y,
      heading: Math.atan2(dx * direction, dz * direction),
      walking,
      phase: progress * length * 12,
    };
  };
}
