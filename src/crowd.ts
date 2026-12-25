import * as T from "three";
import { lite } from "./quality";

// People from the Microsoft Rocketbox library, prepared by scripts/people.mjs.
// Bone matrices are blended here and handed to the graphics card in one small
// texture, so a whole street of people costs one draw per figure and level.
export type Clip =
  | "walk"
  | "idle"
  | "hold"
  | "wave"
  | "ride"
  | "tea"
  | "chat"
  // In the tram, hands in the lap; not everybody has learnt it.
  | "sit"
  // Only the angler knows these two.
  | "fish"
  | "land";
type Part =
  "position" | "normal" | "tex" | "joint" | "weight" | "far" | "near" | "table";
type Entry = {
  file: string;
  bones: number;
  stride: number;
  /** Where the mouth is at a table, for the rim of a glass. */
  mouth: [number, number, number];
  clips: Record<Clip, [number, number]>;
  layout: Record<Part, [number, number]>;
};
type Level = {
  mesh: T.InstancedMesh;
  look: T.InstancedBufferAttribute;
};
const ROOM = 160,
  EACH = 40;

const vertex = `
 attribute vec4 joint,weight,look;
 uniform highp sampler2D bones;
 varying vec3 dye;
 mat4 boneAt(float b){
 ivec2 at=ivec2(int(b)*3,int(look.x));
 return transpose(mat4(texelFetch(bones,at,0),texelFetch(bones,at+ivec2(1,0),0),texelFetch(bones,at+ivec2(2,0),0),vec4(0.,0.,0.,1.)));
 }
`;
const fragment = `
 // Hair is cut out. Garments, marked opaque in the picture, take a dye.
 if(vMapUv.x>.6667){
 if(vMapUv.y<.5&&diffuseColor.a<.42)discard;
 }else{
 float garment=smoothstep(.6,.95,diffuseColor.a);
 diffuseColor.rgb*=mix(vec3(1.),dye,garment);
 }
 // The pictures were painted for a darker stage.
 diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.86))*1.3;
 diffuseColor.a=1.;
`;

async function figure(entry: Entry, scene: T.Scene, bones: T.DataTexture) {
  const base = "/people/" + entry.file;
  const [data, map] = await Promise.all([
    fetch(base + ".bin").then((r) => {
      if (!r.ok) throw Error(base);
      return r.arrayBuffer();
    }),
    new T.TextureLoader().loadAsync(base + (lite ? "_s.webp" : ".webp")),
  ]);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const { layout } = entry;
  const half = (key: Part) => new Uint16Array(data, ...layout[key]);
  const floats = (key: Part) =>
    Float32Array.from(half(key), T.DataUtils.fromHalfFloat);
  const bytes = (key: Part) => new Uint8Array(data, ...layout[key]);
  const mat = new T.MeshLambertMaterial({ map });
  mat.customProgramCacheKey = () => "crowd";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.bones = { value: bones };
    shader.vertexShader =
      vertex +
      shader.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          `mat4 body=boneAt(joint.x)*weight.x+boneAt(joint.y)*weight.y+boneAt(joint.z)*weight.z+boneAt(joint.w)*weight.w;
 dye=look.yzw;
 vec3 objectNormal=normalize(mat3(body)*normal);`,
        )
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed=(body*vec4(position,1.)).xyz;",
        );
    shader.fragmentShader =
      "varying vec3 dye;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n" + fragment,
      );
  };
  const shared = {
    position: new T.BufferAttribute(floats("position"), 4),
    normal: new T.BufferAttribute(
      new Int8Array(data, ...layout.normal),
      4,
      true,
    ),
    uv: new T.BufferAttribute(half("tex"), 2, true),
    joint: new T.BufferAttribute(bytes("joint"), 4),
    weight: new T.BufferAttribute(bytes("weight"), 4, true),
  };
  const levels = (["far", "near"] as const).map((key): Level => {
    const geo = new T.BufferGeometry();
    for (const [name, a] of Object.entries(shared)) geo.setAttribute(name, a);
    geo.setIndex(new T.BufferAttribute(half(key), 1));
    const look = new T.InstancedBufferAttribute(new Float32Array(EACH * 4), 4);
    look.setUsage(T.DynamicDrawUsage);
    geo.setAttribute("look", look);
    const mesh = new T.InstancedMesh(geo, mat, EACH);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, look };
  });
  // The crown of the head and the bone that carries it, for a cap.
  const p = shared.position,
    top = [0, -Infinity, 0];
  let bone = 0;
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > top[1]) {
      top[0] = p.getX(i);
      top[1] = p.getY(i);
      top[2] = p.getZ(i);
      bone = shared.joint.getX(i);
    }
  return {
    ...entry,
    levels,
    table: floats("table"),
    top,
    bone,
  };
}

/** Draws people. They appear as soon as their files have arrived. */
export function crowd(scene: T.Scene) {
  let figures: Awaited<ReturnType<typeof figure>>[] = [],
    count = 0,
    bones: T.DataTexture | undefined,
    pixels = new Float32Array(0);
  const shift = new T.Matrix4();
  void (async () => {
    const response = await fetch("/people/people.json", { cache: "no-cache" });
    if (!response.ok) throw Error("people.json");
    const list: Entry[] = await response.json();
    const width = list[0].bones * 3;
    pixels = new Float32Array(width * ROOM * 4);
    const texture = new T.DataTexture(
      pixels,
      width,
      ROOM,
      T.RGBAFormat,
      T.FloatType,
    );
    bones = texture;
    figures = await Promise.all(list.map((e) => figure(e, scene, texture)));
  })().catch((error) => console.error("İnsanlar yüklenemedi", error));

  /** Adds a clip, `share` of it, to a row of the bone texture. */
  function mix(
    f: (typeof figures)[number],
    row: number,
    clip: Clip,
    turn: number,
    share: number,
  ) {
    const [from, length] = f.clips[clip],
      size = f.bones * 12;
    const at = (turn - Math.floor(turn)) * length,
      i = Math.floor(at) % length,
      blend = at - Math.floor(at);
    const a = (from + i) * size,
      b = (from + ((i + 1) % length)) * size,
      to = row * size;
    for (let k = 0; k < size; k++)
      pixels[to + k] +=
        share * (f.table[a + k] * (1 - blend) + f.table[b + k] * blend);
  }
  return {
    /** The crown of the head of whoever was added last. */
    crown(style: number, place: T.Matrix4, out: T.Matrix4) {
      const f = figures[style % figures.length];
      if (!f || !count) return false;
      const k = ((count - 1) * f.bones + f.bone) * 12,
        m = pixels;
      out
        .set(
          ...([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => m[k + i]) as [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]),
          0,
          0,
          0,
          1,
        )
        .premultiply(place)
        .multiply(shift.makeTranslation(0, f.top[1], f.top[2]));
      return true;
    },
    mouth: (style: number) => figures[style % figures.length]?.mouth,
    begin() {
      count = 0;
      for (const f of figures) for (const l of f.levels) l.mesh.count = 0;
    },
    /**
     * `style` picks the figure, `meters` drives the steps, and `walking` (0-1)
     * blends them with the clip for standing still.
     */
    add(
      place: T.Matrix4,
      style: number,
      meters: number,
      walking: number,
      still: Clip,
      clock: number,
      near: boolean,
      dye: readonly number[],
    ) {
      if (!figures.length || count >= ROOM) return;
      const f = figures[style % figures.length],
        level = f.levels[Number(near)],
        k = level.mesh.count;
      if (k >= EACH) return;
      const row = count++,
        size = f.bones * 12;
      pixels.fill(0, row * size, (row + 1) * size);
      if (walking > 0) mix(f, row, "walk", meters / f.stride, walking);
      if (walking < 1) mix(f, row, still, clock, 1 - walking);
      level.mesh.setMatrixAt(k, place);
      level.look.setXYZW(k, row, dye[0], dye[1], dye[2]);
      level.mesh.count++;
    },
    end() {
      if (bones && count) bones.needsUpdate = true;
      for (const f of figures)
        for (const { mesh, look } of f.levels) {
          mesh.visible = mesh.count > 0;
          if (!mesh.count) continue;
          mesh.instanceMatrix.needsUpdate = true;
          look.needsUpdate = true;
        }
    },
  };
}
