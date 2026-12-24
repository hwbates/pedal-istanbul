# How we built a ride through Balat

[Play](https://pedal-istanbul-4529b9.up.flect.run/) · [Türkçe](PROJECT.tr.md) · [Sources](SOURCES.md) · [Contribute](../CONTRIBUTING.md)

## A row of houses on Kiremit Caddesi

[Start by Balat’s colourful houses](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3). Look at the steps of the pink house on the right, then ride uphill. As the pavement rises, each doorway meets the street at a different height. Three sources of information shape that detail.

1. **Map geometry.** The [Kiremit Caddesi road line](https://www.openstreetmap.org/way/95039314) tells us where the street runs. Several adjoining homes can share one building outline in OpenStreetMap.
2. **Visual observations.** We used photographs to estimate the order and relative widths of the houses, their colours and projecting windows. The [house definitions](../data/houses.json) give each row two endpoints and each house its own appearance. Paint colours reflect the date of the reference.
3. **Generated geometry.** The [layout code](../scripts/houses.mjs) divides the frontage using those proportions and samples terrain height at both ends of each house. The [house model](../src/houses.ts) uses those heights to place thresholds and steps. The step count is approximate.

[Jump down to the Golden Horn](https://pedal-istanbul-4529b9.up.flect.run/?lat=41.0307848&lon=28.9525746&heading=39) to see the same approach at Fener ferry pier. We matched the [mapped pier](https://www.openstreetmap.org/way/240079127) with [waterfront settings](../data/shore.json) and modelled the [landing building and railings](../src/shore.ts).

## Why build a generator?

[Ride a bike through New York](https://bikenyc.netlify.app/) inspired the freedom to choose a side street. Balat added its own problems. A kitchen window can become a basement window as the street climbs. A single mapped outline can contain several colourful houses. A perfectly flat road feels wrong on a bicycle here.

We used AI-assisted development to write and revise the tools. We compared rides in the browser and adjusted the rules. The generator uses cached files, code and a seed. It can produce a hundred additional trees without a hundred prompts. A contributor can change a rule, rerun the same street and see what changed.

## From data to a frame

| Stage | What we built | Where to start |
| --- | --- | --- |
| Street plan | Parse compressed OSM XML, convert coordinates to metres east and south, derive roads and sidewalk boundaries with Clipper | [City compiler](../scripts/city.mjs), [streets](../scripts/streets.mjs) |
| Hills | Smooth Copernicus surface heights and drape paving over the terrain triangles. The bike samples the grade ahead and behind | [Elevation](../scripts/elevation.mjs), [terrain and motion](../src/terrain.mjs) |
| Buildings | Use known floors where available. Estimate missing heights from neighbourhood totals and footprint area. Cut openings, recess windows and fit shops | [Floors](../scripts/floors.mjs), [façades](../src/facades.mjs), [openings](../src/apertures.mjs) |
| Distinctive places | Split selected rows into individual houses, add bay windows, coloured doors and steps, and model landmarks such as Halil Ağa Fountain and the street façade of Tahta Minare Hamamı | [House rows](../data/houses.json), [houses](../src/houses.ts), [landmarks](../src/landmarks.ts), [Vodina](../src/vodina.ts) |
| Life and transport | Plan walkers, traffic and cat crossings. Connect the shoreline, piers, ferry and the T5 tram through Balat and Fener | [Life](../scripts/life.mjs), [shore](../scripts/shore.mjs), [tram movement](../src/trams.mjs) |
| Street surfaces | Use physical materials, local height for rising damp, seams for weeds, and drain positions for runoff. Animate foliage in the wind | [Wall wear](../src/patina.ts), [paving](../src/weathering.ts), [vegetation](../src/understory.ts) |
| Browser | Three.js renders nearby detail in cells. The handlebar has a separate camera-space scene. Touch-first devices start with lighter rendering and smaller textures | [World](../src/world.ts), [bicycle](../src/bicycle.ts), [touch](../src/touch.ts), [quality](../src/quality.ts) |

## Reproduce an experiment

From the repository root, after `npm ci`, run the following in a POSIX shell. This leaves the playable map alone.

```sh
CITY_OUTPUT=/tmp/pedal-100.json npm run city -- --trees=100
node -e "const c=require('/tmp/pedal-100.json'); console.log(c.trees.filter(t=>t.source==='generated').length)"
```

The expected count is 100 generated trees. Mapped trees and reference placements are separate. For a visible change, run `npm run city -- --trees=100`, reload the same starting link locally and restore defaults with `npm run city`. `npm test` includes a byte-for-byte repeatability check.

Normal generation reads local caches. `npm run city -- --osm` refreshes map data, `--dem` refreshes elevation and `--refresh` replaces both. These operations access the network and change the baseline. Keep them separate from a visual fix. `npm run textures` needs `cwebp` only when re-encoding source textures.

## Limits worth knowing

The elevation grid interpolates a roughly 30 m surface model that can include rooftops and tree crowns. An 8 m game grid does not measure an individual doorstep. Neighbourhood figures describe a distribution, not the floor count of each house. Tram timing, boat positions, shop interiors and the far-bank skyline are artistic estimates. The waterfront logic depends on this part of the Golden Horn. Moving to another district also means revisiting shoreline geometry, elevation coverage, landmarks and starting routes.

[Report a place that needs work](https://github.com/hwbates/pedal-istanbul/issues/new/choose) · [Return to the README](../README.md)
