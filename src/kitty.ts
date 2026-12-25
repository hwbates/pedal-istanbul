import * as T from "three";
import { lite } from "./quality";

/**
 * The cat one can be. Its body is a handful of soft capsules melted together
 * once, when somebody first asks for it; bones move it and thin shells of the
 * same skin carry the fur. It stands on y = 0 and looks along +z.
 */
export const coats = ["sarman", "tekir", "smokin"] as const;
export type Coat = (typeof coats)[number];

type V = [number, number, number];
// name, parent, pivot
const skeleton: [string, string, V][] = [
  ["hips", "", [0, 0.235, -0.12]],
  ["chest", "hips", [0, 0.235, 0.02]],
  ["neck", "chest", [0, 0.262, 0.15]],
  ["head", "neck", [0, 0.312, 0.205]],
  ...[1, 2, 3, 4, 5].map((i): [string, string, V] => [
    "tail" + i,
    i > 1 ? "tail" + (i - 1) : "hips",
    [0, 0.252, -0.195 - (i - 1) * 0.062],
  ]),
  ...(["L", "R"] as const).flatMap((s): [string, string, V][] => {
    const k = s === "L" ? 1 : -1;
    return [
      ["arm" + s, "chest", [k * 0.042, 0.205, 0.118]],
      ["fore" + s, "arm" + s, [k * 0.045, 0.125, 0.094]],
      ["paw" + s, "fore" + s, [k * 0.044, 0.036, 0.114]],
      ["thigh" + s, "hips", [k * 0.044, 0.21, -0.135]],
      ["shin" + s, "thigh" + s, [k * 0.052, 0.128, -0.092]],
      ["foot" + s, "shin" + s, [k * 0.049, 0.07, -0.172]],
      ["toe" + s, "foot" + s, [k * 0.048, 0.018, -0.15]],
    ];
  }),
];
const bone = (name: string) => skeleton.findIndex(([n]) => n === name);

// from, to, radii, how flat across x, bone
type Limb = [V, V, number, number, number, number];
const limbs: Limb[] = [
  [[0, 0.222, -0.15], [0, 0.222, -0.05], 0.068, 0.069, 0.86, bone("hips")],
  [[0, 0.216, -0.05], [0, 0.224, 0.12], 0.068, 0.072, 0.84, bone("chest")],
  [[0, 0.245, 0.14], [0, 0.302, 0.21], 0.057, 0.045, 0.95, bone("neck")],
  [[0, 0.33, 0.222], [0, 0.327, 0.238], 0.054, 0.052, 1.08, bone("head")],
  [[0, 0.312, 0.262], [0, 0.31, 0.28], 0.031, 0.021, 1.15, bone("head")],
  ...[1, 2, 3, 4, 5].map((i): Limb => [
    [0, 0.252, -0.19 - (i - 1) * 0.062],
    [0, 0.252, -0.19 - i * 0.062],
    0.0185 - i * 0.0008,
    0.0177 - i * 0.0008,
    1,
    bone("tail" + i),
  ]),
  ...(["L", "R"] as const).flatMap((s): Limb[] => {
    const k = s === "L" ? 1 : -1;
    const at = (x: number, y: number, z: number): V => [k * x, y, z];
    const b = (n: string) => bone(n + s);
    return [
      [at(0.017, 0.306, 0.272), at(0.019, 0.306, 0.274), 0.019, 0.019, 1, 3],
      [at(0.032, 0.36, 0.222), at(0.043, 0.408, 0.216), 0.026, 0.007, 1, 3],
      [
        at(0.038, 0.2, 0.115),
        at(0.045, 0.125, 0.094),
        0.037,
        0.023,
        1,
        b("arm"),
      ],
      [
        at(0.045, 0.125, 0.094),
        at(0.044, 0.04, 0.113),
        0.022,
        0.0145,
        1,
        b("fore"),
      ],
      [
        at(0.044, 0.022, 0.116),
        at(0.044, 0.017, 0.137),
        0.018,
        0.0175,
        1,
        b("paw"),
      ],
      [
        at(0.04, 0.2, -0.135),
        at(0.052, 0.132, -0.094),
        0.052,
        0.03,
        1,
        b("thigh"),
      ],
      [
        at(0.052, 0.128, -0.092),
        at(0.049, 0.072, -0.172),
        0.027,
        0.0145,
        1,
        b("shin"),
      ],
      [
        at(0.049, 0.07, -0.172),
        at(0.048, 0.022, -0.152),
        0.0145,
        0.0145,
        1,
        b("foot"),
      ],
      [
        at(0.048, 0.017, -0.152),
        at(0.048, 0.016, -0.122),
        0.017,
        0.017,
        1,
        b("toe"),
      ],
    ];
  }),
];
function reach([a, b, r, q, flat]: Limb, x: number, y: number, z: number) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2];
  const px = (x - a[0]) / flat,
    py = y - a[1],
    pz = z - a[2];
  const t = Math.min(
    1,
    Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)),
  );
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (r + (q - r) * t);
}
function skin(x: number, y: number, z: number) {
  let d = 1;
  for (const limb of limbs) {
    const e = reach(limb, x, y, z);
    // Smooth minimum: neighbours melt together over 16 mm.
    const h = Math.max(0, 0.016 - Math.abs(d - e)) / 0.016;
    d = Math.min(d, e) - h * h * 0.004;
  }
  return d;
}

/** Surface nets: one vertex in every cell that the skin passes through. */
function sculpt() {
  const s = lite ? 0.0072 : 0.0058,
    from: V = [-0.115, -0.014, -0.54],
    [nx, ny, nz] = [0.23, 0.45, 0.88].map((l) => Math.ceil(l / s));
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz).fill(1);
  const B = 5;
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const mid = skin(
          from[0] + (i + B / 2) * s,
          from[1] + (j + B / 2) * s,
          from[2] + (k + B / 2) * s,
        );
        // Blocks that the skin cannot reach keep their sign.
        const skip = Math.abs(mid) > B * s * 1.3;
        for (let w = k; w < Math.min(nz, k + B); w++)
          for (let v = j; v < Math.min(ny, j + B); v++)
            for (let u = i; u < Math.min(nx, i + B); u++)
              field[at(u, v, w)] = skip
                ? mid
                : skin(from[0] + u * s, from[1] + v * s, from[2] + w * s);
      }
  const id = new Int32Array(field.length).fill(-1),
    xyz: number[] = [],
    index: number[] = [];
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [
    c & 1,
    (c >> 1) & 1,
    c >> 2,
  ]);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = corner.map(([a, b, c]) => field[at(i + a, j + b, k + c)]);
        const inner = v.filter((e) => e < 0).length;
        if (!inner || inner === 8) continue;
        const sum = [0, 0, 0];
        let n = 0;
        for (let a = 0; a < 8; a++)
          for (const bit of [1, 2, 4]) {
            const b = a | bit;
            if (b === a || v[a] < 0 === v[b] < 0) continue;
            const t = v[a] / (v[a] - v[b]);
            for (let q = 0; q < 3; q++)
              sum[q] += corner[a][q] + (corner[b][q] - corner[a][q]) * t;
            n++;
          }
        id[at(i, j, k)] = xyz.length / 3;
        [i, j, k].forEach((c, q) => xyz.push(from[q] + (c + sum[q] / n) * s));
      }
  const axes = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++)
        for (let q = 0; q < 3; q++) {
          const [a, b, c] = axes[q];
          const here = field[at(i, j, k)] < 0;
          if (here === field[at(i + a, j + b, k + c)] < 0) continue;
          const [u, v] = [axes[(q + 1) % 3], axes[(q + 2) % 3]];
          const cell = (m: number, n: number) =>
            id[
              at(
                i - m * u[0] - n * v[0],
                j - m * u[1] - n * v[1],
                k - m * u[2] - n * v[2],
              )
            ];
          const ring = [cell(0, 0), cell(1, 0), cell(1, 1), cell(0, 1)];
          if (!here) ring.reverse();
          index.push(ring[0], ring[1], ring[2], ring[0], ring[2], ring[3]);
        }
  const count = xyz.length / 3,
    normal = new Float32Array(count * 3),
    joints = new Uint16Array(count * 4),
    weights = new Float32Array(count * 4);
  const e = 0.002;
  for (let i = 0; i < count; i++) {
    const [x, y, z] = xyz.slice(i * 3, i * 3 + 3);
    const g = new T.Vector3(
      skin(x + e, y, z) - skin(x - e, y, z),
      skin(x, y + e, z) - skin(x, y - e, z),
      skin(x, y, z + e) - skin(x, y, z - e),
    ).normalize();
    g.toArray(normal, i * 3);
    const near = new Map<number, number>();
    for (const limb of limbs) {
      const d = reach(limb, x, y, z);
      near.set(limb[5], Math.min(near.get(limb[5]) ?? 1, d));
    }
    const best = [...near].sort((a, b) => a[1] - b[1]).slice(0, 4);
    const w = best.map(([, d]) => Math.exp(-(d - best[0][1]) / 0.009));
    const total = w.reduce((a, b) => a + b);
    best.forEach(([b], q) => {
      joints[i * 4 + q] = b;
      weights[i * 4 + q] = w[q] / total;
    });
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("normal", new T.BufferAttribute(normal, 3));
  geo.setAttribute("skinIndex", new T.BufferAttribute(joints, 4));
  geo.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
  geo.setIndex(index);
  return geo;
}
let body: T.BufferGeometry | undefined;

const looks: Record<
  Coat,
  { fur: string; mark: string; white: number; eye: string }
> = {
  sarman: { fur: "#c9803f", mark: "#96501f", white: 1, eye: "#c79a2e" },
  tekir: { fur: "#8d7a64", mark: "#2f2721", white: 0.45, eye: "#93a83c" },
  smokin: { fur: "#1d1c1e", mark: "#141315", white: 1.25, eye: "#a8b63a" },
};
const SHELLS = lite ? 6 : 14;

function fur(coat: Coat, shell: number, shared: Record<string, T.IUniform>) {
  const { fur, mark, white } = looks[coat];
  const material = new T.MeshLambertMaterial();
  const uniforms = {
    ...shared,
    shell: { value: shell },
    furColor: { value: new T.Color(fur) },
    markColor: { value: new T.Color(mark) },
    whites: { value: white },
  };
  material.customProgramCacheKey = () => "kitty";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float shell;varying vec3 vRest;varying vec3 vGrow;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRest=position;vGrow=normal;
float face=smoothstep(.235,.275,position.z);
float leg=1.-smoothstep(.05,.17,position.y);
float ear=smoothstep(.372,.39,position.y);
float tail=smoothstep(-.2,-.26,position.z)*step(.2,position.y);
float len=.0115*(1.-.72*face)*(1.-.62*leg)*(1.-.75*ear)*(1.+.35*tail);
vec3 lay=vec3(0.,-.35,-.75);
transformed+=(normal*shell+(lay-normal*dot(lay,normal))*shell*shell*.75)*len;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float shell,whites,headless;uniform vec3 furColor,markColor;varying vec3 vRest;varying vec3 vGrow;
float furHash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float furNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(furHash(i),furHash(i+vec3(1,0,0)),f.x),mix(furHash(i+vec3(0,1,0)),furHash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(furHash(i+vec3(0,0,1)),furHash(i+vec3(1,0,1)),f.x),mix(furHash(i+vec3(0,1,1)),furHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if(headless>.5&&vRest.z>-.03&&vRest.y>.19)discard;
vec3 q=vRest;vec3 cell=floor(q*430.);
if(shell>0.){
 float tall=.35+.65*furHash(cell);
 vec3 c=fract(q*430.)-.5;
 if(shell>tall||length(c)>.78-.5*shell/tall)discard;
}
float wob=furNoise(q*38.)*1.7+furNoise(q*90.)*.5;
float trunk=step(-.2,q.z)*step(q.z,.2);
float flank=smoothstep(.17,.215,q.y);
float bars=sin(q.z*128.+wob*2.4+abs(q.x)*14.);
float marks=trunk*flank*smoothstep(.05,.55,bars);
marks=max(marks,trunk*smoothstep(.012,.004,abs(q.x))*step(.27,q.y));
marks=max(marks,step(q.z,-.2)*step(.2,q.y)*max(smoothstep(-.1,.4,sin(q.z*105.+wob)),smoothstep(-.43,-.46,q.z)));
marks=max(marks,step(q.y,.165)*step(.05,q.y)*smoothstep(.15,.6,sin(q.y*190.+wob*2.)));
float skull=step(.2,q.z)*step(.3,q.y);
marks=max(marks,skull*smoothstep(.345,.36,q.y)*smoothstep(.1,.6,cos(q.x*330.))*smoothstep(.385,.37,q.y));
marks=max(marks,skull*step(.03,abs(q.x))*smoothstep(.1,.6,sin(q.y*300.+q.z*120.))*smoothstep(.36,.34,q.y));
vec3 tone=mix(furColor,markColor,marks*.85)*(.82+.36*furNoise(q*vec3(150.,150.,60.)));
float pale=smoothstep(.052,.034,q.y);
pale=max(pale,smoothstep(.19,.165,q.y+wob*.008)*smoothstep(.052,.03,abs(q.x))*step(-.17,q.z)*step(.1,q.y));
pale=max(pale,smoothstep(.118,.15,q.z-wob*.006)*smoothstep(.275,.245,q.y));
pale=max(pale,smoothstep(.258,.272,q.z)*smoothstep(.33,.318,q.y+abs(q.x)*.35));
tone=mix(tone,vec3(.83,.79,.72),clamp(pale*whites,0.,1.)*min(1.,.35+whites));
float inner=smoothstep(.374,.384,q.y)*smoothstep(.35,.75,vGrow.z)*smoothstep(.008,.004,abs(abs(q.x)-.0385));
tone=mix(tone,vec3(.62,.36,.32),inner);
float nose=smoothstep(.0085,.006,length((q-vec3(0.,.3165,.3035))*vec3(.8,1.2,.8)));
tone=mix(tone,vec3(.55,.24,.22),nose);
if((nose>.3||inner>.6)&&shell>.25)discard;
diffuseColor.rgb*=tone*mix(.62,1.12,shell);`,
      );
  };
  return material;
}

/** Eyes with a slit, drawn once for each colour. */
function eye(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, color);
  g.addColorStop(0.72, color);
  g.addColorStop(0.9, "#2a2413");
  g.addColorStop(1, "#120f0b");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = "#070605";
  c.beginPath();
  c.ellipse(64, 64, 11, 42, 0, 0, 7);
  c.fill();
  c.fillStyle = "#fffdf5";
  c.beginPath();
  c.arc(82, 42, 8, 0, 7);
  c.fill();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map });
}

export type Gait = {
  /** m/s along its nose, radians a second, metres walked */
  speed: number;
  turn: number;
  way: number;
  air: boolean;
  rise: number;
};

export function kitty(scene: T.Object3D, coat: Coat) {
  body ??= sculpt();
  const root = new T.Group();
  root.rotation.order = "YXZ";
  const bones: Record<string, T.Bone> = {},
    rest = new Map<string, T.Vector3>();
  const list = skeleton.map(([name, parent, at]) => {
    const b = (bones[name] = new T.Bone());
    const p = new T.Vector3(...at);
    rest.set(name, p);
    b.position.copy(p);
    if (parent) {
      b.position.sub(rest.get(parent)!);
      bones[parent].add(b);
    }
    return b;
  });
  const { hips } = bones;
  root.add(hips);
  root.updateMatrixWorld(true);
  const bind = new T.Skeleton(list);
  const shared = { headless: { value: 0 } };
  const layers = Array.from({ length: SHELLS }, (_, i) => {
    const mesh = new T.SkinnedMesh(body!, fur(coat, i / SHELLS, shared));
    mesh.bind(bind, new T.Matrix4());
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  });
  const face = new T.Group();
  const iris = eye(looks[coat].eye),
    ball = new T.SphereGeometry(0.0148, 18, 14).rotateY(-Math.PI / 2);
  for (const s of [-1, 1]) {
    const o = new T.Mesh(ball, iris);
    o.position.set(s * 0.0235, 0.022, 0.0765);
    o.rotation.y = s * 0.34;
    face.add(o);
  }
  const hairs: number[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a: V = [s * 0.022, -0.008 + i * 0.0035, 0.083];
      const b: V = [s * 0.055, -0.013 + i * 0.008, 0.086];
      const c: V = [s * 0.085, -0.024 + i * 0.012, 0.074];
      hairs.push(...a, ...b, ...b, ...c);
    }
  face.add(
    new T.LineSegments(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.Float32BufferAttribute(hairs, 3),
      ),
      new T.LineBasicMaterial({
        color: "#f3eee2",
        transparent: true,
        opacity: 0.6,
      }),
    ),
  );
  bones.head.add(face);
  scene.add(root);

  let still = 0,
    sit = 0,
    run = 0,
    fly = 0,
    go = 0,
    lean = 0,
    clock = 0;
  const ease = (a: number, b: number, rate: number, dt: number) =>
    b + (a - b) * Math.exp(-rate * dt);

  /** One leg: `p` runs 0..1, on the ground for the first `duty` of it. */
  function leg(p: number, duty: number, swing: number) {
    p -= Math.floor(p);
    if (p < duty) return { angle: swing * (2 * (p / duty) - 1), lift: 0 };
    const u = (p - duty) / (1 - duty);
    return {
      angle: swing * Math.cos(u * Math.PI),
      lift: Math.sin(u * Math.PI),
    };
  }
  return {
    root,
    layers,
    /** From behind its own eyes a cat sees its paws, not its head. */
    hideHead(on: boolean) {
      shared.headless.value = Number(on);
      face.visible = !on;
    },
    animate(dt: number, { speed, turn, way, air, rise }: Gait) {
      clock += dt;
      const fast = Math.abs(speed);
      still = fast > 0.05 || air || Math.abs(turn) > 0.3 ? 0 : still + dt;
      sit = ease(sit, still > 2.5 ? 1 : 0, still ? 3.5 : 9, dt);
      run = ease(run, fast > 3.6 ? 1 : 0, 6, dt);
      go = ease(go, Math.min(1, fast / 0.7), 10, dt);
      fly = ease(fly, air ? 1 : 0, 14, dt);
      lean = ease(lean, turn, 6, dt);
      const legs = go * (1 - fly);
      // A walk of four beats becomes a gallop: hind legs, then front legs.
      const stride = 0.36 + 0.95 * run + 0.05 * Math.min(fast, 3.6),
        beat = way / stride;
      const duty = 0.6 - 0.24 * run,
        swing = (0.42 + 0.34 * run) * legs;
      const flex = Math.sin(beat * 2 * Math.PI) * run * legs;
      const up = Math.max(-1, Math.min(1, rise / 5));

      const breath = Math.sin(clock * 2.1) * 0.012 * (1 - go);
      hips.position.set(
        0,
        0.235 -
          0.02 * run * legs +
          Math.abs(Math.sin(beat * 2 * Math.PI)) * 0.007 * legs -
          0.108 * sit +
          0.016 * run * Math.sin(beat * 2 * Math.PI + 1) * legs,
        -0.12 + 0.045 * sit,
      );
      hips.rotation.set(
        -0.72 * sit - 0.14 * flex - 0.42 * up * fly,
        lean * 0.05,
        0,
      );
      bones.chest.rotation.set(
        0.02 * sit + 0.3 * flex + breath + 0.1 * up * fly,
        lean * 0.09,
        0,
      );
      bones.neck.rotation.set(
        0.34 * sit + 0.22 * run * legs - 0.12 * flex + 0.1 * go,
        lean * 0.1,
        0,
      );
      bones.head.rotation.set(
        0.34 * sit - 0.18 * run * legs - 0.04 * go + 0.34 * up * fly,
        lean * 0.12 + Math.sin(clock * 0.53) * 0.32 * (1 - go) * (1 - fly),
        Math.sin(clock * 0.31) * 0.06 * (1 - go),
      );
      for (let i = 1; i <= 5; i++) {
        const wag = Math.sin(clock * 1.5 - i * 0.6) * (0.1 + 0.05 * i);
        // Up like a question mark on a stroll, straight out at a gallop.
        const lift = [0.75, 0.42, 0.1, -0.3, -0.5][i - 1];
        bones["tail" + i].rotation.set(
          lift * (1 - run) * (1 - fly) * (1 - sit) +
            0.12 * run +
            (i === 1 ? 0.42 : 0.05) * sit -
            0.12 * up * fly,
          wag * (1 - 0.6 * run) * (1 - sit) +
            0.62 * sit * (i > 1 ? 1 : 0.4) -
            lean * 0.08,
          0,
        );
      }
      for (const s of ["L", "R"] as const) {
        const side = s === "L" ? 0 : 0.5;
        const front = leg(
          beat + (1 - run) * (side + 0.25) + run * (0.5 + side * 0.24),
          duty,
          swing,
        );
        const hind = leg(
          beat + (1 - run) * side + run * side * 0.2,
          duty,
          swing,
        );
        const drop = Math.max(0, -up) * fly,
          soar = Math.max(0, up) * fly;
        bones["arm" + s].rotation.x =
          front.angle -
          0.5 * front.lift * legs +
          0.7 * sit -
          1.1 * soar -
          0.5 * drop;
        bones["fore" + s].rotation.x =
          -0.62 * front.lift * legs * (1 + run * 0.6) - 0.02 * sit - 0.5 * soar;
        bones["paw" + s].rotation.x =
          1.25 * front.lift * legs +
          0.1 * sit +
          0.7 * soar -
          front.angle * 0.35;
        bones["thigh" + s].rotation.x =
          hind.angle -
          0.32 * hind.lift * legs -
          0.62 * sit +
          0.95 * soar -
          0.5 * drop;
        bones["shin" + s].rotation.x =
          0.72 * hind.lift * legs + 0.95 * sit + 0.25 * soar + 0.45 * drop;
        bones["foot" + s].rotation.x =
          -0.75 * hind.lift * legs - 0.95 * sit + 0.2 * soar - 0.35 * drop;
        bones["toe" + s].rotation.x =
          0.6 * hind.lift * legs + 1.36 * sit + 0.5 * soar - hind.angle * 0.4;
      }
    },
    dispose() {
      scene.remove(root);
      for (const { material } of layers) (material as T.Material).dispose();
    },
  };
}
