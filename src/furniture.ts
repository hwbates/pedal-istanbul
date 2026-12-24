import { heightAt } from "./terrain.mjs";
import { pose } from "./ground";
import * as T from "three";
import type { City } from "./world";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
type V = [number, number, number];

export function sign(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide });
}

// In-game artwork for unsold panels. No requests to an advertising service.
function poster() {
  return sign(512, 832, (c) => {
    c.fillStyle = "#ffda91";
    c.fillRect(0, 0, 512, 832);
    c.fillStyle = "#ee673f";
    c.beginPath();
    c.arc(324, 378, 139, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#176a75";
    c.fillRect(0, 496, 512, 336);
    for (let j = 0; j < 3; j++) {
      c.fillStyle = ["#bc5d45", "#853d38", "#143843"][j];
      for (let i = 0; i < 24; i++) {
        const y = 444 + 54 * j + Math.sin(i * 0.5 + j) * 26;
        c.fillRect(i * 24, y, 25, 132);
        if (i % 4 === 0) {
          c.beginPath();
          c.arc(i * 24 + 9, y, 16, 0, Math.PI * 2);
          c.fill();
        }
        if (i % 7 === 0) c.fillRect(i * 24 + 9, y - 80, 5, 84);
      }
    }
    c.fillStyle = "#fff0c2";
    c.font = "bold 108px Georgia";
    c.textAlign = "center";
    c.fillText("HALİÇ", 256, 763, 456);
    c.fillStyle = "#153b45";
    c.font = "bold 41px system-ui";
    c.fillText("P E D A L", 256, 85);
    c.font = "italic 78px Georgia";
    c.fillText("İstanbul", 256, 168);
    c.strokeStyle = "#143843";
    c.lineWidth = 7;
    for (const [x, y] of [
      [103, 278],
      [207, 231],
      [382, 264],
    ]) {
      c.beginPath();
      c.moveTo(x - 32, y - 12);
      c.quadraticCurveTo(x - 17, y - 14, x, y);
      c.quadraticCurveTo(x + 13, y - 21, x + 34, y - 19);
      c.stroke();
    }
  });
}

export function streetFurniture(city: City, scene: T.Scene) {
  const metal = new T.MeshLambertMaterial({ color: "#384348" });
  const painted = new T.MeshLambertMaterial({ color: "#f2b73e" });
  const cube = new T.BoxGeometry();
  const lamp = mergeGeometries([
    new T.CylinderGeometry(0.047, 0.096, 6.4, 9).translate(0, 3.2, 0),
    new T.CylinderGeometry(0.13, 0.16, 0.62, 9).translate(0, 0.31, 0),
    new T.CylinderGeometry(0.042, 0.04, 1.54, 8)
      .rotateX(1.73)
      .translate(0, 6.47, -0.73),
    new T.BoxGeometry(0.33, 0.125, 0.82).translate(0, 6.56, -1.61),
  ]);
  const mesh = new T.InstancedMesh(lamp, metal, city.lights.length);
  city.lights.forEach(({ p, angle }, i) =>
    mesh.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationY(angle)
        .setPosition(p[0], heightAt(city.terrain, ...p), p[1]),
    ),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  const art = poster(),
    glass = new T.MeshPhongMaterial({
      color: 0x8bbcc5,
      transparent: true,
      opacity: 0.38,
      side: T.DoubleSide,
    });
  for (const { p, angle, name, panel } of city.stops) {
    const group = new T.Group();
    group.applyMatrix4(pose(city.terrain, ...p, angle, 0.02));
    scene.add(group);
    function block(point: V, size: V, material: T.Material = metal) {
      const m = new T.Mesh(cube, material);
      m.scale.set(...size);
      m.position.set(...point);
      m.castShadow = material !== glass;
      m.receiveShadow = true;
      group.add(m);
    }
    block([0, 0.083, 0], [3.92, 0.146, 1.58]);
    block([0, 2.68, 0], [4.04, 0.13, 1.77]);
    block([0, 2.565, 0], [4.05, 0.11, 1.79], painted);
    for (const x of [-1.78, 0, 1.78])
      block([x, 1.34, -0.58], [0.096, 2.53, 0.1]);
    block([0, 1.38, -0.58], [3.57, 2.21, 0.025], glass);
    block([0, 0.58, -0.29], [2.65, 0.09, 0.46]);
    for (const x of [-1, 1]) block([x, 0.35, -0.3], [0.07, 0.5, 0.24]);
    block([-1.77, 1.33, 0], [0.13, 2.25, 1.34]);
    for (const s of [-1, 1]) {
      const board = new T.Mesh(new T.PlaneGeometry(1.21, 1.99), art);
      board.name = panel;
      board.position.set(-1.77 + s * 0.072, 1.33, 0);
      board.rotation.y = (s * Math.PI) / 2;
      group.add(board);
    }
    const plate = new T.Mesh(
      new T.PlaneGeometry(2.26, 0.32),
      sign(640, 96, (c) => {
        c.fillStyle = "#122d38";
        c.fillRect(0, 0, 640, 96);
        c.fillStyle = "#fffaf1";
        c.font = "bold 61px system-ui";
        c.textAlign = "center";
        c.fillText(name.toLocaleUpperCase("tr-TR"), 320, 70, 578);
      }),
    );
    plate.position.set(0, 2.51, 0.91);
    group.add(plate);
  }
}
