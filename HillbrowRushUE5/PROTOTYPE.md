# Kotze Street · prototype brief

**Decision to make:** Can one Johannesburg block deliver a convincing modern driving scene on a 6 GB RTX 3050 laptop while keeping steering responsive? Use the result to decide how much of Hillbrow Rush to port.

## First playable

Build approximately 160 metres of Kotze Street around Aunt Dolly's pickup. Start 60 m back in the left lane, drive past the shops, pull up alongside Dolly and trigger a short exchange. Reset and repeat without restarting the editor. Leave the full city, race to Rockey Street, weather, multiplayer and dense traffic for later.

1. **Block out the street.** Reproduce the slope, kerbs, building footprints, side streets and sightlines first. Use simple collision and confirm the approach, parking and chase camera work before dressing the scene.
2. **Make the X5 drive.** Start with a Blueprint vehicle and a chase camera. Test acceleration, steering, braking, reverse and reset. The shared GLB is a visual reference and mesh source. Inspect wheel pivots, scale, rigging and collision before connecting it to Chaos Vehicles. A temporary vehicle is acceptable for handling tests.
3. **Stage the pickup.** Place Dolly, Lucky, the cooking pot and the rival hatchback. Approach at speed to verify that driving past does nothing. Stop near the marker to trigger Dolly's opening line, “You! Blue car! You are late.” Allow skipping and return control to the player.
4. **Dress the camera views.** Prioritise the X5's paint, glass, lamps and tyres, then the asphalt, gutters and shopfronts visible behind Dolly. Give Dolly's Kitchen a working-height counter, striped awning, a menu and a neighbouring coffee shop. Add recessed windows, security grilles, worn masonry and a few street trees. Aim for warm late-afternoon light and readable faces in the shade.

## Layout from the browser mission

Use [city-detail.js](../src/city/city-detail.js) for the reserved spot, [streets.js](../src/city/streets.js) for sampling and [mission.js](../src/game/mission.js) for staging. The centreline point is distinct from the lane-offset spawn. It is 44.84 m along the 11.5 m wide one-way segment from (-594.98, -338.03) to (-690.37, -349.54).

Set Unreal's local origin at the centreline point. In browser metres, x increases east and s north. For a map point, use the following conversion to Unreal centimetres with X forward, Y right and Z up.

```text
dx = x + 639.49709885
ds = s + 343.40154636
X = 100 * (-0.99279881 * dx - 0.11979363 * ds)
Y = 100 * (-0.11979363 * dx + 0.99279881 * ds)
Z = 100 * (ground height at point - ground height at origin)
```

| Anchor | X (cm) | Y (cm) |
| --- | ---: | ---: |
| Suggested approach start | -6000 | -175 |
| Left and right kerbs at origin | 0 | ±575 |
| Pickup trigger | 40 | -395 |
| Parked X5 | 0 | -445 |
| Dolly | 115 | -725 |
| Pot | 15 | -750 |
| Lucky | 590 | -710 |
| Rival hatchback | 860 | -445 |

Place people and props on the pavement, 17 cm above the local road surface. The browser trigger requires horizontal distance under 550 cm, speed below 9 km/h and vertical separation under 200 cm.

## Shared sources

- [Map](../assets/map/city.json), [binary terrain](../assets/map/city.bin) and [height sampling](../src/city/terrain.js). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
- [BMW X5](../assets/refined/X5.glb) and [vehicle credits](../docs/X5.md). Adapted BMW Car IT model, CC BY 4.0. Preserve attribution and document further changes.
- [Character sources](../assets/people/source/) include `Female_Adult_11.fbx` and `Sports_Male_03.fbx`. Keep the [licence](../assets/people/LICENSE.md).
- [Surface maps](../assets/materials/) include asphalt, concrete and brick. Check normal map orientation and roughness in Unreal. Confirm redistribution rights for any additional assets before committing them.

## Acceptance test

Use a packaged Windows build on the plugged-in RTX 3050 laptop. Record GPU, CPU, RAM, resolution, render scale, scalability settings and any upscaling. Begin at 1080p output, Medium, hardware ray tracing off. Target 60 FPS (16.7 ms per frame), with 30 FPS (33.3 ms) as the initial minimum. These are goals, not measured results.

Capture the first drive and three warm runs along the same route. Record frame-time spikes, GPU time and peak VRAM using Unreal Insights and `stat unit`. Compare Lumen on and off with the same camera and lighting. Save matched chase, low front three-quarter and Dolly storefront shots. Report the slowest section and any visible pop-in before extending the map.
