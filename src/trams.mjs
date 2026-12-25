import { track } from "./motion.mjs";
// Front to rear. The rear cab is the same body turned around.
export const consist = [
  { length: 7.4, cab: true, back: false },
  { length: 5.2, cab: false, back: false },
  { length: 6.8, cab: false, back: false },
  { length: 5.2, cab: false, back: false },
  { length: 7.4, cab: true, back: true },
];
export const joint = 0.24;
export const tramLength =
  consist.reduce((sum, c) => sum + c.length, 0) + joint * (consist.length - 1);
const cruise = 9.5,
  dwell = 18,
  shut = 1.5,
  layover = 50;

export function tramway({ tracks, platforms }) {
  const vehicles = tracks.map((line, k) => {
    const path = track(line);
    // Stop with the vehicle centred on each platform.
    const stops = platforms
      .filter((p) => p.track === k)
      .map(({ name, from, to }) => {
        const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
        let best = Infinity,
          at = 0;
        for (let d = 0; d < path.length; d += 0.5) {
          const { x, z } = path.sample(d),
            r = Math.hypot(x - mid[0], z - mid[1]);
          if (r < best) [best, at] = [r, d];
        }
        return { name, at: at + tramLength / 2 };
      })
      .sort((a, b) => a.at - b.at);
    const tram = {
      d: 0,
      speed: 0,
      wait: 0,
      next: 0,
      on: true,
      path,
      stops: stops.map((s) => s.at),
      names: stops.map((s) => s.name),
      /** 0 shut, 1 open; only on the side of the platform. */
      doors: 0,
      sections: consist.map(() => ({
        x: 0,
        z: 0,
        angle: 0,
        front: [0, 0],
        rear: [0, 0],
      })),
    };
    return tram;
  });
  function place(tram) {
    let d = tram.d;
    consist.forEach(({ length, back }, i) => {
      const s = tram.sections[i],
        a = tram.path.sample(d),
        b = tram.path.sample(d - length);
      s.front = [a.x, a.z];
      s.rear = [b.x, b.z];
      s.x = (a.x + b.x) / 2;
      s.z = (a.z + b.z) / 2;
      // The way its own nose points: the last section runs backwards.
      s.angle = Math.atan2(a.x - b.x, a.z - b.z) + (back ? Math.PI : 0);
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
      tram.doors = 0;
      place(tram);
      if (touches(tram, x, z, 3, 12)) {
        tram.d = tramLength;
        tram.wait = 0;
        place(tram);
      }
    });
  }
  /**
   * `guest` is a cat: which tram it is in, whether in its door, and on whose
   * platform it waits.
   * @param {{ tram?: number, door?: boolean, platform?: number }} [guest]
   */
  function tick(dt, x, z, guest) {
    for (const [k, tram] of vehicles.entries()) {
      const inside = guest?.tram === k;
      // Nobody waits minutes for a tram that no one can see coming.
      if (guest?.platform === k) {
        const seen =
          tram.on &&
          tram.sections.some((s) => Math.hypot(s.x - x, s.z - z) < 215);
        if (!seen && !(tram.on && tram.next === 0)) {
          tram.on = true;
          tram.next = 0;
          tram.wait = tram.doors = 0;
          tram.speed = cruise;
          tram.d = Math.max(tramLength, tram.stops[0] - 230);
          place(tram);
        }
      }
      if (tram.wait > 0) {
        // The doors stay open for whoever stands in them, and at the last
        // stop until the stowaway has got off.
        if (tram.on && inside && (guest.door || tram.next >= tram.stops.length))
          tram.wait = Math.max(tram.wait, shut + 1);
        const open = tram.on && tram.wait > shut && tram.wait < dwell - 0.4;
        tram.doors = Math.min(
          1,
          Math.max(0, tram.doors + (open ? dt : -dt) / 1.1),
        );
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
      // A cat beside the rails is on its platform, a rider there is in the way.
      const width = guest ? 1.4 : 2.1;
      for (let s = 0; s < reach && !inside; s += guest ? 0.7 : 1.5) {
        const p = tram.path.sample(tram.d + s);
        if (Math.hypot(p.x - x, p.z - z) < width) {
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
