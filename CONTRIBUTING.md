# Contributing to Pedal İstanbul

[Türkçe](CONTRIBUTING.tr.md) · [Play](https://pedal-istanbul-4529b9.up.flect.run/) · [Browse issues](https://github.com/hwbates/pedal-istanbul/issues) · [Open an issue](https://github.com/hwbates/pedal-istanbul/issues/new/choose)

English and Turkish are both welcome. One well-described corner is enough for a first contribution. You can help without installing anything.

## Pick something you know

| You can help as a… | A useful first contribution |
| --- | --- |
| Resident or visitor | Describe one misplaced fountain, missing staircase or distinctive doorway. Give the side of the street, direction of travel, date and a nearby landmark. |
| Player or tester | Ride [Kiremit both ways](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=0). Tell us where you get stuck. On mobile, try steering while pedalling and opening the map. Include device, browser and quality mode. |
| Photographer or historian | Share a link to a source you may share. Include author, date, licence, viewing direction and which detail it confirms. You can also complete a missing [source credit](docs/SOURCES.md). |
| Mapper | Compare the game with an OSM node or way. Include its link and distinguish a missing map feature from an incorrect rendering. Keep game-specific adjustments in this project. |
| Artist or architect | Sketch a doorway or describe materials, approximate dimensions and where they vary. A reusable rule for several buildings is especially useful. |
| Translator or writer | Try the setup instructions from scratch. Fix one confusing step in both languages or note which translation needs help. |
| Developer | Add a regression test for a reported location, improve a generator or profile the same ride in light and full modes. |

## Report a place

Search existing issues first. Use the [location form](https://github.com/hwbates/pedal-istanbul/issues/new?template=place.md) or [playtest form](https://github.com/hwbates/pedal-istanbul/issues/new?template=playtest.md). If you found the game on Reddit or X, a reply with the same details also helps.

**Example report** — “I started at [the colourful houses on Kiremit Caddesi](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3) and rode 10 m uphill. On the projecting window to my right I saw ___. I expected ___ based on my visit in ___.”

The address bar describes the start. Add turns and the distance on the bike display to locate a later problem. H hides the interface for a second, clean screenshot. Avoid identifiable bystanders, plates, personal details and private interiors. A written description is enough. Use original or appropriately licensed material. Do not upload third-party street-view screenshots or game assets.

## Submit a patch

1. Fork [the repository](https://github.com/hwbates/pedal-istanbul/fork) and clone your fork. Use Node.js 22.12+ and a WebGL 2 browser.
2. Start a focused branch. Replace `YOUR_USERNAME` with your GitHub name.

```sh
git clone https://github.com/YOUR_USERNAME/pedal-istanbul.git
cd pedal-istanbul
git switch -c fix/kiremit-bay
npm ci
npm run dev
```

3. Reproduce the issue locally. Keep the query string from the demo and replace its origin with the URL Vite prints.
4. Find the Kiremit Caddesi row in [houses.json](data/houses.json). Check the house ID and its position in the row. To adjust a projecting window, compare `look.bay` with its use in the [house model](src/houses.ts). See the [façade generator](src/facades.mjs) for general rules.
5. For data or generator changes, run `npm run city` and reload. Never edit `public/balat.json` by hand. Keep the regenerated map with a deliberate input change. Avoid unrelated cache refreshes. For code or data, run `npm test` and `npm run build`. For docs, check links and examples.
6. Inspect `git status --short` and stage only the intended files. Commit, push your branch and open a pull request against the default branch. Include the reason, source, test results, and matching before/after views for visual changes. Leave out `dist/`, `node_modules/` and credentials.

For a new district or large data import, open a short proposal first so others can help scope it. By submitting original code or docs you agree to share them under the [MIT License](LICENSE-MIT). Identify the source and terms of any data or assets separately in [SOURCES.md](docs/SOURCES.md).
