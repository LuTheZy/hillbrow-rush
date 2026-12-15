# Hillbrow Rush

A driving game set in Hillbrow, Berea and Yeoville, Johannesburg. It runs offline in the browser.

![Pretoria Street, Hillbrow](hillbrow.png)

## Play

1. Download or clone this repository.
2. Open **index.html** in desktop Edge or Chrome. Nothing needs installing.
3. Follow the yellow line to the **!** on the map for the mission, or drive wherever you like.

Arrow keys drive, **1** to **5** choose a start, **V** changes camera, **N** opens the map and **H** lists every control.

## Graphics settings

Press **O** or select **Graphics**. The game suggests a preset from the graphics card it detects, and remembers your choice in the browser.

| Preset | Meant for |
| --- | --- |
| Low | Older integrated graphics |
| Medium | Recent integrated graphics, such as Intel Iris Xe |
| High | Dedicated laptop graphics |
| Ultra | Dedicated graphics with headroom. Longest view, most people and traffic, shadows from everything that moves |

Each option can also be changed on its own. **Show frame rate** displays the speed and the drawing resolution.

On a laptop with two graphics chips the browser may pick the slower one. The Graphics panel names the one in use. If it is the integrated chip, open Windows **Settings > System > Display > Graphics**, add your browser, choose **High performance** and restart the browser.

## More

- [DISTRICT.md](DISTRICT.md): the city, mission, credits and how to rebuild the data
- [X5.md](X5.md): car handling, proving ground and vehicle credits

Tests need Node.js and Edge: `npm install`, then `node test-district.cjs`, `node test-mission.cjs`, `node test-x5.cjs` and `node bench.cjs`.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Car model by BMW Car IT, CC BY 4.0. This is an unofficial project with no link to BMW.
