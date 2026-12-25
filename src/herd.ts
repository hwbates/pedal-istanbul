import * as T from "three";

// The dog, the gull and the pigeon of Toronto, prepared by scripts/animals.mjs.
// Like the people in crowd.ts: postures are blended here and handed over in one
// small texture, so that all animals of a kind are drawn at once.
export type Kind = "dog" | "pigeon" | "gull";
type Clip = { first: number; frames: number; secs: number; stride: number };
type Entry = {
  bones: number;
  coats: number;
  clips: Record<string, Clip>;
  layout: Record<string, [number, number]>;
};
const ROOM = 96;

const vertex = `
 attribute vec4 joint,look;
 uniform highp sampler2D bones;
 uniform float coats;
 mat4 boneAt(float b){
 ivec2 at=ivec2(int(b)*3,int(look.x));
 return transpose(mat4(texelFetch(bones,at,0),texelFetch(bones,at+ivec2(1,0),0),texelFetch(bones,at+ivec2(2,0),0),vec4(0.,0.,0.,1.)));
 }
`;

async function load(kind: Kind, entry: Entry, scene: T.Scene) {
  const base = "/animals/" + kind;
  const [data, map] = await Promise.all([
    fetch(base + ".bin").then((r) => {
      if (!r.ok) throw Error(base);
      return r.arrayBuffer();
    }),
    new T.TextureLoader().loadAsync(base + ".webp"),
  ]);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  const { layout } = entry;
  const half = (key: string) => new Uint16Array(data, ...layout[key]);
  const floats = (key: string) =>
    Float32Array.from(half(key), T.DataUtils.fromHalfFloat);
  const pixels = new Float32Array(entry.bones * 3 * ROOM * 4);
  const bones = new T.DataTexture(
    pixels,
    entry.bones * 3,
    ROOM,
    T.RGBAFormat,
    T.FloatType,
  );
  // Tufts of hair and spread wings are seen from both sides.
  const mat = new T.MeshLambertMaterial({ map, side: T.DoubleSide });
  mat.customProgramCacheKey = () => "herd";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.bones = { value: bones };
    shader.uniforms.coats = { value: entry.coats };
    shader.vertexShader =
      vertex +
      shader.vertexShader
        .replace(
          "#include <uv_vertex>",
          "#include <uv_vertex>\nvMapUv=vec2(uv.x,(uv.y+look.y)/coats);",
        )
        .replace(
          "#include <beginnormal_vertex>",
          `mat4 body=boneAt(joint.x)*(joint.z/255.)+boneAt(joint.y)*(1.-joint.z/255.);
 vec3 objectNormal=normalize(mat3(body)*normal);`,
        )
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed=(body*vec4(position,1.)).xyz;",
        );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      T.ShaderChunk.normal_fragment_begin.replace(
        "gl_FrontFacing ? 1.0 : - 1.0",
        "1.0",
      ),
    );
  };
  const levels = [0, 1].map((i) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.BufferAttribute(floats("position" + i), 4),
    );
    geo.setAttribute(
      "normal",
      new T.BufferAttribute(
        new Int8Array(data, ...layout["normal" + i]),
        4,
        true,
      ),
    );
    geo.setAttribute("uv", new T.BufferAttribute(half("tex" + i), 2, true));
    geo.setAttribute(
      "joint",
      new T.BufferAttribute(new Uint8Array(data, ...layout["joint" + i]), 4),
    );
    geo.setIndex(new T.BufferAttribute(half("index" + i), 1));
    const look = new T.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
    look.setUsage(T.DynamicDrawUsage);
    geo.setAttribute("look", look);
    const mesh = new T.InstancedMesh(geo, mat, ROOM);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, look };
  });
  return {
    ...entry,
    levels,
    table: floats("table"),
    pixels,
    texture: bones,
    count: 0,
  };
}
export type Herd = ReturnType<typeof herd>;
/** A movement and how far through it one is, counted in rounds. */
export type Act = [clip: string, turn: number];

/** Draws animals. They appear as soon as their files have arrived. */
export function herd(scene: T.Scene) {
  const kinds: Partial<Record<Kind, Awaited<ReturnType<typeof load>>>> = {};
  void (async () => {
    const response = await fetch("/animals/animals.json", {
      cache: "no-cache",
    });
    if (!response.ok) throw Error("animals.json");
    const list: Record<Kind, Entry> = await response.json();
    await Promise.all(
      (Object.keys(list) as Kind[]).map(async (kind) => {
        kinds[kind] = await load(kind, list[kind], scene);
      }),
    );
  })().catch((error) => console.error("Hayvanlar yüklenemedi", error));

  return {
    begin() {
      for (const k of Object.values(kinds)) {
        k.count = 0;
        for (const l of k.levels) l.mesh.count = 0;
      }
    },
    /** Rounds of a clip in so many seconds or, for a gait, metres. */
    rounds(kind: Kind, clip: string, amount: number) {
      const c = kinds[kind]?.clips[clip];
      return c ? amount / (c.stride || c.secs) : 0;
    },
    /** `share` of `act`, the rest of `other`. */
    add(
      kind: Kind,
      place: T.Matrix4,
      coat: number,
      near: boolean,
      act: Act,
      other?: Act,
      share = 1,
    ) {
      const k = kinds[kind];
      if (!k || k.count >= ROOM) return;
      const row = k.count++,
        size = k.bones * 12,
        to = row * size;
      k.pixels.fill(0, to, to + size);
      for (const [a, weight] of [
        [act, share],
        [other, 1 - share],
      ] as const) {
        if (!a || weight <= 0) continue;
        const { first, frames } = k.clips[a[0]];
        const at = (a[1] - Math.floor(a[1])) * frames,
          i = Math.floor(at) % frames,
          blend = at - Math.floor(at);
        const p = (first + i) * size,
          q = (first + ((i + 1) % frames)) * size;
        for (let e = 0; e < size; e++)
          k.pixels[to + e] +=
            weight * (k.table[p + e] * (1 - blend) + k.table[q + e] * blend);
      }
      const { mesh, look } = k.levels[near ? 0 : 1];
      look.setXYZW(mesh.count, row, coat % k.coats, 0, 0);
      mesh.setMatrixAt(mesh.count++, place);
    },
    end() {
      for (const k of Object.values(kinds)) {
        if (k.count) k.texture.needsUpdate = true;
        for (const { mesh, look } of k.levels) {
          mesh.visible = mesh.count > 0;
          if (!mesh.count) continue;
          mesh.instanceMatrix.needsUpdate = true;
          look.needsUpdate = true;
        }
      }
    },
  };
}
