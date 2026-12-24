import test from "node:test";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { publicExtract } from "./osm-cache.mjs";

test("OSM cache omits contributor and contact details while keeping attribution", () => {
  const xml = publicExtract(`<osm version="0.6" attribution="OpenStreetMap">
  <node id="1" lat="41" lon="28" uid="123" user="editor" changeset="456">
    <tag k="name" v="A &amp; B"/><tag k="contact:phone" v="private"/>
    <tag k="addr:housenumber" v="00000000000"/><tag k="email" v="private"/><tag k="note" v="private"/>
  </node><way id="2"><nd ref="1"/></way></osm>`);
  assert.match(xml, /attribution="OpenStreetMap"/);
  assert.match(xml, /A &amp; B/);
  assert.match(xml, /nd ref="1"/);
  assert.doesNotMatch(xml, /uid=|user=|changeset=|private|00000000000/);
});

test("Checked-in OSM cache is already filtered", () => {
  const xml = gunzipSync(readFileSync("data/balat.osm.gz")).toString();
  assert.ok(publicExtract(xml) === xml);
});
