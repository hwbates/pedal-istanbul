import { cargo } from "./cargo";
import { weave } from "./weave";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { OWN } from "./parked.mjs";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type V = [number, number, number];
// Handlebars in metres. The stem is the steering pivot, not the camera.
export function bicycle(cam: T.PerspectiveCamera, capacity: number) {
  const root = new T.Group(),
    bars = new T.Group();
  cam.add(root);
  root.add(bars);
  const metal = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 68,
    specular: 0x969993,
  });
  const rubber = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 14,
    specular: 0x252324,
  });
  const cloth = weave();
  const steel = "#a7b8c2",
    black = "#19202a",
    brass = "#d49537";
  // The lacquer has the colour of whatever bicycle one has found.
  const lacquer = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 68,
    specular: 0x969993,
    color: OWN,
  });
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  function part(
    geo: T.BufferGeometry,
    mat: T.Material,
    color: string,
    position: V = [0, 0, 0],
    rotation = 0,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateZ(rotation);
    g.translate(...position);
    const attr = g.getAttribute("position"),
      rgb = new T.Color(color),
      values = new Float32Array(attr.count * 3);
    for (let i = 0; i < attr.count; i++) {
      rgb.toArray(values, 3 * i);
      if (mat === cloth)
        g.getAttribute("uv").setXY(
          i,
          attr.getX(i) * 19,
          (attr.getZ(i) - attr.getY(i) * 0.74) * 19,
        );
    }
    g.setAttribute("color", new T.BufferAttribute(values, 3));
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat)!.push(g);
  }
  function rod(
    path: V[],
    radius: number,
    color: string,
    mat: T.Material = metal,
  ) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    part(
      new T.TubeGeometry(curve, path.length * 5, radius, 12, false),
      mat,
      color,
    );
  }
  function ring(
    at: V,
    r: number,
    width: number,
    color: string,
    mat: T.Material = metal,
    horizontal = true,
  ) {
    part(
      new T.CylinderGeometry(r, r, width, 24),
      mat,
      color,
      at,
      horizontal ? Math.PI / 2 : 0,
    );
  }
  // Glove components are baked together with the grips. The elbows stay
  // below the frame when the steering pivots.
  function oval(p: V, size: V, color: string, rotation = 0) {
    const geo = new T.SphereGeometry(1, 16, 12);
    geo.scale(...size);
    part(geo, cloth, color, p, rotation);
  }
  const levers: T.Group[] = [];
  for (const s of [-1, 1]) {
    rod(
      [
        [0, 0, 0],
        [s * 0.088, 0, 0],
        [s * 0.139, 0.037, 0.004],
        [s * 0.19, 0.045, 0.014],
        [s * 0.32, 0.045, 0.014],
      ],
      0.012,
      steel,
    );
    const glove = "#21262b",
      seam = "#383f42";
    oval([s * 0.258, 0.065, 0.031], [0.052, 0.031, 0.046], glove, -s * 0.13);
    // The back panel follows the knuckles down to the cuff.
    const panel = (u: number, v: number): V => {
      const x = u * (0.043 - 0.009 * v),
        z = v * 0.054 - 0.018;
      return [
        s * (0.258 + x + 0.009 * v),
        0.065 -
          0.13 * x +
          0.032 *
            Math.sqrt(
              Math.max(
                0,
                1 - ((x + 0.009 * v) / 0.052) ** 2 - (z / 0.046) ** 2,
              ),
            ),
        0.031 + z,
      ];
    };
    const points: number[] = [];
    for (let i = 0; i <= 12; i++)
      for (let j = 0; j <= 12; j++) {
        points.push(...panel(i / 6 - 1, j / 12));
      }
    const fabric = new T.PlaneGeometry(1, 1, 12, 12);
    fabric.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    if (s > 0) {
      const idx = fabric.index!;
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i);
        idx.setX(i, idx.getX(i + 1));
        idx.setX(i + 1, a);
      }
    }
    fabric.computeVertexNormals();
    part(fabric, cloth, "#44494c");
    for (const u of [-0.94, 0.94]) {
      rod(
        Array.from({ length: 10 }, (_, j) => panel(u, j / 9)),
        0.0014,
        black,
        rubber,
      );
      for (let j = 0; j < 8; j++)
        rod(
          [panel(u * 0.89, j / 8), panel(u * 0.89, (j + 0.54) / 8)],
          0.00058,
          "#ada796",
          rubber,
        );
    }
    for (let j = 0; j < 3; j++)
      rod(
        [
          panel(-0.42, 0.3 + j * 0.1),
          panel(0, 0.375 + j * 0.1),
          panel(0.42, 0.3 + j * 0.1),
        ],
        0.00135,
        j === 0 ? "#d59348" : "#15191c",
        rubber,
      );

    for (let i = 0; i < 4; i++) {
      const a = s * (0.222 + i * 0.022);
      rod(
        [
          [a, 0.068, 0.02],
          [a, 0.077, -0.001],
          [a, 0.06, -0.012],
          [a, 0.041, -0.011],
          [a, 0.029, 0.006],
        ],
        0.0107,
        glove,
        cloth,
      );
      oval([a, 0.081, 0.004], [0.0098, 0.008, 0.012], seam);
    }
    rod(
      [
        [s * 0.238, 0.059, 0.043],
        [s * 0.216, 0.04, 0.04],
        [s * 0.212, 0.024, 0.018],
      ],
      0.014,
      glove,
      rubber,
    );
    const arm: V[] = [
      [s * 0.265, 0.061, 0.055],
      [s * 0.286, 0.058, 0.103],
      [s * 0.325, 0.043, 0.174],
      [s * 0.394, 0.002, 0.271],
    ];
    rod(arm, 0.035, "#b77f62", rubber);
    for (const t of [0.06, 0.92]) {
      const q = new T.Vector3(...arm[0]).lerp(new T.Vector3(...arm[1]), t);
      const axis = new T.Vector3(...arm[1])
        .sub(new T.Vector3(...arm[0]))
        .normalize();
      part(
        new T.TorusGeometry(0.038, 0.00125, 6, 36).applyQuaternion(
          new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis),
        ),
        rubber,
        "#656966",
        q.toArray(),
      );
    }
    part(
      new RoundedBoxGeometry(0.034, 0.005, 0.018, 2, 0.002).rotateY(0.42 * s),
      rubber,
      "#171d20",
      [s * 0.279, 0.098, 0.082],
    );
    for (let j = -1; j <= 1; j++)
      part(
        new T.BoxGeometry(0.003, 0.002, 0.011).rotateY(0.42 * s),
        rubber,
        "#d7a264",
        [s * (0.279 + 0.006 * j), 0.101, 0.082 - 0.0026 * j],
      );
    rod([arm[0], arm[1]], 0.038, glove, cloth);
    rod(
      [
        [s * 0.274, 0.06, 0.075],
        [s * 0.281, 0.059, 0.09],
      ],
      0.039,
      seam,
      cloth,
    );
    rod(
      [
        [s * 0.32, 0.044, 0.169],
        [s * 0.36, 0.02, 0.226],
        [s * 0.423, -0.026, 0.32],
        [s * 0.47, -0.074, 0.39],
      ],
      0.049,
      "#203746",
      rubber,
    );
    rod(
      [
        [s * 0.32, 0.044, 0.169],
        [s * 0.335, 0.036, 0.189],
      ],
      0.051,
      "#2f4954",
      rubber,
    );
    const gx = s * 0.259;
    ring([gx, 0.045, 0.014], 0.019, 0.128, "#68402e", rubber);
    for (let i = 0; i < 28; i++)
      ring(
        [s * (0.199 + i * 0.00445), 0.045, 0.014],
        0.0197,
        0.0017,
        "#875239",
        rubber,
      );
    ring([s * 0.325, 0.045, 0.014], 0.0202, 0.008, black);
    ring([s * 0.194, 0.045, 0.014], 0.022, 0.01, brass);
    ring([s * 0.182, 0.045, 0.014], 0.024, 0.019, black, rubber);
    rod(
      [
        [s * 0.18, 0.043, 0.008],
        [s * 0.178, 0.043, -0.03],
        [s * 0.19, 0.041, -0.053],
      ],
      0.011,
      black,
      rubber,
    );
    const lever = new T.Group();
    lever.position.set(s * 0.19, 0.041, -0.053);
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(),
      new T.Vector3(s * 0.033, -0.004, -0.013),
      new T.Vector3(s * 0.104, -0.012, -0.011),
      new T.Vector3(s * 0.117, -0.008, -0.014),
    ]);
    lever.add(
      new T.Mesh(
        new T.TubeGeometry(curve, 20, 0.005, 12, false),
        new T.MeshPhongMaterial({ color: 0x687378, shininess: 60 }),
      ),
    );
    bars.add(lever);
    levers.push(lever);
    rod(
      [
        [s * 0.181, 0.04, -0.044],
        [s * 0.144, 0.026, -0.11],
        [s * 0.051, -0.026, -0.155],
        [-s * 0.05, -0.147, -0.132],
        [0, -0.25, -0.09],
      ],
      0.0027,
      "#191a1c",
      rubber,
    );
    rod(
      [
        [s * 0.183, 0.04, -0.044],
        [s * 0.172, 0.036, -0.073],
      ],
      0.0042,
      steel,
    );
  }
  ring([-0.145, 0.054, 0.01], 0.012, 0.044, black, rubber, false);
  ring([-0.145, 0.073, 0.01], 0.031, 0.007, black, rubber, false);
  part(
    new T.SphereGeometry(0.029, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2),
    metal,
    brass,
    [-0.145, 0.075, 0.01],
  );
  ring([-0.145, 0.105, 0.01], 0.004, 0.003, black, metal, false);
  rod(
    [
      [-0.156, 0.071, 0.025],
      [-0.17, 0.074, 0.044],
      [-0.19, 0.071, 0.046],
    ],
    0.004,
    black,
  );
  ring([0, 0, 0], 0.021, 0.055, black);
  rod(
    [
      [0, 0, 0],
      [0, -0.039, 0.046],
      [0, -0.57, 0.32],
    ],
    0.021,
    "#fff",
    lacquer,
  );
  ring([0, -0.049, 0.049], 0.026, 0.012, brass, metal, false);
  for (const x of [-0.017, 0.017])
    for (const y of [-0.009, 0.009])
      ring([x, y, 0.018], 0.0035, 0.005, steel, metal, false);
  // Waxed canvas tool roll with webbing loops, piping and a zip.
  const roll: V = [0, -0.084, -0.094];
  part(
    new RoundedBoxGeometry(0.308, 0.146, 0.146, 5, 0.043),
    cloth,
    "#254446",
    roll,
  );
  for (const s of [-1, 1]) {
    const x = s * 0.091;
    part(
      new RoundedBoxGeometry(0.026, 0.151, 0.151, 4, 0.012),
      cloth,
      "#161a1b",
      [x, roll[1], roll[2]],
    );
    rod(
      [
        [x, -0.02, -0.059],
        [x, 0.016, -0.017],
        [x, 0.016, 0.004],
        [x, -0.013, 0.012],
        [x, -0.054, -0.023],
      ],
      0.009,
      "#202528",
      cloth,
    );
    ring([x, 0.001, 0], 0.016, 0.024, "#272c2d", rubber);
    for (const offset of [-0.01, 0.01])
      ring([x + offset, 0.001, 0], 0.0165, 0.002, steel);
    for (const side of [-1, 1])
      rod(
        [
          [x + 0.014 * side, -0.009, -0.112],
          [x + 0.014 * side, -0.009, -0.089],
        ],
        0.002,
        brass,
      );
    for (const z of [-0.112, -0.089]) ring([x, -0.009, z], 0.002, 0.032, brass);
    rod(
      [
        [s * 0.136, -0.016, -0.135],
        [s * 0.136, -0.014, -0.09],
        [s * 0.136, -0.016, -0.055],
        [s * 0.136, -0.032, -0.032],
        [s * 0.136, -0.071, -0.025],
      ],
      0.002,
      "#162827",
      rubber,
    );
  }
  ring([0, -0.011, -0.065], 0.005, 0.255, black, rubber);
  for (let i = -22; i <= 22; i++)
    part(new T.BoxGeometry(0.003, 0.002, 0.005), metal, "#878077", [
      i * 0.0055,
      -0.006,
      -0.065,
    ]);
  part(
    new RoundedBoxGeometry(0.023, 0.004, 0.008, 2, 0.002).rotateY(0.3),
    metal,
    brass,
    [0.042, -0.004, -0.067],
  );
  for (const [mat, list] of parts) {
    const mesh = new T.Mesh(mergeGeometries(list), mat);
    mesh.castShadow = false;
    bars.add(mesh);
  }
  const unit = new T.Group();
  unit.position.set(0, 0.039, 0.021);
  unit.rotation.x = -1.03;
  bars.add(unit);
  const housing = new T.Mesh(
    new RoundedBoxGeometry(0.103, 0.078, 0.028, 3, 0.01),
    new T.MeshPhongMaterial({ color: 0x162029, shininess: 18 }),
  );
  unit.add(housing);
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 224;
  const ctx = canvas.getContext("2d")!,
    display = new T.CanvasTexture(canvas);
  display.colorSpace = T.SRGBColorSpace;
  display.minFilter = T.LinearFilter;
  display.generateMipmaps = false;
  const screen = new T.Mesh(
    new T.PlaneGeometry(0.086, 0.058),
    new T.MeshBasicMaterial({ map: display }),
  );
  screen.position.z = 0.0145;
  unit.add(screen);
  const load = cargo(bars, capacity);
  let last = -1;
  const steer = (
    turn: number,
    distance: number,
    brake: boolean,
    speed: number,
    count: number,
    parcel: string,
  ) => {
    load(count, parcel);
    const value = Math.round(Math.abs(speed) * 3.6);
    if (last !== value) {
      last = value;
      const lcd = ctx.createLinearGradient(0, 0, 75, 224);
      lcd.addColorStop(0, "#385463");
      lcd.addColorStop(0.52, "#20373c");
      lcd.addColorStop(0.53, "#122831");
      lcd.addColorStop(1, "#0a1a21");
      ctx.fillStyle = lcd;
      ctx.fillRect(0, 0, 384, 224);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f4faf9";
      ctx.font = "bold 165px system-ui";
      ctx.fillText(String(value), 143, 165);
      ctx.font = "bold 43px system-ui";
      ctx.fillStyle = "#90e3cf";
      ctx.fillText("km/h", 307, 148);
      for (let j = 0; j < 5; j++)
        ctx.fillRect(269 + j * 16, 73 - j * 6, 10, 9 + j * 6);
      ctx.fillStyle = "#557172";
      ctx.fillRect(17, 195, 350, 9);
      ctx.fillStyle = "#ffc075";
      ctx.fillRect(17, 195, Math.max(4, value * 12), 9);
      display.needsUpdate = true;
    }
    const half = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
    const scale = Math.min(cam.aspect * 1.72, 1.83);
    root.position.set(0, -half * (cam.aspect < 1 ? 0.53 : 0.639), -1);
    root.scale.setScalar(scale);
    root.rotation.x = 0.59;
    bars.rotation.y = -turn * 0.16;
    bars.rotation.z = -turn * 0.045 + Math.sin(distance * 1.32) * 0.008;
    bars.position.y = Math.sin(distance * 2) * 0.0025;
    levers.forEach(
      (lever, i) => (lever.rotation.y = (i ? -1 : 1) * (brake ? 0.23 : 0)),
    );
  };
  return Object.assign(steer, {
    paint: (color: string) => void lacquer.color.set(color),
  });
}
