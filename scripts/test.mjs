import { planJobs } from "./courier.mjs";
import { arrive } from "../src/courier.mjs";
import { tramway } from "../src/trams.mjs";
import { onSteps } from "./steps.mjs";
import { LEAST, pace } from "../src/pace.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { areaOf } from "./floors.mjs";
import { near, inside } from "../src/math.mjs";
const config = JSON.parse(readFileSync("data/config.json"));
function generate() {
  const dir = mkdtempSync(join(tmpdir(), "balat-"));
  const path = join(dir, "test.json");
  try {
    execFileSync(process.execPath, ["scripts/city.mjs", "--trees=100"], {
      env: { ...process.env, CITY_OUTPUT: path },
    });
    return readFileSync(path, "utf8");
  } finally {
    rmSync(dir, { recursive: true });
  }
}
const raw = generate(),
  city = JSON.parse(raw);
test("Aynı ayar ve harita ile çıktı birebir aynı", () =>
  assert.ok(raw === generate()));
test("Başlangıç yolu, kıyı ve binalar", () => {
  const r = city.roads.find((r) => r.id === city.start);
  assert.equal(r.name, config.start);
  assert.ok(city.water.length && city.buildings.length);
  for (let i = 0; i <= 40; i++) {
    const p = r.p[1].map((v, j) => v + ((r.p[2][j] - v) * i) / 40);
    assert.ok(!city.buildings.some((b) => inside(p, b.p)));
    assert.ok(!city.water.some((w) => inside(p, w)));
  }
});
test("100 ek ağaç tür aralıklarına uygun ve yoldan uzak", () => {
  const generated = city.trees.filter((t) => t.source === "generated");
  assert.equal(generated.length, 100);
  for (const t of generated) {
    const s = config.species[t.kind];
    assert.ok(
      t.h >= s.height[0] &&
        t.h <= s.height[1] &&
        t.w >= s.width[0] &&
        t.w <= s.width[1],
    );
    assert.ok(!city.buildings.some((b) => inside(t.p, b.p)));
    assert.ok(
      !city.roads.some((r) =>
        r.p.some((v, i) => i && near(t.p, v, r.p[i - 1]) < r.width / 2 + 0.45),
      ),
    );
  }
});

test("Girişler ve cumbalar doğru cephelerde, korunan yapılarda mağaza yok", () => {
  for (const b of city.buildings) {
    assert.equal(b.faces.length, b.p.length);
    assert.ok(b.faces.every((f) => [0, 1, 2, 3].includes(f)));
    if (b.entrance !== undefined) assert.ok(b.faces[b.entrance] >= 2);
    if (b.shop) assert.ok(b.entrance !== undefined && !b.protected);
    if (b.faces.includes(3)) assert.ok(b.floors >= 2);
  }
});
test("Simge yapılar ve camiler özel modele bağlı, önlerinde uydurma ağaç yok", () => {
  const byId = new Map(city.buildings.map((b) => [b.id, b]));
  for (const [id, look] of Object.entries(config.landmarks)) {
    assert.deepEqual(byId.get(+id)?.landmark, look, id);
    assert.ok(!byId.get(+id).shop);
  }
  const marked = city.buildings.filter((b) => b.landmark);
  // Two imperial mosques exist only as OSM relations.
  assert.ok(byId.get(7328115).p.length > 10 && byId.get(4465530).p.length > 10);
  assert.ok(marked.filter((b) => b.landmark.kind === "mosque").length > 30);
  for (const b of marked.filter((b) => b.landmark.kind !== "mosque"))
    for (const t of city.trees.filter((t) => t.source === "generated"))
      b.p.forEach((p, i) =>
        assert.ok(near(t.p, p, b.p[(i + 1) % b.p.length]) >= 12),
      );
});
test("Renkli evler fotoğraftaki sırada, bitişik ve sokağa dönük", () => {
  const data = JSON.parse(readFileSync("data/houses.json"));
  const byId = new Map(city.buildings.map((b) => [b.id, b]));
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.03;
  for (const row of data.rows) {
    const list = row.houses.map((h) => byId.get(h.id));
    assert.ok(same(list[0].p[0], row.from) && same(list.at(-1).p[1], row.to));
    list.forEach((b, i) => {
      assert.equal(b.color, row.houses[i].look.color);
      if (i) assert.ok(same(list[i - 1].p[1], b.p[0]));
      // The named street runs in front of the row, never behind it.
      const [p, q] = b.p,
        l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const out = [
        (p[0] + q[0]) / 2 - ((q[1] - p[1]) / l) * 3,
        (p[1] + q[1]) / 2 + ((q[0] - p[0]) / l) * 3,
      ];
      const gap = (at) =>
        Math.min(
          ...city.roads
            .filter((r) => r.name === row.name)
            .flatMap((r) => r.p.slice(1).map((v, j) => near(at, r.p[j], v))),
        );
      assert.ok(gap(out) < gap(p) && gap(out) < 6, String(b.id));
    });
  }
  for (const id of [
    ...Object.keys(data.houses).map(Number),
    ...data.rows.flatMap((r) => r.houses.map((h) => h.id)),
  ]) {
    const b = byId.get(id);
    assert.ok(b.landmark.kind === "house" && !b.shop);
    assert.ok(b.landmark.ground.every(Number.isFinite));
  }
  assert.ok(data.remove.every((id) => !byId.has(id)));
});
test("Vodina'nın fotoğraflı binaları yerinde, dükkân ve kapıları çakışmaz", () => {
  const byId = new Map(city.buildings.map((b) => [b.id, b]));
  const kinds = { 331063883: "tahta", 330646436: "hamam", 1332155139: "kose" };
  for (const [id, kind] of Object.entries(kinds)) {
    const b = byId.get(+id);
    assert.equal(b.landmark.kind, kind);
    assert.ok(b.protected && !b.shop && !b.businesses);
  }
  // The models read these edges by position: the mosque's street wall and the
  // two street fronts of the corner house.
  const vodina = city.roads.filter((r) => r.name === "Vodina Caddesi");
  for (const [id, edge] of [
    [331063883, 1],
    [1332155139, 3],
  ]) {
    const { p } = byId.get(id),
      gap = (i) => {
        const [a, b] = [p[i], p[(i + 1) % p.length]];
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        return Math.min(
          ...vodina.flatMap((r) =>
            r.p.slice(1).map((v, j) => near(mid, r.p[j], v)),
          ),
        );
      };
    p.forEach((_, i) => assert.ok(i === edge || gap(i) > gap(edge)));
  }
  let signs = 0;
  for (const b of city.buildings)
    for (const o of b.landmark?.shops ?? []) {
      assert.ok(o.from >= 0 && o.from < o.to && o.to <= 1);
      const { door } = b.landmark;
      assert.ok(
        o.edge !== undefined ||
          door === undefined ||
          door < o.from ||
          door > o.to,
      );
      if (o.edge !== undefined) assert.ok(b.faces[o.edge] >= 2);
      if (o.sign) signs++;
    }
  assert.ok(signs >= 4);
});
test("Merdivenli Yokuş basamakları yolu kapatmaz ve üzerinde yaya yok", () => {
  const [flight] = city.stairs;
  const road = city.roads.find((r) => r.name === "Merdivenli Yokuşu");
  for (const p of road.p) assert.ok(near(p, flight.from, flight.to) > 2.4);
  for (const { p } of city.walks)
    assert.ok(
      near(
        [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2],
        flight.from,
        flight.to,
      ) >= 3.2,
    );
});
test("Merdivenli sokaklar binaya ve yola taşmaz, basamakları düzenli yükselir", () => {
  assert.ok(city.steps.length >= 10);
  const names = new Set(city.steps.map((f) => f.name));
  for (const name of [
    "Merdivenli Mekteb Sokağı",
    "Pastırmacı Yokuşu",
    "Pir Sultan Sokağı",
  ])
    assert.ok(names.has(name), name);
  for (const f of city.steps) {
    assert.equal(f.y.length, f.edge.length);
    assert.ok(f.y.at(-1) > f.y[0]);
    f.y.slice(1).forEach((y, i) => assert.ok(Math.abs(y - f.y[i]) < 0.75));
    for (const row of f.edge)
      for (const [a, b, c, d] of row) {
        const width = Math.hypot(a - c, b - d);
        assert.ok(width > 0.9 && width < 3.4);
        for (const p of [
          [a, b],
          [(a + c) / 2, (b + d) / 2],
          [c, d],
        ])
          assert.ok(!city.buildings.some((o) => inside(p, o.p)), f.name);
        for (const r of city.roads)
          r.p.forEach((q, i) =>
            assert.ok(
              !i ||
                near([(a + c) / 2, (b + d) / 2], q, r.p[i - 1]) > r.width / 2,
            ),
          );
      }
  }
  for (const { p } of city.trees.filter((t) => t.source === "generated"))
    assert.ok(!onSteps(city.steps, p, 0.5));
  for (const { p } of city.walks)
    for (const q of p) assert.ok(!onSteps(city.steps, q));
});
test("Beş kat ve üstü bina oranı her mahallede İBB envanterine yakın", () => {
  const { areas } = JSON.parse(readFileSync("data/neighbourhoods.json"));
  const [lon, lat] = city.origin;
  const local = areas.map((a) => ({
    ...a,
    ring: a.ring.map(([x, y]) => [
      (x - lon) * 111320 * Math.cos((lat * Math.PI) / 180),
      (lat - y) * 111132,
    ]),
  }));
  for (const a of local) {
    const found = city.buildings.filter((b) => areaOf(local, b) === a.name);
    if (found.length < 100) continue;
    const share = found.filter((b) => b.floors > 4).length / found.length;
    assert.ok(
      Math.abs(share - a.high / (a.low + a.high)) < 0.06,
      a.name + " " + share,
    );
  }
});
test("Yalnız açık yan duvarlar pano adayı ve tüm kimlikler benzersiz", () => {
  const buildings = new Map(city.buildings.map((b) => [b.id, b]));
  const ids = new Set();
  for (const slot of city.slots) {
    const b = buildings.get(slot.building);
    assert.ok(!b.protected && b.faces[slot.edge] === 1);
    assert.equal(slot.status, "candidate");
    assert.ok(Math.abs(Math.hypot(...slot.normal) - 1) < 1e-6);
    assert.ok(!ids.has(slot.id));
    ids.add(slot.id);
  }
  for (const stop of city.stops) {
    assert.ok(!ids.has(stop.panel));
    ids.add(stop.panel);
  }
});
test("Taş sokak, asfalt, kaldırım ve durak verileri hazır", () => {
  assert.ok(
    city.sidewalks.length > 0 &&
      city.sidewalks.every((poly) => poly.every((ring) => ring.length >= 3)),
  );
  assert.ok(city.roads.some((r) => r.surface === "asphalt"));
  assert.ok(city.roads.some((r) => r.surface === "paving_stones"));
  assert.ok(city.stops.length && city.lights.length);
  for (const s of city.stops)
    assert.ok(city.roads.some((r) => r.id === s.road));
});
test("Kedi ve araç konumları binaların ve suyun dışında", () => {
  assert.ok(city.cats.length > 0 && city.cars.length > 0);
  for (const { p } of [...city.cats, ...city.cars]) {
    assert.ok(!city.water.some((poly) => inside(p, poly)), p.join(","));
    assert.ok(!city.buildings.some((b) => inside(p, b.p)), p.join(","));
  }
});

import { heightAt, grade, advance, drape } from "../src/terrain.mjs";
import { crossing } from "../src/crossing.mjs";
import { blocked } from "../src/math.mjs";
test("Kiremit kot profili, eğim yönü ve pedal kuvveti", () => {
  const t = city.terrain;
  assert.equal(t.heights.length, t.nx * t.nz);
  assert.ok(t.heights.every(Number.isFinite));
  const { p } = city.roads.find((r) => r.id === 95039314);
  assert.ok(heightAt(t, ...p.at(-1)) - heightAt(t, ...p[0]) > 10);
  const a = Math.atan2(p[1][0] - p[0][0], p[0][1] - p[1][1]);
  const up = grade(t, ...p[0], a),
    down = grade(t, ...p[0], a + Math.PI);
  assert.ok(up > 0.05 && Math.abs(up + down) < 1e-8);
  function ride(s) {
    let v = 0;
    for (let i = 0; i < 180; i++) v = advance(v, s, 1, 0, 1 / 60);
    return v;
  }
  assert.ok(ride(up) < ride(0) && ride(0) < ride(down));
  assert.ok(advance(4, down, 0, 0, 0.1) > 4 && advance(4, up, 0, 0, 0.1) < 4);
  for (const b of city.buildings)
    assert.ok(
      Number.isFinite(b.base) && b.p.every((p) => heightAt(t, ...p) > b.bottom),
    );
});
test("Kaldırım üçgenleri zemini izler", () => {
  const t = city.terrain;
  const out = drape(
    t,
    {
      xyz: [-30, 0.154, -140, 14, 0.154, -132, 1, 0.154, -80],
      rgb: Array(9).fill(1),
      uv: Array(6).fill(0),
    },
    { xyz: [], rgb: [], uv: [] },
  );
  assert.ok(out.xyz.length > 9);
  for (let i = 0; i < out.xyz.length; i += 9) {
    const mean = (j) =>
      (out.xyz[i + j] + out.xyz[i + j + 3] + out.xyz[i + j + 6]) / 3;
    assert.ok(Math.abs(mean(1) - heightAt(t, mean(0), mean(2)) - 0.154) < 1e-6);
  }
});
test("Kedi bisikleti bekler, karşı kaldırıma yürür ve döner", () => {
  const paths = city.cats.filter((c) => c.across);
  assert.ok(paths.length > 0);
  for (const c of paths)
    for (let i = 0; i <= 10; i++) {
      const p = c.p.map((x, j) => x + ((c.across[j] - x) * i) / 10);
      assert.ok(!blocked(city, p) && !city.water.some((w) => inside(p, w)));
    }
  const tick = crossing({ p: [-2, 0], across: [2, 0], width: 3.22 }, 1);
  for (let i = 0; i < 120; i++) assert.equal(tick(0.1, 0, 10, 5, 0), undefined);
  const ends = [];
  for (let i = 0; i < 650; i++) {
    const state = tick(0.1, 0, 10, 0, 0);
    if (state && !state.walking) ends.push(state.x);
  }
  assert.deepEqual(ends.slice(0, 2), [2, -2]);
});

import {
  walker,
  track,
  drive,
  inCar,
  blocks,
  sidestep,
} from "../src/motion.mjs";
test("Yaya rotaları üretilen kaldırımların içinde kalır", () => {
  assert.ok(city.walks.some((w) => w.road === city.start));
  for (const route of city.walks) {
    const [a, b] = route.p;
    const duration = Math.hypot(b[0] - a[0], b[1] - a[1]) / route.speed;
    const start = walker(route, 0);
    const end = walker(route, duration * (1 - route.phase) + 0.1);
    assert.ok(Math.hypot(end.x - b[0], end.z - b[1]) < 1e-6);
    assert.notDeepEqual(start, end);
    for (let i = 0; i <= 10; i++) {
      const p = a.map((x, j) => x + ((b[j] - x) * i) / 10);
      assert.ok(
        city.sidewalks.some(
          ([r, ...holes]) => inside(p, r) && !holes.some((h) => inside(p, h)),
        ),
        String(route.road),
      );
    }
  }
});
test("Motorlu araçlar uygun yollarda park yerlerinden geçmeden ilerler", () => {
  assert.ok(city.drives.some((d) => d.road === 329582423));
  for (const route of city.drives) {
    const road = city.roads.find((r) => r.id === route.road);
    assert.ok(road.motor && road.width >= 4.6);
    const path = track(route.p);
    for (let i = 0; i < path.length; i += 0.5) {
      const { x, z, angle } = path.sample(i),
        s = Math.sin(angle),
        c = Math.cos(angle);
      for (const side of [-0.94, 0.94])
        for (const d of [-2, 0, 2])
          assert.ok(
            !blocked(city, [x + side * c + d * s, z - side * s + d * c]),
            String(route.road),
          );
    }
  }
});
test("Araç bisiklet için frenler ve yol açılınca devam eder", () => {
  const lane = drive({
    p: [
      [0, 0],
      [0, 150],
    ],
    vehicles: [
      { phase: 0.1, style: 5 },
      { phase: 0.3, style: 0 },
    ],
    speed: 8,
  });
  lane.reset(0, 65);
  const [rear, lead] = lane.cars;
  for (let i = 0; i < 300; i++) lane.tick(0.05, 0, 65, []);
  assert.ok(
    lead.speed === 0 && lead.z > 60 && lead.z < 63 && !inCar(lead, 0, 65),
  );
  assert.ok(rear.z <= lead.z - 5.99);
  for (let i = 0; i < 60; i++) lane.tick(0.05, 4, 65, []);
  assert.ok(lead.z > 65);
  lane.reset(0, 65);
  assert.equal(lead.z, 45);
});

test("Kedi yürür, kaldırıma çıkar, arabaya zıplar, duvardan geçmez", async () => {
  const { newCat, stalk, pace } = await import("../src/stalk.mjs");
  const still = { steer: 0, go: false, run: false, back: false, jump: false };
  const go = { ...still, go: true };
  const walk = (cat, input, seconds, ground) => {
    for (let t = 0; t < seconds; t += 1 / 60) stalk(cat, input, 1 / 60, ground);
    return cat;
  };
  // Kuzeye (-z) doğru: 1 m sonra kaldırım, 4 m sonra 1,45 m yüksek araba, 8 m sonra ev.
  const street = (x, z) =>
    z < -8 ? Infinity : z < -4 && z > -7 ? 1.45 : z < -1 ? 0.15 : 0;
  const cat = walk(newCat(0, 0, 0, 0), go, 2, street);
  assert.ok(cat.z < -1.5 && Math.abs(cat.y - 0.15) < 0.01, "kaldırım");
  walk(cat, go, 5, street);
  assert.ok(cat.z > -4.01 && cat.y < 0.2, "arabanın önünde durur");
  assert.equal(cat.speed, 0);
  stalk(cat, { ...go, jump: true }, 1 / 60, street);
  walk(cat, go, 1, street);
  assert.ok(!cat.air && Math.abs(cat.y - 1.45) < 0.01, "arabanın üstü");
  walk(cat, { ...go, run: true }, 6, street);
  assert.ok(cat.z >= -8 && Math.abs(cat.y - 0.15) < 0.01, "evin önü");
  // Açık alanda koşu hızına ulaşır, bırakınca durur.
  const free = walk(newCat(0, 0, 1, 0), { ...go, run: true }, 4, () => 0);
  assert.ok(Math.abs(free.speed - pace.run) < 0.05);
  assert.equal(walk(free, still, 3, () => 0).speed, 0);
  // Duvara eğik gelince yanından kayar.
  const slide = walk(newCat(0, 0, 0.6, 0), go, 4.6, (x, z) =>
    z < -1 ? Infinity : 0,
  );
  assert.ok(slide.z > -1.01 && slide.x > 2, "duvar boyunca");
});

test("Kedinin yere basan patisi kaymaz", async () => {
  const { newTread, tread, bendTo } = await import("../src/tread.mjs");
  const dt = 1 / 240;
  for (const [speed, turn] of [
    [0.4, 0],
    [1.35, 0],
    [1.35, 1.8],
    [2.6, -1],
    [7.2, 0],
    [-0.7, 0],
    [0, 2.7],
  ]) {
    const state = newTread();
    let old,
      seen = 0;
    const down = new Set();
    for (let i = 0; i < 960; i++) {
      const { feet } = tread(state, dt, speed, turn);
      for (const [name, f] of Object.entries(feet)) {
        assert.ok(f.lift >= 0 && Object.values(f).every((v) => v === v));
        const was = old?.[name];
        if (!was) continue;
        const step = Math.hypot(f.x - was.x, f.z - was.z);
        // Sıçrama yok: havadaki pati de sürekli ilerler.
        assert.ok(step < 0.16, `${name} ${speed} ${step}`);
        if (!f.planted || !was.planted) continue;
        down.add(name);
        // Yerin gövdeye göre hareketi: ileri gidiş ve dönüş.
        const x = f.x + turn * f.z * dt * -1,
          z = f.z + (speed + turn * f.x) * dt;
        const slip = Math.hypot(x - was.x, z - was.z) / dt;
        assert.ok(
          slip < 0.02 + Math.abs(turn) * 0.45,
          `${name} hız ${speed} dönüş ${turn}: ${slip.toFixed(3)} m/s kayar`,
        );
        seen++;
      }
      old = feet;
    }
    assert.ok(down.size === 4 && seen > 300, `${speed} ${seen}`);
  }
  // Uzanabildiği yere tam uzanır.
  const [a, b] = bendTo(0.05, -0.15, 0.1, 0.1, -1);
  assert.ok(Math.abs(0.1 * Math.sin(a) + 0.1 * Math.sin(b) - 0.05) < 1e-9);
  assert.ok(Math.abs(0.1 * Math.cos(a) + 0.1 * Math.cos(b) - 0.15) < 1e-9);
});
test("Elektrik telleri sokağın üstünden geçer, evlerin içinden geçmez", async () => {
  const { cables, hang, CLEAR, STOREY } = await import("../src/cables.mjs");
  const { heightAt } = await import("../src/terrain.mjs");
  const all = cables(city);
  assert.deepEqual(all, cables(city));
  assert.ok(all.length > 1000 && all.length < 6000, String(all.length));
  const inside = (p, x, z) => {
    let odd = false;
    p.forEach(([a, b], i) => {
      const [c, d] = p[(i + 1) % p.length];
      if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) odd = !odd;
    });
    return odd;
  };
  for (const c of all) {
    const l = Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2]);
    assert.ok(l > 2.4 && l < 46.5, String(l));
    for (let u = 0.1; u < 0.95; u += 0.1) {
      const x = c.a[0] + (c.b[0] - c.a[0]) * u,
        z = c.a[2] + (c.b[2] - c.a[2]) * u,
        y = hang(c, u);
      assert.ok(y - heightAt(city.terrain, x, z) >= CLEAR - 1e-6);
      if (Math.min(u, 1 - u) * l < 0.5) continue;
      const house = city.buildings.find(
        (b) => y < b.base + b.floors * STOREY && inside(b.p, x, z),
      );
      assert.equal(house, undefined, `${x} ${z}`);
    }
  }
});
test("Kedi sahafa yalnız kapıdan girer ve en üst rafa çıkabilir", async () => {
  const { nook, NOOK, ROOM, DOOR, FLOOR, CEILING, furniture } =
    await import("../src/nook.mjs");
  const { heightAt } = await import("../src/terrain.mjs");
  const { newCat, stalk } = await import("../src/stalk.mjs");
  const shop = nook(city);
  assert.ok(shop.building.shop && !shop.building.businesses);
  // Bina dikdörtgen değilse oda duvarlardan taşardı.
  for (const s of [ROOM.s0, ROOM.s1])
    for (const t of [ROOM.t0, ROOM.t1]) {
      const [x, z] = shop.at(s, t);
      let odd = false;
      shop.building.p.forEach(([a, b], i) => {
        const [c, d] = shop.building.p[(i + 1) % 4];
        if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a)
          odd = !odd;
      });
      assert.ok(odd, `${s} ${t}`);
      assert.ok(heightAt(city.terrain, x, z) < shop.base + FLOOR);
    }
  const out = (x, z) => heightAt(city.terrain, x, z) + 0.154;
  const ground = (x, z) => {
    const y = shop.ground(x, z);
    if (y !== undefined) return y;
    const [, t] = shop.local(x, z);
    return t > 0.14 ? out(x, z) : Infinity;
  };
  const go = (cat, s, t, more = {}) => {
    const [x, z] = shop.at(s, t);
    cat.angle = Math.atan2(x - cat.x, cat.z - z);
    for (let i = 0; i < 400; i++) {
      stalk(
        cat,
        { steer: 0, go: true, ...more, jump: more.jump && i === 0 },
        1 / 60,
        ground,
        shop.roof,
      );
      assert.ok(cat.y + 0.33 < shop.base + CEILING);
      const [u, v] = shop.local(cat.x, cat.z);
      if (Math.hypot(u - s, v - t) < 0.12 && !cat.air) return true;
    }
    return false;
  };
  const start = (s, t) => {
    const [x, z] = shop.at(s, t);
    return newCat(x, z, 0, ground(x, z));
  };
  const mid = (DOOR.s0 + DOOR.s1) / 2 - 0.05;
  let cat = start(mid, 1.2);
  assert.ok(go(cat, mid, -1.4), "kapıdan girer");
  assert.ok(shop.inside(cat.x, cat.z));
  assert.ok(go(cat, mid, 0.9), "geri çıkar");
  // Vitrinden, duvardan ve arkadan girilmez.
  for (const s of [0.6, 2.4, 4.2, 5.95]) {
    cat = start(s, 1.2);
    go(cat, s, -2, { run: true, jump: true });
    assert.ok(!shop.inside(cat.x, cat.z), String(s));
  }
  // Dolaba, oradan üst rafa.
  const middle = ([a, b, c, d]) => [(a + b) / 2, (c + d) / 2];
  cat = start(3.9, -5.3);
  for (const key of ["cabinet", "loft"]) {
    const [x, z] = shop.at(...middle(furniture[key]));
    let up = false;
    for (let i = 0; i < 240 && !up; i++) {
      cat.angle = Math.atan2(x - cat.x, cat.z - z);
      stalk(
        cat,
        { steer: 0, go: true, jump: !cat.air && i % 60 === 0 },
        1 / 60,
        ground,
        shop.roof,
      );
      up =
        !cat.air &&
        Math.abs(cat.y - shop.floor - furniture[key][4]) < 0.02 &&
        Math.hypot(cat.x - x, cat.z - z) < 0.9;
    }
    assert.ok(up, `${key} ${cat.y - shop.floor}`);
  }
  assert.equal(city.buildings.filter((b) => b.id === NOOK).length, 1);
});
test("Kedi Vodina'dan damlara çıkar, köprüden geçip Haliç'i gören dama varır", async () => {
  const { eaves, ROOFS, KERB } = await import("../src/eaves.mjs");
  const { perches } = await import("../src/perch.ts");
  const { newCat, stalk } = await import("../src/stalk.mjs");
  const way = eaves(city);
  const { ground, roof, leap } = perches(city, [], [], []);
  const still = { steer: 0, go: false, run: false, back: false, jump: false };
  const dt = 1 / 60;
  const face = (cat, [x, z]) => (cat.angle = Math.atan2(x - cat.x, cat.z - z));
  /** Yürür; önüne alçak duvar çıkarsa zıplar. */
  const walk = (cat, to, seconds = 14, run = false) => {
    for (let t = 0; t < seconds; t += dt) {
      if (!cat.air) face(cat, to);
      const ahead = ground(
        cat.x + Math.sin(cat.angle) * 0.3,
        cat.z - Math.cos(cat.angle) * 0.3,
        cat.y,
      );
      const stuck = !cat.air && t > 0.5 && ahead > cat.y + 0.3;
      stalk(
        cat,
        { ...still, go: true, run, jump: stuck },
        dt,
        ground,
        roof,
        leap,
      );
      if (!cat.air && Math.hypot(cat.x - to[0], cat.z - to[1]) < 0.2)
        return true;
    }
    return false;
  };
  const wait = (cat, input = still, seconds = 1.2) => {
    for (let t = 0; t < seconds; t += dt)
      stalk(
        cat,
        { ...input, jump: input.jump && t === 0 },
        dt,
        ground,
        roof,
        leap,
      );
  };
  // Basamaklar arası, bir kedinin sıçrayabileceği kadar.
  const heights = [way.street, ...way.ledges.map((o) => o.y)];
  heights.push(way.houses.get(527404955).top);
  heights.slice(1).forEach((y, i) => assert.ok(y - heights[i] < 1.4));

  const [x, z] = way.wall.at(0.75, 1.5);
  const cat = newCat(x, z, 0, ground(x, z));
  assert.ok(Math.abs(cat.y - way.street) < 0.3, "sokakta başlar");
  for (const [i, o] of way.ledges.entries()) {
    // Tam nişan almak gerekmez, W basılı kalsa da düşmez.
    face(cat, [o.x, o.z]);
    cat.angle += i % 2 ? 0.45 : -0.45;
    wait(cat, { ...still, go: true, jump: true }, 2.2);
    assert.ok(!cat.air && Math.abs(cat.y - o.y) < 0.02, `basamak ${i + 1}`);
  }
  cat.angle = way.wall.heading + Math.PI;
  wait(cat, { ...still, go: true, jump: true });
  assert.ok(way.aloft(cat.x, cat.z, cat.y), "damda");

  const { a, b } = way.bridge;
  const steps = [
    [527404955, 4, 2.2, -7.4],
    [763975288, 3, 2.2, -6.2],
    [527404956, 3, 2.3, -8.6],
    [527404957, 3, 2.2, -8.8],
  ].map(([id, edge, s, t]) => way.frame(id, edge).at(s, t));
  for (const [i, to] of steps.entries()) assert.ok(walk(cat, to), `dam ${i}`);
  assert.ok(walk(cat, [a[0], a[2]]), "köprünün başı");
  // Yan yan yürüse de köprüden düşmez.
  assert.ok(walk(cat, [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2]), "ortası");
  const side = Math.atan2(b[0] - a[0], a[2] - b[2]);
  cat.angle = side + 0.7;
  wait(cat, { ...still, go: true }, 4);
  assert.ok(cat.y >= a[1] - 0.1, "köprüde kalır");
  assert.ok(walk(cat, [b[0], b[2]]), "köprüyü geçer");
  const { meeting } = way;
  assert.ok(walk(cat, [meeting.x, meeting.z], 20), "toplantıya varır");
  assert.ok(Math.abs(cat.y - meeting.y) < 0.3);
  // Yürüyen kedi damın kenarında durur, koşan atlar ve sokağa iner.
  const edge = [
    cat.x + Math.sin(meeting.heading) * 5,
    cat.z - Math.cos(meeting.heading) * 5,
  ];
  walk(cat, edge, 0.45);
  wait(cat, { ...still, go: true }, 3);
  assert.ok(cat.y >= meeting.y - 0.02 && cat.y < meeting.y + KERB + 0.02);
  face(cat, edge);
  wait(cat, { ...still, go: true, run: true }, 3);
  assert.ok(!cat.air && cat.y < meeting.y - 8, "sokakta");

  // Rafların ve köprünün altından geçilir.
  const mid = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
  const below = ground(...mid, way.street);
  assert.ok(below < way.street && ground(...mid) > below + 6);
  // Öteki evler kapalı kalır.
  for (const o of city.buildings) {
    if (ROOFS.includes(o.id) || o.id === 525496407) continue;
    const u = (o.p[0][0] + o.p[1][0]) / 2,
      w = (o.p[0][1] + o.p[1][1]) / 2;
    assert.equal(ground(u, w), Infinity);
  }
});
test("Kedi T5'e biner, durakta iner; tramvay onu kapıda sıkıştırmaz", async () => {
  const { cabin, company, doors, rows, within, FLOOR } =
    await import("../src/cabin.mjs");
  const { consist } = await import("../src/trams.mjs");
  const { perches } = await import("../src/perch.ts");
  const { newCat, stalk } = await import("../src/stalk.mjs");
  const { heightAt } = await import("../src/terrain.mjs");
  const line = tramway(city.tram);
  const room = cabin(line.vehicles, (x, z) => heightAt(city.terrain, x, z));
  const { ground } = perches(city, [], [], [], room);
  // Kapı kapalıyken duvar, açıkken yalnız peron yanında geçit.
  consist.forEach((c, i) => {
    const kind = c.cab ? "cab" : c.length > 6 ? "wide" : "mid",
      side = c.back ? 1 : -1;
    for (const v of doors[kind]) {
      assert.equal(within(i, side * 1.4, v, 0), Infinity);
      assert.equal(within(i, side * 1.4, v, 1), FLOOR);
      assert.equal(within(i, -side * 1.4, v, 1), Infinity);
    }
    // Koridor uçtan uca açıktır.
    for (let v = -c.length / 2; v < (c.cab ? 1.2 : c.length / 2); v += 0.05)
      assert.equal(within(i, 0, v, 0), FLOOR, `${i} ${v}`);
  });
  for (const o of company.flat()) {
    const { cab, length } = consist[o.section];
    assert.ok(rows[cab ? "cab" : length > 6 ? "wide" : "mid"][o.row]);
  }

  const dt = 1 / 60;
  for (const track of [0, 1]) {
    const { from, to, width } = city.tram.platforms.find(
        (p) => p.track === track && p.name === line.vehicles[track].names[0],
      ),
      l = Math.hypot(to[0] - from[0], to[1] - from[1]),
      dx = (to[0] - from[0]) / l,
      dz = (to[1] - from[1]) / l;
    const on = (s, t) => [from[0] + dx * s + dz * t, from[1] + dz * s - dx * t];
    // Peronun ucundan, kaldırımdan başlar.
    const [x, z] = on(-1.5, 1);
    line.reset(x, z);
    // Tramvay çoktan gitmiş olsun.
    line.vehicles[track].d = line.vehicles[track].path.length - 5;
    line.vehicles[track].wait = 0;
    const cat = newCat(x, z, Math.atan2(dx, -dz), ground(x, z, 9));
    const tram = line.vehicles[track];
    let time = 0,
      last;
    function pass(input = {}) {
      time += dt;
      const s = (cat.x - from[0]) * dx + (cat.z - from[1]) * dz,
        t = (cat.x - from[0]) * dz - (cat.z - from[1]) * dx;
      const berth = room.aboard(cat.x, cat.z, cat.y);
      line.tick(dt, cat.x, cat.z, {
        tram: berth?.tram,
        door: berth?.door,
        platform: s > 0 && s < l && t > -0.2 && t < width ? track : undefined,
      });
      // prowl.ts: neyin üstündeyse onunla gider.
      if (last && berth) {
        const { section, x: a, z: b, angle } = last,
          turn = section.angle - angle,
          u = cat.x - a,
          v = cat.z - b;
        cat.x = section.x + u * Math.cos(turn) + v * Math.sin(turn);
        cat.z = section.z - u * Math.sin(turn) + v * Math.cos(turn);
        cat.angle -= turn;
        const y = ground(cat.x, cat.z, cat.y);
        assert.ok(y < Infinity, `duvara girdi ${time}`);
        cat.y = y;
      }
      stalk(cat, { steer: 0, ...input }, dt, ground);
      const now = room.aboard(cat.x, cat.z, cat.y)?.section;
      last = now && { section: now, x: now.x, z: now.z, angle: now.angle };
    }
    function walk(p, q, near = 0.25, run = false) {
      for (let i = 0; i < 1800; i++) {
        if (Math.hypot(p - cat.x, q - cat.z) < near) return true;
        cat.angle = Math.atan2(p - cat.x, cat.z - q);
        pass({ go: true, run });
      }
      return false;
    }
    assert.ok(walk(...on(l / 2 - 1, 1), 0.5, true), "perona çıkar");
    while (tram.doors < 1) {
      pass();
      assert.ok(time < 60, "tramvay bir dakika içinde gelir");
    }
    // En yakın kapıdan içeri.
    const gate = (depth) => {
      let best;
      tram.sections.forEach((s, i) => {
        const { cab, back, length } = consist[i],
          side = back ? 1 : -1;
        for (const v of doors[cab ? "cab" : length > 6 ? "wide" : "mid"]) {
          const u = side * depth,
            p = [
              s.x + u * Math.cos(s.angle) + v * Math.sin(s.angle),
              s.z - u * Math.sin(s.angle) + v * Math.cos(s.angle),
            ],
            far = Math.hypot(p[0] - cat.x, p[1] - cat.z);
          if (!best || far < best.far) best = { far, p };
        }
      });
      return best.p;
    };
    assert.ok(walk(...gate(1.9)));
    assert.ok(walk(...gate(1.25), 0.1));
    // Eşikte durana kapı kapanmaz.
    for (let i = 0; i < 40 / dt; i++) pass();
    assert.equal(tram.speed, 0);
    assert.equal(tram.doors, 1);
    assert.ok(walk(...gate(0), 0.15));
    const start = [cat.x, cat.z];
    time = 0;
    while (tram.next < 2 || tram.doors < 1) {
      pass();
      assert.equal(room.aboard(cat.x, cat.z, cat.y)?.tram, track);
      assert.ok(time < 160);
    }
    assert.ok(Math.hypot(cat.x - start[0], cat.z - start[1]) > 600);
    // Son durakta inene kadar beklenir, sonra yola devam edilir.
    for (let i = 0; i < 40 / dt; i++) pass();
    assert.equal(tram.speed, 0);
    assert.ok(walk(...gate(1.2)));
    assert.ok(walk(...gate(2.6)));
    assert.equal(room.aboard(cat.x, cat.z, cat.y), undefined);
    for (let i = 0; i < 30 / dt; i++) pass();
    assert.ok(tram.d > tram.stops[1] + 5);
    assert.ok(ground(cat.x, cat.z, cat.y) < cat.y + 0.1);
  }
});
test("Bisikletten inen yürür, sokakta binilecek bisiklet bulur", async () => {
  const { strays, kerb, verge, space } = await import("../src/parked.mjs");
  const { stroll } = await import("../src/stroll.ts");
  const { perches } = await import("../src/perch.ts");
  const { cabin, doors } = await import("../src/cabin.mjs");
  const { consist } = await import("../src/trams.mjs");
  const { heightAt } = await import("../src/terrain.mjs");
  const THREE = await import("three");
  const list = strays(city);
  assert.ok(list.length > 40);
  assert.deepEqual(list, strays(city));
  const home = city.roads.find((r) => r.id === city.start).p[1];
  assert.ok(
    list.some((b) => Math.hypot(b.x - home[0], b.z - home[1]) < 110),
    "başlangıçtan uzak",
  );
  for (const [i, b] of list.entries()) {
    const p = [b.x, b.z];
    assert.ok(verge(city, p) > 0.3 && space(city, p) >= 0.42);
    assert.ok(!city.water.some((w) => inside(p, w)));
    for (const o of list.slice(0, i))
      assert.ok(Math.hypot(o.x - b.x, o.z - b.z) >= 85);
  }
  // İnince bisiklet yolun ortasında kalmaz.
  let cleared = 0,
    all = 0;
  for (const r of city.roads) {
    if (!r.name || r.id % 5) continue;
    const p = r.p[0].map((v, k) => (v + r.p[1][k]) / 2);
    const k = kerb(city, p, 1, () => true);
    assert.ok(Math.hypot(k.x - p[0], k.z - p[1]) <= 4.1);
    all++;
    if (verge(city, [k.x, k.z]) > 0) cleared++;
  }
  assert.ok(cleared > all * 0.8, `${cleared}/${all}`);

  // Yürüyen evlere girmez, omuzlarına yer kalır.
  const cam = new THREE.PerspectiveCamera(),
    dt = 1 / 30;
  const line = tramway(city.tram);
  line.reset(0, 0);
  const room = cabin(line.vehicles, (x, z) => heightAt(city.terrain, x, z));
  const { ground } = perches(city, [], [], [], room);
  const place = {
    ground,
    shut: () => false,
    cabin: (x, z, y) => room.aboard(x, z, y)?.section,
  };
  const who = stroll(cam, place, { x: home[0], z: home[1], angle: 0 });
  let turn = 0;
  for (let i = 0; i < 3000; i++) {
    if (i % 90 === 0) turn = [0, 0.8, -0.6, 0.3][(i / 90) % 4];
    who.tick(dt, { steer: turn, go: true, run: i % 400 > 250, back: false });
    const { x, z, y } = who.self;
    if (i % 5) continue;
    for (const b of city.buildings)
      if (Math.abs(b.p[0][0] - x) < 60 && Math.abs(b.p[0][1] - z) < 60)
        assert.ok(!inside([x, z], b.p), `bina ${b.id}`);
    assert.ok(y < heightAt(city.terrain, x, z) + 1.6, "damda");
  }
  assert.ok(who.self.way > 60, `yürüdüğü ${who.self.way}`);

  // Yaya da tramvaya binebilir ve onunla gider.
  const tram = line.vehicles[1],
    { from, to } = city.tram.platforms.find(
      (p) => p.track === 1 && p.name === "Balat",
    );
  tram.next = 0;
  tram.on = true;
  tram.d = tram.stops[0] - 40;
  tram.wait = 0;
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]),
    dx = (to[0] - from[0]) / l,
    dz = (to[1] - from[1]) / l;
  const x = from[0] + (dx * l) / 2 + dz * 1.4,
    z = from[1] + (dz * l) / 2 - dx * 1.4;
  const guest = stroll(cam, place, { x, z, angle: 0 });
  const pass = (go = false) => {
    const { self } = guest,
      berth = room.aboard(self.x, self.z, self.y);
    line.tick(dt, self.x, self.z, { tram: berth?.tram, door: berth?.door });
    guest.tick(dt, { steer: 0, go, run: false, back: false });
  };
  for (let i = 0; i < 900 && tram.doors < 1; i++) pass();
  assert.equal(tram.doors, 1);
  const walk = (depth) => {
    let best;
    tram.sections.forEach((s, i) => {
      const { cab, back, length } = consist[i],
        u = (back ? 1 : -1) * depth;
      for (const v of doors[cab ? "cab" : length > 6 ? "wide" : "mid"]) {
        const p = [
            s.x + u * Math.cos(s.angle) + v * Math.sin(s.angle),
            s.z - u * Math.sin(s.angle) + v * Math.cos(s.angle),
          ],
          far = Math.hypot(p[0] - guest.self.x, p[1] - guest.self.z);
        if (!best || far < best.far) best = { far, p };
      }
    });
    for (let i = 0; i < 400; i++) {
      const { self } = guest,
        [a, b] = best.p;
      if (Math.hypot(a - self.x, b - self.z) < 0.2) return true;
      self.angle = Math.atan2(a - self.x, self.z - b);
      pass(true);
    }
    return false;
  };
  assert.ok(walk(2.1), "kapıya varır");
  assert.ok(walk(0), "içeri girer");
  for (let i = 0; i < 1200 && tram.speed < 8; i++) pass();
  const here = [guest.self.x, guest.self.z];
  for (let i = 0; i < 300; i++) pass();
  assert.ok(Math.hypot(guest.self.x - here[0], guest.self.z - here[1]) > 70);
  assert.equal(room.aboard(guest.self.x, guest.self.z, guest.self.y)?.tram, 1);
});
test("Gece yarısı sokaklar lambalı, bekçi turunda", async () => {
  const { lanterns, patrol, postHead, ARM } =
    await import("../src/lanterns.mjs");
  const { watchman } = await import("../src/watchman.ts");
  const { heightAt } = await import("../src/terrain.mjs");
  const hung = lanterns(city);
  assert.deepEqual(hung, lanterns(city));
  for (const [i, l] of hung.entries()) {
    // Lambanın ucu sokağın üstündedir, evin içinde değil.
    const head = [l.x + Math.sin(l.angle) * ARM, l.z + Math.cos(l.angle) * ARM];
    if (i % 4 === 0)
      assert.ok(!city.buildings.some((b) => inside(head, b.p)), `fener ${i}`);
    assert.ok(l.y - heightAt(city.terrain, ...head) > 3);
  }
  // Başlangıç caddesinde yirmi metreden uzun karanlık kalmaz.
  const lit = [...hung, ...city.lights.map((l) => postHead(city.terrain, l))];
  const vodina = city.roads.find((r) => r.id === city.start);
  for (const [x, z] of vodina.p)
    assert.ok(
      lit.some((l) => Math.hypot(l.x - x, l.z - z) < 20),
      `${x},${z}`,
    );

  const round = patrol(city);
  assert.ok(round.length > 300 && round.length < 900);
  for (let d = 0; d < round.length; d += 2) {
    const { x, z } = round.at(d);
    assert.ok(!city.buildings.some((b) => inside([x, z], b.p)));
    assert.ok(!city.water.some((w) => inside([x, z], w)));
  }
  const near0 = round.at(0),
    end = round.at(round.length - 0.01);
  assert.ok(Math.hypot(near0.x - end.x, near0.z - end.z) < 0.1);

  const guard = watchman(city),
    [x, z] = vodina.p[1],
    calls = [];
  const go = (seconds, a = x, b = z, dt = 1 / 30) => {
    for (let t = 0; t < seconds; t += dt)
      guard.tick(dt, a, b, (u, w, long) => calls.push(long));
  };
  go(60);
  assert.equal(calls.length, 0, "gündüz evdedir");
  assert.equal(guard.actor.x, Infinity);
  guard.duty(true, x, z);
  const far = Math.hypot(guard.actor.x - x, guard.actor.z - z);
  assert.ok(far > 30 && far < 60, `${far}`);
  // Uzaktakine selam vermez, düdüğünü aralıklarla çalar.
  go(100, 5000, 5000);
  assert.ok(!guard.greets);
  assert.ok(calls.length >= 3 && calls.length <= 6 && calls.every(Boolean));
  // Zile kısa düdükle karşılık verir.
  calls.length = 0;
  guard.hears(guard.actor.x + 40, guard.actor.z);
  go(1.2, 5000, 5000);
  assert.deepEqual(calls, [false]);
  // Yanına varana dönüp el sallar, sonra yoluna gider.
  const p = [
    guard.actor.x + Math.sin(guard.torch.angle) * 3,
    guard.actor.z + Math.cos(guard.torch.angle) * 3,
  ];
  go(1, ...p);
  assert.ok(guard.greets && guard.actor.clip === "wave");
  const stood = guard.actor.x;
  go(1, ...p);
  assert.equal(guard.actor.x, stood);
  go(6, 5000, 5000);
  assert.ok(!guard.greets && guard.actor.x !== stood);
  guard.duty(false);
  assert.equal(guard.actor.x, Infinity);
});
test("Balıkçı yalnız sakin bekleyen kediye balık atar", async () => {
  const { angler, newDay, wait, enough, haul, grips, ROD } =
    await import("../src/angler.mjs");
  const { perches } = await import("../src/perch.ts");
  const { newCat, stalk } = await import("../src/stalk.mjs");
  const { near, inside } = await import("../src/math.mjs");
  const place = angler(city);
  const { ground } = perches(city, [], [], []);
  // Rıhtımın üstünde oturur, oltası suya uzanır, ağaca yaslanmaz.
  const wet = (p) => city.water.some((w) => inside(p, w));
  assert.ok(!wet([place.x, place.z]));
  assert.ok(wet(place.at(place.float[0], place.float[2])));
  for (const { p } of city.trees)
    assert.ok(Math.hypot(p[0] - place.x, p[1] - place.z) > 1.5);
  for (const r of city.roads)
    r.p
      .slice(1)
      .forEach((q, i) =>
        assert.ok(near([place.x, place.z], r.p[i], q) > r.width / 2),
      );
  // Atış, oltayı tuttuğu duruşta başlar ve biter.
  for (const u of [0, 1]) {
    assert.equal(haul(u).free, 0);
    assert.deepEqual(grips(haul(u).angle), grips(ROD.low));
  }
  const dt = 1 / 60;
  const [x, z] = place.at(-1.15, -3.4);
  const cat = newCat(x, z, Math.PI - place.yaw, ground(x, z));
  const day = newDay();
  const pass = (seconds, input = {}, who = cat) => {
    for (let t = 0; t < seconds; t += dt) {
      stalk(cat, { steer: 0, ...input }, dt, ground);
      wait(day, dt, place, who, ground);
    }
  };
  pass(2, { go: true });
  assert.ok(Math.hypot(cat.x - place.x, cat.z - place.z) < 2, "yanına varır");
  pass(1);
  // Bisikletli ne kadar beklerse beklesin balık almaz.
  const other = newDay();
  for (let t = 0; t < 60; t += dt) wait(other, dt, place, undefined, ground);
  assert.equal(other.stage, "wait");
  // Dolaşan kedi de almaz.
  for (let i = 0; i < 8; i++) {
    pass(1, { go: true });
    pass(1.5, { back: true });
  }
  assert.equal(day.given, 0);
  assert.equal(day.spot, undefined);
  let time = 0;
  while (!day.spot && time < 30) {
    pass(0.5);
    time += 0.5;
  }
  assert.ok(day.spot, "balık atılır");
  assert.ok(time > enough(0) && time < enough(0) + 10);
  assert.ok(Math.hypot(day.spot.x - cat.x, day.spot.z - cat.z) < 0.4);
  assert.ok(Math.abs(day.spot.y - cat.y) < 0.3);
  pass(8);
  assert.equal(day.given, 1);
  assert.ok(enough(1) > enough(0));
  // Kaçan kedinin balığı yerde kalır, kedi dönünce yenir.
  while (day.stage !== "haul") pass(0.2);
  pass(3, { back: true });
  while (day.stage !== "lie") pass(0.2);
  pass(3);
  assert.equal(day.given, 1);
  for (let i = 0; i < 400 && day.stage !== "eat"; i++) {
    const { spot } = day,
      far = Math.hypot(spot.x - cat.x, spot.z - cat.z);
    cat.angle = Math.atan2(spot.x - cat.x, cat.z - spot.z);
    pass(dt, { go: far > 0.3 });
  }
  pass(5);
  assert.equal(day.given, 2);
  // Kovanın ve adamın içinden geçilmez; rıhtım taşı alçak bir basamaktır.
  assert.equal(ground(place.x, place.z), Infinity);
  const [u, w] = place.at(-1.5, 0.2);
  assert.ok(Math.abs(ground(u, w) - place.y) < 0.05);
});
test("Çay içenler sandalyede oturur, bardak dudağa gider ve döner", async () => {
  const { guests, sip, RIM, SEAT } = await import("../src/tea.mjs");
  const all = guests(city);
  assert.deepEqual(all, guests(city));
  assert.ok(all.length > city.terraces.length);
  const chairs = new Set();
  for (const g of all) {
    const { p } = city.terraces[g.table];
    chairs.add(g.table + ":" + g.side);
    assert.ok(Math.abs(Math.hypot(g.x - p[0], g.z - p[1]) - 0.693) < 1e-6);
    // Masaya bakar.
    const ahead =
      Math.sin(g.angle) * (p[0] - g.x) + Math.cos(g.angle) * (p[1] - g.z);
    assert.ok(ahead > 0.69, String(ahead));
  }
  assert.equal(chairs.size, all.length, "bir sandalyeye bir kişi");
  for (const { mouth, file } of JSON.parse(
    readFileSync("public/people/people.json"),
  )) {
    assert.ok(mouth[1] > SEAT + 0.6 && mouth[1] < SEAT + 0.9, file);
    const top = sip(RIM, mouth).glass;
    assert.ok(Math.hypot(...top.map((v, i) => v - mouth[i])) < 0.07, file);
    let old = sip(0, mouth).glass;
    assert.deepEqual(old, sip(0.999, mouth).glass);
    for (let u = 0; u < 1; u += 1 / 600) {
      const { glass } = sip(u, mouth);
      assert.ok(Math.hypot(...glass.map((v, i) => v - old[i])) < 0.012);
      old = glass;
    }
  }
});
test("Köpekler ve güvercinler boş yerde durur", () => {
  assert.ok(city.dogs.length > 60 && city.pigeons.length > 80);
  for (const { p, to } of city.dogs)
    for (const q of to ? [p, to] : [p]) {
      assert.ok(!city.buildings.some((b) => inside(q, b.p)), q.join());
      assert.ok(!city.water.some((w) => inside(q, w)), q.join());
      assert.ok(
        !city.roads.some((r) =>
          r.p.some((e, i) => i && near(q, r.p[i - 1], e) < r.width / 2 + 0.5),
        ),
        "yolda köpek " + q.join(),
      );
      // Yayaların yürüdüğü çizgi açık kalır.
      assert.ok(
        !city.walks.some((w) => near(q, ...w.p) < 0.45),
        "yayanın yolunda " + q.join(),
      );
    }
  for (const { p } of city.pigeons)
    assert.ok(!city.buildings.some((b) => inside(p, b.p)), p.join());
});
test("Sokak köpeği gider gelir, önünde durana çarpmaz", async () => {
  const { nap } = await import("../src/nap.mjs");
  const route = { p: [0, 0], to: [0, 12], angle: 0 };
  const seen = new Set();
  const run = nap(route, 5);
  let far = 0;
  for (let t = 0; t < 900; t += 0.05) {
    const dog = run(0.05, 99, 99);
    seen.add(dog.does);
    far = Math.max(far, dog.z);
    assert.ok(Math.abs(dog.x) < 0.01 && dog.z > -0.01 && dog.z < 12.01);
  }
  assert.ok(far > 11.9, "karşı uca varır");
  for (const does of ["sleep", "walk", "sniff"])
    assert.ok(seen.has(does), does);
  const wait = nap(route, 5);
  for (let t = 0; t < 900; t += 0.05)
    assert.ok(wait(0.05, 0, 6).z < 5.1, "yolu kapalıysa bekler");
});
test("Güvercin havalanır, çatıları aşar ve yerine döner", async () => {
  const { takeOff, wing } = await import("../src/flight.mjs");
  for (const spread of [-2.5, 0, 2.5]) {
    const spot = { x: 0.4, y: 0, z: -0.3 };
    const bird = { ...spot, stage: "ground" };
    takeOff(bird, 0, spread);
    let top = 0,
      t = 0;
    for (; t < 90 && bird.stage !== "ground"; t += 1 / 60) {
      wing(bird, { x: 0, z: 0, roof: 16 }, spot, 1 / 60, true);
      top = Math.max(top, bird.y);
      if (t > 1) assert.ok(bird.stage !== "up" || bird.y > 2);
    }
    assert.ok(top > 16 && t < 60, `tepe ${top} süre ${t}`);
    assert.deepEqual([bird.x, bird.y, bird.z], [0.4, 0, -0.3]);
  }
});
test("Hayvan, bisiklet ve sürücü dosyaları bütündür", async () => {
  const { company } = await import("../src/cabin.mjs");
  const list = JSON.parse(readFileSync("public/animals/animals.json"));
  const bicycle = JSON.parse(readFileSync("public/animals/bicycle.json"));
  const people = JSON.parse(readFileSync("public/people/people.json"));
  const wide = { position: 2, tex: 2, index: 2, table: 2, color: 1 };
  for (const [kind, { clips, bones, layout }] of Object.entries(list)) {
    const size = readFileSync(`public/animals/${kind}.bin`).length;
    for (const [key, [at, n]] of Object.entries(layout))
      assert.ok(at + n * (wide[key.replace(/\d/, "")] ?? 1) <= size, key);
    for (const c of Object.values(clips))
      assert.ok((c.first + c.frames) * bones * 12 <= layout.table[1]);
  }
  for (const piece of ["frame", "front", "rear", "crank", "left", "right"])
    assert.ok(bicycle.pivots[piece] && bicycle.layout[piece + "-index"][1] > 0);
  for (const { file, clips, bones, layout } of people) {
    for (const c of ["walk", "idle", "hold", "wave", "ride", "tea", "chat"])
      assert.ok(clips[c]?.[1] > 0, `${file} ${c}`);
    // Olta tutmayı yalnız balıkçı bilir.
    for (const c of ["fish", "land"])
      assert.equal(c in clips, file === "male_adult_05", `${file} ${c}`);
    for (const o of company.flat())
      if (people[o.style].file === file) assert.ok(clips.sit, file);
    const end = Object.values(clips).map(([from, length]) => from + length);
    assert.equal(Math.max(...end) * bones * 12, layout.table[1], file);
    const raw = readFileSync(`public/people/${file}.bin`);
    assert.equal(raw.length, layout.table[0] + layout.table[1] * 2);
    // Üs bitleri dolu bir yarım sayı sonsuz ya da tanımsızdır.
    for (let i = layout.table[0]; i < raw.length; i += 2)
      assert.ok((raw.readUInt16LE(i) & 0x7c00) !== 0x7c00, file);
  }
});

test("Ses kayıtları eksiksiz, hafif ve künyeli", async () => {
  const { takes } = await import("../src/takes.mjs");
  let total = 0;
  for (const [name, { loop, cuts }] of Object.entries(takes)) {
    const file = readFileSync(`public/sounds/${name}.m4a`);
    total += file.length;
    // mvhd: zaman ölçeği ve süre.
    const at = file.indexOf("mvhd") + 4;
    const seconds = file.readUInt32BE(at + 16) / file.readUInt32BE(at + 12);
    assert.ok(loop ? !cuts : cuts.length, name);
    for (const [from, length] of loop ? [[0.1, loop]] : cuts)
      assert.ok(from + length <= seconds + 0.02, `${name} ${from} ${seconds}`);
  }
  assert.ok(total < 1.5e6, `${total} bayt`);
  const credits = readFileSync("public/sounds/CREDITS.txt", "utf8");
  assert.match(credits, /CC0 1\.0/);
  assert.ok(credits.match(/https:\/\/(freesound|archive)\.org/g).length > 30);
});

test("Bisiklet arabanın kaputuna girmez, geri çıkabilir", () => {
  const car = { x: 0, z: 0, angle: 0 };
  // Karşıdan gelen arabaya doğru sürüş.
  let z = 8;
  while (z > 0 && !blocks(car, [0, z], [0, z - 0.1], 0)) z -= 0.1;
  assert.ok(z > 3.5 && z < 3.8, `durduğu yer: ${z}`);
  assert.ok(!blocks(car, [0, z], [0, z + 0.1], 0));
  // Yanından geçen sürücü durdurulmaz.
  for (let k = 8; k > -8; k -= 0.1)
    assert.ok(!blocks(car, [1.4, k], [1.4, k - 0.1], 0));
  // Araba üstüne gelmiş olsa bile geri çıkış açıktır.
  assert.ok(!blocks(car, [0, 2], [0, 2.1], 0));
});

test("Vodina ticari cepheleri yola bakar, depo koridorları açık kalır", () => {
  const shops = city.buildings.filter((b) => b.retail);
  assert.ok(shops.length > 0);
  for (const b of shops)
    assert.ok(b.shop && !b.protected && b.faces[b.entrance] >= 2);
  const reference = shops.find((b) => b.id === 525083492);
  assert.ok(!reference.depot && reference.entrance === 2);
  assert.equal(reference.reference.name, "Mahalle Bakkalı");
  assert.ok(city.deliveries.length);
  for (const d of city.deliveries)
    assert.ok(shops.some((b) => b.id === d.id && b.depot && !b.reference));
  for (const { a, b } of city.deliveries) {
    assert.ok(!city.cars.some((c) => near(c.p, a, b) < 3.4));
    assert.ok(!city.posts.some((p) => near(p, a, b) < 1.25));
    assert.ok(!city.terraces.some((t) => near(t.p, a, b) < 2.4));
  }
});
test("Duba ve masalar kaldırımdadır, geçişi kapatmaz", () => {
  assert.ok(city.terraces.length && city.posts.length);
  for (const p of [...city.posts, ...city.terraces.map((t) => t.p)]) {
    assert.ok(
      city.sidewalks.some(
        ([r, ...holes]) => inside(p, r) && !holes.some((h) => inside(p, h)),
      ),
      p.join(),
    );
    assert.ok(!city.walks.some((w) => near(p, ...w.p) < 0.27));
  }
  for (const p of city.posts) {
    assert.ok(
      !city.cats.some((c) => c.across && near(p, c.p, c.across) < 0.35),
    );
  }
});

import { business, matchBusiness } from "./businesses.mjs";
test("Gerçek işletme kaynağı, bina alanı ve temsili dükkânlar", () => {
  const used = new Set();
  for (const b of city.buildings)
    for (const o of b.businesses ?? []) {
      assert.ok(!used.has(o.source));
      used.add(o.source);
      assert.ok(b.shop && !b.protected && b.faces[b.entrance] >= 2);
      if (o.p)
        assert.ok(
          inside(o.p, b.p) ||
            b.p.some((a, j) => near(o.p, a, b.p[(j + 1) % b.p.length]) < 0.015),
        );
      else assert.equal(o.source, "way/" + b.id);
    }
  assert.ok(used.size > 0);
  assert.ok(city.buildings.some((b) => b.shop && !b.businesses));
  assert.ok(city.buildings.some((b) => b.businesses?.length > 1));
});
test("Adres belirsizse en yakın binaya bağlanmaz, adsız kayıtta tür korunur", () => {
  const blocks = [0, 1].map((x) => ({
    x: x - 1,
    X: x + 2,
    z: -1,
    Z: 2,
    p: [
      [x, 0],
      [x + 1, 0],
      [x + 1, 1],
      [x, 1],
    ],
  }));
  assert.equal(matchBusiness([1, 0.5], blocks), null);
  assert.equal(matchBusiness([2.3, 0.5], blocks), null);
  assert.equal(matchBusiness([0.8, 0.5], blocks), blocks[0]);
  assert.equal(business({ amenity: "cafe" }).label, "Kafe");
  assert.equal(business({ shop: "bakery", level: "1" }), undefined);
  assert.equal(business({ shop: "vacant" }), undefined);
  assert.equal(
    business({ shop: "books", "name:tr": "İstanbul", name: "Istanbul" }).name,
    "İstanbul",
  );
});

import { applyReferences, wallGap } from "./references.mjs";
test("Vodina referans cepheleri ve kaldırım açıklığı", () => {
  const cafe = city.buildings.find((b) => b.id === 525083481);
  assert.equal(cafe.reference.kind, "cafe");
  assert.equal(cafe.reference.name, cafe.businesses[0].name);
  const market = city.buildings.find((b) => b.id === 525083492);
  assert.equal(market.reference.kind, "grocery");
  assert.equal(market.reference.source, "user-reference");
  assert.ok(!market.businesses);
  assert.ok(city.walls.some((w) => w.after === cafe.id));
  for (const w of city.walks) {
    for (let i = 0; i <= 12; i++) {
      const p = w.p[0].map((n, j) => n + ((w.p[1][j] - n) * i) / 12);
      assert.ok(wallGap(city.walls, p) > 0.48);
    }
  }
  for (const t of city.terraces) assert.ok(wallGap(city.walls, t.p) > 1.75);
});
test("Değişen işletme veya köşe eski cepheyi devralmaz", () => {
  const data = JSON.parse(readFileSync("data/frontages.json"));
  const b = structuredClone(city.buildings.find((b) => b.id === 525083481));
  delete b.reference;
  data.fronts = data.fronts.filter((f) => f.building === b.id);
  const id = b.businesses[0].source;
  b.businesses[0].source = "node/0";
  assert.deepEqual(applyReferences(data, [b], []), []);
  assert.equal(b.reference, undefined);
  b.businesses[0].source = id;
  b.p[b.entrance][0] += 12;
  assert.deepEqual(applyReferences(data, [b], []), []);
  assert.equal(b.reference, undefined);
});

import {
  planFacades,
  finishes,
  bayCount,
  shopPaints,
} from "../src/facades.mjs";
test("Komşu dükkânların cepheleri girdi sırasından bağımsız çeşitlenir", () => {
  const row = Array.from({ length: 3 }, (_, i) => ({
    id: 200 + i,
    style: 2,
    shop: true,
    entrance: 0,
    floors: 3,
    p: [
      [5 * i, 0],
      [5 * i + 5, 0],
      [5 * i + 5, 5],
      [5 * i, 5],
    ],
  }));
  const reversed = structuredClone(row).reverse();
  planFacades(row, config.seed);
  planFacades(reversed, config.seed);
  assert.deepEqual(row, reversed.reverse());
  for (const key of ["label", "canopy", "paint"])
    assert.equal(new Set(row.map((b) => b.facade[key])).size, 3);
  assert.notEqual(row[0].facade.finish, row[1].facade.finish);
});
test("Kayıtlı kaplama ve referans verisi korunur, PBR dosyaları yereldir", () => {
  const sample = ["wood", "stone", "brick", "plaster"].map((material, i) => ({
    id: i,
    p: [
      [0, 0],
      [1, 0],
      [1, 1],
    ],
    material,
  }));
  planFacades(sample, config.seed);
  assert.deepEqual(
    sample.map((b) => b.facade.finish),
    ["timber", "stone", "brick", "lime"],
  );
  for (const [name] of Object.values(finishes)) {
    for (const layer of ["diff", "nor_gl", "arm"]) {
      const file = name + "_" + layer;
      const bytes = readFileSync("data/materials/" + file + "_1k.jpg");
      assert.equal(bytes.readUInt16BE(0), 0xffd8);
      assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
      for (const size of ["1k", "512"]) {
        const webp = readFileSync(`public/materials/${file}_${size}.webp`);
        assert.equal(webp.toString("latin1", 0, 4), "RIFF");
        assert.equal(webp.toString("latin1", 8, 12), "WEBP");
        assert.equal(webp.readUInt32LE(4) + 8, webp.length);
      }
    }
  }
  for (const b of city.buildings) {
    assert.ok(finishes[b.facade.finish]);
    if (b.reference) assert.equal(b.facade.finish, "lime");
    assert.ok(shopPaints[b.facade.paint]);
    assert.ok(bayCount(8, b.facade) > 0);
  }
});

import { availableDepth, cutWall, opening } from "../src/apertures.mjs";
test("Duvar ağı kemer, pencere ve mağaza açıklıklarını gerçekten boş bırakır", () => {
  const holes = [
    opening(0.3, 1.6, 0.24, 2.4, 0.44),
    opening(2, 3.4, 0.67, 2.52),
    opening(4, 7, 0.46, 2.4),
    opening(0.5, 1.7, 4.1, 5.8),
  ];
  const { vertices, indices } = cutWall(0, 8, 0, 6.5, holes);
  const area = (p) =>
    Math.abs(
      p.reduce((sum, [x, y], i) => {
        const [u, v] = p[(i + 1) % p.length];
        return sum + x * v - y * u;
      }, 0),
    ) * 0.5;
  let drawn = 0;
  for (let k = 0; k < indices.length; k += 3) {
    const triangle = indices.slice(k, k + 3).map((i) => vertices[i]);
    drawn += area(triangle);
    const mid = [0, 1].map((axis) =>
      triangle.reduce((sum, p) => sum + p[axis] / 3, 0),
    );
    assert.ok(!holes.some((h) => inside(mid, h)));
  }
  assert.ok(
    Math.abs(8 * 6.5 - holes.reduce((sum, h) => sum + area(h), 0) - drawn) <
      1e-6,
  );
});
test("Vitrin derinliği köşe ve girintili binaların sınırında kısalır", () => {
  const p = [
    [0, 0],
    [6, 0],
    [6, -4],
    [3, -4],
    [3, -0.5],
    [2, -0.5],
    [2, -4],
    [0, -4],
  ];
  assert.equal(availableDepth(p, 0, 3.5, 5, 1.28), 1.28);
  assert.ok(Math.abs(availableDepth(p, 0, 1, 5, 1.28) - 0.39) < 1e-6);
  assert.ok(
    availableDepth(
      [
        [0, 0],
        [6, 0],
        [3, -3],
      ],
      0,
      0.2,
      3,
      1,
    ) < 0.2,
  );
  assert.equal(
    availableDepth(
      [
        [0, 0],
        [0, 0],
      ],
      0,
      0,
      1,
      1,
    ),
    0,
  );
});
test("Giriş ve vitrin profilleri referans dükkânları ve korunan binaları ayırır", () => {
  const arches = city.buildings.filter((b) => b.facade.arch);
  assert.ok(arches.length > 0);
  assert.ok(
    arches.every((b) => b.entrance !== undefined && !b.protected && !b.shop),
  );
  for (const { facade: f } of city.buildings) {
    assert.ok(f.reveal > 0 && f.reveal < 0.3);
    assert.ok(f.interior > f.reveal && f.interior <= 1.28);
  }
});

import { crownProfile, daylight } from "../src/canopy.mjs";
test("Ağaç tacı türe ve kimliğe bağlı, üretim sırasından bağımsız", () => {
  const variants = new Set();
  for (const t of [...city.trees].reverse()) {
    const spec = config.species[t.kind];
    assert.deepEqual(t.crown, crownProfile(t.id, city.seed, spec));
    for (const k of ["density", "fork", "warmth"]) {
      const [min, max] = spec[k];
      assert.ok(t.crown[k] >= min && t.crown[k] <= max);
    }
    variants.add(t.crown.phase);
  }
  assert.ok(variants.size > 50);
});
test("Güneş yönü kuzeyden saat yönünde ölçülür, ufkun altında ışık kabul edilmez", () => {
  const current = daylight(config.daylight);
  assert.deepEqual(city.daylight, current);
  assert.ok(Math.abs(Math.hypot(...current.direction) - 1) < 1e-9);
  const [x, y, z] = daylight({
    ...config.daylight,
    azimuth: 90,
    altitude: 45,
  }).direction;
  assert.ok(Math.abs(x - y) < 1e-8 && Math.abs(z) < 1e-8 && y > 0);
  assert.throws(() => daylight({ ...config.daylight, altitude: -5 }));
});

test("Yayalar yaklaşan bisiklete yol açar, uzaktakiler ve arkadakiler yerinden kıpırdamaz", () => {
  const pass = (offset, speed) => {
    const step = [0, 0],
      person = { x: offset, z: -14 };
    let closest = Infinity;
    for (let z = 0; z > -30; z -= speed / 60) {
      sidestep(step, person, { x: 0, z, speed, heading: 0 }, 1 / 60);
      closest = Math.min(
        closest,
        Math.hypot(person.x + step[0], person.z + step[1] - z),
      );
    }
    return [closest, step];
  };
  for (const speed of [2, 4, 8])
    for (const offset of [0, 0.3, -0.6]) {
      const [closest] = pass(offset, speed);
      assert.ok(closest > 0.85, `${speed} m/s, ${offset} m: ${closest}`);
    }
  const [, untouched] = pass(3, 5);
  assert.deepEqual(untouched, [0, 0]);
  // Duran bisiklet kimseyi itmez.
  const still = [0, 0];
  sidestep(still, { x: 0, z: -1 }, { x: 0, z: 0, speed: 0, heading: 0 }, 1);
  assert.deepEqual(still, [0, 0]);
});

import { readFileSync as readPeople } from "node:fs";
test("Yaya dosyaları katalogla uyuşur, kemik ve köşe numaraları sınırda kalır", () => {
  const people = JSON.parse(readPeople("public/people/people.json"));
  assert.ok(people.length >= 8);
  for (const { file, bones, clips, stride, layout } of people) {
    const raw = readPeople(`public/people/${file}.bin`);
    const data = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
    const points = layout.position[1] / 4;
    for (const key of ["near", "far"]) {
      const index = new Uint16Array(data, ...layout[key]);
      assert.equal(index.length % 3, 0);
      assert.ok(index.every((i) => i < points));
    }
    assert.ok(new Uint8Array(data, ...layout.joint).every((b) => b < bones));
    const frames = Object.values(clips).reduce((n, [, l]) => n + l, 0);
    assert.equal(layout.table[1], frames * bones * 12);
    assert.ok(stride > 1 && stride < 1.7);
    for (const end of [".webp", "_s.webp"])
      assert.ok(readPeople(`public/people/${file}${end}`).length > 1000);
  }
});

import { relief, sunlit } from "../src/relief.mjs";
test("Işık haritası bina yüksekliklerini taşır, bina gölgesi güneşin tersine düşer", () => {
  const at = (m, x, z) => Math.floor(x - m.x0) + Math.floor(z - m.z0) * m.w;
  const flat = {
    box: [0, 0, 60, 60],
    terrain: { x0: 0, z0: 0, nx: 2, nz: 2, step: 60, heights: [5, 5, 5, 5] },
    buildings: [
      {
        base: 5,
        floors: 4,
        p: [
          [20, 20],
          [40, 20],
          [40, 40],
          [20, 40],
        ],
      },
    ],
  };
  const m = relief(flat);
  assert.equal(m.top[at(m, 30, 30)], 18);
  assert.equal(m.floor[at(m, 30, 30)], 5);
  assert.equal(m.owner[at(m, 30, 30)], 0);
  assert.equal(m.top[at(m, 10, 10)], 5);
  assert.equal(m.owner[at(m, 10, 10)], -1);
  // Güneş batıdan (-x) 45 derece yükseklikte: 13 m'lik gölge doğuya uzanır.
  const west = [-Math.SQRT1_2, Math.SQRT1_2, 0];
  assert.equal(sunlit(m, 45, 30, west), false);
  assert.equal(sunlit(m, 56, 30, west), true);
  assert.equal(sunlit(m, 15, 30, west), true);

  const real = relief(city);
  assert.equal(real.top.length, real.w * real.h);
  assert.ok(real.top.every((v, i) => Number.isFinite(v) && v >= real.floor[i]));
  const seen = new Set(real.owner);
  assert.ok(seen.size > city.buildings.length * 0.95);
});

test("Çalılar ve ot kümeleri yol, bina ve kaldırım dışında kalır", () => {
  const patches = city.trees.flatMap((t) => t.bed.patches);
  assert.ok(patches.some((p) => p.bush) && patches.some((p) => !p.bush));
  for (const { p, size } of patches) {
    assert.ok(
      !city.sidewalks.some(
        ([outer, ...holes]) =>
          inside(p, outer) && !holes.some((h) => inside(p, h)),
      ),
    );
    assert.ok(!city.buildings.some((b) => inside(p, b.p)));
    assert.ok(
      !city.roads.some((r) =>
        r.p.some((a, i) => i && near(p, a, r.p[i - 1]) < r.width / 2 + size),
      ),
    );
  }
});
import { axis } from "../src/math.mjs";
test("Dokunmatik yön ölü bölgede sıfır, uçlarda tam ve simetrik", () => {
  assert.equal(axis(0, 50), 0);
  assert.equal(axis(3, 50), 0);
  assert.equal(axis(50, 50), 1);
  assert.equal(axis(-400, 50), -1);
  assert.equal(axis(20, 50), -axis(-20, 50));
  assert.ok(axis(15, 50) > 0 && axis(15, 50) < axis(30, 50));
});
test("T5 hattı iki yönde Balat ve Fener'de durur, bisiklete çarpmaz", () => {
  const { tracks, platforms } = city.tram;
  assert.equal(tracks.length, 2);
  assert.deepEqual(platforms.map((p) => p.name + p.track).sort(), [
    "Balat0",
    "Balat1",
    "Fener0",
    "Fener1",
  ]);
  const gap = (p, t) => Math.min(...t.slice(1).map((b, i) => near(p, t[i], b)));
  for (const { from, to, track } of platforms)
    for (const f of [0, 0.5, 1]) {
      const d = gap(
        from.map((v, i) => v + (to[i] - v) * f),
        tracks[track],
      );
      assert.ok(d > 1.36 && d < 2, `peron boşluğu ${d}`);
    }
  for (const t of city.trees)
    assert.ok(
      tracks.every((line) => gap(t.p, line) > 1.5),
      String(t.id),
    );
  const line = tramway(city.tram);
  const served = line.vehicles.map(() => new Set());
  line.reset(0, 0);
  for (let i = 0; i < 6000; i++) {
    line.tick(0.05, 0, 0);
    line.vehicles.forEach((v, k) => {
      const at = v.stops.findIndex((d) => Math.abs(d - v.d) < 0.1);
      if (v.on && v.speed === 0 && at >= 0) served[k].add(at);
    });
  }
  assert.deepEqual(
    served.map((s) => s.size),
    [2, 2],
  );
  // A cyclist standing between the rails stops the tram.
  line.reset(0, 0);
  const v = line.vehicles[1],
    p = v.path.sample(v.d + 45);
  for (let i = 0; i < 800; i++) {
    line.tick(0.05, p.x, p.z);
    assert.ok(!line.hit([p.x, p.z]));
  }
  assert.ok(v.speed < 0.1);
});
test("Haliç iki kıyı arasında kalır; tekneler ve vapur suda", () => {
  const wet = (p) => city.water.some((w) => inside(p, w));
  assert.ok(city.boats.length >= 6);
  for (const b of city.boats) assert.ok(wet(b.p));
  for (const b of city.buildings)
    assert.ok(!b.p.every(wet), `suda bina ${b.id}`);
  assert.deepEqual(
    city.piers.map((p) => p.name),
    ["BALAT", "FENER"],
  );
  for (let i = 1; i < city.ferry.length; i++)
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      const p = city.ferry[i].map(
        (v, k) => city.ferry[i - 1][k] + (v - city.ferry[i - 1][k]) * f,
      );
      assert.ok(wet(p), "vapur karada " + p);
    }
});

test("courier recipes follow mapped streets and reject invalid stops", () => {
  assert.deepEqual(city.jobs, planJobs(city, config.courier));
  assert.ok(city.jobs.length >= 3);
  const recipe = config.courier[1];
  for (const nodes of [
    [1, 1],
    [0, 2, 1],
    [0, 999],
  ]) {
    assert.throws(() => planJobs(city, [{ ...recipe, nodes }]));
  }
  const [back] = planJobs(city, [
    { ...recipe, nodes: [...recipe.nodes].reverse() },
  ]);
  assert.deepEqual(back.path, [...city.jobs[1].path].reverse());
});

test("courier stops are ordered and only the last awards points, once", () => {
  let total = 0;
  const state = { score: 0, job: null, index: 0, elapsed: Infinity };
  for (const job of city.jobs) {
    assert.ok(job.meters > 0 && job.points > 0);
    Object.assign(state, { job, index: 0 });
    assert.equal(arrive(state, ...job.path[0]), false);
    if (job.stops.length > 1)
      assert.equal(arrive(state, ...job.path.at(-1)), false);
    for (const i of job.stops) {
      assert.equal(state.score, total);
      assert.equal(arrive(state, ...job.path[i]), true);
      assert.equal(arrive(state, ...job.path[i]), false);
    }
    total += job.points;
    assert.equal(state.score, total);
    assert.equal(state.job, null);
  }
});

test("courier recipients wait on sidewalks and timed rewards include the deadline", () => {
  for (const job of city.jobs) {
    assert.equal(job.recipients.length, job.stops.length);
    assert.match(job.parcel, /^#[0-9a-f]{6}$/i);
    assert.ok(job.seconds > 0 && job.bonus > 0);
    for (const { p } of job.recipients) {
      assert.ok(
        city.sidewalks.some(
          ([outer, ...holes]) =>
            inside(p, outer) && !holes.some((h) => inside(p, h)),
        ),
      );
      assert.ok(!city.buildings.some((b) => inside(p, b.p)));
    }
    for (const delta of [-1, 0, 0.01]) {
      const state = { job, index: 0, score: 0, elapsed: job.seconds + delta };
      for (const i of job.stops) arrive(state, ...job.path[i]);
      assert.equal(state.score, job.points + (delta <= 0 ? job.bonus : 0));
      assert.equal(arrive(state, ...job.path.at(-1)), false);
    }
  }
});

test("Otomatik kalite yavaş ekran kartında düşer, yer açılınca döner, boşuna düşmez", () => {
  // A screen of `hz` shows a picture at its next beat; cost(scale) is in ms.
  const play = (auto, seconds, cost, hz = 60) => {
    const beat = 1000 / hz,
      seen = [];
    let shown = 0,
      ready = 0;
    for (let t = 0; t < seconds * 1000;) {
      ready = Math.max(ready + cost(auto.scale), t);
      const at = Math.max(shown + 1, Math.ceil(ready / beat - 1e-6));
      const ms = (at - shown) * beat;
      shown = at;
      t += ms;
      if (auto.tick(ms)) seen.push(auto.scale);
    }
    return seen;
  };
  const chip =
    (full, fixed = 2) =>
    (s) =>
      fixed + (full - fixed) * s * s;
  const fast = pace();
  assert.deepEqual(play(fast, 120, chip(9)), []);
  assert.deepEqual(play(pace(), 60, chip(9), 120), []);

  // Too slow for the full picture, fine with a coarser one.
  const slow = pace();
  assert.ok(play(slow, 6, chip(24)).every((s) => s < 0.95 && s >= LEAST));
  assert.ok(chip(24)(slow.scale) < 17, String(slow.scale));
  // It keeps trying a sharper one, but ever more rarely.
  play(slow, 120, chip(24));
  assert.ok(play(slow, 120, chip(24)).length < 14);
  // The load is gone: the full picture returns.
  play(slow, 240, chip(9));
  assert.equal(slow.scale, 1);

  // A battery saver at 30, or a busy processor: pixels are not the reason.
  for (const [cost, hz] of [
    [chip(6), 30],
    [() => 26, 60],
  ]) {
    const held = pace();
    play(held, 12, cost, hz);
    assert.equal(held.scale, 1);
    assert.ok(play(held, 120, cost, hz).length <= 4);
    assert.equal(held.scale, 1);
  }
  // Plugged in again, it still notices a chip that is too slow.
  const back = pace();
  play(back, 15, chip(24), 30);
  play(back, 60, chip(24), 60);
  assert.ok(back.scale < 0.95);

  // Single long pictures and a tab that was away change nothing.
  const calm = pace();
  for (let i = 0; i < 6000; i++)
    assert.equal(calm.tick(i % 40 ? 16.7 : i % 400 ? 90 : 4000), false);
});
