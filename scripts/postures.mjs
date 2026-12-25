// Teaches the people in public/people to ride the bicycle of public/animals
// and to sit at the tables of a tea house (src/terraces.ts):
//   node scripts/postures.mjs   (after scripts/people.mjs, which forgets them)
// Trunk and head lean, legs are solved down to the pedals and arms to the
// grips. The joints are found from the finished files: a joint is the point
// that two neighbouring bones always carry to the same place.
import { readFileSync, writeFileSync } from "node:fs";
import { ROD, grips, haul } from "../src/angler.mjs";
import { RIM, SEAT, sip } from "../src/tea.mjs";
import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";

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
const mix = (a, b, t) => a + (b - a) * t;
/** What a hand does: wrist, where the knuckles point, turns of arm and hand. */
const hand = (wrist, ahead, arm, palm) => ({ wrist, ahead, arm, palm });
const between = (a, b, t) =>
  hand(
    a.wrist.clone().lerp(b.wrist, t),
    a.ahead.clone().lerp(b.ahead, t).normalize(),
    mix(a.arm, b.arm, t),
    mix(a.palm, b.palm, t),
  );

/** Every posture gives, for a moment 0..1 of its clip, the points to reach. */
function riding(u) {
  const angle = u * Math.PI * 2;
  return {
    lean: [0.3, 0.42, 0.5, 0.56, 0.36, 0.06],
    look: 0,
    // The hips sit on the saddle.
    seat: SADDLE.clone().add(V(0, 0.075, 0)),
    pole: V(0.75, -0.65, -0.35),
    hand: (k) =>
      hand(
        V((GRIP.x + 0.008) * k, GRIP.y + 0.045, GRIP.z - 0.085),
        V(0.05 * k, -0.32, 1),
        0.6,
        0.7,
      ),
    foot(k) {
      const phase = START + angle + (k > 0 ? Math.PI : 0);
      return {
        ball: V(
          PEDAL * k,
          BRACKET.y - CRANK * Math.cos(phase) + 0.012 + 0.032,
          BRACKET.z - CRANK * Math.sin(phase),
        ),
        // Heel a little up behind, a little down in front.
        pitch: 0.2 + 0.16 * Math.sin(phase),
      };
    },
  };
}
const lap = (k) =>
  hand(V(0.135 * k, SEAT + 0.175, 0.2), V(-0.25 * k, -0.35, 1), 0.5, 0.75);
const onTable = (k) =>
  hand(V(0.17 * k, 0.808, 0.355), V(-0.75 * k, -0.03, 0.65), 0.5, 0.8);
const seated = (lean, look, hands) => ({
  lean,
  look,
  seat: V(0, SEAT + 0.088, -0.03),
  pole: V(0.55, -0.8, -0.3),
  hand: hands,
  foot: (k) => ({
    ball: V(0.12 * k, 0.034, k > 0 ? 0.45 : 0.37),
    pitch: k > 0 ? 0 : 0.12,
  }),
});
function drinking(u, mouth) {
  const { reach, lift, tilt, glass } = sip(u, mouth);
  const wave = Math.sin(u * Math.PI * 2);
  // The hand holds the glass between thumb and fingers.
  const ahead = V(mix(0.6, 0.9, lift), 0.22 * lift, mix(0.8, 0.28, lift));
  ahead.normalize();
  const out = V(ahead.z, 0, -ahead.x).normalize();
  const wrist = V(...glass)
    .addScaledVector(ahead, -0.108)
    .addScaledVector(out, -0.03)
    .add(V(0, 0.012 - 0.02 * lift, 0));
  return seated(
    [
      -0.04,
      0.1,
      0.18 + 0.05 * reach,
      0.24 + 0.1 * reach,
      0.2 - 0.06 * lift,
      0.08 + 0.05 * reach * (1 - lift) - 0.2 * tilt,
    ],
    0.16 * wave * (1 - reach),
    (k) =>
      k > 0
        ? onTable(k)
        : between(lap(k), hand(wrist, ahead, 0.1 * lift, 0.1 * lift), reach),
  );
}
function talking(u) {
  const a = u * Math.PI * 2,
    say = Math.max(0, Math.sin(a)) ** 0.7,
    beat = Math.sin(a * 5) * say;
  return seated(
    [
      -0.08,
      0.04,
      0.1,
      0.15 + 0.03 * say,
      0.12,
      0.03 + 0.05 * beat - 0.03 * Math.sin(a * 2),
    ],
    0.13 * Math.sin(a + 1),
    (k) =>
      k > 0
        ? lap(k)
        : between(
            onTable(k),
            hand(
              V(-0.2, 0.93 + 0.03 * beat, 0.34),
              V(0.35, 0.35 + 0.25 * beat, 0.8),
              0,
              -0.5,
            ),
            say,
          ),
  );
}
/** Riding along, swaying a little, now and then a look out of the window. */
function sitting(u) {
  const a = u * Math.PI * 2;
  return seated(
    [
      -0.06,
      0.05,
      0.12 + 0.01 * Math.sin(a * 2),
      0.17 + 0.01 * Math.sin(a * 2),
      0.14,
      0.05 + 0.03 * Math.sin(a),
    ],
    0.2 * Math.sin(a) * Math.abs(Math.sin(a)),
    lap,
  );
}
/** Both hands on a rod that points up over the water. */
function holding(angle) {
  const g = grips(angle);
  const grip = (p, k) => {
    const ahead = V(-0.62 * k, 0.12, 0.78).normalize();
    return hand(
      V(...p)
        .addScaledVector(ahead, -0.085)
        .add(V(0.012 * k, -0.02, 0)),
      ahead,
      0.15,
      0.2,
    );
  };
  return (k) => grip(k > 0 ? g.left : g.right, k);
}
const perched = (lean, look, hands) => ({
  ...seated(lean, look, hands),
  foot: (k) => ({ ball: V(0.17 * k, 0.034, k > 0 ? 0.42 : 0.36), pitch: 0 }),
});
function fishing(u) {
  const a = u * Math.PI * 2;
  return perched(
    [
      -0.02,
      0.12,
      0.2 + 0.012 * Math.sin(a * 2),
      0.26 + 0.015 * Math.sin(a * 2),
      0.18,
      0.04 + 0.05 * Math.sin(a),
    ],
    // Now and then a glance at whoever sits beside the bucket.
    -0.24 * Math.max(0, Math.sin(a - 0.6)) ** 2 * Math.sin(u * Math.PI) ** 0.5,
    holding(ROD.low),
  );
}
function landing(u) {
  const { angle, free, hand: to, look } = haul(u);
  const both = holding(angle);
  const loose = hand(
    V(...to).add(V(-0.02, -0.02, -0.1)),
    V(0.15, 0.25, 1).normalize(),
    0,
    0.1,
  );
  const back = (angle - ROD.low) / (ROD.high - ROD.low);
  return perched(
    [
      -0.02 - 0.06 * back,
      0.12 - 0.1 * back,
      0.2 - 0.08 * back,
      0.26 - 0.08 * back,
      0.18,
      0.04 - 0.1 * back,
    ],
    look,
    (k) => (k > 0 ? both(k) : between(both(k), loose, free)),
  );
}
/** Name, frames, shape, and who learns it if not everybody. */
const postures = [
  ["ride", 24, riding],
  ["tea", 56, drinking],
  ["chat", 40, talking],
  ["fish", 40, fishing, ["male_adult_05"]],
  ["land", 64, landing, ["male_adult_05"]],
  // Those of `company` in src/cabin.mjs.
  [
    "sit",
    24,
    sitting,
    [
      "female_adult_05",
      "business_female_02",
      "male_adult_10",
      "business_male_02",
    ],
  ],
];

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
  const yaw = (a) => new Quaternion().setFromAxisAngle(V(0, 1, 0), a);
  // The tip of the nose tells where the mouth is.
  const lips = V(0, 0, -1);
  for (let i = 0; i < at.length; i += 4) {
    if (joint[i] !== id("head") || weight[i] < 200) continue;
    const p = V(...at.subarray(i, i + 3)).applyMatrix4(rest[id("head")]);
    if (Math.abs(p.x) < 0.03 && p.z > lips.z) lips.copy(p);
  }
  lips
    .add(V(0, -0.042, -0.012))
    .applyMatrix4(rest[id("head")].clone().invert());

  const hips = place("thighL").add(place("thighR")).multiplyScalar(0.5);
  const leg = [
    ["thigh", "calf"],
    ["calf", "foot"],
  ].map(([a, b]) => place(a + "L").distanceTo(place(b + "L")));
  let worst = 0,
    reach = 0;
  const frames = [];
  function strike(shape) {
    const { lean } = shape;
    const now = turn.map((q) => q.clone());
    const spot = [];
    for (let b = 0; b < 6; b++) now[b].premultiply(tilt(lean[b]));
    now[4].premultiply(yaw(shape.look));
    now[5].premultiply(yaw(shape.look * 2));
    const carry = (b, p) =>
      p.clone().sub(pivot[b]).applyQuaternion(now[b]).add(spot[b]);
    const mid = pivot[id("thighL")]
      .clone()
      .add(pivot[id("thighR")])
      .multiplyScalar(0.5);
    spot[0] = shape.seat.clone().sub(mid.sub(pivot[0]).applyQuaternion(now[0]));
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
      const { wrist, ahead, arm, palm } = shape.hand(k);
      const { pole } = shape;
      reach = Math.max(
        reach,
        solve(u, e, h, wrist, V(pole.x * k, pole.y, pole.z)),
      );
      // Half of the turn of the palm is made by the forearm.
      const along = wrist.clone().sub(spot[e]).normalize();
      now[e].premultiply(new Quaternion().setFromAxisAngle(along, -k * arm));
      now[h].copy(now[e]).multiply(turn[e].clone().invert()).multiply(turn[h]);
      now[h].premultiply(new Quaternion().setFromAxisAngle(along, -k * palm));
      now[h].premultiply(
        new Quaternion().setFromUnitVectors(along, ahead.clone().normalize()),
      );

      const t = id("thigh" + s),
        w = id("calf" + s),
        a = id("foot" + s),
        o = id("toe" + s);
      spot[t] = carry(0, pivot[t]);
      now[t].premultiply(tilt(-0.6));
      const { ball, pitch } = shape.foot(k);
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
    return names.map((_, b) =>
      new Matrix4()
        .makeRotationFromQuaternion(now[b])
        .setPosition(
          spot[b].clone().sub(pivot[b].clone().applyQuaternion(now[b])),
        ),
    );
  }
  // Where the mouth is while drinking decides how far the glass comes up.
  let mouth = [0, 1.2, 0.1];
  for (let i = 0; i < 4; i++)
    mouth = lips
      .clone()
      .applyMatrix4(strike(drinking(RIM, mouth))[id("head")])
      .toArray();
  entry.mouth = mouth.map((v) => +v.toFixed(4));
  let next = old / size;
  for (const [name, count, shape, only] of postures) {
    if (only && !only.includes(entry.file)) continue;
    entry.clips[name] = [next, count];
    next += count;
    for (let f = 0; f < count; f++)
      for (const { elements: e } of strike(shape(f / count, mouth)))
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 4; c++)
            frames.push(DataUtils.toHalfFloat(e[c * 4 + r]));
  }
  const ride = Uint16Array.from(frames);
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
    "kol",
    reach.toFixed(3),
    "ağız",
    entry.mouth.join(" "),
    "eklem hatası",
    gap.toFixed(4),
  );
}
writeFileSync(file, JSON.stringify(list));
