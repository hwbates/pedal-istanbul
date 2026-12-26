# Pedal İstanbul · Balat

[![Riding down Kiremit Caddesi between the colourful houses of Balat](docs/media/kiremit-inisi.gif)](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3)

**[Ride in your browser](https://pedal-istanbul-4529b9.up.flect.run/)** · [Türkçe](README.tr.md) · [How we built it](docs/PROJECT.md) · [Contribute](CONTRIBUTING.md)

Start on Vodina Caddesi, ring the bell as a cat crosses, then take the climb towards the colourful houses of Balat. Or head down to the Golden Horn and ride beside the T5 tram. This is a free-roaming cycling prototype for desktop and touch browsers. No account or install required. The in-game interface is in Turkish.

**Courier jobs** are optional. Tap the parcel icon or press **K** and choose a route to start at the pickup with the parcel. Ride through the yellow markers in order. Look for the waving recipient. Each delivery removes a parcel from the basket. Finish on time for 25 extra points per stop. The last stop saves your points in this browser and returns you to free riding. Cancel from the menu to stay where you are or press **R** to return to your original start.

**Ride with up to three friends** by clicking the two-person icon, selecting **Oda oluştur** and sharing the five-character code or the invitation link. Your friends type the code under **Oyuna katıl**. Everybody has a colour and a name, on the map and overhead; change yours in the same window at any time. A room opens by day and switches between day and night for everybody at once. Click the distance button to regroup or leave. Regrouping cancels your current delivery. Scores stay local.

Use `npm run dev` for two tabs. For two devices on the same network, run `npm run build` followed by `npm start` and open the host’s LAN address on port 3000 before copying the link. Public hosting requires Node and WebSocket support at `/ride`. For separate static hosting set `VITE_RIDE_URL` to the full WSS endpoint at build time and `RIDE_ORIGIN` to the game origin on the relay.

## Pick a starting point

| Ride | What to look for |
| --- | --- |
| [Vodina Caddesi](https://pedal-istanbul-4529b9.up.flect.run/?road=95033317&segment=4) | Stone paving, shop windows and tree shadows |
| [Colourful houses of Balat](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3) | Look right on Kiremit Caddesi for projecting windows and doorsteps at different heights |
| [Fener ferry pier](https://pedal-istanbul-4529b9.up.flect.run/?lat=41.0307848&lon=28.9525746&heading=39) | The landing and the skyline across the Golden Horn |
| [Kiremit uphill](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=0) · [downhill](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=1&reverse) | Try the same stretch in both directions and feel the grade |
| [Mürselpaşa Caddesi](https://pedal-istanbul-4529b9.up.flect.run/?road=329582423&segment=3) | Follow the waterfront towards Fener |

**Roam as a cat** by clicking the cat icon or pressing C. Pick a ginger, tabby or tuxedo coat. W walks, Shift runs, Space jumps onto cars, tables and walls, E meows and V looks through the cat's eyes. Drag the picture to look around.

**Keyboard** — W/↑ pedals, A/D or ←/→ steer, S/↓ brakes then reverses. Space rings the bell. M toggles the map and pauses the ride. N turns the sound off and on. R restarts at your chosen location. H hides or restores the interface.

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

Original code and documentation use the [MIT License](LICENSE). The models of the cars, the bicycle of your friend, the pigeons and gulls come from [Toronto by Houssam Haidar](https://github.com/hhaidar/toronto-simulator), were changed on 25 December 2026 and are not MIT: they stay under the [Toronto Simulator License 1.0](vendor/toronto/LICENSE), which also sets terms for any published work that contains them. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Elevation, municipal statistics, textures and dependencies retain their respective terms. See [sources and attribution](docs/SOURCES.md) and [game credits](public/CREDITS.txt).
