# Pedal İstanbul · Balat

[![Riding down Kiremit Caddesi between the colourful houses of Balat](docs/media/kiremit-inisi.gif)](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3)

**[Ride in your browser](https://pedal-istanbul-4529b9.up.flect.run/)** · [Türkçe](README.tr.md) · [How we built it](docs/PROJECT.md) · [Contribute](CONTRIBUTING.md)

Start on Vodina Caddesi, ring the bell as a cat crosses, then take the climb towards the colourful houses of Balat. Or head down to the Golden Horn and ride beside the T5 tram. This is a free-roaming cycling prototype for desktop and touch browsers. No account or install required. The in-game interface is in Turkish.

## Pick a starting point

| Ride | What to look for |
| --- | --- |
| [Vodina Caddesi](https://pedal-istanbul-4529b9.up.flect.run/?road=95033317&segment=4) | Stone paving, shop windows and tree shadows |
| [Colourful houses of Balat](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3) | Look right on Kiremit Caddesi for projecting windows and doorsteps at different heights |
| [Fener ferry pier](https://pedal-istanbul-4529b9.up.flect.run/?lat=41.0307848&lon=28.9525746&heading=39) | The landing and the skyline across the Golden Horn |
| [Kiremit uphill](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=0) · [downhill](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=1&reverse) | Try the same stretch in both directions and feel the grade |
| [Mürselpaşa Caddesi](https://pedal-istanbul-4529b9.up.flect.run/?road=329582423&segment=3) | Follow the waterfront towards Fener |

**Keyboard** — W/↑ pedals, A/D or ←/→ steer, S/↓ brakes then reverses. Space rings the bell. M toggles the map and pauses the ride. R restarts at your chosen location. H hides or restores the interface.

**Touch** — Slide the left pad to steer. Use the right controls to pedal, brake or ring the bell. Tap the map to expand or close it. Try [light mode](https://pedal-istanbul-4529b9.up.flect.run/?lite) on slower devices. Touch-first devices start there by default. [Full detail](https://pedal-istanbul-4529b9.up.flect.run/?full) is available too.

## What is real?

OpenStreetMap supplies street and building geometry. Copernicus elevation data shapes the hills. A repeatable generator fills gaps with façades, trees and street life. Some buildings have individual designs. Store names, entrances, slopes and traffic can differ from the street today. This is a game, unsuitable for navigation.

The project grew out of a question inspired by [Bike NYC](https://bikenyc.netlify.app/). How much of a neighbourhood can we build with reusable rules, and where does local knowledge make a difference? [See how we built the row houses on Kiremit Caddesi](docs/PROJECT.md).

## Run locally

Use Node.js 22.12+ with npm and a WebGL 2 browser. For a fresh checkout run

```sh
git clone https://github.com/hwbates/pedal-istanbul.git
cd pedal-istanbul
npm ci
npm run dev
```

Open the URL Vite prints. The repository includes the prepared map and textures. No AI service, API key or fresh map download is needed for normal generation.

| Command | Result |
| --- | --- |
| `npm run city` | Rebuilds `public/balat.json` from local inputs |
| `npm test` | Tests generation, placement, geometry and motion with temporary output |
| `npm run build` | Regenerates the map, checks TypeScript and builds `dist/` |
| `npx vite preview` | Serves the production build locally |

Keep edits in `data/`, `scripts/` and `src/`. The next build replaces `public/balat.json`. See the [source guide](docs/PROJECT.md) for refresh options and the [technical notes in Turkish](docs/TECHNICAL.tr.md) for implementation details.

## Help improve one street

Know a doorway, fountain or turn that feels wrong? [Open an issue](https://github.com/hwbates/pedal-istanbul/issues/new/choose) with the starting link, a landmark and what you saw. A phone test, translation or sketch can be as useful as a patch. [Choose a first task and see how to submit it](CONTRIBUTING.md).

## Credits and licensing

Original code and documentation use the [MIT License](LICENSE). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Elevation, municipal statistics, textures and dependencies retain their respective terms. See [sources and attribution](docs/SOURCES.md) and [game credits](public/CREDITS.txt).
