/**
 * The recordings in public/sounds. `loop` is the length of an endless sound in
 * seconds; what follows it in the file blends over its beginning. `cuts` are the
 * start and length of single takes.
 */
const row = (count, length, step = length + 0.06) =>
  Array.from({ length: count }, (_, i) => [
    Math.round((0.06 + i * step) * 1000) / 1000,
    length,
  ]);
export const takes = {
  bell: { cuts: row(3, 1.6) },
  cityDay: { loop: 28, stereo: true },
  voices: { loop: 19 },
  waves: { loop: 22 },
  leaves: { loop: 16 },
  wind: { loop: 20 },
  engine: { loop: 6.5 },
  tyre: { loop: 11 },
  tramRoll: { loop: 14 },
  gull: { cuts: [...row(5, 0.912), [4.92, 0.42], [5.4, 3.6]] },
  sparrow: { cuts: row(3, 0.9) },
  cutlery: { cuts: row(12, 0.432) },
  "step-stone": { cuts: row(9, 0.332) },
  gong: {
    cuts: [
      [0.06, 1.219],
      [1.339, 2.67],
    ],
  },
  horn: { cuts: row(5, 0.562) },
  shiphorn: { cuts: [[8.12, 5.295]] },
};
