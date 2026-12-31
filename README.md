# Eragon's Edge

A two-minute 3D dragon flight for the browser. You are Iven, a mail courier. In **Skyfall** you climb through a thunderstorm, hang above the clouds for a moment, then fold your wings and drop back to the sea. In **Moonroot** you fly between hanging peaks, dive under the trees and follow a glowing forest to the great tree. You can also outfly the dark in **The Hollow Night**, race three couriers by daylight, or try **Storm Rider** with a single light.

**Play it here: [tinytrex02.github.io/saltwind-run](https://tinytrex02.github.io/saltwind-run/)** (computer or phone, nothing to install)

![Iven riding Vesper, a black dragon with glowing spots, over moonlit clouds while a giant creature rises ahead](docs/screenshot.jpg)

| | |
| --- | --- |
| ![Lightning striking the sea beside Vesper, with rock towers and floating islands ahead](docs/lightning.jpg) **Storm.** A faint crackle shows where the next bolt will land. | ![Vesper flying between floating islands with waterfalls above a glowing sea](docs/islands.jpg) **Floating islands.** The last calm before the climb. |
| ![Vesper flying past hanging violet willows and glowing spiral plants in a dark forest](docs/moonroot.jpg) **Moonroot.** The forest lights up after dark. | ![Glowing sky jellies trailing long threads over a moonlit reef, with a volcano behind](docs/reef.jpg) **The lit reef.** Fly between the threads, not through them. |
| ![A red dragon swooping through a red warning lane beside Vesper in the glowing forest](docs/hunter.jpg) **The hunter.** The red lane shows where it will come down. | ![Vesper over cracked black ground full of lava, with a glowing pillar marking the next fire jet](docs/ash.jpg) **Ash country.** Fire bursts from the marked spots. |
| ![A purple storm with a black eye filling the canyon behind Marrow](docs/the-hollow.jpg) **The Hollow.** It follows you the whole way. | ![Marrow flying down a sunlit river canyon towards a rock arch, with a rival on the left](docs/race.jpg) **Courier race.** Three rivals, first to the last post. |

## Controls

| Action | Keyboard | Phone |
| --- | --- | --- |
| Steer, climb, sink | Arrows or WASD | Drag |
| Strong wing beat | Space | Beat |
| Fold wings and dive | Shift | Dive |
| Roll out of danger | Q or E | Roll |
| Pause | P or Esc | Pause |
| Restart | R | Pause, then Start again |
| Sound | M | Sound button on the title screen |

## How it works

- **Skyfall:** a solo run against the clock over open sea, past floating islands, up through a storm and back down. Climbing slows you and diving speeds you up.
- **Moonroot:** a harder solo run with five places in one flight: hanging peaks, glowing forest, lit reef, ash country and the great tree. Flying through a willow's hanging lights gives back wing strength.
- **The Hollow Night:** a solo run through the canyon with the Hollow behind you. If it reaches you, the run ends.
- **Storm Rider:** Skyfall at its hardest with one light. Each close call raises your score multiplier, which drains if you play safe. Finish Skyfall on Tempest to unlock it.
- **Levels:** choose one on the title screen. Moonroot is never easier than Storm. Each level keeps its own best time.

  | Level | Lights | Speed | Warning | Strikes |
  | --- | --- | --- | --- | --- |
  | Calm | 3 | Normal | 2 seconds | One at a time |
  | Storm | 3 | 10% faster | 1.5 seconds | Up to two together |
  | Tempest | 2 | 20% faster | 1.1 seconds | Up to three in a row |

- **Lights:** each hit costs one. Lose them all and the run ends.
- **Dragons:** fly Vesper or Marrow. They look different and handle the same.
- **Dangers:** a tube of light marks where lightning, fire or the hunter will strike. Stay out of it and it cannot hurt you. Rocks also fall into your path. Falling rocks appear in the race too.
- **Rolling:** nothing but the Hollow can hurt you during a roll, but it costs wing strength.
- **Close calls:** passing near rock without touching it gives back wing strength.
- **Lanterns:** fly through the hoops to refill your wing strength and gain speed. In the solo modes, five in a row bring back a lost light. On Storm and Tempest they also push the Hollow back.
- **Wing beats:** each one costs wing strength and gives a burst of speed. Strength comes back slowly.
- **Diving:** folding your wings is faster, but you sink and turn less sharply.
- **Skimming:** flying low over water refills wing strength sooner.
- **Side wind:** on Storm and Tempest, gusts push you sideways. Streaks in the air show them first.
- **Rock:** hitting it costs speed and wing strength.
- **Graphics:** auto, high, medium, low or lowest, from the title screen. Auto lowers the detail if the game runs slowly. Your choice and best times are saved in the browser.

## Run locally

The game is static files with no build step. You need Python 3 and a current browser.

```sh
git clone https://github.com/TinyTrex02/saltwind-run.git
cd saltwind-run
python3 -m http.server 8123
```

Then open http://localhost:8123. It needs a server, so opening `index.html` directly will not work.

## Code

| File | Purpose |
| --- | --- |
| `index.html` | Page, menus, HUD and styles |
| `js/main.js` | Loading, flight, race rules, camera and input |
| `js/world.js` | Canyon course, terrain, river, and the shared rock, cloud and hoop builders |
| `js/sky.js` | Skyfall: flight path, sea, floating islands and storm |
| `js/wilds.js` | Moonroot: flight path, forest, reef, ash country and the hunter |
| `js/storm.js` | Lightning bolts, warning lanes, fire jets and sparks |
| `js/drake.js` | Dragons and rider: surface, animation and scarf |
| `js/magic.js` | Wind, night lights, the Hollow, falling rocks, strike timing and the giant |
| `js/core.js` | Shared maths, haze, and the rock, snow and ice shader |
| `js/post.js` | Contact shading, light shafts, bloom and film look |
| `js/audio.js` | Synthesised sound and music |
| `assets/` | Packed textures and the two dragon models |
| `tools/` | Scripts that rebuild `assets/` |
| `vendor/` | Three.js r188 and the Lightning-VFX licence |

To rebuild the assets you need Python with NumPy and Pillow, FFmpeg, and Blender 5:

```sh
mkdir -p raw
python3 tools/fetch.py
python3 tools/pack.py
blender -b --python tools/sculpt.py
blender -b --python tools/sculpt.py -- vesper
```

## Credits

Built with [Three.js](https://threejs.org) (MIT). The rock, snow, sand, leather and cloth scans and the sky come from [Poly Haven](https://polyhaven.com) (CC0). The lightning is based on the approach in [Lightning-VFX](https://github.com/SahilK-027/Lightning-VFX) by Sahil K (MIT). The look of Moonroot is inspired by the *Avatar* films; its places and creatures are original, and nothing from the films is used. The dragons, rider, courses and sound were made for this game.
