import * as T from "three";
import { random } from "./math.mjs";
import type { City } from "./world";
import type { Batch } from "./batch";
export type Reference = {
  name: string;
  kind: "grocery" | "cafe";
  frame: string;
  awning: string;
  letters: string;
  font: string;
  depth: number;
  shutterFraction?: number;
};
type V = [number, number, number];
type Box = (
  s: number,
  y: number,
  t: number,
  w: number,
  h: number,
  d: number,
  color: string,
  tilt?: number,
) => void;
export function referenceAtlas(city: City) {
  const looks = city.buildings.flatMap((b) =>
    b.reference ? [b.reference] : [],
  );
  const canvas = document.createElement("canvas");
  const rows = Math.max(1, looks.length);
  canvas.width = 1024;
  canvas.height = 768 * rows;
  const g = canvas.getContext("2d")!,
    rng = random(342);
  looks.forEach((o, i) => {
    g.save();
    g.translate(0, i * 768);
    const cafe = o.kind === "cafe";
    g.fillStyle = o.awning;
    g.fillRect(0, 0, 1024, 128);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = o.letters;
    g.font = (cafe ? "" : "italic 900 ") + "88px " + o.font;
    g.fillText(o.name.toLocaleUpperCase("tr-TR"), 512, 67, cafe ? 610 : 923);
    if (cafe)
      for (const x of [72, 952]) {
        g.strokeStyle = o.letters;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, 64, 49, 0, 7);
        g.stroke();
        g.font = "23px serif";
        const parts = o.name.toLocaleUpperCase("tr-TR").split(" ");
        g.fillText(parts[0], x, 50, 84);
        g.fillText(parts.slice(1).join(" "), x, 77, 84);
      }
    // Backlit shop interior with reflections and individual items behind the glazing.
    const bg = g.createLinearGradient(0, 128, 0, 768);
    bg.addColorStop(0, "#15191c");
    bg.addColorStop(0.7, cafe ? "#734326" : "#484439");
    bg.addColorStop(1, "#211818");
    g.fillStyle = bg;
    g.fillRect(0, 128, 1024, 640);
    for (let j = 0; j < 4; j++) {
      const y = 326 + j * 113;
      for (let k = 0; k < 26; k++) {
        const x = 8 + k * 39,
          h = 44 + rng() * 45;
        if (cafe) {
          if (j === 0 || j === 3 || k % 8 > 4) continue;
          g.fillStyle = "#c59e73";
          g.fillRect(x, y - 24, 28, 23);
          g.fillRect(x - 3, y - 3, 35, 4);
        } else {
          g.fillStyle = ["#306040", "#ab3728", "#b48328", "#b6aa82", "#304366"][
            Math.floor(rng() * 5)
          ];
          g.fillRect(x, y - h, 34, h);
          g.fillRect(x + 8, y - h - 8, 18, 11);
          g.fillStyle = "#e0cf9d";
          g.fillRect(x + 2, y - h * 0.7, 30, 19);
          g.fillStyle = "#ad3f2d";
          g.fillRect(x + 5, y - h * 0.7 + 6, 24, 6);
        }
      }
      g.fillStyle = "#251814";
      g.fillRect(0, y, 1024, 10);
    }
    if (cafe) {
      for (const x of [154, 496, 870]) {
        g.fillStyle = "#121311";
        g.fillRect(x, 128, 6, 141);
        const halo = g.createRadialGradient(x, 272, 4, x, 272, 112);
        halo.addColorStop(0, "#ffffd8");
        halo.addColorStop(0.18, "#ffb848bc");
        halo.addColorStop(1, "#ffa24b00");
        g.fillStyle = halo;
        g.fillRect(x - 112, 160, 224, 224);
      }
      g.fillStyle = "#e0ba75";
      g.font = "46px Georgia";
      g.fillText(o.name, 512, 467);
      g.font = "19px Georgia";
      g.fillText("C O F F E E   •   B A L A T", 512, 512);
    }
    g.fillStyle = "#9cbac024";
    g.beginPath();
    g.moveTo(0, 139);
    g.lineTo(700, 139);
    g.lineTo(0, 635);
    g.fill();
    for (let j = 0; j < 18000; j++) {
      g.fillStyle = rng() < 0.5 ? "#ffffff0f" : "#0000001f";
      g.fillRect(rng() * 1024, rng() * 768, 1, 1 + rng() * 5);
    }
    g.restore();
  });
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 8;
  map.colorSpace = T.SRGBColorSpace;
  function panel(
    batch: Batch,
    o: Reference,
    sign: boolean,
    a: V,
    b: V,
    c: V,
    d: V,
  ) {
    const i = looks.indexOf(o),
      bottom = 1 - (i + (sign ? 0.164 : 0.996)) / rows,
      top = 1 - (i + (sign ? 0.003 : 0.17)) / rows;
    const white = new T.Color("white");
    batch.tri(a, b, c, white, 0, bottom, 1, bottom, 1, top);
    batch.tri(a, c, d, white, 0, bottom, 1, top, 0, top);
  }
  return {
    material: new T.MeshLambertMaterial({ map, side: T.DoubleSide }),
    panel,
  };
}
export function storefront(
  o: Reference,
  l: number,
  pt: (s: number, y: number, t: number) => V,
  box: Box,
  ground: (s: number, t: number) => number,
  batch: Batch,
  panel: ReturnType<typeof referenceAtlas>["panel"],
  display: (
    s: number,
    width: number,
    bottom: number,
    top: number,
    style: number,
    kind?: string,
  ) => number,
) {
  const rng = random(82),
    cafe = o.kind === "cafe",
    start = 0.1 + l * (o.shutterFraction ?? 0),
    end = l - 0.1,
    w = end - start,
    mid = (start + end) / 2,
    d = o.depth;
  function print(
    a: number,
    b: number,
    y: number,
    h: number,
    t: number,
    sign = false,
  ) {
    panel(
      batch,
      o,
      sign,
      pt(a, y, t),
      pt(b, y, t),
      pt(b, y + h, t),
      pt(a, y + h, t),
    );
  }
  const rail = "#d8d7c8";
  box(mid, 2.79, 0.036, w, 0.502, 0.068, o.frame);
  const door = cafe ? end - 1.15 : end - 1.34;
  const a = start + 0.08;
  const back = display(
    (a + door) / 2,
    door - a,
    0.23,
    2.52,
    cafe ? 2 : 3,
    o.kind,
  );
  print(a, door, 0.23, 2.29, back);
  box(
    (door + end) / 2,
    1.34,
    0.094,
    end - door - 0.08,
    2.31,
    0.022,
    cafe ? "#28372f" : "#343939",
  );
  box(
    (door + end) / 2,
    0.583,
    0.12,
    end - door - 0.16,
    0.645,
    0.052,
    cafe ? "#26443b" : "#946446",
  );
  for (let j = 0; j < 6; j++)
    box(
      (door + end) / 2,
      0.33 + j * 0.099,
      0.15,
      end - door - 0.18,
      0.017,
      0.018,
      cafe ? "#16392c" : "#744621",
    );
  box((door + end) / 2, 1.61, 0.131, 0.353, 0.157, 0.027, "#f1e1be");
  box((door + end) / 2, 1.61, 0.151, 0.224, 0.029, 0.016, o.awning);
  for (const s of [
    start + 0.06,
    start + (door - start) * 0.5,
    door,
    end - 0.06,
  ])
    box(s, 1.39, 0.126, 0.081, 2.46, 0.127, o.frame);
  for (const y of [0.246, 1.93, 2.55])
    box(mid, y, 0.118, w, 0.085, 0.11, o.frame);
  box(door + 0.184, 1.22, 0.238, 0.044, 0.55, 0.056, cafe ? o.letters : rail);
  box(mid, 0.165, 0.12, w, 0.296, 0.244, o.frame);
  box(
    mid,
    2.684,
    d / 2,
    w,
    0.064,
    Math.hypot(d, 0.356),
    o.awning,
    Math.atan2(0.356, d),
  );
  for (const s of [start + 0.07, end - 0.07])
    box(s, 2.34, d / 2, 0.036, 0.041, d, rail);
  box(mid, 2.303, d, w, 0.419, 0.044, o.awning);
  print(start, end, 2.091, 0.42, d + 0.026, true);
  box(mid, 2.532, d, w + 0.035, 0.052, 0.083, rail);
  if (cafe) {
    for (let j = 0; j < 10; j++)
      box(
        start + 0.14 + ((door - start - 0.28) * j) / 9,
        1.39,
        0.195,
        0.018,
        2.28,
        0.023,
        "#191e1a",
      );
    for (const h of [0.48, 1.76])
      box((start + door) / 2, h, 0.201, door - start, 0.022, 0.027, "#191e1a");
    box(end - 0.045, 1.22, 0.266, 0.18, 2.09, 0.28, o.awning);
    for (let i = 0; i < 2; i++)
      box(
        mid + (i ? 1 : -1) * 0.93,
        2.948,
        0.236,
        0.63,
        0.056,
        0.48,
        o.frame,
        0.16,
      );
    return;
  }
  // Neighbouring closed bay, ribbed roller shutter, oxide-red scalloped canopy.
  const width = start - 0.12;
  if (width > 1) {
    box(start / 2, 1.4, 0.08, width, 2.76, 0.156, "#494640");
    for (let i = 0; i < 54; i++)
      box(start / 2, 0.15 + i * 0.046, 0.184, width, 0.037, 0.033, "#85857d");
    for (const s of [0.13, start * 0.38, start - 0.068])
      box(s, 1.37, 0.229, 0.091, 2.63, 0.12, "#463f37");
    box(start / 2, 2.64, 0.73, width, 0.061, 1.61, "#ad5040", 0.343);
    for (let s = 0.15; s < start - 0.09; s += 0.085)
      box(
        s,
        2.31,
        1.484,
        0.086,
        0.191 + 0.089 * Math.cos(s * 17),
        0.061,
        "#b55a46",
      );
  }
  const colors = [
    "#bf2420",
    "#ec9d15",
    "#306b35",
    "#194c94",
    "#dc4b19",
    "#e0bc31",
  ];
  for (const [sx, n, rows] of [
    [start + 1.24, 9, 4],
    [door - 0.55, 4, 3],
  ]) {
    const base = ground(sx, 0.612) + 0.157,
      width = n * 0.184;
    for (const side of [-1, 1])
      box(
        sx + (side * width) / 2,
        base + 0.72,
        0.59,
        0.036,
        1.47,
        0.033,
        "#922f25",
      );
    for (let j = 0; j < rows; j++) {
      const y = base + 0.15 + j * 0.346;
      box(sx, y, 0.55, width, 0.043, 0.404, "#b62420");
      for (let k = 0; k < n; k++) {
        const x = sx + (k - (n - 1) / 2) * 0.184,
          tint = colors[Math.floor(rng() * colors.length)];
        box(x, y + 0.17, 0.593, 0.167, 0.278, 0.128, tint, -0.18);
        box(x, y + 0.194, 0.662, 0.131, 0.071, 0.018, "#ffedbb", -0.18);
        box(x, y + 0.194, 0.675, 0.094, 0.032, 0.018, "#a32216", -0.18);
        box(x, y + 0.304, 0.567, 0.164, 0.031, 0.046, tint);
      }
      box(sx, y + 0.086, 0.766, width, 0.021, 0.02, "#462e2b");
    }
  }
}
