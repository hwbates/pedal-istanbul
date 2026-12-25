/**
 * How a cat gets about. `ground(x, z)` gives the height of whatever stands at a
 * point, Infinity for what nobody climbs. Heights are absolute, angles count
 * like those of the bicycle: forward is (sin a, -cos a).
 */
const STEP = 0.3; // what a cat walks up without a thought
const GRAB = 0.5; // what its paws still reach at the end of a leap
export const LEAP = 5.7; // m/s, enough for a car roof
const GRAVITY = 11;
const DEEP = 1.7; // a drop that a walking cat stops at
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
  eats: false,
  /** A person walks at another pace and climbs down less. */
  gait: /** @type {typeof pace | undefined} */ (undefined),
  deep: /** @type {number | undefined} */ (undefined),
  /** Where a leap is meant to end. */
  goal: undefined,
  /** Metres walked since the start. */
  way: 0,
});

/**
 * Whatever drives off under somebody takes them along. `car` has x, z and
 * angle, `seat` is where it was a moment ago. Gives the turn, if it moved them.
 */
export function carried(who, car, seat, floor) {
  if (Math.hypot(car.x - seat.x, car.z - seat.z) > 3) return 0;
  const turned = car.angle - seat.angle,
    dx = who.x - seat.x,
    dz = who.z - seat.z,
    s = Math.sin(turned),
    c = Math.cos(turned);
  who.x = car.x + dx * c + dz * s;
  who.z = car.z - dx * s + dz * c;
  who.angle -= turned;
  const y = floor(who.x, who.z, who.y);
  if (y !== undefined && Math.abs(y - who.y) < 0.5) who.y = y;
  return turned;
}

/**
 * input: { steer: -1..1, go, run, back, jump }. `ground` also gets the height
 * of the cat, as one may pass below a plank. `leap(cat)` names the ledge that
 * a leap is meant for, if there is one.
 */
export function stalk(
  cat,
  input,
  dt,
  over,
  roof = () => Infinity,
  leap = /** @type {(cat: any) => any} */ (() => undefined),
) {
  const ground = (x, z) => over(x, z, cat.y);
  const gait = cat.gait ?? pace;
  const want = input.go
    ? input.run
      ? gait.run
      : gait.walk
    : input.back
      ? gait.back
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
    cat.goal = leap(cat);
    if (input.go) cat.speed = Math.max(cat.speed, 3.4);
  }
  if (cat.goal) {
    // It has judged the distance: just as fast as it takes to get there.
    const { x, z, y } = cat.goal,
      far = Math.hypot(x - cat.x, z - cat.z),
      left = cat.rise ** 2 + 2 * GRAVITY * (cat.y - y);
    if (left < 0) cat.goal = undefined;
    else {
      const time = (cat.rise + Math.sqrt(left)) / GRAVITY,
        off = Math.atan2(x - cat.x, cat.z - z) - cat.angle;
      if (far > 0.05)
        cat.angle +=
          Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-16 * dt));
      cat.turn = 0;
      cat.speed = far > 0.02 ? Math.min(5, far / Math.max(time, dt)) : 0;
    }
  }

  const reach = cat.air ? GRAB : STEP;
  const climbs = (x, z) => ground(x, z) <= cat.y + reach;
  const free = climbs(cat.x, cat.z);
  // Walking, it does not step off a roof. Running, it may.
  const careful = !cat.air && !input.run && ground(cat.x, cat.z) > cat.y - 0.32;
  const falls = (x, z) => careful && ground(x, z) < cat.y - (cat.deep ?? DEEP);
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
      if (
        (climbs(x, z) && !falls(x, z)) ||
        (!free && ground(x, z) < Infinity)
      ) {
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
      if (cat.goal) cat.speed = 0;
      cat.goal = undefined;
    }
  }
  return cat;
}
