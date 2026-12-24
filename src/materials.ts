import { cafeRoom } from "./cafe";
import * as T from "three";
import { random } from "./math.mjs";
import { compact } from "./quality";

export async function masonry(
  name: string,
  scale: number,
  relief: number,
  neutral = false,
  facade = false,
) {
  const loader = new T.TextureLoader();
  const [map, normalMap, arm] = await Promise.all(
    (facade ? ["diff", "nor_gl", "arm"] : ["diff", "nor_gl"]).map(
      async (type) => {
        const tex = await loader.loadAsync(
          "/materials/" +
            name +
            "_" +
            type +
            (compact ? "_512.webp" : "_1k.webp"),
        );
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.setScalar(1 / scale);
        tex.anisotropy = 4;
        return tex;
      },
    ),
  );
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshStandardMaterial({
    map,
    normalMap,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: facade ? 1 : 0.9,
    roughnessMap: arm ?? null,
    aoMap: arm ?? null,
    aoMapIntensity: 0.88,
    normalScale: new T.Vector2(relief, relief),
  });
  if (facade) {
    const mean = neutral ? average(map) : 0;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.tintMean = { value: mean };
      shader.fragmentShader =
        "uniform float tintMean;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
 vec3 scan=texture2D(map,vMapUv).rgb;
 float value=dot(scan,vec3(.299,.587,.114));
 if(tintMean>0.) {
   float pigment=clamp(.9*pow(max(.005,value)/tintMean,.74),.15,1.45);
   scan=mix(vec3(pigment),scan,.13);
 }
 // Long irregular stains break up repeats without distorting brick courses.
 vec3 stain=texture2D(map,vMapUv*vec2(.31,.14)+vec2(.13,.42)).rgb;
 float veil=dot(stain,vec3(.299,.587,.114));
 scan*=.86+.2*smoothstep(.02,.55,veil);
 diffuseColor.rgb*=scan;
 `,
        );
    };
  }
  return mat;
}
function average(tex: T.Texture) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(tex.image as HTMLImageElement, 0, 0, 64, 64);
  const data = ctx.getImageData(0, 0, 64, 64).data;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4)
    sum += Math.pow(
      (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255,
      2.2,
    );
  return sum / 4096;
}

// Four rows of interchangeable modules. Coordinates in the atlas use the top left.
export function joinery() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const c = canvas.getContext("2d")!,
    r = random(3412);
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string | CanvasGradient,
  ) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  }
  function grad(a: string, b: string, y = 0, h = 512) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  const paints = ["#20514d", "#5d3026", "#21394a", "#762b21"];
  function framed(x: number, y: number, w: number, h: number, col: string) {
    box(x, y, w, h, "#15171b");
    box(x + 3, y + 3, w - 6, h - 6, "#e7d4ad");
    box(x + 5, y + 6, w - 9, h - 10, col);
  }
  for (let index = 0; index < 16; index++) {
    c.save();
    c.translate((index % 4) * 512, Math.floor(index / 4) * 512);
    const k = index % 4,
      paint = paints[k];
    box(0, 0, 512, 512, paint);
    if (index < 4) {
      const trim = ["#d9d2ba", "#7e5442", "#d6e1db", "#403833"][k];
      box(0, 0, 512, 512, grad("#111921", "#50636b"));
      for (let i = 0; i < 6; i++) {
        const y = 140 + r() * 190;
        box(i * 95, y, 95, 512 - y, ["#857165", "#3d4750", "#665554"][i % 3]);
        for (let j = 0; j < 5; j++)
          box(i * 95 + 19, y + 21 + j * 65, 36, 44, "#292f38");
      }
      box(0, 0, 512, 512, grad("rgba(5,10,15,.77)", "rgba(83,116,142,.46)"));
      if (k === 1 || k === 2) {
        for (const side of [-1, 1]) {
          const width = k === 1 ? 113 : 200;
          for (let j = 0; j < width; j++) {
            const tone = Math.round(
              151 + 31 * Math.cos(j * 0.24) + 11 * Math.sin(j * 0.48),
            );
            const x = side === 1 ? j : 511 - j;
            box(
              x,
              0,
              1,
              482 + 10 * Math.cos(j * 0.24),
              "rgba(" + tone + "," + (tone - 6) + "," + (tone - 15) + ",.85)",
            );
          }
        }
      }
      if (k === 3)
        for (let j = 0; j < 235; j += 10) box(0, j, 512, 6, "#968875");
      box(0, 0, 512, 90, grad("#000a", "#0000", 0, 90));
      for (const x of [0, 248, 494]) framed(x, 0, 18, 512, trim);
      for (const y of [0, 149, 496]) framed(0, y, 512, 16, trim);
      if (k === 0) framed(0, 332, 512, 10, trim);
    } else if (index < 8) {
      framed(6, 5, 500, 507, paint);
      box(33, 28, 446, 97, grad("#152434", "#6a746f", 28, 97));
      for (let x = 41; x < 480; x += 44) box(x, 27, 5, 100, "#171e20");
      for (const x of [32, 261])
        for (const y of [145, 362]) {
          const h = y === 145 ? 202 : 116;
          framed(x, y, 219, h, paint);
          box(x + 10, y + 6, 197, h - 14, "#0006");
          box(x + 20, y + 12, 180, h - 25, paint);
        }
      for (let i = 0; i < 3800; i++)
        box(r() * 512, r() * 512, 1, r() * 76, "#0000000b");
      box(403, 263, 25, 72, "#261e16");
      box(408, 268, 14, 60, "#ca9a52");
      box(357, 277, 60, 9, "#efbf63");
      box(10, 0, 492, 512, grad("#0006", "#0000"));
    } else if (index < 12) {
      box(0, 0, 512, 512, grad("#131a20", "#946850"));
      for (let j = 0; j < 4; j++) {
        if (k === 0) {
          for (let i = 0; i < 7; i++) {
            const x = 42 + i * 72,
              y = 154 + j * 74;
            c.fillStyle = j % 2 ? "#d89848" : "#bb6123";
            c.beginPath();
            c.ellipse(x, y, 31, 16, -0.27, 0, 7);
            c.fill();
            c.fillStyle = "#f7d187";
            for (let t = -1; t <= 1; t++) {
              c.beginPath();
              c.ellipse(x + t * 13, y - t * 4, 3, 10, -0.5, 0, 7);
              c.fill();
            }
          }
        } else if (k === 2 || k === 3) {
          for (let i = 0; i < 10; i++) {
            const x = 12 + i * 51,
              y = 173 + j * 74;
            const tint = [
              "#a75733",
              "#8eac8f",
              "#e6cd97",
              "#408f91",
              "#be5148",
            ][Math.floor(r() * 5)];
            if (k === 2) {
              box(x, y - 26, 32, 23, "#ebdfc1");
              box(x - 4, y - 5, 43, 5, tint);
              c.lineWidth = 4;
              c.strokeStyle = "#eee0bd";
              c.beginPath();
              c.arc(x + 33, y - 18, 7, 0, 7);
              c.stroke();
            } else {
              box(x + 9, y - 48, 14, 21, tint);
              c.fillStyle = tint;
              c.beginPath();
              c.ellipse(x + 16, y - 18, 16, 19, 0, 0, 7);
              c.fill();
              const glaze = c.createLinearGradient(x, 0, x + 32, 0);
              glaze.addColorStop(0, "#150b09aa");
              glaze.addColorStop(0.27, "#fff5");
              glaze.addColorStop(0.56, "#fff0");
              glaze.addColorStop(1, "#0a0d16a0");
              c.fillStyle = glaze;
              c.fill();
              box(x + 9, y - 48, 14, 5, "#dec59a");
              box(x + 6, y - 23, 20, 13, "#ebd290");
              box(x + 10, y - 20, 12, 3, "#754637");
              box(x + 6, y - 32, 3, 11, "#fffa");
            }
          }
        } else
          for (let i = 0; i < 32; i++) {
            const x = 18 + i * 16,
              h = r() * 44 + 16;
            box(
              x,
              173 + j * 74 - h,
              12,
              h,
              ["#cb824a", "#a34b31", "#836b4f", "#a19765", "#335953"][
                Math.floor(r() * 5)
              ],
            );
          }
        box(0, 173 + j * 74, 512, 9, "#211914");
        const occlusion = c.createLinearGradient(
          0,
          182 + j * 74,
          0,
          227 + j * 74,
        );
        occlusion.addColorStop(0, "#150a04b0");
        occlusion.addColorStop(1, "#210c0600");
        box(0, 182 + j * 74, 512, 45, occlusion);
      }
      box(0, 0, 512, 512, grad("#1429394d", "#253c5335"));
      for (const x of [105, 380]) {
        box(x, 0, 2, 78, "#181516");
        const light = c.createRadialGradient(x, 89, 2, x, 89, 80);
        light.addColorStop(0, "#ffecad");
        light.addColorStop(0.15, "#ffc37499");
        light.addColorStop(1, "#ffac3000");
        box(x - 80, 9, 160, 160, light);
      }
      for (const x of [0, 240, 494]) framed(x, 0, 18, 512, paint);
      for (const y of [0, 134, 402]) framed(0, y, 512, 18, paint);
      box(0, 418, 512, 94, paint);
      framed(19, 430, 470, 67, paint);
    } else {
      cafeRoom(c, k);
    }
    for (let j = 0; j < 7500; j++)
      box(
        r() * 512,
        r() * 512,
        1 + r() * 2,
        1 + r() * 2,
        r() < 0.5 ? "#ffefd414" : "#11131816",
      );
    c.restore();
  }
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return new T.MeshLambertMaterial({
    map: t,
    vertexColors: true,
    side: T.DoubleSide,
  });
}
