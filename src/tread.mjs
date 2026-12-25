/**
 * Where the four paws of a cat are. A paw on the ground stays where it is
 * while the body goes over it; then it swings forward to the next place.
 * Local metres: +z is ahead, +x is left. `turn` counts like the bicycle,
 * positive to the right.
 */
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);

// Steps a second for one paw, by speed: stroll, walk, trot, gallop.
const pace = [
  [0, 1.2],
  [0.5, 1.6],
  [1.3, 2.5],
  [3, 3.2],
  [7.2, 3.6],
];
function often(v) {
  const i = Math.max(
    1,
    pace.findIndex(([s]) => s >= v),
  );
  const [a, b] = v > 7.2 ? pace.slice(-2) : [pace[i - 1], pace[i]];
  return mix(a[1], b[1], ramp(v, a[0], b[0]));
}

/** @type {Record<'frontL'|'frontR'|'hindL'|'hindR', number[]>} */
export const places = {
  frontL: [0.044, 0.13],
  frontR: [-0.044, 0.13],
  hindL: [0.048, -0.128],
  hindR: [-0.048, -0.128],
};
/** @typedef {{x:number,z:number,away:number,lift:number,pitch:number,planted:boolean}} Foot */
export const newTread = () => ({ beat: 0 });

/** @param {{beat:number}} state @param {number} dt @param {number} speed @param {number} turn @param {typeof places} stand */
export function tread(state, dt, speed, turn, stand = places) {
  const quick = Math.max(Math.abs(speed), Math.abs(turn) * 0.16, 1e-4);
  const freq = often(quick),
    trot = smooth(ramp(quick, 1.4, 2.6)),
    run = smooth(ramp(quick, 3.4, 5));
  state.beat = (state.beat + freq * dt) % 1;
  // How far a paw goes back under the body before it has to let go.
  const reach = mix(0.29, 0.37, run),
    duty = Math.min(0.68, (reach * freq) / quick),
    down = duty / freq,
    up = (1 - duty) / freq;
  const later = {
    hindL: 0,
    frontL: mix(mix(0.25, 0.5, trot), 0.48, run),
    hindR: mix(0.5, 0.1, run),
    frontR: mix(mix(0.75, 1, trot), 0.6, run),
  };
  const feet =
    /** @type {Record<'frontL'|'frontR'|'hindL'|'hindR', Foot>} */ ({});
  for (const [name, [x, z]] of Object.entries(stand)) {
    // Walking cats set their paws close to one line.
    const X = x * mix(1, 0.62, ramp(Math.abs(speed), 0.2, 1));
    const vx = turn * z,
      vz = -speed - turn * X;
    const p = (((state.beat - later[name]) % 1) + 1) % 1;
    if (p < duty) {
      const t = (p / duty - 0.5) * down;
      const off = smooth(ramp(p / duty, 0.62, 1));
      feet[name] = {
        x: X + vx * t,
        z: z + vz * t,
        away: vz * t,
        lift: 0,
        pitch: 0.55 * off,
        planted: true,
      };
      continue;
    }
    // The swing leaves and meets the ground at the speed of the ground.
    const u = (p - duty) / (1 - duty),
      m = Math.min(up, down * 1.2),
      h = (1 + 2 * u) * (1 - u) ** 2,
      g = u * (1 - u) ** 2 - u * u * (1 - u),
      t = (down / 2) * (h - (1 - h)) + m * g;
    feet[name] = {
      x: X + vx * t,
      z: z + vz * t,
      away: vz * t,
      lift: mix(0.036, 0.062, run) * Math.sin(Math.PI * u ** 0.8),
      pitch:
        u < 0.3
          ? mix(0.55, 1.05, smooth(u / 0.3))
          : u < 0.85
            ? mix(1.05, -0.25, smooth((u - 0.3) / 0.55))
            : mix(-0.25, 0, smooth((u - 0.85) / 0.15)),
      planted: false,
    };
  }
  return { feet, beat: state.beat, frontL: later.frontL, trot, run };
}

/**
 * Two bones that reach for a point: angles from straight down, positive ahead.
 * `bend` is 1 for a knee that points ahead and -1 for an elbow.
 */
export function bendTo(z, y, a, b, bend) {
  const far = Math.min(
    a + b - 1e-4,
    Math.max(Math.abs(a - b) + 1e-4, Math.hypot(z, y)),
  );
  const aim = Math.atan2(z, -y);
  const open = Math.acos((a * a + far * far - b * b) / (2 * a * far));
  const first = aim + bend * open;
  const tz = far * Math.sin(aim) - a * Math.sin(first),
    ty = far * Math.cos(aim) - a * Math.cos(first);
  return [first, Math.atan2(tz, ty)];
}
