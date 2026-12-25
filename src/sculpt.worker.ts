import { sculpt } from "./sculpt";

onmessage = ({ data }: MessageEvent<number[]>) => {
  for (const cell of data) {
    const skin = sculpt(cell);
    self.postMessage(skin, {
      transfer: Object.values(skin).map((a) => a.buffer as ArrayBuffer),
    });
  }
};
