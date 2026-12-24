import * as T from "three";

const bar = document.getElementById("progress") as HTMLProgressElement | null;
const label = document.getElementById("percent");
let shown = 0;

/** Moves the loading bar forward, never back. */
function show(share: number) {
  shown = Math.max(shown, Math.min(1, share));
  if (bar) bar.value = shown;
  if (label) label.textContent = "%" + Math.round(shown * 100);
}

/** Reads JSON while the bar covers the map's share of the download. */
export async function cityData(url: string, bytes: number) {
  // The host sends no cache lifetime, so without this a returning player would
  // get new code with an old map. An unchanged map still costs only a 304.
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok || !response.body) throw new Error(url);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "",
    read = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    read += value.length;
    text += decoder.decode(value, { stream: true });
    // Content-Length counts gzip bytes, so compare with the known plain size.
    show(0.25 * Math.min(1, read / bytes));
  }
  return JSON.parse(text + decoder.decode());
}

// The sky loads alone first; the textures are then all requested together.
T.DefaultLoadingManager.onProgress = (_url, loaded, total) => {
  if (total === 1) show(0.35);
  else show(0.35 + (0.6 * (loaded - 1)) / (total - 1));
};

/** Lets the browser paint the bar before a long stretch of scene building. */
export const paint = () => new Promise((done) => setTimeout(done, 30));
