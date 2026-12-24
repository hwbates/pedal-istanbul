import * as T from "three";
import { random } from "./math.mjs";
import type { City } from "./world";
import { heightAt } from "./terrain.mjs";

// Aligned setts, alternating bands and staggered pavement slabs.
export function pavers(granite: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!,
    r = random(granite ? 591 : 823);
  const w = granite ? 64 : 128,
    h = granite ? 64 : 64;
  g.fillStyle = granite ? "#535454" : "#706960";
  g.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 1024 / h; j++)
    for (let i = -1; i < 1024 / w; i++) {
      const x = i * w + (granite ? 0 : ((j % 2) * w) / 2),
        y = j * h;
      const tone =
        (granite ? 137 : 174) +
        r() * 27 -
        13 -
        (granite && (j === 0 || j === 8) ? 23 : 0) -
        (r() < 0.032 ? 20 : 0);
      g.fillStyle = granite
        ? "rgb(" + tone + "," + (tone + 2) + "," + (tone + 4) + ")"
        : "rgb(" + tone + "," + (tone - 9) + "," + (tone - 16) + ")";
      g.beginPath();
      g.roundRect(x + 1, y + 1, w - 2, h - 2, granite ? 3 + r() * 4 : 2);
      g.fill();
      const grad = g.createLinearGradient(x, y, x, y + h);
      for (const [s, color] of [
        [0, "#fff7"],
        [0.067, "#fff1"],
        [0.3, "#fff0"],
        [0.9, "#0000"],
        [1, "#211d1877"],
      ] as const)
        grad.addColorStop(s, color);
      g.fillStyle = grad;
      g.fill();
      g.strokeStyle = "#fff4";
      g.beginPath();
      g.moveTo(x + 2, y + 6);
      g.lineTo(x + 2, y + h - 6);
      g.stroke();
    }
  // Break off irregular flakes along joints, with a pale exposed lip.
  for (let j = 0; j < 16; j++)
    for (let i = 0; i < 1024 / w; i++) {
      if (r() > 0.42) continue;
      const x = i * w + (granite ? 0 : ((j % 2) * w) / 2),
        y = j * h;
      g.save();
      g.translate(x + (r() < 0.5 ? w : 0), y + 3 + r() * 47);
      g.scale(r() < 0.5 ? -1 : 1, 1);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(3 + r() * 6, 3);
      g.lineTo(2 + r() * 3, 6);
      g.lineTo(1 + r() * 8, 9);
      g.lineTo(0, 10 + r() * 6);
      g.strokeStyle = "#e5decb98";
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = granite ? "#4c4943" : "#675f52";
      g.fill();
      g.restore();
    }
  const relief = document.createElement("canvas");
  relief.width = relief.height = 1024;
  const hg = relief.getContext("2d")!;
  hg.filter = "blur(1px)";
  hg.drawImage(c, 0, 0);
  for (let i = 0; i < 230; i++) {
    const x = r() * 1024,
      y = r() * 1024,
      radius = r() * 65 + 4;
    const shade = g.createRadialGradient(x, y, 0, x, y, radius);
    shade.addColorStop(0, r() < 0.5 ? "#54352518" : "#ffeecc1c");
    shade.addColorStop(1, "#55443300");
    g.fillStyle = shade;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  // Chipped corners and short hairlines confined to individual stones.
  for (let n = 0; n < 110; n++) {
    const row = Math.floor(r() * 16);
    let x =
        Math.floor((r() * 1024) / w) * w + (granite ? 0 : ((row % 2) * w) / 2),
      y = row * h + 3 + r() * 54;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += r() * w * 0.105;
      y += r() * 11 - 5;
      g.lineTo(x, y);
    }
    g.lineWidth = 0.7 + r() * 1.9;
    g.strokeStyle = "#423b324f";
    g.stroke();
  }
  for (let n = 0; n < 8400; n++) {
    const x = r() * 1024,
      y = r() * 1024;
    g.fillStyle = r() < 0.72 ? "#36281b46" : "#fffae14a";
    g.fillRect(x, y, 1 + r() * 4, 1 + r() * 2.5);
  }
  const pixels = g.getImageData(0, 0, 1024, 1024);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const delta = (r() - 0.5) * 47 + (r() < 0.02 ? -32 : 0);
    for (let k = 0; k < 3; k++) pixels.data[i + k] += delta;
  }
  g.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  map.repeat.setScalar(1 / (granite ? 2.56 : 3.2));
  const bumpMap = new T.CanvasTexture(relief);
  bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
  bumpMap.repeat.copy(map.repeat);
  bumpMap.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: granite ? 0.074 : 0.046,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.89,
  });
}
export function posts(scene: T.Scene, city: City) {
  const geo = new T.LatheGeometry(
    [
      [0.075, 0],
      [0.075, 0.05],
      [0.052, 0.066],
      [0.047, 0.46],
      [0.055, 0.477],
      [0.055, 0.5],
      [0.047, 0.51],
      [0.047, 0.56],
      [0.037, 0.584],
      [0, 0.594],
    ].map(([x, y]) => new T.Vector2(x, y)),
    10,
  );
  const body = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({
      color: 0x272629,
      metalness: 0.32,
      roughness: 0.55,
    }),
    city.posts.length,
  );
  const band = new T.InstancedMesh(
    new T.CylinderGeometry(0.048, 0.048, 0.023, 10),
    new T.MeshLambertMaterial({ color: 0xc2ad83 }),
    city.posts.length,
  );
  city.posts.forEach(([x, z], i) => {
    const y = heightAt(city.terrain, x, z) + 0.13;
    body.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z));
    band.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y + 0.444, z));
  });
  body.castShadow = body.receiveShadow = true;
  scene.add(body, band);
}
