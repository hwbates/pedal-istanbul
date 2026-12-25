// Teaches the people in public/people to ride the bicycle of public/animals:
//   node scripts/riders.mjs   (after scripts/people.mjs, which forgets it)
// Trunk and head lean, legs are solved down to the pedals and arms to the
// grips. The joints are found from the finished files: a joint is the point
// that two neighbouring bones always carry to the same place.
import { readFileSync, writeFileSync } from "node:fs";
import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";

const FRAMES = 24;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const side = (s) =>
  ["clavicle", "upper", "fore", "hand", "thigh", "calf", "foot", "toe"].map(
    (n) => n + s,
  );
// In the order of scripts/people.mjs.
const names = [
  ...["pelvis", "spine", "spine1", "spine2", "neck", "head"],
  ...side("L"),
  ...side("R"),
];
const up = names.map((n, i) => {
  if (i < 6) return i - 1;
  if (n.startsWith("clavicle")) return names.indexOf("spine2");
  if (n.startsWith("thigh")) return 0;
  return i - 1;
});
const id = (n) => names.indexOf(n);
// The bicycle: middle of a grip, bracket, crank and upper side of a pedal.
const GRIP = V(0.25, 1.033, 0.32),
  BRACKET = V(0, 0.28, -0.1),
  CRANK = 0.17,
  PEDAL = 0.127,
  SADDLE = V(0, 0.925, -0.25);
const START = Math.atan2(0.34, 0.94);

const file = "public/people/people.json";
const list = JSON.parse(readFileSync(file, "utf8"));
for (const entry of list) {
  const path = "public/people/" + entry.file + ".bin";
  const raw = readFileSync(path);
  const [from, length] = entry.layout.table;
  const size = names.length * 12;
  const old = entry.clips.ride ? entry.clips.ride[0] * size : length;
  const table = Float32Array.from(
    new Uint16Array(raw.buffer.slice(raw.byteOffset + from), 0, old),
    DataUtils.fromHalfFloat,
  );
  const bone = (f, b) => {
    const e = table.subarray((f * names.length + b) * 12);
    return new Matrix4().set(...e.slice(0, 12), 0, 0, 0, 1);
  };
  const half = (key) => {
    const [o, n] = entry.layout[key];
    return Float32Array.from(
      new Uint16Array(raw.buffer.slice(raw.byteOffset + o), 0, n),
      DataUtils.fromHalfFloat,
    );
  };
  const bytes = (key) => {
    const [o, n] = entry.layout[key];
    return raw.subarray(o, o + n);
  };
  const at = half("position"),
    joint = bytes("joint"),
    weight = bytes("weight");
  // Where two bones share the skin, their joint is close.
  const seam = (a, b) => {
    const sum = V();
    let total = 0;
    for (let i = 0; i < at.length; i += 4) {
      let p = 0,
        q = 0;
      for (let k = 0; k < 4; k++) {
        if (joint[i + k] === a) p += weight[i + k];
        if (joint[i + k] === b) q += weight[i + k];
      }
      const w = Math.min(p, q);
      sum.add(V(...at.subarray(i, i + 3)).multiplyScalar(w));
      total += w;
    }
    return total ? sum.divideScalar(total) : null;
  };
  const count = table.length / size;
  const pivot = names.map((_, b) => {
    const a = up[b];
    if (a < 0) return V();
    const guess = seam(a, b);
    // Least squares over all frames, held near the seam along a hinge.
    const hold = 0.02,
      A = [hold, 0, 0, 0, hold, 0, 0, 0, hold],
      r = guess.toArray().map((v) => v * hold);
    for (let f = 0; f < count; f++) {
      const p = bone(f, a).elements,
        q = bone(f, b).elements;
      for (let row = 0; row < 3; row++) {
        const d = [0, 1, 2].map((c) => p[c * 4 + row] - q[c * 4 + row]),
          t = q[12 + row] - p[12 + row];
        for (let i = 0; i < 3; i++) {
          r[i] += d[i] * t;
          for (let j = 0; j < 3; j++) A[i * 3 + j] += d[i] * d[j];
        }
      }
    }
    const m = new Matrix4();
    m.set(
      ...A.slice(0, 3),
      0,
      ...A.slice(3, 6),
      0,
      ...A.slice(6),
      0,
      0,
      0,
      0,
      1,
    );
    return V(...r).applyMatrix4(m.invert());
  });
  // Standing at ease is where every posture starts.
  const rest = names.map((_, b) => bone(entry.clips.idle[0], b));
  const turn = rest.map((m) => new Quaternion().setFromRotationMatrix(m));
  const place = (n) => pivot[id(n)].clone().applyMatrix4(rest[id(n)]);
  const tilt = (a) => new Quaternion().setFromAxisAngle(V(1, 0, 0), a);
  const lean = [0.3, 0.42, 0.5, 0.56, 0.36, 0.06];

  const hips = place("thighL").add(place("thighR")).multiplyScalar(0.5);
  const leg = [
    ["thigh", "calf"],
    ["calf", "foot"],
  ].map(([a, b]) => place(a + "L").distanceTo(place(b + "L")));
  let worst = 0;
  const frames = [];
  for (let f = 0; f < FRAMES; f++) {
    const angle = (f / FRAMES) * Math.PI * 2;
    const now = turn.map((q) => q.clone());
    const spot = [];
    for (let b = 0; b < 6; b++) now[b].premultiply(tilt(lean[b]));
    // The hips sit on the saddle and rock a little with the pedals.
    const seat = SADDLE.clone().add(V(0, 0.075, 0));
    const carry = (b, p) =>
      p.clone().sub(pivot[b]).applyQuaternion(now[b]).add(spot[b]);
    const mid = pivot[id("thighL")]
      .clone()
      .add(pivot[id("thighR")])
      .multiplyScalar(0.5);
    spot[0] = seat.clone().sub(mid.sub(pivot[0]).applyQuaternion(now[0]));
    for (let b = 1; b < 6; b++) spot[b] = carry(b - 1, pivot[b]);
    function swing(b, child, to) {
      const now_ = child.clone().sub(pivot[b]).applyQuaternion(now[b]);
      now[b].premultiply(
        new Quaternion().setFromUnitVectors(
          now_.normalize(),
          to.clone().sub(spot[b]).normalize(),
        ),
      );
    }
    // Two bones from `a` over `b` to the point `to`, the bend towards `pole`.
    function solve(a, b, c, to, pole) {
      const l1 = pivot[a].distanceTo(pivot[b]),
        l2 = pivot[b].distanceTo(pivot[c]);
      const d = to.clone().sub(spot[a]);
      const far = d.length();
      const l = Math.min(far, (l1 + l2) * 0.995);
      d.normalize();
      const k = (l1 * l1 + l * l - l2 * l2) / (2 * l);
      const n = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
      const mid = spot[a]
        .clone()
        .addScaledVector(d, k)
        .addScaledVector(n, Math.sqrt(Math.max(0, l1 * l1 - k * k)));
      swing(a, pivot[b], mid);
      spot[b] = carry(a, pivot[b]);
      now[b].copy(now[a]).multiply(turn[a].clone().invert()).multiply(turn[b]);
      swing(b, pivot[c], spot[a].clone().addScaledVector(d, l));
      spot[c] = carry(b, pivot[c]);
      return far / (l1 + l2);
    }
    for (const [s, k] of [
      ["L", 1],
      ["R", -1],
    ]) {
      const c = id("clavicle" + s),
        u = id("upper" + s),
        e = id("fore" + s),
        h = id("hand" + s);
      now[c].premultiply(tilt(lean[3]));
      spot[c] = carry(3, pivot[c]);
      spot[u] = carry(c, pivot[u]);
      now[u].premultiply(tilt(lean[3]));
      const grip = V(GRIP.x * k, GRIP.y, GRIP.z);
      const wrist = grip.clone().add(V(0.008 * k, 0.045, -0.085));
      solve(u, e, h, wrist, V(0.75 * k, -0.65, -0.35));
      // Palms down: half of the turn is made by the forearm.
      const along = wrist.clone().sub(spot[e]).normalize();
      now[e].premultiply(new Quaternion().setFromAxisAngle(along, -k * 0.6));
      now[h].copy(now[e]).multiply(turn[e].clone().invert()).multiply(turn[h]);
      now[h].premultiply(new Quaternion().setFromAxisAngle(along, -k * 0.7));
      const knuckles = V(0.05 * k, -0.32, 1).normalize();
      now[h].premultiply(new Quaternion().setFromUnitVectors(along, knuckles));

      const t = id("thigh" + s),
        w = id("calf" + s),
        a = id("foot" + s),
        o = id("toe" + s);
      spot[t] = carry(0, pivot[t]);
      now[t].premultiply(tilt(-0.6));
      const phase = START + angle + (s === "L" ? Math.PI : 0);
      const ball = V(
        PEDAL * k,
        BRACKET.y - CRANK * Math.cos(phase) + 0.012 + 0.032,
        BRACKET.z - CRANK * Math.sin(phase),
      );
      // Heel a little up behind, a little down in front.
      const pitch = 0.2 + 0.16 * Math.sin(phase);
      now[a].premultiply(tilt(pitch));
      now[o].premultiply(tilt(pitch * 0.6));
      const ankle = ball
        .clone()
        .sub(pivot[o].clone().sub(pivot[a]).applyQuaternion(now[a]));
      const keep = now[a].clone();
      worst = Math.max(worst, solve(t, w, a, ankle, V(0.1 * k, 0.35, 1)));
      now[a].copy(keep);
      spot[o] = carry(a, pivot[o]);
    }
    for (let b = 0; b < names.length; b++) {
      const m = new Matrix4().makeRotationFromQuaternion(now[b]);
      m.setPosition(
        spot[b].clone().sub(pivot[b].clone().applyQuaternion(now[b])),
      );
      const e = m.elements;
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 4; c++)
          frames.push(DataUtils.toHalfFloat(e[c * 4 + r]));
    }
  }
  const ride = Uint16Array.from(frames);
  entry.clips.ride = [old / size, FRAMES];
  entry.layout.table = [from, old + ride.length];
  writeFileSync(
    path,
    Buffer.concat([raw.subarray(0, from + old * 2), Buffer.from(ride.buffer)]),
  );
  // Do neighbouring bones really meet in the joints that were found?
  let gap = 0;
  for (let f = 0; f < count; f++)
    for (let b = 1; b < names.length; b++)
      gap = Math.max(
        gap,
        pivot[b]
          .clone()
          .applyMatrix4(bone(f, b))
          .distanceTo(pivot[b].clone().applyMatrix4(bone(f, up[b]))),
      );
  console.log(
    entry.file.padEnd(20),
    "bacak",
    (leg[0] + leg[1]).toFixed(3),
    "kalça",
    hips.y.toFixed(2),
    "en uzun",
    worst.toFixed(3),
    "eklem hatası",
    gap.toFixed(4),
  );
}
writeFileSync(file, JSON.stringify(list));
