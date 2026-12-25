import * as T from "three";
import { night } from "./hour";
import { takeOff, wing } from "./flight.mjs";
import type { Act, Herd } from "./herd";
import { random } from "./math.mjs";
import { lite } from "./quality";
import { heightAt } from "./terrain.mjs";
import type { City, P } from "./world";

const SEEN = lite ? 48 : 70,
  NEAR = lite ? 7 : 13;
type Bird = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  stage: string;
  time: number;
  dir: number;
  spread: number;
  angle: number;
  coat: number;
  size: number;
  /** On the ground: what it does, for how long, where it goes. */
  does: string;
  left: number;
  to: P;
  way: number;
  clock: number;
  spot: { x: number; y: number; z: number };
  bank: number;
};

/** Pigeons in the street and gulls above the roofs and on the lamps. */
export function birds(
  city: City,
  beasts: Herd,
  ground: (x: number, z: number) => number,
  cars: { x: number; z: number; speed: number }[],
) {
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler(0, 0, 0, "YXZ"),
    at = new T.Vector3(),
    size = new T.Vector3();
  function put(b: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    roll: number;
    size: number;
  }) {
    e.set(-b.pitch, b.yaw, b.roll);
    return m.compose(
      at.set(b.x, b.y, b.z),
      q.setFromEuler(e),
      size.setScalar(b.size),
    );
  }

  // ------------------------------------------------------------- pigeons
  const flocks = city.pigeons.map(({ p, n, along }, i) => ({
    p,
    n,
    along,
    seed: city.seed ^ Math.imul(i + 11, 2246822519),
    birds: undefined as Bird[] | undefined,
    roof: 0,
    quiet: 99,
  }));
  type Flock = (typeof flocks)[number];
  function gather(f: Flock) {
    const rng = random(f.seed);
    const [x, z] = f.p,
      base = heightAt(city.terrain, x, z);
    f.roof = base + 9;
    for (const b of city.buildings)
      if (Math.hypot(b.p[0][0] - x, b.p[0][1] - z) < 24)
        f.roof = Math.max(f.roof, b.base + b.floors * 3.25 + 1.5);
    f.birds = [];
    for (let i = 0; i < (lite ? Math.ceil(f.n * 0.6) : f.n); i++) {
      const r = 1.35 * Math.sqrt(rng()),
        a = rng() * 6.283;
      const u = x + Math.sin(a) * r,
        v = z + Math.cos(a) * r,
        y = ground(u, v);
      if (!(y < base + 0.4)) continue;
      const spot = { x: u, y, z: v };
      f.birds.push({
        ...spot,
        spot,
        vx: 0,
        vy: 0,
        vz: 0,
        stage: "ground",
        time: 0,
        dir: 0,
        spread: 0,
        angle: rng() * 6.283,
        // Mostly grey; a white or a brown one here and there.
        coat: [0, 1, 0, 1, 2, 3, 0, 1, 5, 4][Math.floor(rng() * 10)],
        size: 0.95 + rng() * 0.12,
        does: "peck",
        left: rng() * 2,
        to: [u, v],
        way: 0,
        clock: rng() * 5,
        bank: 0,
      });
    }
  }
  function peck(f: Flock, b: Bird, dt: number, alarm: boolean) {
    b.clock += dt;
    b.left -= dt;
    if (alarm && b.does !== "walk") b.does = "alert";
    else if (b.does === "alert") b.left = 0;
    if (b.does === "walk") {
      const dx = b.to[0] - b.x,
        dz = b.to[1] - b.z,
        l = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const swing = Math.atan2(
        Math.sin(yaw - b.angle),
        Math.cos(yaw - b.angle),
      );
      b.angle += swing * (1 - Math.exp(-9 * dt));
      const step = Math.min(l, 0.42 * dt) * Math.max(0, Math.cos(swing));
      if (l > 0.01) {
        b.x += (dx / l) * step;
        b.z += (dz / l) * step;
        b.way += step;
      }
      const y = ground(b.x, b.z);
      if (Math.abs(y - b.y) < 0.4) b.y = y;
      if (l < 0.02 || b.left <= 0) b.left = 0;
    }
    if (b.left <= 0 && !alarm) {
      const r = Math.random();
      if (r < 0.45) {
        b.does = "peck";
        b.left = 2.4 * (1 + Math.floor(Math.random() * 3));
        b.clock = 0;
      } else if (r < 0.9) {
        const a = Math.random() * 6.283,
          far = Math.random() * 1.3;
        const to: P = [f.p[0] + Math.sin(a) * far, f.p[1] + Math.cos(a) * far];
        if (Math.abs(ground(...to) - b.y) < 0.3) {
          b.does = "walk";
          b.to = to;
          b.left = 6;
        }
      } else {
        b.does = r < 0.95 ? "preen" : "stand";
        b.left = 4;
        b.clock = 0;
      }
    }
  }
  function drawPigeon(b: Bird, dist: number, dt: number) {
    let act: Act,
      pitch = 0;
    if (b.stage === "ground") {
      act = [
        b.does,
        beasts.rounds("pigeon", b.does, b.does === "walk" ? b.way : b.clock),
      ];
      b.bank = 0;
    } else {
      const flat = Math.hypot(b.vx, b.vz);
      const yaw = flat > 0.3 ? Math.atan2(b.vx, b.vz) : b.angle;
      const swing = Math.atan2(
        Math.sin(yaw - b.angle),
        Math.cos(yaw - b.angle),
      );
      b.angle += swing * (1 - Math.exp(-8 * dt));
      const lean = dt > 0 ? T.MathUtils.clamp(-swing * 3, -0.8, 0.8) : 0;
      b.bank = T.MathUtils.damp(b.bank, lean, 5, dt);
      pitch = Math.atan2(b.vy, Math.max(flat, 2)) * 0.35;
      const clip =
        b.stage === "up" && b.time < 1.1
          ? "rise"
          : b.stage === "land" && b.y < b.spot.y + 2.2
            ? "land"
            : b.stage === "round" && Math.sin(b.time * 1.1 + b.spread) > 0.7
              ? "glide"
              : "fly";
      b.clock += dt;
      act = [clip, beasts.rounds("pigeon", clip, b.clock)];
    }
    beasts.add(
      "pigeon",
      put({ ...b, yaw: b.angle, pitch, roll: b.bank }),
      b.coat,
      dist < NEAR,
      act,
    );
  }

  // --------------------------------------------------------------- gulls
  const rng = random(city.seed ^ 90210);
  type Soarer = {
    x: number;
    z: number;
    y: number;
    r: number;
    pace: number;
    phase: number;
    coat: number;
  };
  const soaring: Soarer[] = [];
  function soar(x: number, z: number, y: number) {
    const r = 9 + rng() * 15;
    soaring.push({
      x,
      z,
      y,
      r,
      pace: ((6 + rng() * 2.5) / r) * (rng() < 0.5 ? 1 : -1),
      phase: rng() * 50,
      coat: Number(rng() < 0.22),
    });
  }
  const { near: quay } = city.shore;
  let left = 0;
  for (let i = 1; i < quay.length; i++) {
    const [a, b] = [quay[i - 1], quay[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (left += l; left > 26; left -= 26) {
      const t = rng();
      soar(
        a[0] + (b[0] - a[0]) * t + (rng() - 0.35) * 40,
        a[1] + (b[1] - a[1]) * t - rng() * 40,
        5 + rng() * 15,
      );
    }
  }
  // They know where the ferry stirs up the water.
  for (const { to } of city.piers)
    for (let i = 0; i < 7; i++)
      soar(
        to[0] + (rng() - 0.5) * 26,
        to[1] + (rng() - 0.5) * 26,
        6 + rng() * 9,
      );
  const [x0, z0, x1, z1] = city.box;
  for (let x = x0 + 50; x < x1; x += 85)
    for (let z = z0 + 50; z < z1; z += 85) {
      const u = x + (rng() - 0.5) * 60,
        v = z + (rng() - 0.5) * 60;
      if (city.water.length && heightAt(city.terrain, u, v) < 0.5) continue;
      soar(u, v, heightAt(city.terrain, u, v) + 27 + rng() * 22);
    }
  const perched = city.lights
    .filter(({ p }) =>
      quay.some((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) < 75),
    )
    .filter(() => rng() < 0.4)
    .map(({ p, angle }) => ({
      // On the head of the lamp, out over the road.
      x: p[0] - Math.sin(angle) * 1.6,
      z: p[1] - Math.cos(angle) * 1.6,
      y: heightAt(city.terrain, ...p) + 6.62,
      yaw: rng() * 6.283,
      clock: rng() * 30,
      coat: Number(rng() < 0.2),
    }));

  return {
    tick(dt: number, time: number, x: number, z: number, speed: number) {
      let alive = false;
      // A cat that creeps up gets closer than a bicycle.
      const scare = 1.7 + Math.min(3.2, Math.abs(speed) * 0.75);
      // Pigeons sleep under the eaves, and only a few gulls stay up.
      const late = night.value > 0;
      for (const f of late ? [] : flocks) {
        const far = Math.hypot(f.p[0] - x, f.p[1] - z);
        if (far > SEEN) {
          f.birds = undefined;
          f.quiet = 99;
          continue;
        }
        alive = true;
        if (!f.birds) gather(f);
        const car = cars.some(
          (c) => c.speed > 0.5 && Math.hypot(c.x - f.p[0], c.z - f.p[1]) < 6.5,
        );
        f.quiet = far < 15 || car ? 0 : f.quiet + dt;
        const sitting = f.birds!.filter((b) => b.stage === "ground");
        const flush =
          car || sitting.some((b) => Math.hypot(b.x - x, b.z - z) < scare);
        const alarm = far < scare + 3;
        if (flush && sitting.length) {
          // Along the street, away from whoever comes.
          const s = Math.sin(f.along),
            c = Math.cos(f.along);
          const away = (f.p[0] - x) * s + (f.p[1] - z) * c >= 0;
          for (const b of sitting) {
            takeOff(
              b,
              f.along + (away ? 0 : Math.PI) + (Math.random() - 0.5) * 0.5,
              (Math.random() - 0.5) * 5,
            );
            // Not all at once.
            b.y += Math.random() * 0.1;
            b.vy += Math.random() * 1.4;
          }
        }
        const home = { x: f.p[0], z: f.p[1], roof: f.roof };
        for (const b of f.birds!) {
          if (b.stage === "ground") peck(f, b, dt, alarm);
          else wing(b, home, b.spot, dt, f.quiet > 1);
          drawPigeon(b, Math.hypot(b.x - x, b.z - z), dt);
        }
      }
      for (const [i, g] of soaring.entries()) {
        if (late && i % 5) continue;
        if (Math.hypot(g.x - x, g.z - z) > 190) continue;
        alive = true;
        const a = g.phase + time * g.pace;
        const drift = Math.sin(time * 0.05 + g.phase) * 7;
        const flap = T.MathUtils.smoothstep(
          Math.sin(time * 0.41 + g.phase * 3),
          0.25,
          0.55,
        );
        const px = g.x + drift + Math.sin(a) * g.r,
          pz = g.z + Math.cos(a) * g.r,
          v = Math.abs(g.pace) * g.r;
        beasts.add(
          "gull",
          put({
            x: px,
            y: g.y + Math.sin(time * 0.23 + g.phase) * 2.2,
            z: pz,
            yaw: a + (g.pace > 0 ? Math.PI / 2 : -Math.PI / 2),
            pitch: 0.03,
            // Leans into its circle.
            roll: -Math.sign(g.pace) * Math.atan((v * v) / (9.8 * g.r)),
            size: 1.25,
          }),
          g.coat,
          Math.hypot(px - x, pz - z) < NEAR * 2.4,
          ["glide", beasts.rounds("gull", "glide", time + g.phase)],
          ["fly", beasts.rounds("gull", "fly", time + g.phase)],
          1 - flap,
        );
      }
      for (const g of perched) {
        const far = Math.hypot(g.x - x, g.z - z);
        if (far > 80) continue;
        alive = true;
        const clip = (time + g.clock) % 22 < 5 ? "preen" : "stand";
        beasts.add(
          "gull",
          put({ ...g, pitch: 0, roll: 0, size: 1.2 }),
          g.coat,
          far < NEAR,
          [clip, beasts.rounds("gull", clip, (time + g.clock) % 22)],
        );
      }
      return alive;
    },
  };
}
