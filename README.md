# Flatwhite: a Liquid Glass dashboard for Home Assistant

Flatwhite is a single custom card that turns a Home Assistant panel view into a calm, glanceable home dashboard in the style of Apple's Liquid Glass: frosted panels lit by one moving light, round glass controls and capsule sliders, with real photos of your own devices.

It's built for a desktop browser and wall tablets, and it also works on a phone.

![Flatwhite in light mode with the Stone backdrop](docs/hero.webp)

### Appliances

The dishwasher with its progress ring and finish time, the car with a battery arc and range, and the vacuum, where you tap rooms on the map to clean just those. Shown here in dark mode.

![Dishwasher, Tesla and robot vacuum cards in dark mode](docs/appliances.webp)

### Lights

Each light is a glass tile. A lit one glows warm, and the capsule slider sets its brightness.

![Light tiles: three on and glowing, the rest off](docs/lights.webp)

<details>
<summary>The whole overview</summary>

![The full Flatwhite overview: weather, rooms, listening, coffee, TV, lights, dishwasher, car and vacuum](docs/overview-full.webp)

</details>

<sub>Screenshots use demo data. Product photos aren't included in this repo; add your own (see [Your own photos](#your-own-photos)).</sub>

## What's in it

- **Shell**: a backdrop picker (Stone, Coffee, time-of-day Sky), light and dark mode (dark is warm brown, not black), a big clock, and a bottom room bar whose selection pill springs between rooms. In Chrome and Edge the bar and rail bend what's behind them at the rim, like real glass.
- **Happening now**: a strip of live capsules that appears only when something is going on, such as lights on (with all-off), music playing (with pause), a wash running, the vacuum out, the car charging, the coffee machine on, or the TV on.
- **Weather**: now, the next 10 hours, and the week as temperature-range bars on one shared scale.
- **Rooms**: every room with its lights and what's happening there. Tap a room to open it, or switch all its lights with one tap.
- **Listening**: speaker picker with product photos, artwork, transport and volume.
- **Lights**: a tile per light with a glowing toggle and a capsule brightness slider.
- **Coffee**: La Marzocco Linea Micra / Mini / Mini R (lamarzocco integration): power, coffee temperature, steam level and boiler status.
- **TV**: power, volume, favourite apps and sources. Its screen shows a daily illustration from a site of your choice (see `daily` below).
- **Dishwasher**: Home Connect (Bosch, Siemens, Neff): progress ring, finish time, programs, options, start and stop (stop asks twice).
- **Tesla**: Tesla Fleet: battery arc with charge-limit tick, range, lock, climate, sentry, charge port, frunk, wake/flash. While the car sleeps it shows the last known values from history, marked "as of".
- **Robot vacuum**: Dreame / Mova (dreame_vacuum): live map where you **tap rooms to clean just those**, plus mode, suction, water and route.
- **Network**: internet up and latency (Ping), the last speed test with a Run test button (Speedtest.net), ad blocking stats with an on/off switch and Pause 5 min (TechnitiumDNS), and your Tailscale devices: online, last seen, client updates and keys about to expire.
- **3D printer**: Bambu Lab (ha-bambulab): the live camera while printing, progress and layers, time left, nozzle and bed temperatures, AMS filament colours, chamber light.

Controls answer the moment you touch them: a light shows its new state before Home Assistant confirms it, and sliders drive the device while you drag. It also follows the system's Reduce motion, Reduce transparency and Increase contrast settings.

Every card degrades gracefully: missing entities hide their card, and missing photos fall back to icons.

## Install

1. Build the bundle (needs [Bun](https://bun.sh)):

   ```bash
   bun install
   bun run build
   ```

   Or download `flatwhite-home.js` from the latest [release](../../releases).

2. Copy `dist/flatwhite-home.js` to your Home Assistant config folder at `www/flatwhite-home/flatwhite-home.js`.

3. Add it as a dashboard resource (**Settings → Dashboards → ⋮ → Resources**):
   - URL: `/local/flatwhite-home/flatwhite-home.js`
   - Type: JavaScript module

4. Create a dashboard with a single **panel** view containing the card. See [`dashboard.example.yaml`](dashboard.example.yaml) for a full example.

## Your own photos

Flatwhite ships **without product photos or logos**. They belong to their brands, so use your own. Put image files in

```
config/www/flatwhite-home/photos/
```

and the cards pick them up. Transparent PNG or WebP cut-outs look best. Any file you don't add is simply skipped.

| File | Used by |
| --- | --- |
| `car.webp` | Tesla card |
| `vacuum.webp` | Robot vacuum card (small, top right) |
| `dishwasher.webp` | Dishwasher card |
| `printer.webp` | 3D printer card (shown when it isn't printing) |
| `tv.webp` | TV card; also set `tv_screen` so the daily picture lands on its screen |
| `homepod-mini.webp`, `sonos-one.webp`, `speaker.webp` | Speaker picker |
| `coffee-<model>-<finish>.webp` | Coffee card, e.g. `coffee-micra-cream.webp` (models `micra`, `mini`, `mini-r`) |
| `wordmark-<model>.svg`, `la-marzocco.svg` | Optional logos on the coffee card (used as masks, so any single-colour SVG works) |

To keep the photos somewhere else, set `photos: /local/your/folder` on the card.

## Configuration

```yaml
type: custom:flatwhite-home-card
name: Fabio                     # greeting; defaults to your HA user's first name
weather: weather.forecast_home
coffee:
  entity: switch.my_linea_micra   # the machine's main switch
rooms:
  - { id: living_room, name: Living room, icon: mdi:sofa-outline }
  - { id: kitchen, name: Kitchen, icon: mdi:countertop-outline }
lights:
  - { entity: light.sofa_lamp, name: Sofa lamp, room: living_room, icon: mdi:floor-lamp-outline }
media:
  - { entity: media_player.sonos_one, name: Sonos One, room: living_room }
  - { entity: media_player.tv, name: TV, room: living_room }
tesla: { prefix: my_model_3, name: Model 3 }     # entity prefix, e.g. sensor.my_model_3_battery_level
vacuum: vacuum.my_robot
printer: { prefix: p1s_01p00a000000000 }   # Bambu Lab entity prefix, e.g. sensor.p1s_…_print_status
network:
  ping: binary_sensor.1_1_1_1   # Ping integration (enable its round-trip and packet-loss sensors)
  speedtest: speedtest          # Speedtest.net prefix: sensor.speedtest_download etc.
  dns: home_dns                 # TechnitiumDNS server name: switch.home_dns_enable_ad_blocking etc.
  devices:                      # Tailscale integration entity prefixes
    - { prefix: my_server, name: Server, icon: mdi:server, role: Exit node · DNS }
    - { prefix: my_iphone, name: iPhone, icon: mdi:cellphone }
dishwasher: sensor.dishwasher_operation_state
placement:                     # which room page shows each appliance (all appear on the overview)
  tv: living_room
  coffee: kitchen
  dishwasher: kitchen
  vacuum: studio
  tesla: garage
  printer: studio
  network: hallway
daily: https://example.com     # optional: a site serving latest.webp + history.json for the TV screen
tv_screen: { left: 0.8, top: 1.7, width: 98.3, height: 90.2 }   # % of tv.webp
photos: /local/flatwhite-home/photos
```

## Development

```bash
bun install
bun run check   # type-check
bun run build   # dist/flatwhite-home.js
```

Everything is plain web components with shadow DOM. There's no framework, and the only runtime dependency is Home Assistant itself. The shared glass material lives in `src/glass.css`, and the moving light in `src/light.ts`.

## License

MIT. Product names and trademarks belong to their owners. This project isn't affiliated with Apple, La Marzocco, Tesla, Dreame/Mova, Bosch, LG, Sonos or Home Assistant.
