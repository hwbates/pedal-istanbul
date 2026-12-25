import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  BENCH,
  BULKHEAD,
  CEILING,
  DOOR,
  FLOOR,
  ROOM,
  SILL,
  doors as doorways,
  poles,
  rows,
} from "./cabin.mjs";
import { SEAT } from "./tea.mjs";

// The T5 from close by: walls with real windows, doors that open, and the
// room behind them. From afar src/tram.ts draws a closed body instead.
type V = [number, number, number];
type Kind = "cab" | "wide" | "mid";
const JOINT = 0.27;

/** Coloured faces without a texture. */
function shape(tint: (c: T.Color, p: V, n: T.Vector3) => void = () => {}) {
  const xyz: number[] = [],
    rgb: number[] = [];
  const tone = new T.Color(),
    n = new T.Vector3(),
    e = new T.Vector3(),
    o = new T.Vector3();
  function quad(a: V, b: V, c: V, d: V, color: string) {
    o.fromArray(a);
    n.fromArray(b).sub(o).cross(e.fromArray(c).sub(o)).normalize();
    for (const p of [a, b, c, a, c, d]) {
      tone.set(color);
      tint(tone, p, n);
      xyz.push(...p);
      rgb.push(tone.r, tone.g, tone.b);
    }
  }
  function box(
    [X, x]: number[],
    [Y, y]: number[],
    [Z, z]: number[],
    color: string,
  ) {
    quad([X, Y, z], [x, Y, z], [x, y, z], [X, y, z], color);
    quad([x, Y, Z], [X, Y, Z], [X, y, Z], [x, y, Z], color);
    quad([x, Y, z], [x, Y, Z], [x, y, Z], [x, y, z], color);
    quad([X, Y, Z], [X, Y, z], [X, y, z], [X, y, Z], color);
    quad([X, y, z], [x, y, z], [x, y, Z], [X, y, Z], color);
    quad([X, Y, Z], [x, Y, Z], [x, Y, z], [X, Y, z], color);
  }
  function rod(a: V, b: V, r: number, color: string) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      way = B.clone().sub(A).normalize(),
      u = new T.Vector3(0.31, 0.2, 0.9).cross(way).normalize(),
      v = way.clone().cross(u);
    const at = (q: T.Vector3, j: number): V => {
      const t = (j / 7) * Math.PI * 2;
      return q
        .clone()
        .addScaledVector(u, Math.cos(t) * r)
        .addScaledVector(v, Math.sin(t) * r)
        .toArray();
    };
    for (let j = 0; j < 7; j++)
      quad(at(A, j), at(A, j + 1), at(B, j + 1), at(B, j), color);
  }
  function done() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.computeVertexNormals();
    return g;
  }
  return { quad, box, rod, done };
}

const navy = "#1c2f6e",
  black = "#0f151c",
  steel = "#b9bec0",
  yellow = "#e9b92c";
// Outline of a side: half-width at a height.
const outline: [number, number][] = [
  [1.16, 0.24],
  [1.32, 0.5],
  [1.325, 1.02],
  [1.3, 2.62],
  [1.297, 2.78],
  [1.2, 3.14],
  [0.92, 3.4],
];

/** One section; `body` is what the far model shows of its nose and roof. */
function build(kind: Kind, length: number, nose: T.BufferGeometry | undefined) {
  const half = length / 2,
    end = kind === "cab" ? half - 1.5 : half,
    glassEnd = kind === "cab" ? BULKHEAD : half;
  const gates = doorways[kind] as number[];
  const body = shape(),
    pane = shape();
  // The room keeps its own light: brighter near the windows, soft below.
  const room = shape((c, [x, y], n) => {
    const side = Math.abs(x) / ROOM,
      up = (y - FLOOR) / (CEILING - FLOOR);
    let k = 0.62 + 0.2 * Math.max(0, n.y) + 0.14 * Math.min(1, side) + 0.1 * up;
    if (n.y < -0.5) k = up > 0.9 ? 0.92 : 0.34;
    c.multiplyScalar(k);
  });
  const free = (a: number, b: number) => {
    // What is left between a and b once the doorways are taken out.
    const parts: [number, number][] = [];
    let from = a;
    for (const g of gates) {
      parts.push([from, g - DOOR.half]);
      from = g + DOOR.half;
    }
    parts.push([from, b]);
    return parts.filter(([p, q]) => q - p > 0.01);
  };
  for (const s of [-1, 1]) {
    // Faces look outwards on both sides.
    const wall = (
      to: ReturnType<typeof shape>,
      [x, y]: number[],
      [X, Y]: number[],
      z: number,
      Z: number,
      color: string,
    ) => {
      const a: V = [s * x, y, z],
        b: V = [s * x, y, Z],
        c: V = [s * X, Y, Z],
        d: V = [s * X, Y, z];
      if (s > 0) to.quad(b, a, d, c, color);
      else to.quad(a, b, c, d, color);
    };
    for (const [a, b] of free(-half, end)) {
      wall(body, outline[0], outline[1], a, b, navy);
      wall(body, outline[1], outline[2], a, b, navy);
      wall(body, [1.331, 0.98], [1.331, 1.03], a, b, "#3e58a6");
      const clear = Math.min(b, glassEnd);
      if (clear > a) wall(pane, outline[2], outline[3], a, clear, "#5b6d78");
      if (b > glassEnd)
        wall(body, outline[2], outline[3], Math.max(a, glassEnd), b, "#18212b");
      // Posts between the panes, seen from both sides.
      const n = Math.max(1, Math.round((clear - a) / 1.5));
      for (let i = 0; i <= n; i++) {
        const z = a + ((clear - a) * i) / n;
        if (clear <= a) break;
        body.box(
          [s * 1.31 - 0.028, s * 1.31 + 0.028],
          [1.02, 2.62],
          [z - 0.045, z + 0.045],
          black,
        );
      }
      // Inside: a panel below the window, a ledge, a rail above.
      const c = kind === "cab" ? Math.min(b, BULKHEAD) : b;
      if (kind !== "cab" || c > a) {
        wall(room, [ROOM + 0.03, 1.0], [ROOM + 0.03, FLOOR], a, c, "#cfd5d8");
        const X = s * (ROOM + 0.03),
          O = s * 1.31;
        room.quad([X, 1, a], [O, 1.02, a], [O, 1.02, c], [X, 1, c], "#aeb6ba");
      }
    }
    wall(body, outline[3], outline[4], -half, end, black);
    wall(body, outline[4], outline[5], -half, end, "#e9ebec");
    wall(body, outline[5], outline[6], -half, end, "#e9ebec");
    const c = Math.min(half, kind === "cab" ? BULKHEAD : half);
    // Cove with a strip of light, down to the top of the windows.
    wall(room, [ROOM + 0.02, 2.58], [1.31, 2.62], -half, c, "#e4e8e9");
    wall(room, [1.0, CEILING], [ROOM + 0.02, 2.58], -half, c, "#eef1f1");
    for (const g of gates) {
      const a = g - DOOR.half,
        b = g + DOOR.half;
      // Step, jambs and the warning line of a doorway.
      body.quad(
        [s * 1.16, 0.24, a],
        [s * 1.16, 0.24, b],
        [s * 1.33, FLOOR - 0.01, b],
        [s * 1.33, FLOOR - 0.01, a],
        "#30363c",
      );
      room.quad(
        [s * ROOM, FLOOR, a],
        [s * ROOM, FLOOR, b],
        [s * 1.34, FLOOR, b],
        [s * 1.34, FLOOR, a],
        "#565c61",
      );
      room.quad(
        [s * (ROOM - 0.12), FLOOR + 0.004, a],
        [s * (ROOM - 0.12), FLOOR + 0.004, b],
        [s * ROOM, FLOOR + 0.004, b],
        [s * ROOM, FLOOR + 0.004, a],
        yellow,
      );
      for (const z of [a, b]) {
        room.quad(
          [s * (ROOM + 0.03), FLOOR, z],
          [s * 1.33, FLOOR, z],
          [s * 1.31, 2.62, z],
          [s * (ROOM + 0.03), 2.62, z],
          "#7f888d",
        );
        // Grab poles stand on both sides of a door.
        const p = z + (z < g ? -0.07 : 0.07);
        room.rod(
          [s * (ROOM - 0.08), FLOOR, p],
          [s * (ROOM - 0.08), 2.62, p],
          0.017,
          yellow,
        );
      }
    }
  }
  // Floor and ceiling run on into the joints.
  const last = kind === "cab" ? BULKHEAD : half + JOINT / 2,
    first = -half - JOINT / 2;
  room.quad(
    [-ROOM - 0.03, FLOOR, last],
    [ROOM + 0.03, FLOOR, last],
    [ROOM + 0.03, FLOOR, first],
    [-ROOM - 0.03, FLOOR, first],
    "#8d9296",
  );
  room.quad(
    [-0.36, FLOOR + 0.003, last],
    [0.36, FLOOR + 0.003, last],
    [0.36, FLOOR + 0.003, first],
    [-0.36, FLOOR + 0.003, first],
    "#767c82",
  );
  room.quad(
    [-1, CEILING, first],
    [1, CEILING, first],
    [1, CEILING, last],
    [-1, CEILING, last],
    "#f1f3f3",
  );
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    room.quad(
      [x - 0.07, CEILING - 0.012, -half + 0.1],
      [x + 0.07, CEILING - 0.012, -half + 0.1],
      [x + 0.07, CEILING - 0.012, last - 0.2],
      [x - 0.07, CEILING - 0.012, last - 0.2],
      "#ffffff",
    );
    // Rails under the ceiling with straps.
    const from = -half + 0.25,
      to = last - 0.35;
    room.rod([s * 0.42, 2.3, from], [s * 0.42, 2.3, to], 0.016, yellow);
    for (let z = from; z <= to + 0.01; z += (to - from) / 3)
      room.rod([s * 0.42, 2.3, z], [s * 0.42, CEILING, z], 0.012, yellow);
    for (let z = from + 0.4; z < to; z += 0.62) {
      room.box(
        [s * 0.42 - 0.012, s * 0.42 + 0.012],
        [2.08, 2.3],
        [z - 0.015, z + 0.015],
        "#33383d",
      );
      room.box(
        [s * 0.42 - 0.014, s * 0.42 + 0.014],
        [2.0, 2.09],
        [z - 0.055, z + 0.055],
        "#33383d",
      );
    }
  }
  // Joints: dark folds left, right and above.
  for (const z of kind === "cab" ? [-half] : [-half, half]) {
    const way = Math.sign(z);
    for (let k = 0; k < 3; k++) {
      const a = z + way * (k / 3) * (JOINT / 2),
        b = z + way * ((k + 1) / 3) * (JOINT / 2),
        [l, h] = a < b ? [a, b] : [b, a],
        d = k % 2 ? 0.03 : 0;
      for (const s of [-1, 1])
        room.box(
          [s * 1.1 - 0.12 + d, s * 1.1 + 0.12 - d],
          [0.3, 2.9],
          [l, h],
          "#3a4046",
        );
      room.box([-1.1, 1.1], [CEILING - 0.1 + d, 3.05], [l, h], "#3a4046");
    }
  }
  // Seats for two on both sides, with a grip on the back.
  for (const [at, way] of rows[kind])
    for (const s of [-1, 1]) {
      const u = s * BENCH.u;
      for (const k of [-0.2, 0.2]) {
        const x = [u + k - 0.19, u + k + 0.19],
          top = FLOOR + SEAT,
          z = (a: number, b: number) =>
            way > 0 ? [at + a, at + b] : [at - b, at - a];
        room.box(x, [top - 0.07, top - 0.004], z(-0.22, 0.22), "#24509a");
        room.box(x, [top, top + 0.46], z(-0.29, -0.23), "#24509a");
        room.box(x, [top + 0.46, top + 0.62], z(-0.29, -0.24), "#37b5b8");
        room.box(
          [x[0] - 0.008, x[1] + 0.008],
          [top - 0.06, top + 0.6],
          z(-0.31, -0.288),
          "#99a1a6",
        );
      }
      const Z = at - way * 0.05;
      room.box(
        [u - 0.3, u + 0.3],
        [FLOOR, FLOOR + SEAT - 0.07],
        [Z - 0.09, Z + 0.09],
        "#6e767b",
      );
      const inner = s * (BENCH.u - 0.41),
        rear = at - way * 0.26;
      room.rod(
        [inner, FLOOR + SEAT + 0.1, rear],
        [inner, FLOOR + SEAT + 0.72, rear],
        0.015,
        yellow,
      );
    }
  for (const [x, z] of poles[kind])
    room.rod([x, FLOOR, z], [x, 2.3, z], 0.018, yellow);
  if (kind === "cab") {
    // The wall of the driver, with a dark pane and a door.
    const z = BULKHEAD - 0.02;
    room.quad(
      [-1.31, FLOOR, z],
      [-1.31, CEILING, z],
      [1.31, CEILING, z],
      [1.31, FLOOR, z],
      "#c3cacd",
    );
    room.box([-0.95, 0.95], [1.45, 2.4], [z - 0.02, z - 0.01], "#1d262d");
    room.box([-0.4, -0.385], [FLOOR, 2.45], [z - 0.024, z], "#7f888d");
    room.box([0.4, 0.385], [FLOOR, 2.45], [z - 0.024, z], "#7f888d");
    room.box([0.28, 0.34], [1.2, 1.36], [z - 0.05, z], "#33383d");
  }
  const parts = [body.done()];
  if (nose) parts.push(nose);
  // Leaves: one pair to a doorway, windows in dark frames.
  const leaf = (way: number, sides: number[], shift = 0) => {
    const frame = shape();
    for (const s of sides)
      for (const g of gates) {
        const a = way < 0 ? g - DOOR.half : g,
          b = a + DOOR.half,
          X = s * (1.335 + shift),
          x = [X - 0.02, X + 0.02],
          put = (y: number, Y: number, z: number, Z: number, color: string) =>
            frame.box(x, [y, Y], [z, Z], color);
        put(FLOOR, 0.95, a, b, navy);
        put(2.48, DOOR.top + 0.02, a, b, black);
        put(0.95, 2.48, a, a + 0.07, black);
        put(0.95, 2.48, b - 0.07, b, black);
        put(0.95, 1.0, a, b, black);
      }
    return frame.done();
  };
  const plate = shape();
  for (const g of gates)
    for (const s of [1])
      plate.box(
        [s * 1.1, s * (SILL - 0.02)],
        [FLOOR - 0.035, FLOOR - 0.006],
        [g - DOOR.half + 0.05, g + DOOR.half - 0.05],
        "#c9a93a",
      );
  return {
    body: parts.length > 1 ? mergeGeometries(parts)! : parts[0],
    pane: pane.done(),
    room: room.done(),
    leaf,
    plate: plate.done(),
    gates: gates.length > 0,
  };
}

/** Looks and shapes shared by both trams. */
export function saloons(paint: T.Material, sky?: T.Texture) {
  const cache = new Map<string, ReturnType<typeof build>>();
  const inner = new T.MeshBasicMaterial({
    userData: { lit: true },
    vertexColors: true,
    side: T.DoubleSide,
  });
  // Dark from the street, clear for whoever looks out.
  const tint = (side: T.Side, color: string, opacity: number) =>
    new T.MeshBasicMaterial({
      color,
      side,
      opacity,
      transparent: true,
      depthWrite: false,
    });
  const street = tint(T.FrontSide, "#141c24", 0.8),
    window = tint(T.BackSide, "#9fb4bd", 0.07);
  // At night the lit inside shows.
  street.userData.night = 0.22;
  window.userData.lit = true;
  street.envMap = sky ?? null;
  street.combine = T.MixOperation;
  street.reflectivity = 0.16;
  return (
    kind: Kind,
    length: number,
    back: boolean,
    nose: T.BufferGeometry | undefined,
  ) => {
    let it = cache.get(kind);
    if (!it) cache.set(kind, (it = build(kind, length, nose)));
    const group = new T.Group();
    const add = (
      g: T.BufferGeometry,
      m: T.Material,
      to: T.Object3D = group,
    ) => {
      const mesh = new T.Mesh(g, m);
      to.add(mesh);
      return mesh;
    };
    add(it.body, paint).receiveShadow = true;
    add(it.room, inner);
    add(it.pane, street).renderOrder = 2;
    add(it.pane, window).renderOrder = 2;
    // Only the doors towards the platform ever open.
    const side = back ? 1 : -1;
    const leaves = it.gates
      ? [-1, 1].map((way) => {
          add(it.leaf(way, [-side]), paint);
          return { way, mesh: add(it.leaf(way, [side]), paint) };
        })
      : [];
    const plate = it.gates ? add(it.plate, paint) : undefined;
    if (plate) plate.scale.x = side;
    return {
      group,
      open(k: number) {
        // First out of the frame, then along the wall.
        const out = Math.min(1, k * 5) * 0.06,
          s = k * k * (3 - 2 * k);
        for (const { way, mesh } of leaves)
          mesh.position.set(side * out, 0, way * s * (DOOR.half - 0.04));
        if (plate) {
          plate.visible = k > 0.02;
          plate.position.x = -side * 0.34 * (1 - s);
        }
      },
    };
  };
}

/** The sign under the ceiling that tells the next stop. */
export function ticker() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 80;
  const c = canvas.getContext("2d")!,
    map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({ map, userData: { lit: true } });
  const frame = new T.MeshBasicMaterial({
    color: "#1a1f23",
    userData: { lit: true },
  });
  let shown = "";
  return {
    hang(to: T.Object3D, z: number) {
      const box = new T.Mesh(new T.BoxGeometry(0.98, 0.2, 0.06), frame);
      box.position.set(0, CEILING - 0.15, z);
      to.add(box);
      for (const way of [-1, 1]) {
        const face = new T.Mesh(new T.PlaneGeometry(0.92, 0.144), material);
        face.position.z = way * 0.032;
        if (way < 0) face.rotation.y = Math.PI;
        box.add(face);
      }
    },
    say(text: string) {
      if (text === shown) return;
      shown = text;
      c.fillStyle = "#0d1013";
      c.fillRect(0, 0, 512, 80);
      c.fillStyle = "#ffb02e";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "bold 44px monospace";
      c.fillText(text, 256, 43, 490);
      map.needsUpdate = true;
    },
  };
}
