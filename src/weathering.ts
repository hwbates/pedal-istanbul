import * as T from "three";
import type { City } from "./world";
import { random } from "./math.mjs";

// Street-scale mask in projected metres. Red collects dust at paving edges,
// green marks wheel paths and blue holds local runoff around drains.
function streetMask(city: City) {
  const c = document.createElement("canvas");
  c.width = c.height = 2048;
  const g = c.getContext("2d")!;
  const [x, z, X, Z] = city.box;
  g.fillStyle = "black";
  g.fillRect(0, 0, c.width, c.height);
  g.scale(c.width / (X - x), c.height / (Z - z));
  g.translate(-x, -z);
  g.globalCompositeOperation = "lighter";
  for (const rings of city.sidewalks)
    for (const ring of rings) {
      g.beginPath();
      for (const [a, b] of ring) g.lineTo(a, b);
      g.closePath();
      g.lineWidth = 0.52;
      g.strokeStyle = "#d50000";
      g.stroke();
    }
  for (const road of city.roads) {
    const r = road.width / 2;
    if (r < 1.45) continue;
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = road.p[i - 1],
        [u, v] = road.p[i],
        l = Math.hypot(u - a, v - b);
      if (l < 0.01) continue;
      g.save();
      g.translate(a, b);
      g.rotate(Math.atan2(v - b, u - a));
      for (const side of [-1, 1]) {
        const k = side * r;
        g.fillStyle = "#520000";
        g.fillRect(0, k - 0.38, l, 0.76);
        const track = side * Math.min(0.84, r * 0.48);
        g.fillStyle = "#00a400";
        g.fillRect(0, track - 0.28, l, 0.56);
        if (road.finish === "granite" && road.surface !== "asphalt") {
          for (let s = 4; s < l - 1; s += 13) {
            const shade = g.createRadialGradient(
              s + 0.2,
              k,
              0,
              s + 0.2,
              k,
              1.26,
            );
            shade.addColorStop(0, "#0000ff");
            shade.addColorStop(1, "#00000000");
            g.fillStyle = shade;
            g.fillRect(s - 1.1, k - 1.3, 2.6, 2.6);
          }
        }
      }
      g.restore();
    }
  }
  const map = new T.CanvasTexture(c);
  map.flipY = false;
  return map;
}

// Tileable, multi-scale mineral grain. Crack width and branching are isolated
// in the blue channel so only asphalt receives long fractures.
export function mineral(seed: number) {
  const c = document.createElement("canvas"),
    n = 1024;
  c.width = c.height = n;
  const g = c.getContext("2d")!,
    r = random(seed ^ 0x7151);
  g.fillStyle = "black";
  g.fillRect(0, 0, n, n);
  function split(
    x: number,
    y: number,
    angle: number,
    steps: number,
    depth: number,
  ) {
    g.beginPath();
    g.moveTo(x, y);
    const forks: number[][] = [];
    for (let i = 0; i < steps; i++) {
      angle += (r() - 0.5) * 0.44;
      const a = angle + (r() - 0.5) * 1.46;
      x += Math.cos(a) * 5;
      y += Math.sin(a) * 5;
      g.lineTo(x, y);
      if (depth && r() < 0.1)
        forks.push([x, y, angle + (r() < 0.5 ? -1 : 1) * 0.94]);
    }
    g.strokeStyle = "#00004a";
    g.lineWidth = 3 + depth * 2;
    g.stroke();
    g.strokeStyle = "#0000ee";
    g.lineWidth = 0.64 + depth * 0.66;
    g.stroke();
    for (const [u, v, a] of forks)
      split(u, v, a, Math.floor(steps * 0.33), depth - 1);
  }
  for (let i = 0; i < 9; i++)
    split(
      200 + r() * 624,
      200 + r() * 624,
      r() * 6.28,
      18 + Math.floor(r() * 43),
      2,
    );
  const pixels = g.getImageData(0, 0, n, n),
    p = pixels.data;
  for (let m = 8; m <= 512; m *= 2) {
    const grid = Float32Array.from({ length: m * m }, () => r() - 0.5);
    const step = n / m;
    for (let j = 0; j < n; j++) {
      const b = Math.floor(j / step),
        v = j / step - b,
        B = ((b + 1) % m) * m;
      for (let i = 0; i < n; i++) {
        const a = Math.floor(i / step),
          u = i / step - a,
          A = (a + 1) % m;
        const f =
          (grid[b * m + a] * (1 - u) + grid[b * m + A] * u) * (1 - v) +
          (grid[B + a] * (1 - u) + grid[B + A] * u) * v;
        const idx = (j * n + i) * 4 + (m > 64 ? 1 : 0);
        p[idx] +=
          (m === 8 || m === 128 ? 128 : 0) +
          f * (m === 8 || m === 128 ? 112 : 69);
      }
    }
  }
  g.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function weathering(city: City, grain: T.Texture) {
  const mask = streetMask(city);
  const [a, b, c, d] = city.box;
  const bounds = new T.Vector4(a, b, 1 / (c - a), 1 / (d - b));
  return (
    mat: T.MeshStandardMaterial,
    kind: "asphalt" | "road" | "walk" | "curb" | "earth",
  ) => {
    mat.customProgramCacheKey = () => "ground-" + kind;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        streetMask: { value: mask },
        grainMap: { value: grain },
        streetBounds: { value: bounds },
      });
      shader.vertexShader =
        "varying vec3 cityPoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncityPoint=position;",
        );
      shader.fragmentShader =
        `varying vec3 cityPoint;
 uniform sampler2D streetMask,grainMap;
 uniform vec4 streetBounds;
 ` +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>
 vec2 streetUV=(cityPoint.xz-streetBounds.xy)*streetBounds.zw;
 vec3 wear=texture2D(streetMask,clamp(streetUV,0.,1.)).rgb;
 vec2 metres=cityPoint.xz${kind === "curb" ? "+cityPoint.y*vec2(.64,.79)" : ""};
 vec3 broad=texture2D(grainMap,metres/12.73).rgb;
 vec2 detail=texture2D(grainMap,mat2(.81,.59,-.59,.81)*metres/3.17).rg;
 float mineralTone=dot(vec3(broad.rg,detail.x)-.5,vec3(.49,.37,.36));
 float pits=smoothstep(.69,.9,detail.y+detail.x*.15);
 float dirt=clamp(wear.r*(.48+mineralTone*1.45)+wear.b*.84+smoothstep(.68,.95,broad.r+.28*(detail.x-.5))*.58,0.,1.);
 float polish=${kind === "asphalt" || kind === "road" ? "wear.g*(1.-wear.r)" : "0."};
 float fracture=${kind === "asphalt" ? "broad.b" : "0."};
 diffuseColor.rgb*=max(.38,1.+mineralTone-pits*.29-.11*polish);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.61,.49,.36),dirt);
 diffuseColor.rgb*=1.-fracture*.79;
 `,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
 roughnessFactor=clamp(roughnessFactor+.17*(detail.x-.5)-.23*polish-.16*wear.b+.09*fracture,.48,1.);
 `,
          );
    };
    return mat;
  };
}
