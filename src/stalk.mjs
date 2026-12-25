/**
 * How a cat gets about. `ground(x, z)` gives the height of whatever stands at a
 * point, Infinity for what nobody climbs. Heights are absolute, angles count
 * like those of the bicycle: forward is (sin a, -cos a).
 */
const STEP = 0.3; // what a cat walks up without a thought
const GRAB = 0.5; // what its paws still reach at the end of a leap
export const LEAP = 5.7; // m/s, enough for a car roof
const GRAVITY = 11;
export const pace = { walk: 1.35, run: 7.2, back: -0.7 };

const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);

export const newCat = (x, z, angle, y) => ({
  x,
  z,
  y,
  angle,
  turn: 0,
  speed: 0,
  rise: 0,
  air: false,
  /** Metres walked since the start. */
  way: 0,
});

/** input: { steer: -1..1, go, run, back, jump } */
export function stalk(cat, input, dt, ground, roof = () => Infinity) {
  const want = input.go
    ? input.run
      ? pace.run
      : pace.walk
    : input.back
      ? pace.back
      : 0;
  // In the air there is nothing to push against.
  if (!cat.air) cat.speed = damp(cat.speed, want, input.go ? 3.2 : 7, dt);
  if (Math.abs(cat.speed) < 0.02 && !want) cat.speed = 0;
  const nimble = 2.7 - 0.9 * Math.min(1, Math.abs(cat.speed) / pace.run);
  cat.turn = damp(cat.turn, input.steer * nimble, 12, dt);
  cat.angle += cat.turn * dt;
  if (input.jump && !cat.air) {
    cat.air = true;
    cat.rise = LEAP;
    if (input.go) cat.speed = Math.max(cat.speed, 3.4);
  }

  const reach = cat.air ? GRAB : STEP;
  const climbs = (x, z) => ground(x, z) <= cat.y + reach;
  const free = climbs(cat.x, cat.z);
  const far = Math.abs(cat.speed) * dt,
    n = Math.ceil(far / 0.08) || 0;
  for (let i = 0; i < n; i++) {
    const step = far / n;
    let moved = false;
    // Along a wall rather than into it; the further off course, the slower.
    for (const off of [0, 0.5, -0.5, 1, -1, 1.4, -1.4]) {
      const a = cat.angle + off + (cat.speed < 0 ? Math.PI : 0),
        s = step * Math.cos(off);
      const x = cat.x + Math.sin(a) * s,
        z = cat.z - Math.cos(a) * s;
      // Whoever is stuck in something may leave it, but not enter a house.
      if (climbs(x, z) || (!free && ground(x, z) < Infinity)) {
        cat.x = x;
        cat.z = z;
        cat.way += s;
        if (off) cat.speed *= 1 - 0.04 * Math.abs(off);
        moved = true;
        break;
      }
    }
    if (!moved) {
      // A leap goes on upwards along the obstacle, and over its edge.
      if (!cat.air) cat.speed = 0;
      break;
    }
  }

  const floor = ground(cat.x, cat.z);
  const known = floor <= cat.y + reach;
  if (!cat.air) {
    if (!known) return cat;
    if (floor < cat.y - 0.32) {
      cat.air = true;
      cat.rise = 0;
    } else cat.y = damp(cat.y, floor, 22, dt);
  }
  if (cat.air) {
    cat.rise -= GRAVITY * dt;
    cat.y += cat.rise * dt;
    const top = roof(cat.x, cat.z) - 0.34;
    if (cat.y > top) {
      cat.y = top;
      cat.rise = Math.min(0, cat.rise);
    }
    if (known && cat.rise <= 0 && cat.y <= floor) {
      cat.y = floor;
      cat.air = false;
      cat.rise = 0;
    }
  }
  return cat;
}
