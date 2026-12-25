import * as T from "three";
import type { Shape, Skin } from "./sculpt";

/** What the cat and the dog share: skins made by a worker, fur noise, eyes. */
export function carver(bodies: T.BufferGeometry[], wanted: [number, Shape][]) {
  let asked = false;
  const pelt = {
    ready: false,
    /** Only starts the work; the bodies fill up when it is done. */
    ask() {
      if (asked) return;
      asked = true;
      const worker = new Worker(
        new URL("./sculpt.worker.ts", import.meta.url),
        { type: "module" },
      );
      let n = 0;
      worker.onmessage = ({ data }: MessageEvent<Skin>) => {
        const geo = bodies[n++];
        geo.setAttribute("position", new T.BufferAttribute(data.position, 3));
        geo.setAttribute("normal", new T.BufferAttribute(data.normal, 3));
        geo.setAttribute("skinIndex", new T.BufferAttribute(data.joints, 4));
        geo.setAttribute("skinWeight", new T.BufferAttribute(data.weights, 4));
        geo.setIndex(new T.BufferAttribute(data.index, 1));
        if (n < bodies.length) return;
        pelt.ready = true;
        worker.terminate();
      };
      worker.onerror = (e) => console.error("Tüy hazırlanamadı", e.message);
      worker.postMessage(wanted);
    },
  };
  return pelt;
}

export const furNoise = `float furHash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float furNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(furHash(i),furHash(i+vec3(1,0,0)),f.x),mix(furHash(i+vec3(0,1,0)),furHash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(furHash(i+vec3(0,0,1)),furHash(i+vec3(1,0,1)),f.x),mix(furHash(i+vec3(0,1,1)),furHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** Wet eyes with a slit; the lids are painted on, so that they can close. */
export function eye(
  tint: string,
  shared: Record<string, T.IUniform>,
  round = false,
) {
  const material = new T.MeshPhongMaterial({
    specular: "#ffffff",
    shininess: 160,
  });
  const color = { value: new T.Color(tint) };
  material.customProgramCacheKey = () => "eye" + round;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { iris: color });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBall;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBall=normalize(position);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float shut;uniform vec3 iris;varying vec3 vBall;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec2 e=vBall.xy;float r=length(e);
float ray=sin(atan(e.y,e.x)*46.)*.5+.5;
vec3 c=mix(iris*1.25,iris*.55,smoothstep(.12,.62,r))*(.86+.2*ray);
c=mix(c,vec3(.02),smoothstep(.62,.7,r));
c=mix(c,vec3(.006),${round ? "smoothstep(.36,.28,r)" : "smoothstep(.02,-.02,abs(e.x)-.16*(1.-pow(abs(e.y)/.56,2.)))"});
c+=vec3(.95)*smoothstep(.09,.05,length(e-vec2(.2,.26)));
float open=(1.-shut)*.66*(1.-pow(abs(e.x)/.86,2.));
c=mix(c,vec3(.03,.024,.02),smoothstep(open-.05,open,abs(e.y)));
diffuseColor.rgb=c;`,
      )
      .replace(
        "#include <specularmap_fragment>",
        "float specularStrength=1.-smoothstep(open-.05,open,abs(e.y));",
      );
  };
  return material;
}
