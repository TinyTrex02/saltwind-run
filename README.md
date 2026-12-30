# Saltwind Run

A two-minute 3D dragon race for the browser. You are Iven, a mail courier riding Marrow through a red canyon, an ice pass and a sea of clouds. Three other couriers want to reach the last post first.

**Play it here: [tinytrex02.github.io/saltwind-run](https://tinytrex02.github.io/saltwind-run/)** (computer or phone, nothing to install)

![Marrow flying down a river canyon towards a rock arch, with a rival dragon on the left and a hoop of lanterns ahead](docs/screenshot.jpg)

| | |
| --- | --- |
| ![Marrow banking towards a blue ice arch in falling snow, with two rivals close by](docs/ice-pass.jpg) **Ice pass.** Frozen arches and pillars. | ![Marrow and a rival flying over clouds, with rock spires and snowy mountains ahead](docs/cloud-sea.jpg) **Sea of clouds.** Weave between the spires. |
| ![Marrow approaching two stone towers joined by a line of flags and lanterns](docs/last-post.jpg) **The last post.** Fly between the towers to finish. | ![Title screen with Iven riding Marrow beside the canyon wall](docs/title.jpg) **Title screen.** Iven and Marrow up close. |

## Controls

| Action | Keyboard | Phone |
| --- | --- | --- |
| Steer, climb, sink | Arrows or WASD | Drag |
| Strong wing beat | Space | Beat |
| Fold wings and dive | Shift | Dive |
| Pause | P or Esc | Pause |
| Restart | R | Pause, then Start again |
| Sound | M | Sound button on the title screen |

## How it works

- **Lanterns:** fly through the 26 hoops to refill your wing strength and gain speed.
- **Wing beats:** each one costs wing strength and gives a burst of speed. Strength comes back slowly.
- **Diving:** folding your wings is faster, but you sink and turn less sharply.
- **Skimming:** flying low over the river refills wing strength sooner.
- **Rock:** hitting it costs speed and wing strength.
- **Graphics:** auto, high, medium, low or lowest, from the title screen. Your choice and best time are saved in the browser.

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
| `js/world.js` | Course, terrain, arches, river, clouds and hoops |
| `js/drake.js` | Dragon and rider: surface, animation and scarf |
| `js/core.js` | Shared maths, haze, and the rock, snow and ice shader |
| `js/post.js` | Contact shading, light shafts, bloom and film look |
| `js/audio.js` | Synthesised sound and music |
| `assets/` | Packed textures and the dragon model |
| `tools/` | Scripts that rebuild `assets/` |
| `vendor/` | Three.js r188 |

To rebuild the assets you need Python with NumPy and Pillow, FFmpeg, and Blender 5:

```sh
mkdir -p raw
python3 tools/fetch.py
python3 tools/pack.py
blender -b --python tools/sculpt.py
```

## Credits

Built with [Three.js](https://threejs.org) (MIT). The rock, snow, sand, leather and cloth scans and the sky come from [Poly Haven](https://polyhaven.com) (CC0). The dragon, rider, course and sound were made for this game. The low sun and chase camera were inspired by [Down the Wall](https://anstap-ride.pages.dev).
