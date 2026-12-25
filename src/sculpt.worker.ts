import { sculpt, type Shape } from "./sculpt";

// Posts the skins one after the other, in the order they were asked for.
onmessage = ({ data }: MessageEvent<[number, Shape][]>) => {
  for (const [cell, shape] of data) {
    const skin = sculpt(cell, shape);
    postMessage(skin, {
      transfer: Object.values(skin).map((a) => a.buffer as ArrayBuffer),
    });
  }
};
