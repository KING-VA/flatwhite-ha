# Flatwhite — a Liquid Glass dashboard for Home Assistant

Flatwhite is a single custom card that turns a Home Assistant panel view into a calm, glanceable home dashboard in the style of Apple's Liquid Glass: frosted panels lit by one moving light, round glass controls and capsule sliders, with real photos of your own devices.

It's built for a desktop browser and wall tablets, and it also works on a phone.

![Flatwhite in light mode with the Stone backdrop](docs/hero-light.webp)

![Flatwhite in dark mode with the Coffee backdrop](docs/hero-dark.webp)

### Appliances

The dishwasher with its progress ring and finish time, the car with a battery arc and range, and the vacuum, where you tap rooms on the map to clean just those.

![Dishwasher, Tesla and robot vacuum cards](docs/appliances.webp)

<table>
  <tr>
    <td width="50%"><img src="docs/tesla-dark.webp" alt="Tesla card in dark mode: charging at 62%, 312 km of range, lock, climate, sentry, charge port, frunk and flash"></td>
    <td width="50%"><img src="docs/vacuum-dark.webp" alt="Robot vacuum card in dark mode: room map, cleaning mode, suction, water and route"></td>
  </tr>
</table>

### Lights

Each light is a glass tile. A lit one glows warm, and the capsule slider sets its brightness.

![Light tiles: three on and glowing, the rest off](docs/lights.webp)

<details>
<summary>The whole overview</summary>

![The full Flatwhite overview: weather, rooms, listening, coffee, TV, lights, dishwasher, car and vacuum](docs/overview.webp)

</details>

<sub>Screenshots use demo data. Product photos aren't included in this repo; add your own (see [Your own photos](#your-own-photos)).</sub>

## What's in it

- **Shell**: a backdrop picker (Stone, Coffee, time-of-day Sky), light and dark mode (dark is warm brown, not black), a big clock, and a bottom room bar whose selection pill slides between rooms.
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
| `tv.webp` | TV card; also set `tv_screen` so the daily picture lands on its screen |
| `homepod-mini.webp`, `sonos-one.webp`, `speaker.webp` | Speaker picker |
| `coffee-<model>-<finish>.webp` | Coffee card, e.g. `coffee-micra-cream.webp` (models `micra`, `mini`, `mini-r`) |
| `wordmark-<model>.svg`, `la-marzocco.svg` | Optional logos on the coffee card (used as masks, so any single-colour SVG works) |

To keep the photos somewhere else, set `photos: /local/your/folder` on the card.

## Configuration

```yaml
type: custom:flatwhite-home-card
name: Alex                      # greeting; defaults to your HA user's first name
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
dishwasher: sensor.dishwasher_operation_state
placement:                     # which room page shows each appliance (all appear on the overview)
  tv: living_room
  coffee: kitchen
  dishwasher: kitchen
  vacuum: studio
  tesla: garage
daily: https://example.com     # optional: a site serving latest.webp + history.json for the TV screen
tv_screen: { left: 1.2, top: 2.2, width: 97.6, height: 89.1 }   # % of tv.webp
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
