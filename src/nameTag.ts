import * as T from "three";

const WIDTH = 384,
  HEIGHT = 72;

/** A name over somebody's head, seen through houses so that friends can find
 * each other. It keeps its size on the screen, whatever the distance. */
export function nameTag(scene: T.Scene, colour: string) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  sprite.center.set(0.5, 0);
  sprite.visible = false;
  scene.add(sprite);
  let written = "";
  return {
    write(name: string) {
      if (name === written) return;
      written = name;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.font = "bold 38px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const wide = Math.min(WIDTH - 6, ctx.measureText(name).width + 44);
      ctx.fillStyle = colour;
      ctx.strokeStyle = "white";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect((WIDTH - wide) / 2, 4, wide, HEIGHT - 8, 32);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "white";
      ctx.fillText(name, WIDTH / 2, HEIGHT / 2 + 2, wide - 36);
      map.needsUpdate = true;
    },
    show(on: boolean) {
      sprite.visible = on;
    },
    move(x: number, y: number, z: number, distance: number) {
      const tall = 0.05 * Math.max(4, distance);
      sprite.renderOrder = -distance;
      sprite.position.set(x, y, z);
      sprite.scale.set((tall * WIDTH) / HEIGHT, tall, 1);
    },
  };
}
