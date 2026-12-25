import { sculpt } from "./sculpt";

// Posts the skins one after the other: the cat close by, the cat down the
// street, and the foreleg that a cat sees of itself.
onmessage = ({ data }: MessageEvent<number[]>) => {
  data.forEach((cell, i) => {
    const skin = sculpt(cell, i === 2);
    postMessage(skin, {
      transfer: Object.values(skin).map((a) => a.buffer as ArrayBuffer),
    });
  });
};
