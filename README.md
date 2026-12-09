<p align="center">
  <img src="docs/banner.webp" alt="Flatwhite: a calm, Liquid Glass dashboard for Home Assistant" width="100%" />
</p>

<h1 align="center">Flatwhite</h1>

<p align="center">
  A calm, glanceable dashboard for Home Assistant in the style of Apple's Liquid Glass.<br />
  Frosted panels lit by one moving light, round glass controls, and real photos of your own devices.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/github/v/release/flatwhiteflow/flatwhite-ha?style=for-the-badge&color=b9814a&label=release" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Home%20Assistant-dashboard-41BDF5?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant dashboard">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/flatwhiteflow/flatwhite-ha?style=for-the-badge&color=6b5b4e" alt="MIT license"></a>
</p>

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/dark.webp" alt="Flatwhite in dark mode: warm espresso brown"><br /><sub>Dark mode is warm espresso, not black</sub></td>
    <td width="50%" align="center"><img src="docs/room.webp" alt="The Living room page in light mode: listening, TV and its lights"><br /><sub>Every room gets its own page</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/appliances-row.webp" alt="Dishwasher, Tesla, robot vacuum and 3D printer cards"><br /><sub>Dishwasher, car, robot vacuum and 3D printer</sub></td>
  </tr>
</table>

<details>
<summary>The whole overview</summary>

![The full Flatwhite overview](docs/overview-full.webp)

</details>

<sub>Screenshots use demo data. Product photos aren't included in this repo; add your own (see ).</sub>

## What's in it

**Around the house**

- **Happening now**: live capsules that only appear when something is going on: lights on, music playing, a wash running, the car charging, a print running, a door left open.
- **Thermostats**: a quick-glance strip at the top of every page with temperature, humidity, what the system is doing and a − / + setpoint stepper.
- **Air purifier**: an on/off switch, mode selector, the gas sensor and its level, filter life and ambient brightness.
- **Weather**: now, the next hours, and the week as temperature-range bars on one shared scale.
- **Rooms**: every room with what's happening there. Tap to open it, or switch all its lights at once.
- **Lights**: a glass tile per light that glows when it's on, with a capsule brightness slider and an optional door sensor (for wardrobes and cupboards).
- **Listening**: speaker picker with product photos, artwork, transport and volume.
- **TV**: power, volume, favourite apps and sources, with a daily illustration on its screen.

**Appliances**

- **Dishwasher** (Home Connect): progress ring, finish time, programs and options.
- **Tesla** (Tesla Fleet): battery arc, range, lock, climate, sentry, frunk. While the car sleeps it shows the last known values instead of "unknown".
- **Robot vacuum** (Dreame / Mova): live map where you **tap rooms to clean just those**, plus suction, water and route. With several vacuums, swipe the card to switch.
- **Photo slideshow**: cross-fading photos from an Immich album (`slideshow.album`; tap to open the album in the HA media browser).
- **3D printer** (Bambu Lab): live camera while printing, progress and layers, temperatures and AMS filament colours.

**Network**

- Internet status and latency, the last speed test with a **Run test** button, Technitium ad blocking with **Pause 5 min**, and your Tailscale devices.

**How it feels**

- Controls answer the moment you touch them, and sliders drive the device while you drag.
- Light and dark mode, three backdrops, and a room bar whose pill springs between rooms (in Chrome and Edge it bends what's behind it like real glass).
- Follows Reduce motion, Reduce transparency and Increase contrast. Missing entities hide their card; missing photos fall back to icons.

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

| File                                                        | Used by                                                                  |
| ----------------------------------------------------------- | ------------------------------------------------------------------------ |
| `car.webp`                                                | Tesla card                                                               |
| `vacuum.webp`                                             | Robot vacuum card (small, top right)                                     |
| `dishwasher.webp`                                         | Dishwasher card                                                          |
| `printer.webp`                                            | 3D printer card (shown when it isn't printing)                           |
| `tv.webp`                                                 | TV card; also set `tv_screen` so the daily picture lands on its screen |
| `homepod-mini.webp`, `sonos-one.webp`, `speaker.webp` | Speaker picker                                                           |

To keep the photos somewhere else, set `photos: /local/your/folder` on the card.

## Configuration

```yaml
type: custom:flatwhite-home-card
name: Fabio                     # greeting; defaults to your HA user's first name
weather: weather.forecast_home
rooms:
  - { id: living_room, name: Living room, icon: mdi:sofa-outline }
  - { id: kitchen, name: Kitchen, icon: mdi:countertop-outline }
lights:
  - { entity: light.sofa_lamp, name: Sofa lamp, room: living_room, icon: mdi:floor-lamp-outline }
  - { entity: light.wardrobe, name: Wardrobe, room: hallway, door: binary_sensor.wardrobe_door }   # optional door sensor on the tile
media:
  - { entity: media_player.sonos_one, name: Sonos One, room: living_room }
  - { entity: media_player.tv, name: TV, room: living_room }
tesla: { prefix: my_model_3, name: Model 3 }     # entity prefix, e.g. sensor.my_model_3_battery_level
vacuum: vacuum.my_robot           # or a list of several: swipe the card (or tap the dots) to switch
thermostats:                    # pinned at the top of every page; mobile mode shows just temp + humidity
  - { entity: climate.downstairs, name: Downstairs }
  - { entity: climate.upstairs, name: Upstairs, humidity: sensor.upstairs_humidity }   # optional humidity sensor if the thermostat has none
air_purifier:                   # fan entity (its preset modes show as a mode selector) plus optional sensors
  entity: fan.air_purifier
  gas: sensor.air_purifier_gas_sensor
  gas_level: sensor.air_purifier_gas_sensor_level
  filter: sensor.air_purifier_filter_life
  brightness: sensor.air_purifier_ambient_brightness
printer: { prefix: p1s_01p00a000000000 }   # Bambu Lab entity prefix, e.g. sensor.p1s_…_print_status
network:
  ping: binary_sensor.1_1_1_1   # Ping integration (enable its round-trip and packet-loss sensors)
  speedtest: speedtest          # Speedtest.net prefix: sensor.speedtest_download etc.
  dns: home_dns                 # TechnitiumDNS server name: switch.home_dns_enable_ad_blocking etc.
  pihole:                       # several Pi-hole switches under one card; the master toggle flips them all
    name: Pi-hole
    switches:
      - { entity: switch.pi_hole, name: Primary }
      - switch.pi_hole_2
  devices:                      # Tailscale integration entity prefixes
    - { prefix: my_server, name: Server, icon: mdi:server, role: Exit node · DNS }
    - { prefix: my_iphone, name: iPhone, icon: mdi:cellphone }
dishwasher: sensor.dishwasher_operation_state
placement:                     # which room page shows each appliance (all appear on the overview)
  tv: living_room
  dishwasher: kitchen
  vacuum: studio
  tesla: garage
  printer: studio
  network: hallway
  air_purifier: living_room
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
