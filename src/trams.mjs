import { track } from "./motion.mjs";
// Front to rear. The rear cab is the same body turned around.
export const consist = [
  { length: 7.4, cab: true, back: false },
  { length: 5.2, cab: false, back: false },
  { length: 6.8, cab: false, back: false },
  { length: 5.2, cab: false, back: false },
  { length: 7.4, cab: true, back: true },
];
const joint = 0.24;
export const tramLength =
  consist.reduce((sum, c) => sum + c.length, 0) + joint * (consist.length - 1);
const cruise = 9.5,
  dwell = 18,
  layover = 50;

export function tramway({ tracks, platforms }) {
  const vehicles = tracks.map((line, k) => {
    const path = track(line);
    // Stop with the vehicle centred on each platform.
    const stops = platforms
      .filter((p) => p.track === k)
      .map(({ from, to }) => {
        const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
        let best = Infinity,
          at = 0;
        for (let d = 0; d < path.length; d += 0.5) {
          const { x, z } = path.sample(d),
            r = Math.hypot(x - mid[0], z - mid[1]);
          if (r < best) [best, at] = [r, d];
        }
        return at + tramLength / 2;
      })
      .sort((a, b) => a - b);
    const tram = {
      d: 0,
      speed: 0,
      wait: 0,
      next: 0,
      on: true,
      path,
      stops,
      sections: consist.map(() => ({
        x: 0,
        z: 0,
        front: [0, 0],
        rear: [0, 0],
      })),
    };
    return tram;
  });
  function place(tram) {
    let d = tram.d;
    consist.forEach(({ length }, i) => {
      const s = tram.sections[i],
        a = tram.path.sample(d),
        b = tram.path.sample(d - length);
      s.front = [a.x, a.z];
      s.rear = [b.x, b.z];
      s.x = (a.x + b.x) / 2;
      s.z = (a.z + b.z) / 2;
      d -= length + joint;
    });
  }
  const touches = (tram, x, z, side, ends) =>
    tram.on &&
    tram.sections.some(({ front: [a, b], rear: [c, d], x: u, z: v }) => {
      const l = Math.hypot(a - c, b - d) || 1,
        dx = (a - c) / l,
        dz = (b - d) / l;
      return (
        Math.abs((x - u) * dx + (z - v) * dz) < l / 2 + ends &&
        Math.abs((x - u) * dz - (z - v) * dx) < side
      );
    });
  let inside = false;
  function reset(x, z) {
    inside = false;
    vehicles.forEach((tram, k) => {
      // One waits at the nearest stop, the other is on its way to it.
      const away = tram.stops.map((d) => {
        const p = tram.path.sample(d - tramLength / 2);
        return Math.hypot(p.x - x, p.z - z);
      });
      const i = away.indexOf(Math.min(...away));
      tram.next = k ? i : i + 1;
      tram.d = tram.stops[i] - (k ? 90 : 0);
      tram.wait = k ? 0 : dwell;
      tram.speed = k ? cruise : 0;
      tram.on = true;
      place(tram);
      if (touches(tram, x, z, 3, 12)) {
        tram.d = tramLength;
        tram.wait = 0;
        place(tram);
      }
    });
  }
  function tick(dt, x, z) {
    for (const tram of vehicles) {
      if (tram.wait > 0) {
        tram.wait -= dt;
        tram.speed = 0;
        if (tram.wait <= 0 && !tram.on) {
          tram.on = true;
          tram.next = 0;
          tram.d = tramLength;
          place(tram);
        }
        continue;
      }
      const stop = tram.stops[tram.next] ?? Infinity;
      let gap = stop - tram.d;
      // Look along the curve for the cyclist.
      const reach = (tram.speed * tram.speed) / 2 + 14;
      for (let s = 0; s < reach; s += 1.5) {
        const p = tram.path.sample(tram.d + s);
        if (Math.hypot(p.x - x, p.z - z) < 2.1) {
          gap = Math.min(gap, Math.max(0, s - 4.5));
          break;
        }
      }
      const limit = Math.min(cruise, Math.sqrt(2 * 1.15 * Math.max(0, gap)));
      tram.speed = Math.min(limit, tram.speed + dt * 0.95);
      tram.d += Math.min(Math.max(0, gap), tram.speed * dt);
      if (stop - tram.d < 0.05) {
        tram.next++;
        tram.wait = dwell;
        tram.speed = 0;
      }
      if (tram.d > tram.path.length) {
        tram.on = false;
        tram.wait = layover;
      }
      place(tram);
    }
    inside = vehicles.some((t) => touches(t, x, z, 1.75, 0.45));
  }
  return {
    vehicles,
    reset,
    tick,
    // A rider already touching the side may always pull away.
    hit: ([x, z]) =>
      !inside && vehicles.some((t) => touches(t, x, z, 1.7, 0.4)),
  };
}
