# Hillbrow Rush

A driving game set in Hillbrow, Berea and Yeoville, Johannesburg. It runs offline in the browser.

The browser game stays at the repository root. The separate [HillbrowRushUE5 project](HillbrowRushUE5/README.md) contains the Unreal Engine shell and [Kotze Street prototype brief](HillbrowRushUE5/PROTOTYPE.md).

![Pretoria Street, Hillbrow](docs/images/hillbrow.png)

## Play

1. Download or clone this repository.
2. Open **index.html** in desktop Edge or Chrome. Nothing needs installing.
3. Follow the yellow line to the **!** on the map for the mission, or drive wherever you like.

Arrow keys drive, **1** to **5** choose a start, **V** changes camera, **N** opens the map, **J** changes the radio and **H** lists every control.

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

## Folders

| Folder | Contents |
| --- | --- |
| src/car, src/city, src/game | Game code |
| data | Packed models, map and sounds that the game loads. Built by the tools |
| lib | Three.js |
| assets | Source art and map data that the tools read |
| tools | Scripts that bake and pack the data |
| tests | Automated checks |
| docs | Guides, screenshots and X5 test figures |
| archive | Old prototype, not used by the game |

## More

- [docs/DISTRICT.md](docs/DISTRICT.md): the city, mission, credits and how to rebuild the data
- [docs/X5.md](docs/X5.md): car handling, proving ground and vehicle credits

Tests need Node.js and Edge: `npm install`, then `npm test`.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Car model by BMW Car IT, CC BY 4.0. This is an unofficial project with no link to BMW.
