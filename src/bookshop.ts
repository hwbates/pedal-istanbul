import * as T from "three";
import { coats, kitty } from "./kitty";
import { random } from "./math.mjs";
import {
  CEILING,
  DESK,
  DOOR,
  FLOOR,
  RADIO,
  ROOM,
  SELLER,
  WINDOW,
  furniture,
  nook,
} from "./nook.mjs";
import { lite } from "./quality";
import type { City } from "./world";

type V = [number, number, number];
type Cell = [number, number, number, number];
const PAGE = 2048;
// Titles that belong to everybody by now.
const titles =
  `Seyahatname|Mesnevî|Araba Sevdası|İntibah|Sergüzeşt|Mai ve Siyah|Aşk-ı Memnu|Eylül|Şık|Mürebbiye|Karabibik|Zehra|Cezmi|Safahat|Kutadgu Bilig|Divan-ı Kebir|Leylâ ile Mecnun|Hüsn ü Aşk|Nasreddin Hoca|Dede Korkut|Karagöz|Binbir Gece|Keloğlan|Kâmûs|Lugat|Atlas|Haliç|Balat|İstanbul|Boğaziçi|Kediler|Don Kişot|Sefiller|Suç ve Ceza|Moby Dick|Vadideki Zambak|Robinson Crusoe|Monte Kristo|Üç Silahşörler|Ölü Canlar|Kuşlar|Rubailer|Tezkire|Köroğlu|Faust|Hamlet|Candide|Denizler`.split(
    "|",
  );
const leathers = [
  "#6b2420",
  "#23402f",
  "#1f3350",
  "#5a3a20",
  "#8a6a34",
  "#3a2a26",
  "#7d3b22",
  "#c9b58c",
  "#ddd0ae",
  "#34525a",
  "#a4502c",
  "#54304a",
];

/** Spines, covers, a kilim and wood, all on one page. */
function atlas() {
  const canvas = document.createElement("canvas");
  const k = lite ? 0.5 : 1;
  canvas.width = canvas.height = PAGE * k;
  const g = canvas.getContext("2d")!,
    r = random(1881);
  g.scale(k, k);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, PAGE, PAGE);
  const cell = (x: number, y: number, w: number, h: number): Cell => [
    (x + 1) / PAGE,
    1 - (y + h - 1) / PAGE,
    (x + w - 1) / PAGE,
    1 - (y + 1) / PAGE,
  ];
  const worn = (w: number, h: number, n: number) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = r() < 0.5 ? "#fff1" : "#0002";
      g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 22);
    }
  };
  const spines: Cell[] = [],
    covers: Cell[] = [];
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < 96; i++) {
    const x = (i % 32) * 64,
      y = Math.floor(i / 32) * 352;
    const tint = leathers[Math.floor(r() * leathers.length)],
      pale = tint === "#c9b58c" || tint === "#ddd0ae";
    g.save();
    g.beginPath();
    g.rect(x, y, 64, 352);
    g.clip();
    g.translate(x, y);
    // Rounded: the light catches the middle of a spine.
    const bend = g.createLinearGradient(0, 0, 64, 0);
    bend.addColorStop(0, "#0009");
    bend.addColorStop(0.35, "#fff2");
    bend.addColorStop(0.6, "#0000");
    bend.addColorStop(1, "#000a");
    g.fillStyle = tint;
    g.fillRect(0, 0, 64, 352);
    const gold = pale ? "#6b3322" : r() < 0.7 ? "#d9b866" : "#efe3c4";
    g.fillStyle = gold;
    const bands = Math.floor(r() * 3);
    for (const at of [18, 330, ...(bands ? [66, 286] : [])])
      g.fillRect(0, at, 64, bands === 2 ? 6 : 3);
    if (r() < 0.3) {
      g.fillStyle = pale ? "#8d2f25" : "#e6dcc0";
      g.fillRect(6, 84, 52, 186);
      g.fillStyle = pale ? "#f3e6c4" : "#3a2620";
    }
    g.translate(32, 176);
    g.rotate(Math.PI / 2);
    g.font = `${r() < 0.4 ? "italic " : ""}bold 31px Georgia,serif`;
    g.fillText(titles[i % titles.length], 0, 1, 182);
    g.rotate(-Math.PI / 2);
    g.translate(-32, -176);
    g.fillStyle = bend;
    g.fillRect(0, 0, 64, 352);
    worn(64, 352, 46);
    g.restore();
    spines.push(cell(x, y, 64, 352));
  }
  for (let i = 0; i < 9; i++) {
    const x = i * 226,
      y = 1060;
    g.save();
    g.beginPath();
    g.rect(x, y, 224, 320);
    g.clip();
    g.translate(x, y);
    g.fillStyle = leathers[(i * 5 + 2) % leathers.length];
    g.fillRect(0, 0, 224, 320);
    g.strokeStyle = "#e2c67f";
    g.lineWidth = 4;
    g.strokeRect(14, 14, 196, 292);
    g.fillStyle = "#ecdcb4";
    g.fillRect(28, 34, 168, 82);
    g.fillStyle = "#3a2420";
    g.font = "bold 33px Georgia,serif";
    const [a, ...rest] = titles[(i * 7 + 26) % titles.length].split(" ");
    g.fillText(a, 112, rest.length ? 60 : 76, 152);
    if (rest.length) g.fillText(rest.join(" "), 112, 94, 152);
    // A small picture: domes, a sail or a moon.
    g.fillStyle = "#e2c67f";
    g.beginPath();
    if (i % 3 === 0) {
      g.arc(112, 240, 46, Math.PI, 0);
      g.rect(48, 240, 128, 26);
      g.rect(40, 160, 8, 106);
      g.rect(176, 160, 8, 106);
    } else if (i % 3 === 1) {
      g.moveTo(112, 146);
      g.lineTo(170, 236);
      g.lineTo(112, 236);
      g.moveTo(54, 248);
      g.lineTo(172, 248);
      g.lineTo(148, 274);
      g.lineTo(78, 274);
    } else {
      g.arc(112, 208, 48, 0.6, 5.7);
      g.arc(130, 208, 40, 5.5, 0.8, true);
    }
    g.fill();
    worn(224, 320, 90);
    g.restore();
    covers.push(cell(x, y, 224, 320));
  }
  // The kilim.
  {
    g.save();
    g.translate(0, 1400);
    const w = 1024,
      h = 440,
      dyes = ["#8d2c26", "#23344e", "#c79a4c", "#e4d6b6", "#3f5a45"];
    g.fillStyle = dyes[0];
    g.fillRect(0, 0, w, h);
    const step = 16;
    for (let x = 0; x < w; x += step)
      for (let y = 0; y < h; y += step) {
        const u = Math.abs(((x + step / 2) % 256) - 128) / step,
          v = Math.abs(y + step / 2 - h / 2) / step;
        const d = Math.floor(u + v);
        g.fillStyle =
          v > 11.5
            ? dyes[(Math.floor(x / 48) % 2) + 2]
            : v > 10.5
              ? dyes[1]
              : dyes[[2, 1, 1, 3, 0, 0, 4, 2, 1, 0][Math.min(9, d)]];
        g.fillRect(x, y, step, step);
      }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = r() < 0.5 ? "#fff1" : "#0002";
      g.fillRect(r() * w, r() * h, 7, 1.5);
    }
    g.restore();
  }
  // Boards.
  {
    g.save();
    g.translate(1030, 1400);
    g.fillStyle = "#cfcfcf";
    g.fillRect(0, 0, 1018, 440);
    for (let i = 0; i < 700; i++) {
      const y = r() * 440;
      g.strokeStyle = r() < 0.6 ? "#0002" : "#fff2";
      g.lineWidth = 0.6 + r() * 2.4;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(
        340,
        y + r() * 18 - 9,
        680,
        y + r() * 18 - 9,
        1018,
        y + r() * 8 - 4,
      );
      g.stroke();
    }
    g.restore();
  }
  // Written by hand, over the desk.
  g.save();
  g.translate(0, 1850);
  g.fillStyle = "#efe2c0";
  g.fillRect(0, 0, 620, 190);
  g.strokeStyle = "#6a2a22";
  g.lineWidth = 8;
  g.strokeRect(10, 10, 600, 170);
  g.fillStyle = "#4a1f1b";
  g.font = "italic bold 60px Georgia,serif";
  g.fillText("Kediler okuyabilir,", 310, 68, 540);
  g.fillText("satın almak şart değil.", 310, 130, 560);
  g.restore();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return {
    map,
    spines,
    covers,
    kilim: cell(0, 1400, 1024, 440),
    wood: cell(1030, 1400, 1018, 440),
    note: cell(0, 1850, 620, 190),
    white: cell(900, 1900, 60, 60),
  };
}

const lamps: { p: V; power: number }[] = [
  { p: [2.75, 2.12, -1.75], power: 1.25 },
  { p: [2.75, 2.12, -4.75], power: 1.25 },
  { p: [2.75, 1.23, -6.0], power: 0.32 },
];

/** Everything that does not move, with the light of the lamps in its colours. */
function build() {
  const page = atlas();
  const xyz: number[] = [],
    rgb: number[] = [],
    uvs: number[] = [];
  const r = random(41029);
  const tint = new T.Color();
  /** Warm from the lamps, cool from the shop window. */
  function light([s, y, t]: V, [a, b, c]: V, open = 1): V {
    let warm = 0.17 + 0.05 * b;
    for (const { p, power } of lamps) {
      const x = p[0] - s,
        h = p[1] - y,
        z = p[2] - t,
        d = x * x + h * h + z * z,
        cos = (x * a + h * b + z * c) / Math.sqrt(d + 1e-4);
      warm +=
        (power * Math.max(0, cos)) / (d + 0.35) + (power * 0.09) / (d + 1);
    }
    const x = 2.5 - s,
      h = 1.5 - y,
      z = 0.2 - t,
      d = x * x + h * h + z * z,
      cos = (x * a + h * b + z * c) / Math.sqrt(d + 1e-4);
    const day = (1.5 * Math.max(0, cos)) / (d + 1.4) + 0.05;
    return [
      (warm * 1.2 + day * 0.85) * open,
      (warm * 0.86 + day * 0.95) * open,
      (warm * 0.52 + day * 1.05) * open,
    ];
  }
  function quad(
    p: [V, V, V, V],
    n: V,
    color: string,
    [u, v, U, W]: Cell = page.white,
    open: number[] = [1, 1, 1, 1],
    glow = 0,
  ) {
    tint.set(color);
    const uv = [u, v, U, v, U, W, u, W];
    const shade = p.map((q, i) =>
      glow ? ([glow, glow * 0.8, glow * 0.5] as V) : light(q, n, open[i]),
    );
    for (const i of [0, 1, 2, 0, 2, 3]) {
      xyz.push(...p[i]);
      uvs.push(uv[i * 2], uv[i * 2 + 1]);
      rgb.push(
        tint.r * shade[i][0],
        tint.g * shade[i][1],
        tint.b * shade[i][2],
      );
    }
  }
  /** A box by its corners; `skip` leaves out what nobody sees. */
  function box(
    [s0, s1]: number[],
    [y0, y1]: number[],
    [t0, t1]: number[],
    color: string,
    cell?: Cell,
    skip = "",
    glow = 0,
  ) {
    const c = cell ?? page.white;
    const wall = (p: [V, V, V, V], n: V, name: string) => {
      if (!skip.includes(name)) quad(p, n, color, c, undefined, glow);
    };
    wall(
      [
        [s0, y0, t1],
        [s1, y0, t1],
        [s1, y1, t1],
        [s0, y1, t1],
      ],
      [0, 0, 1],
      "f",
    );
    wall(
      [
        [s1, y0, t0],
        [s0, y0, t0],
        [s0, y1, t0],
        [s1, y1, t0],
      ],
      [0, 0, -1],
      "b",
    );
    wall(
      [
        [s0, y0, t0],
        [s0, y0, t1],
        [s0, y1, t1],
        [s0, y1, t0],
      ],
      [-1, 0, 0],
      "l",
    );
    wall(
      [
        [s1, y0, t1],
        [s1, y0, t0],
        [s1, y1, t0],
        [s1, y1, t1],
      ],
      [1, 0, 0],
      "r",
    );
    wall(
      [
        [s0, y1, t1],
        [s1, y1, t1],
        [s1, y1, t0],
        [s0, y1, t0],
      ],
      [0, 1, 0],
      "u",
    );
    wall(
      [
        [s0, y0, t0],
        [s1, y0, t0],
        [s1, y0, t1],
        [s0, y0, t1],
      ],
      [0, -1, 0],
      "d",
    );
  }
  function turned(
    s: number,
    y: number,
    t: number,
    rings: number[][],
    color: string,
    glow = 0,
  ) {
    const n = 14;
    for (let i = 1; i < rings.length; i++)
      for (let j = 0; j < n; j++) {
        const at = ([rad, h]: number[], k: number): V => [
          s + rad * Math.cos((k * 2 * Math.PI) / n),
          y + h,
          t + rad * Math.sin((k * 2 * Math.PI) / n),
        ];
        const a = ((j + 0.5) * 2 * Math.PI) / n;
        quad(
          [
            at(rings[i - 1], j),
            at(rings[i - 1], j + 1),
            at(rings[i], j + 1),
            at(rings[i], j),
          ],
          [Math.cos(a), 0.2, Math.sin(a)],
          color,
          undefined,
          undefined,
          glow,
        );
      }
  }
  const strip = (cell: Cell): Cell => {
    // A board out of the wood, never the same one twice.
    const h = (cell[3] - cell[1]) * 0.14,
      v = cell[1] + r() * (cell[3] - cell[1] - h);
    return [cell[0], v, cell[2], v + h];
  };

  // Floor, walls and ceiling.
  const { s0, s1, t0, t1 } = ROOM;
  for (let s = s0; s < s1 - 0.01; s += 0.1407)
    for (let t = t1 + 0.2, first = r(); t > t0;) {
      const l = first ? 0.4 + first : 1.5;
      first = 0;
      const e = Math.max(t0, t - l),
        S = Math.min(s1, s + 0.137);
      if (t > t1 && (S < DOOR.s0 || s > DOOR.s1)) {
        t = t1;
        continue;
      }
      const [u, v, U, W] = strip(page.wood);
      const tone = ["#8a5a38", "#7c5032", "#94633f", "#6f472d"][
        Math.floor(r() * 4)
      ];
      // The board runs away from the street.
      tint.set(tone);
      const p: V[] = [
        [s, FLOOR, t],
        [S, FLOOR, t],
        [S, FLOOR, e],
        [s, FLOOR, e],
      ];
      const uv = [u, v, u, W, U, W, U, v];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const q = light(p[i], [0, 1, 0]);
        xyz.push(...p[i]);
        uvs.push(uv[i * 2], uv[i * 2 + 1]);
        rgb.push(tint.r * q[0], tint.g * q[1], tint.b * q[2]);
      }
      t = e - 0.003;
    }
  const cream = "#cdb88f";
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 6; j++) {
      const a = t0 + ((t1 - t0) * i) / 8,
        b = t0 + ((t1 - t0) * (i + 1)) / 8,
        c = s0 + ((s1 - s0) * j) / 6,
        d = s0 + ((s1 - s0) * (j + 1)) / 6;
      quad(
        [
          [c, CEILING, a],
          [d, CEILING, a],
          [d, CEILING, b],
          [c, CEILING, b],
        ],
        [0, -1, 0],
        cream,
      );
    }
  for (let t = -1; t > t0; t -= 1.28)
    box(
      [s0, s1],
      [CEILING - 0.14, CEILING],
      [t - 0.07, t + 0.07],
      "#5b3a24",
      page.wood,
      "ulr",
    );
  const plaster = (a: V, b: V, n: V) => {
    for (let i = 0; i < 6; i++) {
      const p = a.map((v, k) => v + ((b[k] - v) * i) / 6) as V,
        q = a.map((v, k) => v + ((b[k] - v) * (i + 1)) / 6) as V;
      quad(
        [
          [p[0], a[1], p[2]],
          [q[0], a[1], q[2]],
          [q[0], b[1], q[2]],
          [p[0], b[1], p[2]],
        ],
        n,
        cream,
      );
    }
  };
  plaster([s0, FLOOR, t0], [s0, CEILING, t1], [1, 0, 0]);
  plaster([s1, FLOOR, t0], [s1, CEILING, t1], [-1, 0, 0]);
  plaster([s0, FLOOR, t0], [s1, CEILING, t0], [0, 0, 1]);
  plaster([s0, 2.46, t1], [DOOR.s0, CEILING, t1], [0, 0, -1]);
  plaster([DOOR.s0, 2.5, t1], [s1, CEILING, t1], [0, 0, -1]);
  plaster([s0, FLOOR, t1], [DOOR.s0, 0.52, t1], [0, 0, -1]);

  /** One book on its feet; `f` turns shelf coordinates into those of the room. */
  type Place = (along: number, y: number, out: number) => V;
  function shelf(
    f: Place,
    n: V,
    side: V,
    length: number,
    y0: number,
    y1: number,
    depth: number,
  ) {
    const board = "#6b442a";
    const span = (
      a: number,
      b: number,
      y: number,
      Y: number,
      d: number,
      D: number,
      normal: V,
      open?: number[],
    ) =>
      quad(
        [f(a, y, d), f(b, y, d), f(b, Y, D), f(a, Y, D)],
        normal,
        board,
        strip(page.wood),
        open,
      );
    span(0, length, y0, y1, 0.012, 0.012, n, [0.35, 0.35, 0.35, 0.35]);
    const rows = Math.round((y1 - y0) / 0.335),
      high = (y1 - y0) / rows;
    const bays = Math.max(1, Math.round(length / 1.05));
    for (let i = 0; i <= bays; i++) {
      const a = Math.min(
        length - 0.028,
        Math.max(0, (i * length) / bays - 0.014),
      );
      span(a, a + 0.028, y0, y1, depth, depth, n);
      for (const [b, sign] of [
        [a, -1],
        [a + 0.028, 1],
      ])
        quad(
          [f(b, y0, 0), f(b, y0, depth), f(b, y1, depth), f(b, y1, 0)],
          side.map((v) => v * sign) as V,
          board,
          page.wood,
          [0.4, 1, 1, 0.4],
        );
    }
    for (let k = 0; k <= rows; k++) {
      const y = y0 + k * high;
      span(0, length, y - 0.024, y, depth, depth, n);
      span(0, length, y, y, 0, depth, [0, 1, 0], [0.4, 0.4, 1, 1]);
      if (k)
        span(
          0,
          length,
          y - 0.024,
          y - 0.024,
          0,
          depth,
          [0, -1, 0],
          [0.4, 0.4, 1, 1],
        );
      if (k === rows) break;
      for (let i = 0; i < bays; i++) {
        const end = ((i + 1) * length) / bays - 0.02;
        let a = (i * length) / bays + 0.02;
        while (a < end - 0.02) {
          const w = (0.02 + r() * r() * 0.045) * (lite ? 1.7 : 1);
          if (r() < 0.018) {
            a += 0.05 + r() * 0.12;
            continue;
          }
          if (r() < 0.03 && a + 0.25 < end) {
            // A few lie on their side.
            let h = y;
            for (let j = 0; j < 3 + r() * 4 && h < y + high - 0.09; j++) {
              const thick = 0.02 + r() * 0.03,
                cell = page.spines[Math.floor(r() * 96)];
              const D = depth - 0.03 - r() * 0.03;
              const q: [V, V, V, V] = [
                f(a, h, D),
                f(a + 0.23, h, D),
                f(a + 0.23, h + thick, D),
                f(a, h + thick, D),
              ];
              lying(q, n, cell);
              quad(
                [
                  f(a, h + thick, D),
                  f(a + 0.23, h + thick, D),
                  f(a + 0.23, h + thick, 0.05),
                  f(a, h + thick, 0.05),
                ],
                [0, 1, 0],
                "#b9a883",
              );
              h += thick;
            }
            a += 0.24;
            continue;
          }
          if (a + w > end) break;
          const h = Math.min(high - 0.05, 0.19 + r() * 0.1),
            D = depth - 0.02 - r() * 0.05,
            cell = page.spines[Math.floor(r() * 96)];
          quad(
            [f(a, y, D), f(a + w, y, D), f(a + w, y + h, D), f(a, y + h, D)],
            n,
            "#fff",
            cell,
            [0.62, 0.62, 0.8, 0.8],
          );
          quad(
            [
              f(a, y + h, D),
              f(a + w, y + h, D),
              f(a + w, y + h, 0.03),
              f(a, y + h, 0.03),
            ],
            [0, 1, 0],
            "#c9b991",
            undefined,
            [0.7, 0.7, 0.3, 0.3],
          );
          for (const [b, sign] of [
            [a, -1],
            [a + w, 1],
          ])
            quad(
              [f(b, y, 0.03), f(b, y, D), f(b, y + h, D), f(b, y + h, 0.03)],
              side.map((v) => v * sign) as V,
              "#5b4030",
              undefined,
              [0.25, 0.6, 0.6, 0.25],
            );
          a += w + 0.0015;
        }
      }
    }
  }
  /** The spine of a book that lies down reads from left to right. */
  function lying(p: [V, V, V, V], n: V, [u, v, U, W]: Cell) {
    tint.set("#fff");
    const uv = [u, W, u, v, U, v, U, W];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const q = light(p[i], n, 0.85);
      xyz.push(...p[i]);
      uvs.push(uv[i * 2], uv[i * 2 + 1]);
      rgb.push(q[0], q[1], q[2]);
    }
  }
  /** A pile of books, `top` high; the uppermost shows its cover. */
  function pile(s: number, t: number, y: number, top: number) {
    let h = y;
    while (h < y + top - 0.008) {
      const thick = Math.min(y + top - h, 0.022 + r() * 0.035),
        a = (r() - 0.5) * 0.5,
        w = 0.1 + r() * 0.025,
        d = 0.14 + r() * 0.03;
      const at = (u: number, v: number, q: number): V => [
        s + u * w * Math.cos(a) - v * d * Math.sin(a),
        q,
        t + u * w * Math.sin(a) + v * d * Math.cos(a),
      ];
      const Y = h + thick;
      const cell = page.spines[Math.floor(r() * 96)];
      const out = (u: number, v: number): V => [
        u * Math.cos(a) - v * Math.sin(a),
        0,
        u * Math.sin(a) + v * Math.cos(a),
      ];
      lying(
        [at(1, 1, h), at(1, -1, h), at(1, -1, Y), at(1, 1, Y)],
        out(1, 0),
        cell,
      );
      lying(
        [at(-1, -1, h), at(-1, 1, h), at(-1, 1, Y), at(-1, -1, Y)],
        out(-1, 0),
        cell,
      );
      for (const v of [-1, 1])
        quad(
          [at(-v, v, h), at(v, v, h), at(v, v, Y), at(-v, v, Y)],
          out(0, v),
          "#cdbd95",
          page.wood,
        );
      quad(
        [at(-1, 1, Y), at(1, 1, Y), at(1, -1, Y), at(-1, -1, Y)],
        [0, 1, 0],
        "#fff",
        page.covers[Math.floor(r() * 9)],
      );
      h = Y;
    }
  }

  const F = FLOOR;
  const top = CEILING - 0.16;
  const leftward: Place = (a, y, o) => [s0 + o, y, t1 - 0.65 - a],
    rightward =
      (from: number): Place =>
      (a, y, o) => [s1 - o, y, from + a];
  shelf(leftward, [1, 0, 0], [0, 0, -1], 6.75, F + 0.06, top, 0.34);
  shelf(
    (a, y, o) => [0.54 + a, y, t0 + o],
    [0, 0, 1],
    [1, 0, 0],
    4.95,
    F + 0.06,
    top,
    0.34,
  );
  shelf(rightward(-4.5), [-1, 0, 0], [0, 0, 1], 2.95, F + 0.06, top, 0.34);
  shelf(rightward(-7.6), [-1, 0, 0], [0, 0, 1], 1.5, F + 0.06, top, 0.34);
  shelf(rightward(-6.1), [-1, 0, 0], [0, 0, 1], 1.6, F + 1.12, F + 2.1, 0.34);

  const wood = page.wood;
  const slab = (
    b: number[],
    y0: number,
    y1: number,
    tone: string,
    skip = "d",
  ) => box([b[0], b[1]], [F + y0, F + y1], [b[2], b[3]], tone, wood, skip);
  {
    const b = furniture.cabinet;
    slab(b, 0, 1.12, "#6a3f26");
    const mid = (b[2] + b[3]) / 2;
    for (const [a, c] of [
      [b[2] + 0.05, mid - 0.02],
      [mid + 0.02, b[3] - 0.05],
    ]) {
      box(
        [b[0] - 0.015, b[0]],
        [F + 0.1, F + 1.02],
        [a, c],
        "#80512f",
        wood,
        "r",
      );
      box(
        [b[0] - 0.035, b[0]],
        [F + 0.55, F + 0.6],
        [c - 0.09, c - 0.06],
        "#c9a14c",
      );
    }
    pile(5.28, -5.85, F + 1.12, 0.2);
  }
  {
    const [a, b, c, d, h] = furniture.crate;
    for (let k = 0; k < 4; k++)
      box(
        [a, b],
        [F + 0.01 + k * 0.115, F + 0.1 + k * 0.115],
        [c, d],
        "#a98254",
        strip(wood),
      );
    box([a, b], [F + h - 0.02, F + h], [c, d], "#b48c5c", wood);
  }
  {
    // The bench in the window: the best books look out into the street.
    const b = furniture.bench;
    slab(b, 0.39, 0.44, "#855432", "");
    for (let s = b[0] + 0.05; s < b[1]; s += 0.98)
      box(
        [s, s + 0.05],
        [F, F + 0.39],
        [b[2] + 0.04, b[3] - 0.04],
        "#5e3c26",
        wood,
        "du",
      );
    for (let i = 0; i < 12; i++) {
      const s = 0.72 + i * 0.327;
      if (Math.abs(s - WINDOW.s) < 0.42) continue;
      if (i % 4 === 2) {
        pile(s, -0.42, F + 0.44, 0.12 + r() * 0.1);
        continue;
      }
      const y = F + 0.44,
        cell = page.covers[i % 9];
      const lean = 0.1;
      const p: [V, V, V, V] = [
        [s - 0.105, y, -0.3],
        [s + 0.105, y, -0.3],
        [s + 0.105, y + 0.3, -0.3 - lean],
        [s - 0.105, y + 0.3, -0.3 - lean],
      ];
      quad(p, [0, 0.3, 0.95], "#fff", cell, [1.7, 1.7, 1.7, 1.7]);
      quad(
        p.map(([a, h, t]) => [a, h, t - 0.03]) as [V, V, V, V],
        [0, 0, -1],
        "#6e4b34",
      );
    }
  }
  {
    const b = furniture.table;
    slab(b, 0.72, 0.76, "#7a4a2b", "");
    for (const s of [b[0] + 0.06, b[1] - 0.12])
      for (const t of [b[2] + 0.06, b[3] - 0.12])
        box([s, s + 0.06], [F, F + 0.72], [t, t + 0.06], "#5e3822", wood, "du");
    // Flat books all over, so that a cat stands on one height.
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++)
        pile(
          b[0] + 0.16 + i * 0.28,
          b[2] + 0.18 + j * 0.322,
          F + 0.76,
          0.024 + r() * 0.03,
        );
  }
  pile(1.65, -2.81, F, 0.4);
  pile(1.84, -2.8, F, 0.39);
  pile(3.62, -2.5, F, 0.07);
  {
    const b = furniture.desk;
    slab(b, DESK - 0.04, DESK, "#6d3d22", "");
    box(
      [b[0] + 0.03, b[0] + 0.45],
      [F, F + DESK - 0.04],
      [b[2] + 0.04, b[3] - 0.03],
      "#5d341e",
      wood,
      "du",
    );
    box(
      [b[1] - 0.45, b[1] - 0.03],
      [F, F + DESK - 0.04],
      [b[2] + 0.04, b[3] - 0.03],
      "#5d341e",
      wood,
      "du",
    );
    box(
      [b[0] + 0.45, b[1] - 0.45],
      [F + 0.12, F + DESK - 0.04],
      [b[3] - 0.06, b[3] - 0.03],
      "#68402a",
      wood,
      "du",
    );
    // Saucer under his tea, an open book, piles, the lamp.
    turned(
      SELLER.s,
      F + DESK,
      SELLER.t + 0.403,
      [
        [0, 0.004],
        [0.04, 0.004],
        [0.058, 0.012],
      ],
      "#e8dcc6",
    );
    for (const k of [-1, 1])
      quad(
        [
          [SELLER.s - 0.34, F + DESK + 0.012, -6.2],
          [SELLER.s - 0.34 + k * 0.13, F + DESK + 0.03, -6.2],
          [SELLER.s - 0.34 + k * 0.13, F + DESK + 0.03, -5.99],
          [SELLER.s - 0.34, F + DESK + 0.012, -5.99],
        ],
        [0, 1, 0],
        "#efe3c4",
      );
    pile(2.45, -5.9, F + DESK, 0.17);
    const [s, , t] = lamps[2].p;
    turned(
      s,
      F + DESK,
      t,
      [
        [0.085, 0],
        [0.08, 0.02],
        [0.014, 0.035],
        [0.014, 0.33],
      ],
      "#b08a3c",
    );
    turned(
      s,
      F + DESK + 0.3,
      t,
      [
        [0.14, 0],
        [0.075, 0.13],
        [0, 0.135],
      ],
      "#3f8a5a",
      0.62,
    );
    // The chair of the bookseller.
    const { s: a, t: c } = SELLER;
    box(
      [a - 0.22, a + 0.22],
      [F + 0.43, F + 0.47],
      [c - 0.22, c + 0.22],
      "#7a4426",
      wood,
    );
    for (const u of [-0.2, 0.17]) {
      box(
        [a + u, a + u + 0.035],
        [F, F + 0.43],
        [c + 0.17, c + 0.2],
        "#5d341e",
      );
      box(
        [a + u, a + u + 0.035],
        [F, F + 0.95],
        [c - 0.22, c - 0.185],
        "#5d341e",
      );
    }
    box(
      [a - 0.2, a + 0.2],
      [F + 0.75, F + 0.93],
      [c - 0.215, c - 0.19],
      "#7a4426",
      wood,
    );
  }
  {
    // A valve radio: cloth, a lit dial and two knobs.
    const { s, t } = RADIO,
      y = F + DESK;
    box(
      [s - 0.19, s + 0.19],
      [y, y + 0.25],
      [t - 0.1, t + 0.1],
      "#8b4f2a",
      wood,
    );
    for (const [z, n] of [
      [t + 0.102, 1],
      [t - 0.102, -1],
    ]) {
      const face = (
        a: number,
        b: number,
        c: number,
        d: number,
        tone: string,
        glow = 0,
      ) =>
        quad(
          [
            [s + a, y + c, z],
            [s + b, y + c, z],
            [s + b, y + d, z],
            [s + a, y + d, z],
          ],
          [0, 0, n],
          tone,
          undefined,
          undefined,
          glow,
        );
      face(-0.17, 0.17, 0.1, 0.23, "#a98f5f");
      if (n > 0) continue;
      face(-0.1, 0.1, 0.03, 0.08, "#ffd98a", 1.5);
      for (const k of [-0.145, 0.145])
        face(k - 0.02, k + 0.02, 0.035, 0.075, "#2b1c14");
    }
  }
  // Kilims.
  for (const [a, b, c, d] of [
    [3.75, 5.3, -4.2, -1.0],
    [0.95, 3.4, -5.55, -4.25],
  ]) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const long = d - c > b - a,
        [u, v, U, W] = page.kilim;
      const f = i / n,
        g = (i + 1) / n;
      const y = F + 0.006;
      const cell: Cell = [u + (U - u) * f, v, u + (U - u) * g, W];
      if (long)
        quad(
          [
            [a, y, c + (d - c) * f],
            [a, y, c + (d - c) * g],
            [b, y, c + (d - c) * g],
            [b, y, c + (d - c) * f],
          ],
          [0, 1, 0],
          "#fff",
          cell,
        );
      else
        quad(
          [
            [a + (b - a) * f, y, c],
            [a + (b - a) * g, y, c],
            [a + (b - a) * g, y, d],
            [a + (b - a) * f, y, d],
          ],
          [0, 1, 0],
          "#fff",
          cell,
        );
    }
  }
  // Pendant lamps of enamel.
  for (const { p } of lamps.slice(0, 2)) {
    const [s, y, t] = p;
    box(
      [s - 0.006, s + 0.006],
      [y + 0.12, CEILING],
      [t - 0.006, t + 0.006],
      "#1b1512",
    );
    turned(
      s,
      y,
      t,
      [
        [0.2, 0],
        [0.06, 0.12],
        [0, 0.13],
      ],
      "#2c5a48",
    );
    turned(
      s,
      y - 0.045,
      t,
      [
        [0, 0],
        [0.04, 0.02],
        [0.04, 0.06],
        [0.015, 0.09],
      ],
      "#ffe2a6",
      4,
    );
  }
  // His notice hangs on the front of the desk.
  {
    const z = furniture.desk[3] + 0.004;
    quad(
      [
        [1.75, F + 0.38, z],
        [2.55, F + 0.38, z],
        [2.55, F + 0.625, z],
        [1.75, F + 0.625, z],
      ],
      [0, 0, 1],
      "#fff",
      page.note,
      [1.3, 1.3, 1.3, 1.3],
    );
  }
  // The door has swung inwards.
  {
    const [a, b] = [5.765, 5.81],
      paint = "#7a3527";
    for (const [y, Y, t, u] of [
      [0.13, 0.95, -1.28, -0.24],
      [2.32, 2.49, -1.28, -0.24],
      [0.95, 2.32, -1.28, -1.16],
      [0.95, 2.32, -0.36, -0.24],
      [1.6, 1.64, -1.16, -0.36],
    ])
      box([a, b], [y, Y], [t, u], paint, wood);
    box([a - 0.05, a], [1.1, 1.13], [-1.24, -1.12], "#c9a14c");
  }

  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  // The light is in the colours already; no sun gets in here.
  return new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      map: page.map,
      vertexColors: true,
      side: T.DoubleSide,
      userData: { lit: true },
    }),
  );
}

/** Built when somebody comes near, and drawn only from there. */
export function bookshop(scene: T.Scene, city: City) {
  const place = nook(city);
  if (!place) return;
  const root = new T.Group();
  const [x, z] = place.at(0, 0),
    [a, b] = place.at(1, 0);
  // s, y, t of the room become x, y, z of the world.
  root.matrixAutoUpdate = false;
  root.matrix.makeBasis(
    new T.Vector3(a - x, 0, b - z),
    new T.Vector3(0, 1, 0),
    new T.Vector3(z - b, 0, a - x),
  );
  root.matrix.setPosition(x, place.base, z);
  root.visible = false;
  scene.add(root);
  let room: T.Mesh | undefined, host: ReturnType<typeof kitty> | undefined;
  const seat = place.at(WINDOW.s, WINDOW.t),
    den = new T.Group();
  den.position.set(seat[0], place.floor + furniture.bench[4], seat[1]);
  den.rotation.y = place.outward + 0.35;
  const [p, q] = place.at(RADIO.s, RADIO.t);
  return {
    ...place,
    /** How far the radio is. */
    radio: (u: number, w: number) => Math.hypot(u - p, w - q),
    tick(dt: number, u: number, w: number) {
      const far = Math.hypot(u - x, w - z);
      root.visible = far < 75;
      if (root.visible && !room) root.add((room = build()));
      if (far > 32) {
        if (host) {
          host.dispose();
          host = undefined;
          scene.remove(den);
        }
        return false;
      }
      if (!host) {
        scene.add(den);
        host = kitty(den, coats[2]);
        host.settle();
      }
      host.detail(far < 7 ? 0 : 1);
      host.animate(dt, { speed: 0, turn: 0, air: false, rise: 0 });
      return true;
    },
  };
}
