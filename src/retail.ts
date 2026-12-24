import * as T from "three";
import { random } from "./math.mjs";
import type { Batch } from "./batch";
type Point = (s: number, y: number, t: number) => [number, number, number];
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

export function depotMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!,
    r = random(343);
  g.translate(256, 256);
  g.beginPath();
  g.arc(0, 0, 250, 0, Math.PI * 2);
  g.clip();
  const enamel = g.createLinearGradient(0, -250, 0, 250);
  enamel.addColorStop(0, "#fcfcf6");
  enamel.addColorStop(0.9, "#e2ded6");
  enamel.addColorStop(1, "#ac8254");
  g.fillStyle = enamel;
  g.fillRect(-256, -256, 512, 512);
  g.strokeStyle = "#9e9a8f";
  g.lineWidth = 6;
  g.stroke();
  g.rotate(-0.093);
  g.textAlign = "center";
  ["DEPO", "ÖNÜ", "PARK", "ETMEYİNİZ"].forEach((line, j) => {
    const step = [61, 69, 60, 42][j];
    for (let i = 0; i < line.length; i++) {
      g.save();
      g.translate((i - (line.length - 1) / 2) * step, -100 + j * 84 + r() * 6);
      g.rotate(r() * 0.12 - 0.06);
      g.font = (j === 0 ? "bold " : "") + (j === 3 ? 65 : 73) + "px sans-serif";
      g.fillStyle = "#a32032";
      g.fillText(line[i], 0, 0, step - 0.5);
      g.restore();
    }
  });
  for (let i = 0; i < 6700; i++) {
    const x = r() * 500 - 250,
      y = r() * 500 - 250;
    g.fillStyle =
      y > 114 && Math.hypot(x, y) > 236 && r() < 0.55
        ? "#77432383"
        : r() < 0.5
          ? "#fff3"
          : "#5551";
    g.fillRect(x, y, 1 + r() * 4, 1 + r() * 4);
  }
  for (const [x, y] of [
    [0, -214],
    [0, 217],
    [-207, 0],
    [207, 0],
  ]) {
    g.fillStyle = "#595854";
    g.beginPath();
    g.arc(x, y, 6.4, 0, 7);
    g.fill();
    g.fillStyle = "#bbb";
    g.fillRect(x - 4, y - 1, 8, 2);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshLambertMaterial({ map, alphaTest: 0.5, side: T.DoubleSide });
}
export function depot(l: number, pt: Point, box: Box, batch: Batch) {
  const s = l - 0.75;
  box(s, 1.35, 0.112, 1.18, 2.34, 0.13, "#484b46");
  for (let i = -6; i <= 6; i++)
    box(s + i * 0.086, 1.36, 0.194, 0.015, 2.27, 0.024, "#262a26");
  for (let i = 0; i < 19; i++)
    box(s, 0.28 + i * 0.12, 0.203, 1.14, 0.015, 0.021, "#2b302c");
  box(s + 0.42, 1.18, 0.24, 0.049, 0.25, 0.063, "#c7ad78");
  const at = (a: number, h: number) =>
    pt(s + a * 0.397, 1.56 + h * 0.397, 0.248);
  batch.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), new T.Color("white"));
}
export function goods(
  id: number,
  style: number,
  l: number,
  box: Box,
  ground: (s: number, t: number) => number,
) {
  const r = random(id),
    stand = l - 2.14,
    base = ground(stand, 0.47) + 0.154;
  const wood = style === 3 ? "#a03929" : "#855231";
  for (const side of [-1, 1]) {
    box(stand + side * 0.465, base + 0.75, 0.48, 0.042, 1.51, 0.47, wood);
    box(stand + side * 0.463, base + 1.58, 0.45, 0.046, 0.19, 0.055, wood);
  }
  const shades = [
    "#ecce85",
    "#bd493d",
    "#e3e2cd",
    "#337b8c",
    "#497c69",
    "#9d6338",
  ];
  for (let j = 0; j < 4; j++) {
    const y = base + 0.15 + j * 0.365;
    box(stand, y, 0.48, 0.95, 0.046, 0.495, wood);
    for (let k = 0; k < 6; k++) {
      const s = stand - 0.369 + 0.147 * k,
        h = 0.11 + r() * 0.16;
      const color = shades[Math.floor(r() * shades.length)];
      box(s, y + h / 2 + 0.022, 0.554, 0.128, h, 0.132, color);
      box(s, y + 0.056, 0.627, 0.093, 0.042, 0.01, "#e9d7b4");
      box(s, y + h + 0.034, 0.554, 0.083, 0.028, 0.087, "#c3ab76");
    }
  }
  box(stand, base + 1.59, 0.46, 0.95, 0.14, 0.046, wood);
  for (let k = 0; k < 5; k++)
    box(
      stand - 0.34 + k * 0.17,
      base + 1.59,
      0.49,
      0.102,
      0.071,
      0.02,
      "#f5e0bb",
    );
  if (l < 5.6) return;
  const x = 0.92,
    y = ground(x, 0.47) + 0.154;
  for (const side of [-1, 1])
    box(
      x,
      y + 0.48,
      0.52 + side * 0.166,
      0.56,
      0.935,
      0.055,
      "#8f5935",
      side * 0.28,
    );
  box(x, y + 0.48, 0.71, 0.48, 0.82, 0.035, "#223933", 0.28);
  for (let j = 0; j < 6; j++)
    box(
      x,
      y + 0.23 + j * 0.093,
      0.811 - j * 0.027,
      0.12 + r() * 0.25,
      0.014,
      0.012,
      "#eddfbe",
    );
}
