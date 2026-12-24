import { XMLBuilder, XMLParser } from "fast-xml-parser";

// Keep the geometry, attribution and tags the city compiler actually consumes.
// In particular, do not commit edit histories, contacts or free-form notes.
const tags = new Set([
  "abandoned",
  "access",
  "addr:housenumber",
  "addr:street",
  "amenity",
  "area",
  "building",
  "building:colour",
  "building:levels",
  "building:material",
  "craft",
  "disused",
  "height",
  "heritage",
  "highway",
  "historic",
  "junction",
  "landuse",
  "leisure",
  "level",
  "motor_vehicle",
  "motorcar",
  "name",
  "name:tr",
  "natural",
  "oneway",
  "railway",
  "religion",
  "shop",
  "species:tr",
  "surface",
  "vehicle",
  "width",
]);

export function publicExtract(xml) {
  const options = { ignoreAttributes: false, trimValues: false };
  const { osm } = new XMLParser({
    ...options,
    isArray: (key) =>
      ["node", "way", "relation", "tag", "nd", "member"].includes(key),
  }).parse(xml);
  const pick = (item, keys) =>
    Object.fromEntries(
      keys.filter((k) => Object.hasOwn(item, k)).map((k) => [k, item[k]]),
    );
  const result = pick(osm, [
    "@_version",
    "@_copyright",
    "@_attribution",
    "@_license",
    "bounds",
  ]);
  for (const kind of ["node", "way", "relation"]) {
    result[kind] = (osm[kind] ?? []).map((item) => {
      const feature = pick(item, ["@_id", "@_lat", "@_lon", "nd", "member"]);
      if (item.tag)
        feature.tag = item.tag
          // Omit unusually long digit strings in house numbers.
          .filter(
            (t) =>
              tags.has(t["@_k"]) &&
              !(t["@_k"] === "addr:housenumber" && /\d{9,}/.test(t["@_v"])),
          )
          .map((t) => pick(t, ["@_k", "@_v"]));
      return feature;
    });
  }
  return new XMLBuilder({ ...options, suppressEmptyNode: true }).build({
    osm: result,
  });
}
