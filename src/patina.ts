import * as T from "three";
import type { Terrain } from "./ground";

// Use the same triangulation as terrain.mjs even across long, unsplit walls.
export function wallWeather(terrain: Terrain, grain: T.Texture) {
  const { nx, nz, x0, z0, step, heights } = terrain;
  const elevation = new T.DataTexture(
    new Float32Array(heights),
    nx,
    nz,
    T.RedFormat,
    T.FloatType,
  );
  elevation.needsUpdate = true;
  const grid = new T.Vector3(x0, z0, step);
  return (mat: T.MeshStandardMaterial, plaster = 0) => {
    const compile = mat.onBeforeCompile;
    const baseKey = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => baseKey + "-patina-" + plaster;
    mat.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, {
        wallGrain: { value: grain },
        groundDEM: { value: elevation },
        groundGrid: { value: grid },
      });
      shader.vertexShader =
        "varying vec3 wallPoint; varying float exposure;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
 wallPoint=position;
 exposure=.5+.5*abs(dot(normal.xz,vec2(.86,.51)));
 `,
        );
      shader.fragmentShader =
        `
 varying vec3 wallPoint;
 varying float exposure;
 uniform sampler2D wallGrain;
 uniform highp sampler2D groundDEM;
 uniform vec3 groundGrid;
 float groundLevel(vec2 p){
 vec2 upper=vec2(textureSize(groundDEM,0)-1);
 vec2 q=clamp((p-groundGrid.xy)/groundGrid.z,vec2(0.),upper);
 ivec2 cell=ivec2(min(floor(q),upper-1.));
 vec2 f=q-vec2(cell);
 float a=texelFetch(groundDEM,cell,0).r;
 float b=texelFetch(groundDEM,cell+ivec2(1,0),0).r;
 float c=texelFetch(groundDEM,cell+ivec2(0,1),0).r;
 float d=texelFetch(groundDEM,cell+ivec2(1,1),0).r;
 return a+(b-a)*f.x+(c-a)*f.y+max(f.x+f.y-1.,0.)*(a-b-c+d);
 }
 ` +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>
 float rise=max(0.,wallPoint.y-groundLevel(wallPoint.xz)-.115);
 vec2 wallUV=vec2(vMapUv.x,wallPoint.y*.31);
 vec2 largeNoise=texture2D(wallGrain,wallUV*.47).rg;
 vec2 smallNoise=texture2D(wallGrain,wallUV*2.41).rg;
 float broken=dot(largeNoise,vec2(.46,.3))+dot(smallNoise,vec2(.16,.08));
 float wicking=clamp(.44+(broken-.5)*2.7,.08,1.15);
 float damp=1.-smoothstep(.0,wicking,rise);
 float moss=(1.-smoothstep(.04,.54,rise))*smoothstep(.48,.67,broken+.29*(smallNoise.g-.5));
 vec2 runoff=texture2D(wallGrain,wallUV*vec2(1.22,.054)+.003*smallNoise).rg;
 float rain=smoothstep(.58,.82,runoff.x*.63+runoff.y*.37)*(.16+.42*largeNoise.r)*exposure;
 float chipField=broken+.21*(smallNoise.r-.5)+.13*(smallNoise.g-.5)+.082*damp;
 float chips=smoothstep(.65,.677,chipField)*${plaster.toFixed(2)}*(1.-smoothstep(.35,1.95,rise));
 vec3 mortar=vec3(.34,.255,.179)*(.52+.87*smallNoise.g);
 diffuseColor.rgb=mix(diffuseColor.rgb,mortar,chips);
 diffuseColor.rgb*=1.-rain;
 diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.39,.34),damp);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.061,.078,.019)*(.41+smallNoise.g),moss*.87);
 `,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
 roughnessFactor=clamp(roughnessFactor-.19*damp-.09*rain+.17*moss+.13*chips,.48,1.);
 `,
          );
    };
    return mat;
  };
}
export type WallWeather = ReturnType<typeof wallWeather>;
