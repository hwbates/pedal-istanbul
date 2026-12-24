import { fromUrl } from "geotiff";
import { readFileSync, writeFileSync } from "node:fs";
import { inside, near } from "../src/math.mjs";
const cache = "data/balat-dem.json";
const tile = "Copernicus_DSM_COG_10_N41_00_E028_00_DEM";
const url =
  "https://copernicus-dem-30m.s3.amazonaws.com/" + tile + "/" + tile + ".tif";
async function extract(bbox) {
  const image = await (await fromUrl(url)).getImage();
  const [lon, lat] = image.getOrigin(),
    [dx, dy] = image.getResolution();
  if (image.getGeoKeys().GTRasterTypeGeoKey !== 2 || dx <= 0 || dy >= 0)
    throw Error("Point-sampled DEM required");
  const x = Math.floor((bbox[0] - lon) / dx) - 10,
    y = Math.floor((bbox[3] - lat) / dy) - 10;
  const X = Math.ceil((bbox[2] - lon) / dx) + 11,
    Y = Math.ceil((bbox[1] - lat) / dy) + 11;
  if (x < 0 || y < 0 || X > image.getWidth() || Y > image.getHeight())
    throw Error("Outside Balat DEM tile");
  const [values] = await image.readRasters({ window: [x, y, X, Y] });
  return {
    url,
    bbox,
    lon: lon + x * dx,
    lat: lat + y * dy,
    dx,
    dy,
    width: X - x,
    height: Y - y,
    values: Array.from(values, (v) => Math.round(v * 100) / 100),
  };
}
export async function elevation(config, box, water, refresh) {
  const dem = refresh
    ? await extract(config.bbox)
    : JSON.parse(readFileSync(cache));
  const { width: w, height: h, values } = dem;
  if (
    config.bbox.join() !== dem.bbox.join() ||
    values.length !== w * h ||
    values.some((v) => !Number.isFinite(v) || v < -10 || v > 250)
  )
    throw Error("DEM geçersiz veya kapsam farklı. npm run city -- --dem");
  if (refresh) writeFileSync(cache, JSON.stringify(dem));
  const [lon, lat] = config.origin;
  const sx = 111320 * Math.cos((lat * Math.PI) / 180),
    sz = 111132;
  const step = 8,
    x0 = Math.floor(box[0] / step) * step - 128,
    z0 = Math.floor(box[1] / step) * step - 128;
  const nx = Math.ceil((box[2] + 128 - x0) / step) + 1,
    nz = Math.ceil((box[3] + 128 - z0) / step) + 1;
  const heights = [];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * step,
        z = z0 + j * step;
      const fx = (lon + x / sx - dem.lon) / dem.dx,
        fy = (lat - z / sz - dem.lat) / dem.dy;
      let sum = 0,
        total = 0;
      for (
        let v = Math.max(0, Math.floor(fy) - 5);
        v <= Math.min(h - 1, fy + 5);
        v++
      )
        for (
          let u = Math.max(0, Math.floor(fx) - 6);
          u <= Math.min(w - 1, fx + 6);
          u++
        ) {
          const r2 =
            ((fx - u) * dem.dx * sx) ** 2 + ((fy - v) * dem.dy * sz) ** 2;
          const weight = Math.exp(-r2 / (2 * config.elevation.smoothing ** 2));
          sum += values[v * w + u] * weight;
          total += weight;
        }
      const coast = water.reduce(
        (d, p) =>
          p.reduce(
            (best, a, k) =>
              Math.min(best, near([x, z], a, p[(k + 1) % p.length])),
            d,
          ),
        90,
      );
      const t = Math.min(1, coast / 80);
      const y = water.some((p) => inside([x, z], p))
        ? 0
        : Math.max(0.03, sum / total - config.elevation.surfaceOffset * t) *
          t *
          (2 - t);
      heights.push(Math.round(y * 1000) / 1000);
    }
  return { step, x0, z0, nx, nz, heights };
}
