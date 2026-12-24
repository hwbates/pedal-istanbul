import { random } from "./math.mjs";

// Physical repeat in metres, normal strength, and whether to tint the scan.
export const finishes = {
  lime: ["painted_plaster_wall", 2.65, 0.86, true],
  brick: ["red_brick_03", 1.46, 0.87, false],
  stone: ["old_stone_wall_02", 2.45, 0.95, false],
  timber: ["weathered_plank_siding", 2.18, 0.82, true],
  aged: ["worn_cracked_plaster", 2.8, 0.92, true],
};
export const shopPaints = [
  "#164e47",
  "#68312a",
  "#253d57",
  "#903135",
  "#83512c",
  "#364639",
  "#333339",
  "#476974",
  "#72404c",
  "#a55b36",
];
export const genericLabels = [
  ["FIRIN", "TAŞ FIRIN", "PASTANE", "EKMEK"],
  ["SAHAF", "KİTAPEVİ", "KİTAP & DERGİ", "KİTAPÇI"],
  ["KAHVE", "ÇAY EVİ", "KAFE", "KAHVEHANE"],
  ["ATÖLYE", "SERAMİK", "HEDİYELİK", "ÇÖMLEK"],
];
export const bayCount = (length, profile) =>
  Math.max(1, Math.round(length / profile.spacing));

// Retain surveyed finishes. For missing data, choose among plausible finishes
// and avoid reusing the same appearance on adjacent entrances.
export function planFacades(buildings, seed) {
  const grid = new Map();
  for (const b of [...buildings].sort((a, b) => a.id - b.id)) {
    const i = b.entrance ?? 0,
      a = b.p[i],
      c = b.p[(i + 1) % b.p.length];
    const x = (a[0] + c[0]) / 2,
      z = (a[1] + c[1]) / 2,
      X = Math.floor(x / 16),
      Z = Math.floor(z / 16);
    const nearby = [];
    for (let u = X - 1; u <= X + 1; u++)
      for (let v = Z - 1; v <= Z + 1; v++)
        for (const q of grid.get(u + "," + v) ?? [])
          if (Math.hypot(q.x - x, q.z - z) < 16) nearby.push(q);
    nearby.sort(
      (a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z),
    );
    const r = random(Math.imul(b.id ^ seed, 0x9e3779b1));
    const pick = (n) => Math.floor(r() * n);
    const known = b.reference
      ? "lime"
      : b.brick
        ? "brick"
        : b.material
          ? ({
              stone: "stone",
              wood: "timber",
              timber: "timber",
              brick: "brick",
              plaster: "lime",
            }[b.material] ?? "lime")
          : b.protected
            ? "lime"
            : null;
    const choices = [
      "lime",
      "lime",
      "lime",
      "aged",
      "aged",
      "stone",
      ...(b.floors <= 4 ? ["timber", "timber"] : []),
    ];
    let finish = known ?? choices[pick(choices.length)];
    if (!known && nearby[0]?.profile.finish === finish) {
      const alternatives = choices.filter((f) => f !== finish);
      finish = alternatives[pick(alternatives.length)];
    }
    const shops = nearby.filter((q) => q.shop);
    const different = (key, n, neighbors = shops) => {
      const options = Array.from({ length: n }, (_, j) => j).filter(
        (j) => !neighbors.slice(0, 2).some((q) => q.profile[key] === j),
      );
      return options[pick(options.length)];
    };
    const profile = {
      finish,
      spacing: [2.04, 2.29, 2.55, 2.83][pick(4)],
      sash: pick(4),
      trim: pick(6),
      lintel: pick(4),
      paint: different("paint", shopPaints.length),
      canopy: different("canopy", 5),
      label: different(
        "label",
        4,
        shops.filter((q) => q.style === b.style),
      ),
    };
    // Depth in metres. These dimensions are visual estimates.
    profile.reveal = [0.14, 0.19, 0.24][pick(3)];
    profile.arch =
      !b.protected && !b.shop && b.entrance !== undefined && r() < 0.54;
    profile.interior = [0.82, 1.05, 1.28][pick(3)];
    b.facade = profile;
    const key = X + "," + Z;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push({ x, z, profile, shop: b.shop, style: b.style });
  }
}
