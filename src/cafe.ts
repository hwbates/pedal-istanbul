import { random } from "./math.mjs";

// Four rear walls share the final row of the joinery atlas. The counter and
// glazing are separate geometry, in front of this layer.
export function cafeRoom(g: CanvasRenderingContext2D, k: number) {
  const r = random(7516 + k);
  g.save();
  g.beginPath();
  g.rect(0, 0, 512, 512);
  g.clip();
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string | CanvasGradient,
  ) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  const wood = ["#83533a", "#674332", "#886149", "#754032"][k];
  const bg = g.createLinearGradient(0, 0, 0, 430);
  bg.addColorStop(0, "#120f10");
  bg.addColorStop(0.48, ["#805942", "#3d5753", "#936e50", "#644438"][k]);
  bg.addColorStop(1, "#171515");
  rect(0, 0, 512, 512, bg);
  for (let n = 0; n < 4; n++) rect(0, 43 + 16 * n, 512, 7, "#1c1511a6");
  const board = k % 2 ? 44 : 281;
  rect(board - 6, 146, 188, 133, wood);
  rect(board, 152, 176, 121, "#182627");
  g.fillStyle = "#f5dfb9";
  g.font = "italic bold 21px Georgia";
  g.textAlign = "center";
  g.fillText(["Kahve", "Çay", "Balat", "Tatlılar"][k], board + 88, 179);
  for (let j = 0; j < 6; j++) {
    rect(board + 16, 193 + j * 12, 38 + r() * 62, 2, "#ddcfb294");
    rect(board + 133, 193 + j * 12, 19, 2, "#eddcb698");
  }
  const start = k % 2 ? 278 : 39;
  for (let j = 0; j < 3; j++) {
    const y = 164 + 60 * j;
    rect(start - 10, y, 208, 9, "#2a1c18");
    rect(start - 10, y, 208, 2, "#ca9561");
    for (let x = start; x < start + 175;) {
      const w = 13 + r() * 16,
        h = 18 + r() * 30;
      rect(
        x,
        y - h,
        w,
        h,
        ["#b39566", "#644232", "#cdbe98", "#71392a", "#466856"][
          Math.floor(r() * 5)
        ],
      );
      rect(x + 2, y - h * 0.65, w - 4, h * 0.32, "#eee2bf8a");
      rect(x + 2, y - h, 2, h, "#fff4");
      rect(x - 1, y - h, w + 2, 4, "#38231a");
      x += w + 5 + r() * 10;
    }
  }
  rect(0, 314, 512, 12, "#b29770");
  rect(0, 326, 512, 186, "#32251e");
  for (let x = 0; x < 512; x += 19) rect(x, 336, 16, 174, wood);
  for (let x = 40; x < 510; x += 57) {
    const h = 12 + r() * 18;
    rect(x, 314 - h, 21, h, "#ded3b6");
    rect(x - 3, 312, 28, 2, "#f8ead3");
  }
  for (const x of k === 0 ? [260] : k === 2 ? [115, 258, 397] : [119, 388]) {
    const y = 82 + r() * 44;
    rect(x, 0, 3, y, "#181315");
    const light = g.createRadialGradient(x, y, 3, x, y, 145);
    light.addColorStop(0, "#fff2ac");
    light.addColorStop(0.14, "#ffb94daa");
    light.addColorStop(1, "#ff9e3600");
    rect(x - 145, y - 145, 290, 290, light);
    g.beginPath();
    g.arc(x, y - 5, 29, Math.PI, 2 * Math.PI);
    g.fillStyle = "#251d19";
    g.fill();
    rect(x - 29, y - 6, 58, 4, "#ffd892");
  }
  for (const x of [0, 512]) {
    const shade = g.createLinearGradient(x, 0, x === 0 ? 96 : 416, 0);
    shade.addColorStop(0, "#0c090ae6");
    shade.addColorStop(1, "#15121400");
    rect(x === 0 ? 0 : 416, 0, 96, 512, shade);
  }
  g.restore();
}
