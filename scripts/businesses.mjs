import { near, inside } from "../src/math.mjs";
const amenities = {
  cafe: "Kafe",
  restaurant: "Restoran",
  fast_food: "Hızlı yemek",
  pharmacy: "Eczane",
  bar: "Bar",
  pub: "Pub",
  ice_cream: "Dondurmacı",
};
const types = {
  convenience: "Bakkal",
  clothes: "Giyim",
  hairdresser: "Kuaför",
  supermarket: "Market",
  mobile_phone: "Telefon",
  bakery: "Fırın",
  craft: "El sanatları",
  furniture: "Mobilya",
  car_repair: "Oto tamir",
  gift: "Hediyelik eşya",
  electronics: "Elektronik",
  travel_agency: "Seyahat acentesi",
  tailor: "Terzi",
  perfumery: "Parfümeri",
  confectionery: "Şekerleme",
  greengrocer: "Manav",
  houseware: "Ev eşyası",
  dry_cleaning: "Kuru temizleme",
  kiosk: "Büfe",
  shoes: "Ayakkabı",
  household_items_shop: "Ev eşyası",
  glaziery: "Camcı",
  dormitory: "Yurt",
  plumbing: "Tesisat",
  butcher: "Kasap",
  pastry: "Pastane",
  mall: "Alışveriş merkezi",
  optician: "Optik",
  cosmetics: "Kozmetik",
  department_store: "Mağaza",
  cheese: "Peynirci",
  yes: "Dükkân",
  appliance: "Beyaz eşya",
  gas: "Tüpçü",
  bag: "Çanta",
  books: "Kitapçı",
  hardware: "Hırdavat",
  herbalist: "Aktar",
  chemist: "Kişisel bakım",
  interior_decoration: "Dekorasyon",
  bathroom_furnishing: "Banyo",
  key_cutter: "Anahtarcı",
  stationery: "Kırtasiye",
  spices: "Baharat",
  jewelry: "Kuyumcu",
  computer: "Bilgisayar",
  deli: "Şarküteri",
  music: "Müzik",
  carpenter: "Marangoz",
  dressmaker: "Terzi",
  electrician: "Elektrikçi",
  jeweller: "Kuyumcu",
  hvac: "İklimlendirme",
  blacksmith: "Demirci",
  pottery: "Seramik",
};
export function business(t) {
  if (
    ["no", "vacant", "closed", "disused"].includes(t.shop) ||
    t.disused === "yes" ||
    t.abandoned === "yes" ||
    t.access === "private" ||
    (t.level && !t.level.split(";").includes("0"))
  )
    return;
  const key = Object.hasOwn(amenities, t.amenity)
    ? "amenity"
    : t.shop
      ? "shop"
      : t.craft && t.craft !== "no"
        ? "craft"
        : null;
  if (!key) return;
  const kind = t[key],
    label =
      key === "amenity"
        ? amenities[kind]
        : Object.hasOwn(types, kind)
          ? types[kind]
          : key === "craft"
            ? "Atölye"
            : "Dükkân";
  const name = (t["name:tr"] || t.name || "").trim();
  const style = ["bakery", "pastry", "confectionery"].includes(kind)
    ? 0
    : ["books", "stationery"].includes(kind)
      ? 1
      : ["cafe", "restaurant", "pub", "fast_food", "bar", "ice_cream"].includes(
            kind,
          )
        ? 2
        : 3;
  return {
    key,
    kind,
    label,
    name,
    style,
    street: t["addr:street"],
    number: t["addr:housenumber"],
  };
}
const norm = (s) => s.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
const length = (b, i) =>
  Math.hypot(...b.p[i].map((x, k) => x - b.p[(i + 1) % b.p.length][k]));
export function matchBusiness(p, blocks) {
  const [x, z] = p;
  const candidates = blocks.filter(
    (o) =>
      x >= o.x &&
      x <= o.X &&
      z >= o.z &&
      z <= o.Z &&
      (inside(p, o.p) ||
        o.p.some((q, j) => near(p, q, o.p[(j + 1) % o.p.length]) < 0.015)),
  );
  return candidates.length === 1 ? candidates[0] : null;
}
export function businesses(osm, tags, nodes, buildings, blocks, roads) {
  const byId = new Map(buildings.map((b) => [b.id, b]));
  const footprints = blocks.map((o, i) => ({ ...o, b: buildings[i] }));
  const addresses = new Map(),
    stats = { read: 0, unmatched: 0, unsuitable: 0, duplicates: 0 };
  function assign(b, entry) {
    if (!b) {
      stats.unmatched++;
      return;
    }
    const address = addresses.get(b.id) || {};
    if (
      b.protected ||
      ["addr:street", "addr:housenumber"].some((k, i) => {
        const v = i ? entry.number : entry.street;
        return v && address[k] && norm(v) !== norm(address[k]);
      })
    ) {
      stats.unsuitable++;
      return;
    }
    const list = (b.businesses ??= []);
    if (
      entry.name &&
      list.some((shop) => norm(shop.name) === norm(entry.name))
    ) {
      stats.duplicates++;
      return;
    }
    list.push(entry);
  }
  for (const w of osm.way) {
    const t = tags(w),
      b = byId.get(+w.id);
    if (b) addresses.set(b.id, t);
    const record = business(t);
    if (!record) continue;
    stats.read++;
    assign(b, { ...record, source: "way/" + w.id });
  }
  for (const n of osm.node) {
    const record = business(tags(n));
    if (!record) continue;
    stats.read++;
    const p = nodes.get(n.id);
    assign(matchBusiness(p, footprints)?.b, {
      ...record,
      p,
      source: "node/" + n.id,
    });
  }
  for (const b of buildings) {
    if (!b.businesses) continue;
    const candidates = b.faces.flatMap((f, i) =>
      f >= 2 && length(b, i) > 3.3 ? [i] : [],
    );
    if (!candidates.length) {
      stats.unsuitable += b.businesses.length;
      delete b.businesses;
      continue;
    }
    // Prefer a street-facing wall aligned with the tagged address, then the planned entrance.
    const streets = b.businesses
      .map((o) => o.street)
      .filter(Boolean)
      .map(norm);
    const matches = roads.filter(
      (r) => r.name && streets.includes(norm(r.name)),
    );
    function score(i) {
      const [x, z] = b.p[i],
        [u, v] = b.p[(i + 1) % b.p.length],
        l = length(b, i);
      const mid = [(x + u) / 2, (z + v) / 2],
        out = [mid[0] - (v - z) / l, mid[1] + (u - x) / l];
      let value = i === b.entrance ? 15 : Math.min(l, 12);
      for (const road of matches)
        road.p.slice(1).forEach((q, j) => {
          const d = near(mid, q, road.p[j]);
          if (d < 13 && near(out, q, road.p[j]) < d - 0.72)
            value = Math.max(value, 40 - d);
        });
      return value;
    }
    b.entrance = candidates.sort((a, c) => score(c) - score(a))[0];
    const a = b.p[b.entrance],
      end = b.p[(b.entrance + 1) % b.p.length];
    const position = (o) =>
      o.p
        ? (o.p[0] - a[0]) * (end[0] - a[0]) + (o.p[1] - a[1]) * (end[1] - a[1])
        : 0;
    b.businesses.sort((u, v) => position(u) - position(v));
    if (b.businesses[0].street && matches.length)
      b.street = b.businesses[0].street;
    b.depot = false;
    b.style = b.businesses[0].style;
    b.shop = true;
  }
  const entries = buildings.flatMap((b) => b.businesses ?? []);
  return {
    ...stats,
    matched: entries.length,
    named: entries.filter((e) => e.name).length,
    buildings: buildings.filter((b) => b.businesses).length,
  };
}
