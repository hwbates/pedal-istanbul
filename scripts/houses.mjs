import { heightAt } from "../src/terrain.mjs";

// Lay the photographed rows over the mapped footprints. OSM draws several of
// these houses as one jagged block, so a row restates the shared street front
// and divides it in the order seen in the photographs.
export function placeHouses(data, buildings) {
  const drop = new Set(data.remove);
  for (let i = buildings.length - 1; i >= 0; i--)
    if (drop.has(buildings[i].id)) buildings.splice(i, 1);
  const byId = new Map(buildings.map((b) => [b.id, b]));
  const set = (id, look, p) => {
    let b = byId.get(id);
    if (!b) {
      if (!p) throw Error("Ev bulunamadı: " + id);
      b = { id };
      buildings.push(b);
      byId.set(id, b);
    }
    if (p) b.p = p.map((q) => q.map((v) => Math.round(v * 100) / 100));
    b.floors = look.floors;
    b.color = look.color;
    b.shop = false;
    // Keeps automatic shops, signs and floor changes away.
    b.protected = true;
    b.landmark = { kind: "house", ...(p && { front: 0 }), ...look };
  };
  for (const row of data.rows) {
    const [a, b] = [row.from, row.to],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const total = row.houses.reduce((sum, h) => sum + h.width, 0);
    const at = (s, t) => [
      a[0] + d[0] * s + d[1] * t,
      a[1] + d[1] * s - d[0] * t,
    ];
    let s = 0;
    for (const h of row.houses) {
      const e = s + (h.width * l) / total,
        t = h.depth ?? row.depth;
      set(h.id, h.look, [at(s, 0), at(e, 0), at(e, t), at(s, t)]);
      s = e;
    }
  }
  for (const [id, h] of Object.entries(data.houses)) set(+id, h.look, h.p);
}

// Street level at both ends of the front, for doorsteps and basements.
export function groundHouse(b, terrain) {
  const i = b.landmark.front ?? b.entrance ?? 0;
  b.landmark.front = i;
  b.landmark.ground = [b.p[i], b.p[(i + 1) % b.p.length]].map(
    ([x, z]) => Math.round(heightAt(terrain, x, z) * 100) / 100,
  );
}
