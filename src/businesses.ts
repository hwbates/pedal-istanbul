import { shopPaints, genericLabels } from "./facades.mjs";
import * as T from "three";
import type { City } from "./world";
import { NOOK } from "./nook.mjs";
import type { Batch } from "./batch";
export type Business = {
  name: string;
  source: string;
  kind: string;
  label: string;
  style: number;
};
type V = [number, number, number];
export function fallbackSign(
  style: number,
  look: City["buildings"][number]["facade"],
  id = 0,
): Business {
  if (id === NOOK)
    return {
      name: "",
      label: "Sahaf",
      style,
      kind: "generated",
      source: "generated/sahaf",
    };
  return {
    name: "",
    label: genericLabels[style][look.label],
    style,
    kind: "generated",
    source: "generated/" + style + "/" + look.label + "/" + look.paint,
  };
}
export function businessSigns(city: City) {
  const records = city.buildings.flatMap((b) => b.businesses ?? []);
  const paints = new Map<string, number>();
  for (const b of city.buildings) {
    if (!b.shop || b.reference) continue;
    for (const record of b.businesses ?? [
      fallbackSign(b.style, b.facade, b.id),
    ]) {
      if (!paints.has(record.source) && record.kind === "generated")
        records.push(record);
      paints.set(record.source, b.facade.paint);
    }
  }
  const cols = Math.max(1, Math.ceil(Math.sqrt(records.length / 5))),
    rows = Math.max(1, Math.ceil(records.length / cols));
  const w = Math.min(480, Math.floor(4096 / cols)),
    h = Math.min(94, Math.floor(4096 / rows));
  const canvas = document.createElement("canvas");
  canvas.width = w * cols;
  canvas.height = h * rows;
  const g = canvas.getContext("2d")!;
  const ids = new Map<string, number>();
  records.forEach((o, i) => {
    ids.set(o.source, i);
    g.save();
    g.translate((i % cols) * w, Math.floor(i / cols) * h);
    const pharmacy = o.kind === "pharmacy";
    const paint = paints.get(o.source) ?? o.style;
    const pale = !pharmacy && (paint === 2 || paint === 5 || paint === 9);
    g.fillStyle = pharmacy ? "#a31c25" : pale ? "#eddfc2" : shopPaints[paint];
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#d4b889";
    g.lineWidth = 2;
    if (paint % 3 === 0) g.strokeRect(6, 6, w - 12, h - 12);
    if (paint % 3 === 1) {
      g.fillStyle = "#cea773";
      g.fillRect(14, h * 0.13, w - 28, 2);
      g.fillRect(14, h * 0.87, w - 28, 2);
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    const title = o.name || o.label.toLocaleUpperCase("tr-TR");
    const sub =
      o.name &&
      title.toLocaleUpperCase("tr-TR") !== o.label.toLocaleUpperCase("tr-TR");
    const family = [
      "Georgia,serif",
      "system-ui",
      "Georgia,serif",
      "Arial,sans-serif",
    ][paint % 4];
    g.font =
      (paint % 4 === 2 ? "italic bold " : "bold ") +
      (sub ? 0.46 : 0.55) * h +
      "px " +
      family;
    g.fillStyle = pale ? shopPaints[paint] : "#fff4d8";
    g.fillText(title, w / 2, h * (sub ? 0.383 : 0.515), w - 36);
    if (sub) {
      g.font = "600 " + h * 0.248 + "px system-ui";
      g.fillStyle = pale ? "#744537" : "#ffdf9e";
      g.fillText(
        o.label.toLocaleUpperCase("tr-TR").split("").join(" "),
        w / 2,
        h * 0.765,
        w - 40,
      );
    }
    g.restore();
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new T.MeshLambertMaterial({ map, side: T.DoubleSide });
  function draw(batch: Batch, o: Business, a: V, b: V, c: V, d: V) {
    const i = ids.get(o.source)!;
    const u = ((i % cols) + 0.009) / cols,
      U = u + 0.982 / cols;
    const v = 1 - (Math.floor(i / cols) + 0.98) / rows,
      V = v + 0.96 / rows;
    const tint = new T.Color("white");
    batch.tri(a, b, c, tint, u, v, U, v, U, V);
    batch.tri(a, c, d, tint, u, v, U, V, u, V);
  }
  return { material, draw };
}

// Distinct displays for shop types that have no counterpart in the original joinery atlas.
export function displays() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 512;
  const g = canvas.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number, tint: string) => {
    g.fillStyle = tint;
    g.fillRect(x, y, w, h);
  };
  const colors = ["#c76748", "#b39a4c", "#e3d5ae", "#45777a", "#833932"];
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(i * 512, 0);
    const glow = g.createLinearGradient(0, 0, 0, 512);
    glow.addColorStop(0, "#112031");
    glow.addColorStop(0.7, i === 0 ? "#91aba8" : "#564538");
    glow.addColorStop(1, "#201c20");
    g.fillStyle = glow;
    g.fillRect(0, 0, 512, 512);
    if (i === 1) {
      rect(5, 142, 502, 6, "#cba45e");
      for (let j = 0; j < 3; j++) {
        g.save();
        g.translate(94 + j * 162, 172);
        g.strokeStyle = "#cba45e";
        g.lineWidth = 4;
        g.strokeRect(-2, -30, 4, 36);
        g.beginPath();
        for (const [x, y] of [
          [-25, 0],
          [-62, 20],
          [-78, 87],
          [-48, 93],
          [-38, 52],
          [-47, 193],
          [47, 193],
          [38, 52],
          [48, 93],
          [78, 87],
          [62, 20],
          [25, 0],
          [0, 21],
        ])
          g.lineTo(x, y);
        const folds = g.createLinearGradient(-70, 0, 70, 0);
        for (const [k, c] of [
          [0, "#0007"],
          [0.18, "#fff2"],
          [0.27, "#0008"],
          [0.39, "#fff2"],
          [0.51, "#0004"],
          [0.65, "#fffa"],
          [0.78, "#0007"],
          [1, "#fff2"],
        ] as const)
          folds.addColorStop(k, c);
        g.fillStyle = colors[j];
        g.fill();
        g.fillStyle = folds;
        g.fill();
        g.strokeStyle = "#30272177";
        g.lineWidth = 2;
        g.stroke();
        rect(-33, 68, 22, 19, "#1a150f44");
        for (let b = 0; b < 6; b++) rect(4, 38 + 24 * b, 4, 4, "#fff1c7");
        rect(-1, 25, 2, 166, "#241d1b55");
        g.restore();
      }
    } else if (i === 0 || i === 2) {
      for (let j = 0; j < 4; j++) {
        const y = 174 + j * 73;
        for (let k = 0; k < 16; k++) {
          const x = 15 + 30 * k,
            h = 29 + ((k * 19 + j * 5) % 31);
          rect(x, y - h, 25, h, i === 0 ? "#eeeede" : colors[(k + j * 7) % 5]);
          rect(x, y - h + 6, 25, 9, i === 0 ? "#308f8c" : "#e3dab3");
          rect(x + 4, y - h + 20, 16, 3, "#382e23");
        }
        rect(0, y, 512, 8, "#31241e");
      }
      if (i === 0) {
        rect(216, 187, 80, 146, "#b62e32");
        rect(147, 221, 218, 78, "#b62e32");
        g.font = "bold 112px system-ui";
        g.fillStyle = "white";
        g.fillText("E", 221, 296);
      }
    } else {
      for (let k = 0; k < 18; k++)
        rect(k * 29, 88, 25, 336, k % 2 ? "#807670" : "#75655c");
    }
    rect(0, 0, 512, 512, "#14293934");
    for (const x of [112, 386]) {
      const glow = g.createRadialGradient(x, 70, 1, x, 70, 112);
      glow.addColorStop(0, "#fff7c2");
      glow.addColorStop(0.22, "#ffc86869");
      glow.addColorStop(1, "#ff9a2300");
      g.fillStyle = glow;
      g.fillRect(x - 112, 0, 224, 182);
    }
    for (const x of [0, 247, 494]) rect(x, 0, 18, 512, "#352d26");
    for (const y of [0, 96, 423]) rect(0, y, 512, 14, "#352d26");
    rect(0, 437, 512, 75, "#59392e");
    g.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshLambertMaterial({ map, side: T.DoubleSide });
}
export function displayIndex(kind: string) {
  if (kind === "pharmacy") return 0;
  if (["clothes", "tailor", "dressmaker"].includes(kind)) return 1;
  if (
    [
      "convenience",
      "supermarket",
      "kiosk",
      "cosmetics",
      "perfumery",
      "chemist",
      "deli",
    ].includes(kind)
  )
    return 2;
  return 3;
}
