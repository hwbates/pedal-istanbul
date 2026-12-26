import * as T from "three";
import { grade, heightAt } from "./terrain.mjs";
import type { City } from "./world";

// The bicycle of Toronto (scripts/animals.mjs) and one of the people of the
// street, who learned to ride in scripts/postures.mjs. Both look along +z.
type Riders = { place: T.Matrix4; style: number; turn: number }[];
const WHEEL = 0.34,
  GEAR = 2.6,
  BRACKET = [0.28, -0.1];

type Piece = { at: V; geo: T.BufferGeometry; lacquer: Uint8Array };
type V = [number, number, number];
let loading: Promise<Record<string, Piece>> | undefined;
/** The parts of the bicycle; `lacquer` marks the corners that get a colour. */
export const bikeParts = () => (loading ??= load());
async function load() {
  const [{ pivots, layout }, data] = await Promise.all([
    fetch("/animals/bicycle.json", { cache: "no-cache" }).then((r) => r.json()),
    fetch("/animals/bicycle.bin").then((r) => r.arrayBuffer()),
  ]);
  const pieces: Record<string, Piece> = {};
  for (const [name, at] of Object.entries<V>(pivots)) {
    const [p, n, c, i] = ["position", "normal", "color", "index"].map(
      (k) => layout[name + "-" + k] as [number, number],
    );
    const from = new Uint8Array(data, ...c),
      color = new Float32Array((from.length / 4) * 3),
      lacquer = new Uint8Array(from.length / 4),
      tone = new T.Color();
    for (let k = 0; k < lacquer.length; k++) {
      lacquer[k] = Number(from[k * 4 + 3] === 255);
      if (lacquer[k]) tone.set("#fff");
      else
        tone.setRGB(
          from[k * 4] / 255,
          from[k * 4 + 1] / 255,
          from[k * 4 + 2] / 255,
          T.SRGBColorSpace,
        );
      tone.toArray(color, k * 3);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(data, ...p), 3),
    );
    geo.setAttribute(
      "normal",
      new T.BufferAttribute(new Int8Array(data, ...n), 4, true),
    );
    geo.setAttribute("color", new T.BufferAttribute(color, 3));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(data, ...i), 1));
    pieces[name] = { at, geo, lacquer };
  }
  return pieces;
}
export const bikeLook = () =>
  new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.52,
    side: T.DoubleSide,
  });

async function bicycle(root: T.Group, colour: string) {
  const material = bikeLook(),
    paint = new T.Color(colour),
    pieces: Record<string, T.Mesh> = {};
  for (const [name, { at, geo, lacquer }] of Object.entries(
    await bikeParts(),
  )) {
    const own = geo.clone(),
      color = own.attributes.color;
    lacquer.forEach(
      (on, k) => on && color.setXYZ(k, paint.r, paint.g, paint.b),
    );
    const mesh = new T.Mesh(own, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(...at);
    pieces[name] = mesh;
    root.add(mesh);
  }
  return pieces;
}

export function companion(
  scene: T.Scene,
  terrain: City["terrain"],
  riders: Riders,
  style: number,
  colour: string,
) {
  const root = new T.Group();
  root.visible = false;
  root.rotation.order = "YXZ";
  scene.add(root);
  let pieces: Record<string, T.Mesh> | undefined;
  bicycle(root, colour).then(
    (p) => (pieces = p),
    (error) => console.error("Bisiklet yüklenemedi", error),
  );
  const rider = { place: root.matrixWorld, style, turn: 0 };
  let way = 0;
  return {
    root,
    show(on: boolean) {
      root.visible = on;
      const i = riders.indexOf(rider);
      if (on && pieces && i < 0) riders.push(rider);
      if (!on && i >= 0) riders.splice(i, 1);
    },
    move(x: number, z: number, angle: number, meters: number) {
      root.position.set(x, heightAt(terrain, x, z) + 0.05, z);
      root.rotation.set(
        -Math.atan(grade(terrain, x, z, angle)),
        Math.PI - angle,
        0,
      );
      root.updateMatrixWorld();
      way += meters;
      const turn = way / (WHEEL * GEAR);
      rider.turn = turn / (Math.PI * 2);
      if (!pieces) return;
      pieces.front.rotation.x = pieces.rear.rotation.x = way / WHEEL;
      pieces.crank.rotation.x = turn;
      // Pedals go round but stay level under the foot.
      for (const [name, k] of [
        ["right", 1],
        ["left", -1],
      ] as const) {
        const y = -0.1598 * k,
          z = -0.0578 * k,
          c = Math.cos(turn),
          s = Math.sin(turn);
        pieces[name].position.y = BRACKET[0] + y * c - z * s;
        pieces[name].position.z = BRACKET[1] + y * s + z * c;
      }
    },
  };
}
