# Hillbrow Rush | Johannesburg

Open **index.html** in desktop Edge or Chrome. No server or connection is needed. The city takes about ten seconds to load. Select **Proving ground** for the original handling tests and **Hillbrow** to come back. Changing areas reloads the game, so export any run first.

| Key | Start |
| --- | --- |
| 1 | Pretoria Street, Hillbrow, heading east |
| 2 | M31 freeway (Joe Slovo Drive), south towards the viaduct beside Ponte |
| 3 | Rockey Street, Yeoville, heading east |
| 4 | Kotze Street, heading west |
| 5 | M31 freeway, north past Ponte towards Houghton |

**R** resets to the chosen start. Press **V** twice for the cockpit. Steer with left and right, accelerate with up and hold down to brake and reverse. **G** selects manual gear control. The car holds itself on a slope once stopped. See X5.md for controls and vehicle credits.

Drive on the left. The minimap turns with the car. Scroll over it or press **+ / −** to zoom. Click it or press **N** to pause and open the full map, then click a street to set a waypoint. The yellow line is a legal route that respects one-way streets. Freeways are gold on the map. **H** lists every control.

## Mission: Last Taxi to Rockey

Follow the yellow line to the **!** on the map and stop inside the yellow ring on Kotze Street. Auntie Dolly needs her pot of mogodu delivered to a wedding in Yeoville, and Lucky thinks he can get there first.

- **Scenes:** **Enter** or **Space** moves to the next line, **Esc** skips the scene.
- **Race:** 4.4 km from Kotze Street, down the M31 viaduct past Ponte, back north and along Raleigh Street to Rockey Street. Pass seven checkpoints in order and arrive before Lucky. He drives through the same traffic, and eases off or pushes harder to keep the race close.
- **Mogodu:** every hard knock spills some. At 0% the race is over. What is left changes what Dolly says at the end.
- **R** restarts the race without the scene. Choosing a start leaves the mission. Replay is off during a mission. The best time is kept in the browser.

The script, shots, race rules and Lucky's driving are in mission.js. Each line of the scene is one entry in `opening`, `won` or `lost`, and phone calls during the race are in `calls`. `node tests/test-mission.cjs` plays the whole mission, won and lost.

## Radio

**J** changes the radio in free roam: Ponte Sunset, Rank 13, Rockey Nights, M31 Midnight, then **Your music**. Each track lasts about two minutes and leads into the next. The choice is kept in the browser. The radio stops for missions, which have their own music.

Choose **Your music** to play YouTube Music, Spotify or anything else in another tab or app. It silences all game music, missions included, and keeps the engine, crashes and other effects. The media keys on the keyboard still control the other player. The game cannot see or control what is playing there.

The tracks are original and synthesised from the notes in src/game/radio.js, so there are no recordings to license.

## Handling

Hillbrow uses the `sport` setup in x5.js, with more grip and steering lock, quicker steering, torque vectoring, a lower centre of mass and firmer damping. At a steady 40 km/h on full steering it turns in a radius of about 9.7 m, against 14.9 m for the measured X5. The proving ground keeps the measured X5 setup.

## Crashes

Robots, street lights, road signs, bins and stalls break when an impact carries enough energy to snap their fixing. The car pays for that energy in lost speed. A square hit needs about 23 km/h for a robot and 37 km/h for a street light. Below that they hold.

Parked and moving vehicles share momentum with the car according to their mass, from 880 kg for a small hatchback to 1,900 kg for a minibus taxi and 3,600 kg for a bus. The X5 is 2,135 kg. They slide on braked tyres, spin when hit off centre and can hit other vehicles and street furniture. A moving vehicle that is lightly damaged and still near its lane drives on after a few seconds. Badly damaged ones stay put and traffic queues behind them.

Panels dent at the point of contact. The damage figure beside the speedometer reduces engine power by up to 35%. **R** repairs everything and resets the street. The masses, fixing strengths, tyre friction and damage scale are estimates. crash.js holds the collision solver and damage.js the dents.

## The city

The playable area is 2.2 by 2.1 km and covers Hillbrow, Berea, the Ponte precinct and Yeoville. Street lines, names, one-way rules, lane counts, traffic lights, bridges, parks and building outlines come from OpenStreetMap. Hills come from public elevation data. Google Maps data is not used because its terms do not allow the map or imagery to be extracted into a game.

- The M31 is driveable for the full height of the map, with ramps, concrete barriers, gantry signs, four street bridges overhead and the 300 m viaduct beside Ponte. Both levels can be driven where roads cross.
- 68 vehicles on the Medium preset, and 30 to 125 on the others, drive within about 430 m of the car. They keep lanes, follow at a safe distance, obey robots, give way, change lanes, merge and brake for the car. Minibus taxis pull over for passengers. About half of the kerbside bays hold parked cars.
- 170 people on the Medium preset, and 70 to 480 on the others, walk the pavements around the car, and others stand at stalls and shopfronts. They step out of the car's path and cannot be hit.
- Traffic depends only on the run so far, so a replay meets the same cars.

Building heights are mapped where OpenStreetMap has them and estimated elsewhere. Façades, shops, signs, house styles, garden walls, trees and parked cars are representative, not a record of real premises, and business names are fictional. Road heights are smoothed, and two ramps beside the viaduct are moved by up to 6 m to clear it. Buildings cannot be entered. The red line on the map and striped barriers on the road mark the limits.

Press **O** for graphics settings. [README.md](../README.md) describes the presets. Unless it is switched off, the game also lowers its drawing resolution in steps while frames stay slow. On Intel Iris Xe graphics at 1280 × 720 the Medium preset ran at about 35 frames a second in Pretoria Street and 50 to 58 elsewhere, and at about half that when the laptop was hot or busy. Changing the traffic setting changes which cars a replay meets.

## Reference photographs

The project includes an offline reference gallery at assets/reference/hillbrow.html. The reference photographs are kept separate from the playable download. Google Street View was unavailable. See the source pages for individual credits.

- [Hillbrow street trees](https://commons.wikimedia.org/wiki/File:Street_scene_in_Hillbrow.jpg) and [street-level flats and retail](https://commons.wikimedia.org/wiki/File:Street_scene_in_Hillbrow,_Johannesburg,_South_Africa.jpg)
- [Ponte City and tower skyline](https://commons.wikimedia.org/wiki/File:Ponte_City_%283464450399%29.jpg) and [Hillbrow Tower](https://commons.wikimedia.org/wiki/File:Hillbrow_Tower.jpg)
- [Johannesburg junction](https://commons.wikimedia.org/wiki/File:Highway_intersection_Johannesburg.jpg) and [Commissioner Street](https://commons.wikimedia.org/wiki/File:Commissioner_Street,_Johannesburg.jpg)

## Credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database Licence. The credit on the game screen must stay visible. assets/map/city.json and city.bin are derived databases under the same licence.
- Elevation from the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) open data set.
- People from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatar library, MIT licence. See assets/people/LICENSE.md.
- [Poly Haven](https://polyhaven.com/license), CC0: [Joburg Central Sunset](https://polyhaven.com/a/sunset_jhbcentral) by Greg Zaal and Dimitrios Savva, and the surface photographs and tree leaves in assets/city.
- [Mint](https://mint.gg) CC0 vehicles, adapted in scale, orientation and level of detail.
- Façade and shopfront images are original AI-generated textures. Three.js and its RGBELoader are under the MIT licence.

## Code

| File | Purpose |
| --- | --- |
| src/city: terrain.js, streets.js | Ground heights, bridges, kerbs, the road network, signals and route finding |
| src/city: city-build.js, city-detail.js | Ground, buildings, shops, bridges, road paint, street furniture, trees and landmarks |
| src/game: quality.js | Graphics settings, presets and the suggested preset |
| src/game: radio.js | Free roam music |
| src/game: mission.js, hud.js, test-drive.js | Mission, dials and map, and the main loop |
| src/car | Car physics, cockpit, collisions, dents and engine sound |
| src/city: traffic.js, crowd.js | Vehicles and pedestrians |
| src/city: district.js | Collisions, camera, map drawing and the link to the car |

## Rebuilding the data

Only needed after changing the sources. Python needs numpy, scipy, shapely and pillow. The two .mjs scripts take a folder that contains node_modules/meshoptimizer.

1. `python tools/build-map.py` writes the map from assets/map/osm.json and elevation.npy.
2. `python tools/bake-materials.py` and `node tools/bake-leaves.cjs` write the surfaces.
3. `node tools/bake-people.mjs <folder>` and `node tools/bake-fleet.mjs <folder>` write people and vehicles.
4. `node tools/pack-district.cjs` packs everything into data/district-data.js.

`node tests/test-district.cjs` checks the network, drives five routes across the city, and tests both bridge levels, crashes, traffic, pedestrians, replay, navigation and the area switch. Use `node tests/bench.cjs` and `node tests/test-x5.cjs` for the vehicle regression checks.
