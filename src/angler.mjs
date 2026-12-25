/**
 * The angler beside the ferry pier of Fener. A cat that sits still next to him
 * long enough gets a horse mackerel. He is invented; the quay is not.
 */
import { heightAt } from "./terrain.mjs";
import { near } from "./math.mjs";

/** The part of the shore where he sits, and how far along it. */
const SHORE = [
  [372.88, -167.86],
  [363.51, -176.39],
];
const ALONG = 8.7;
/** Kerb of the quay, and what its stones stand above the ground. */
export const KERB = { width: 0.7, height: 0.16 };
export const WATER = -0.9;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// In his own frame: x to his left, y up from the kerb, z out over the water.
export const ROD = { butt: [0.02, 0.6, 0.16], length: 3.3, low: 0.4, high: 1 };
const HANDS = { left: 0.16, right: 0.42 };
export const BUCKET = { x: -0.62, z: 0.08, r: 0.17, h: 0.3 };
/** Where he takes the fish off the line, and where he lets go of it. */
const TAKE = [-0.08, 1.04, 0.46],
  SWING = [-0.34, 0.8, 0.3],
  FLING = [-0.62, 1.06, 0.26];
export const RELEASE = 0.62;
/** Seconds: a turn of quiet fishing, a bite, landing and throwing, the flight. */
export const TIME = { fish: 5, bite: 1.9, haul: 3.6, fly: 0.75, eat: 3.4 };

/** How he stands up to the fish at u (0..1) of landing and throwing it. */
export function haul(u) {
  const up = smooth(0.02, 0.3, u) * (1 - smooth(0.7, 0.96, u)),
    free = smooth(0.24, 0.36, u) * (1 - smooth(0.76, 0.94, u));
  let hand = TAKE;
  if (u > 0.4) hand = mix(TAKE, SWING, smooth(0.4, 0.5, u));
  if (u > 0.5) hand = mix(SWING, FLING, smooth(0.5, 0.63, u));
  return {
    angle: ROD.low + (ROD.high - ROD.low) * up,
    /** How far his right hand has left the rod, and where it is then. */
    free,
    hand,
    look: -0.3 * smooth(0.4, 0.56, u) * (1 - smooth(0.8, 0.96, u)),
  };
}
/** A point of the rod, `s` metres from its butt; it bends towards the tip. */
export function along(angle, s, bend = 0) {
  const k = s / ROD.length,
    a = angle - bend * k;
  return [
    ROD.butt[0],
    ROD.butt[1] + Math.sin(a) * s,
    ROD.butt[2] + Math.cos(a) * s,
  ];
}
export const grips = (angle) => ({
  left: along(angle, HANDS.left),
  right: along(angle, HANDS.right),
});

/** Where the float lies, below the tip of the resting rod. */
export function floatAt(ground) {
  const [x, , z] = along(ROD.low, ROD.length);
  return [x, WATER - ground, z + 0.25];
}
/** The end of the line while he lands the fish: float, hand, float again. */
export function lineEnd(u, rest) {
  if (u >= RELEASE)
    return mix(FLING, rest, smooth(RELEASE, 0.98, u)).map((v, i) =>
      i === 1 ? v + 0.7 * Math.sin(Math.PI * smooth(RELEASE, 0.98, u)) : v,
    );
  const k = smooth(0.04, 0.38, u),
    { hand } = haul(u);
  const p = mix(rest, hand, k);
  p[2] += 0.5 * Math.sin(Math.PI * k);
  return p;
}

/** @param {any} city */
export function angler(city) {
  const [a, b] = SHORE,
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    dx = (b[0] - a[0]) / l,
    dz = (b[1] - a[1]) / l;
  // The city may one day be drawn again with another shore.
  const line = city.shore.near;
  if (
    !line
      .slice(1)
      .some(
        (q, i) =>
          near(
            [a[0] + dx * ALONG, a[1] + dz * ALONG],
            /** @type {any} */ (line[i]),
            q,
          ) < 0.1,
      )
  )
    return;
  // Out over the water is to the right of the way from a to b.
  const out = [-dz, dx],
    x = a[0] + dx * ALONG - out[0] * 0.5,
    z = a[1] + dz * ALONG - out[1] * 0.5,
    yaw = Math.atan2(out[0], out[1]),
    y = heightAt(city.terrain, x, z) + KERB.height;
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  /** @returns {[number, number]} */
  const at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  /** @returns {[number, number]} */
  const local = (p, q) => [
    (p - x) * c - (q - z) * s,
    (p - x) * s + (q - z) * c,
  ];
  // Whom he shares the place with: a cat that knows him already.
  const [fx, fz] = at(-0.98, -0.72);
  return {
    x,
    y,
    z,
    yaw,
    at,
    local,
    float: floatAt(y),
    friend: { x: fx, z: fz, yaw: yaw + 0.55 },
    /** What a cat has to walk round or can stand on. */
    solid(p, q) {
      const [u, v] = local(p, q);
      if (Math.hypot(u, v + 0.02) < 0.3) return Infinity;
      if (Math.hypot(u - BUCKET.x, v - BUCKET.z) < BUCKET.r + 0.05)
        return Infinity;
      if (Math.abs(u - 0.6) < 0.23 && Math.abs(v + 0.05) < 0.16)
        return y + 0.24;
      return -Infinity;
    },
  };
}

export const newDay = () => ({
  /** @type {'wait' | 'bite' | 'haul' | 'lie' | 'eat'} */
  stage: "wait",
  time: 0,
  /** Seconds that a cat has sat beside him. */
  patience: 0,
  /** Fish given so far, and how much of the last one is eaten. */
  given: 0,
  eaten: 0,
  /** @type {{ x: number, y: number, z: number, angle: number } | undefined} */
  spot: undefined,
});
/** Later fish take longer: he wants to take some home. */
export const enough = (given) => (given ? 14 : 6);
const CLOSE = 2.4,
  MOUTH = 0.2;

/**
 * One moment beside him. `cat` is { x, y, z, angle, speed, air }, or undefined
 * for a bicycle; `ground` finds the place where the fish may land.
 */
export function wait(day, dt, place, cat, ground) {
  day.time += dt;
  const go = (stage) => {
    day.stage = stage;
    day.time = 0;
  };
  const far = cat ? Math.hypot(cat.x - place.x, cat.z - place.z) : Infinity,
    calm = !!cat && !cat.air && Math.abs(cat.speed) < 0.05;
  if (day.stage === "wait") {
    if (far < CLOSE && calm && Math.abs(cat.y - place.y) < 0.6)
      day.patience += dt;
    else day.patience = Math.max(0, day.patience - dt * (far < CLOSE ? 1 : 4));
    // He finishes his thought first: the clip ends where the next one begins.
    if (day.patience > enough(day.given) && day.time >= TIME.fish) go("bite");
    else if (day.time >= TIME.fish) day.time -= TIME.fish;
  } else if (day.stage === "bite") {
    if (day.time > TIME.bite) go("haul");
  } else if (day.stage === "haul") {
    if (day.time > TIME.haul * RELEASE && !day.spot) {
      // In front of its nose, or beside him if it has gone.
      const near_ = cat && far < 5;
      let best;
      for (const off of near_ ? [0, 0.6, -0.6, 1.2, -1.2, 2, -2, 3] : []) {
        const a = cat.angle + off,
          x = cat.x + Math.sin(a) * 0.28,
          z = cat.z - Math.cos(a) * 0.28,
          y = ground(x, z);
        if (Math.abs(y - cat.y) < 0.25) {
          best = { x, y, z };
          break;
        }
      }
      if (!best) {
        const [x, z] = place.at(-0.9, -1.1);
        best = { x, y: ground(x, z), z };
      }
      day.spot = { ...best, angle: (cat?.angle ?? 0) + 1.35 };
      day.eaten = 0;
    }
    if (day.time > TIME.haul) go("lie");
  } else if (day.spot && (day.stage === "lie" || day.stage === "eat")) {
    const { x, z, y } = day.spot;
    const mouth = cat
      ? Math.hypot(
          cat.x + Math.sin(cat.angle) * MOUTH - x,
          cat.z - Math.cos(cat.angle) * MOUTH - z,
        )
      : Infinity;
    const at = calm && mouth < 0.24 && Math.abs(cat.y - y) < 0.3;
    if (day.stage === "lie") {
      if (at) go("eat");
      // Gulls do not wait for ever.
      else if (day.time > 45 && far > 9) {
        day.spot = undefined;
        day.patience = 0;
        go("wait");
      }
    } else if (!at) go("lie");
    else {
      day.eaten += dt / TIME.eat;
      if (day.eaten >= 1) {
        day.spot = undefined;
        day.given++;
        day.patience = 0;
        go("wait");
      }
    }
  }
  return day;
}
/** Seconds since the fish left his hand, or undefined. */
export const flown = (day) =>
  !day.spot
    ? undefined
    : day.stage === "haul"
      ? day.time - TIME.haul * RELEASE
      : Infinity;
