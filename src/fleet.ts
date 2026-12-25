import * as T from "three";
import { night } from "./hour";

// Cars from Toronto by Houssam Haidar, https://github.com/hhaidar/toronto-simulator
// (Toronto Simulator License 1.0), prepared by scripts/cars.mjs.
export const kinds = ["sedan", "hatch", "tall", "van", "taxi"] as const;
export type Kind = (typeof kinds)[number];
type Level = {
  count: number;
  /** Where position, axle, normal, tone and kind begin. */
  blocks: [number, number, number, number, number];
  index: [number, number];
};
export type Model = {
  mat: T.Material;
  near: T.BufferGeometry;
  far: T.BufferGeometry;
};

function plates() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.textBaseline = "middle";
  c.font = "700 46px Arial, sans-serif";
  ["ABK", "CDN", "EFR", "GHT", "KLM", "NPS", "TUV"].forEach((code, i) => {
    c.fillStyle = "#eef0ec";
    c.fillRect(0, i * 64, 256, 64);
    c.fillStyle = "#1f4aa0";
    c.fillRect(0, i * 64, 26, 64);
    c.fillStyle = "#141414";
    c.fillText(`34 ${code} ${127 + i * 118}`, 33, i * 64 + 35, 216);
  });
  c.fillStyle = "#ffcf14";
  c.fillRect(0, 448, 256, 64);
  c.fillStyle = "#111";
  c.font = "800 52px Arial, sans-serif";
  c.textAlign = "center";
  c.fillText("TAKSİ", 128, 484);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  map.flipY = false;
  return map;
}

function material(sky: T.Texture, map: T.Texture) {
  const mat = new T.MeshPhongMaterial({ shininess: 90, specular: 0x3a3a3a });
  mat.customProgramCacheKey = () => "toronto-car";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.plates = { value: map };
    shader.uniforms.heaven = { value: sky };
    shader.uniforms.night = night;
    shader.vertexShader =
      `attribute vec4 tone,sort,dress;
 attribute vec2 hub,motion;
 varying vec4 vTone,vSort;
 varying vec4 vDress;
 varying float vStop;
 ` +
      shader.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          `vec3 objectNormal=normal;
 mat2 roll=mat2(cos(motion.x),-sin(motion.x),sin(motion.x),cos(motion.x));
 if(sort.z>.5)objectNormal.yz=roll*objectNormal.yz;
 vTone=tone;vSort=sort;vDress=dress;vStop=motion.y;`,
        )
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed=position;\n if(sort.z>.5)transformed.yz=hub+roll*(position.yz-hub);",
        );
    shader.fragmentShader =
      `uniform sampler2D plates,heaven;
 uniform float night;
 varying vec4 vTone,vSort,vDress;
 varying float vStop;
 ` +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `float shine=vTone.a;
 // Colours come as square roots, which keeps the dark ones smooth.
 diffuseColor.rgb=vTone.rgb*vTone.rgb*mix(vec3(1.),vDress.rgb,step(.5,vSort.x));
 vec3 plate=texture2D(plates,vec2(vTone.x,((vSort.w>.9?floor(vDress.w+.5):7.)+1.-vTone.y)/8.)).rgb;
 if(vSort.w>.25){diffuseColor.rgb=plate;shine=0.;}`,
        )
        .replace(
          "#include <specularmap_fragment>",
          "float specularStrength=shine;",
        )
        .replace(
          "#include <opaque_fragment>",
          `{
 // Lacquer and glass mirror the sky; low rays meet the street instead.
 vec3 eye=normalize(vViewPosition);
 float facing=clamp(dot(eye,normal),0.,1.);
 vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
 vec2 at=vec2(atan(ray.z,ray.x)*.15915494+.5,asin(clamp(ray.y,-1.,1.))*.31830989+.5);
 vec3 above=min(textureLod(heaven,at,1.).rgb,vec3(5.));
 vec3 street=mix(vec3(.16,.145,.13),vec3(.5,.43,.36),smoothstep(-.5,.1,ray.y))*(1.-.93*night);
 vec3 seen=mix(street,above,smoothstep(.12,.42,ray.y))*mix(.25,1.,glowOpen);
 float mirror=shine*(.05+.5*pow(1.-facing,5.));
 outgoingLight=mix(outgoingLight,seen,mirror)+vec3(1.5,.05,.03)*vStop*step(.5,vSort.y);
 }
 #include <opaque_fragment>`,
        );
  };
  return mat;
}

export async function fleet(sky: T.Texture) {
  const load = async (name: string) => {
    const r = await fetch("/cars/" + name);
    if (!r.ok) throw Error(name);
    return r;
  };
  const catalog: Record<Kind, [Level, Level]> = await (
    await load("cars.json")
  ).json();
  const mat = material(sky, plates());
  const models = await Promise.all(
    kinds.map(async (kind): Promise<[Kind, Model]> => {
      const data = await (await load(kind + ".bin")).arrayBuffer();
      const [near, far] = catalog[kind].map(({ count: n, blocks, index }) => {
        const [at, hub, normal, tone, sort] = blocks;
        const geo = new T.BufferGeometry();
        for (const [name, a] of Object.entries({
          position: new T.BufferAttribute(new Float32Array(data, at, n * 3), 3),
          hub: new T.BufferAttribute(new Float32Array(data, hub, n * 2), 2),
          normal: new T.BufferAttribute(
            new Int8Array(data, normal, n * 4),
            4,
            true,
          ),
          tone: new T.BufferAttribute(
            new Uint8Array(data, tone, n * 4),
            4,
            true,
          ),
          sort: new T.BufferAttribute(
            new Uint8Array(data, sort, n * 4),
            4,
            true,
          ),
        }))
          geo.setAttribute(name, a);
        geo.setIndex(new T.BufferAttribute(new Uint16Array(data, ...index), 1));
        return geo;
      });
      return [kind, { mat, near, far }];
    }),
  );
  return Object.fromEntries(models) as Record<Kind, Model>;
}
