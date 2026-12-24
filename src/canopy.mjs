import { random } from "./math.mjs";

// A separate stream keeps new crown parameters from changing tree positions.
export function crownProfile(id, seed, spec) {
  const r = random(Math.imul(id ^ seed, 0x9e3779b1));
  const range = ([lo, hi]) => +(lo + (hi - lo) * r()).toFixed(3);
  const conifer = spec.shape === "spire";
  return {
    fork: range(spec.fork ?? (conifer ? [0.17, 0.23] : [0.28, 0.38])),
    density: range(spec.density ?? [0.74, 0.94]),
    phase: range([0, 2 * Math.PI]),
    lean: range(conifer ? [0.004, 0.017] : [0.018, 0.063]),
    warmth: range(spec.warmth ?? [0.05, 0.23]),
  };
}
export function daylight(o) {
  if (
    !Number.isFinite(o.azimuth) ||
    !(o.altitude > 0 && o.altitude < 90) ||
    ![o.direct, o.ambient, o.haze].every((x) => Number.isFinite(x) && x >= 0)
  )
    throw Error("Geçersiz gün ışığı ayarı");
  const a = (o.azimuth * Math.PI) / 180,
    e = (o.altitude * Math.PI) / 180;
  return {
    ...o,
    direction: [
      Math.sin(a) * Math.cos(e),
      Math.sin(e),
      -Math.cos(a) * Math.cos(e),
    ],
  };
}
