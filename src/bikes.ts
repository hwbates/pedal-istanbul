import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bikeLook, bikeParts } from "./companion";
import { near } from "./math.mjs";

export type Bike = { x: number; z: number; angle: number; paint: string };
const ROOM = 24,
  FAR = 110,
  LEAN = 0.12;

/** Bicycles standing about, each on its stand and in its own colour. */
export function bikes(
  scene: T.Scene,
  ground: (x: number, z: number) => number,
  placed: Bike[],
) {
  let list: Bike[] = [...placed],
    meshes: T.InstancedMesh[] | undefined,
    stale = true;
  const at = new T.Vector2(Infinity, Infinity);
  // The lacquer takes the colour of the bicycle, everything else keeps its own.
  void bikeParts()
    .then((parts) => {
      const whole = Object.values(parts).map(({ geo, at: [x, y, z] }) => {
        const g = geo.clone().translate(x, y, z);
        // The packed normals have a fourth value that nothing needs.
        const n = g.attributes.normal,
          flat = new Float32Array(n.count * 3);
        for (let i = 0; i < n.count; i++)
          flat.set([n.getX(i), n.getY(i), n.getZ(i)], i * 3);
        g.setAttribute("normal", new T.BufferAttribute(flat, 3));
        return g;
      });
      const stand = new T.CylinderGeometry(0.008, 0.008, 0.31, 6)
        .rotateZ(0.52)
        .translate(0.128, 0.155, -0.2);
      stand.deleteAttribute("uv");
      stand.setAttribute(
        "color",
        new T.BufferAttribute(
          new Float32Array(stand.attributes.position.count * 3).fill(0.25),
          3,
        ),
      );
      const all = mergeGeometries([...whole, stand])!;
      const marks = Object.values(parts).flatMap((p) => [...p.lacquer]);
      const index = all.index!.array,
        halves: number[][] = [[], []];
      for (let i = 0; i < index.length; i += 3)
        halves[marks[index[i]] ? 1 : 0].push(
          index[i],
          index[i + 1],
          index[i + 2],
        );
      const look = bikeLook();
      meshes = halves.map((half) => {
        const geo = all.clone().setIndex(half);
        const mesh = new T.InstancedMesh(geo, look, ROOM);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.count = 0;
        scene.add(mesh);
        return mesh;
      });
      stale = true;
    })
    .catch((error) => console.error("Bisikletler yüklenemedi", error));

  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler(0, 0, 0, "YXZ"),
    p = new T.Vector3(),
    one = new T.Vector3(1, 1, 1),
    tone = new T.Color();
  /** Metres from a point to the frame of a bicycle. */
  const gap = ({ x, z, angle }: Bike, u: number, v: number) => {
    const s = Math.sin(angle) * 0.62,
      c = -Math.cos(angle) * 0.62;
    return near([u, v], [x - s, z - c], [x + s, z + c]);
  };
  return {
    get list() {
      return list;
    },
    /** True when it has drawn anew; shadows want to know. */
    tick(x: number, z: number) {
      if (!meshes || (!stale && Math.hypot(at.x - x, at.y - z) < 8))
        return false;
      stale = false;
      at.set(x, z);
      const close = list
        .map((b) => ({ b, d: Math.hypot(b.x - x, b.z - z) }))
        .filter(({ d }) => d < FAR)
        .sort((a, b) => a.d - b.d)
        .slice(0, ROOM);
      close.forEach(({ b }, i) => {
        const dx = Math.sin(b.angle) * 0.5,
          dz = -Math.cos(b.angle) * 0.5,
          front = ground(b.x + dx, b.z + dz),
          rear = ground(b.x - dx, b.z - dz),
          y = ground(b.x, b.z),
          rise = Math.abs(front - rear) < 0.6 ? front - rear : 0;
        e.set(-Math.atan(rise), Math.PI - b.angle, -LEAN);
        m.compose(p.set(b.x, y, b.z), q.setFromEuler(e), one);
        for (const mesh of meshes!) mesh.setMatrixAt(i, m);
        meshes![0].setColorAt(i, tone.set("#fff"));
        meshes![1].setColorAt(i, tone.set(b.paint));
      });
      for (const mesh of meshes) {
        mesh.count = close.length;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      return true;
    },
    /** The bicycle within reach. */
    reach(x: number, z: number, far = 1.5) {
      let best: Bike | undefined;
      for (const b of list) {
        const d = gap(b, x, z);
        if (d < far) [best, far] = [b, d];
      }
      return best;
    },
    touches: (x: number, z: number, r: number) =>
      list.some(
        (b) => Math.abs(b.x - x) + Math.abs(b.z - z) < 3 && gap(b, x, z) < r,
      ),
    /** Riding into one stops, riding away from it never does. */
    hit: ([u, v]: [number, number], [x, z]: [number, number]) =>
      list.some((b) => {
        if (Math.abs(b.x - x) + Math.abs(b.z - z) > 4) return false;
        const d = gap(b, x, z);
        return d < 0.45 && d < gap(b, u, v);
      }),
    leave(b: Bike) {
      list.push(b);
      stale = true;
    },
    take(b: Bike) {
      list = list.filter((o) => o !== b);
      stale = true;
    },
    reset() {
      list = [...placed];
      stale = true;
    },
  };
}
