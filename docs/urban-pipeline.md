# Building and exploring the districts

## Play

Use **Battlefields** to select a city district. Choose **City Patrol** to explore without a timer or enemies, or keep **Drone Rush** for waves. Patrol markers lead to four stores and a roof. The first completed circuit in a district awards 175 local coins. Enter through the central doorway, walk to the glowing counter and press **Open** or **I**. Each service refreshes after 30 seconds of gameplay. The display models rotate with a drag. The currency and cosmetic inventory are the existing game save. Online and boss matches do not accept supply commands.

The two sticks move and look independently. The open area on the right also accepts a swipe. Tap **Run** to sprint, **Duck** while sprinting to slide, **Swap** to draw the backup and the top-right energy meter to reload. On desktop use WASD, arrow keys, Shift, B, F, X, R, C, L and Space. G toggles vehicles. T calls the shuttle where available. Controls and handedness are saved per profile.

The **City & weather** menu is available in Settings, in the battlefield picker and during offline district play. Traffic density controls the vehicle population separately from the visual tier. By mission uses civilian traffic in Patrol, Practice and Drone Rush, closes the junction during competitive play, and switches states as the Titan fight develops. Manual overrides are for offline sessions. Signals and collisions use match time. Pausing freezes the clock.

For a private team game, start the Node service and open **Online → 10v10 battlefield**. Share the room code with other clients of the same server. The server assigns up to ten seats per team and rejects additional joins. Twenty seats share four parked vehicles. The formation solver checks spawn and respawn space on each of the 23 battlefields. Smaller rooms remain available. The standalone HTML supports offline play. Serving the HTML alone does not host rooms. Use HTTPS and a WSS-capable proxy for public hosting.

## Scope and provenance

These are authored fictional arenas. The street names, signs, shops, playable intersection grid and damage are art direction. They do not describe current street layouts or actual commercial or military sites. The existing location fields remain available. Local OpenStreetMap extracts inform the city context and distant footprints. See [map sources and licensing](../maps/LICENSE.md). Building height may be inferred. The player space uses metres throughout. Blender uses X east, Y north and Z up. The renderer converts to X east, negative Z north and Y up. Simulation uses x east, z north and y relative to a 1.72 metre eye.

The [public research index](https://github.com/Ahmet-Dedeler/awesome-gta6-reverse-engineering/tree/d7d5382f72d2677d9386b7957229e994d198459e) lists the [Weather Study](https://github.com/Ahmet-Dedeler/weather-study) demo. The general idea of coordinating atmosphere, light and reflection informed this pass. The shader code, scenes and media here are original. The index contains no GTA VI renderer and the build uses no proprietary game files.

## Rebuild in the cloud

The checked-in GLBs, JSON and WebP files are sufficient to run the game. The production pipeline used the official Blender 5.3.1 Python module with Python 3.13, the Blender 5.3.1 Linux executable for the fluid cache, Node 24 and npm. Use a throwaway Linux host or container. Run from the repository root. Pin the same versions to limit binary differences. Bake times, file IDs and sampling can vary between machines.

```sh
npm ci
python3.13 -m venv /tmp/scene-builder
export BLENDER_PYTHON=/tmp/scene-builder/bin/python
"$BLENDER_PYTHON" -m pip install bpy==5.3.1
"$BLENDER_PYTHON" blender/headless.py probe
"$BLENDER_PYTHON" blender/headless.py produce kit
node tools/pack-world.mjs shared
"$BLENDER_PYTHON" blender/headless.py produce marquee
for city in davao bgc
do
  "$BLENDER_PYTHON" blender/headless.py produce "$city"
  node tools/pack-world.mjs "$city"
  node tools/bake-probes.mjs "$city"
done
npm run test:world
npm run build
npm start
```

The Blender executable can also run the generator with `blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/produce.py -- kit davao bgc`. Regenerate the kit before making a new district. Edit only the affected module or layout and rerun its step during iteration. The packer checks the raw glTF, welds vertices, uses meshopt compression and WebP, decodes the output and checks that geometry is finite. Each district's collision proxies come from the same layout as the render meshes. The JSON is the simulation source of truth.

### Editing assets

Keep the shared directory next to the two district directories when moving a Blender source file. Open the district master to inspect placements and the shared library to edit instanced meshes. Camera projects saved by the street renderer localize the linked meshes for standalone editing. Generated masters are snapshots. Preserve edits to the generators before rebuilding.

| Source | What it controls |
| --- | --- |
| `blender/shared/city_kit.blend` | Original geometry, material groups, vehicle bodies, bearings, poles, foliage and incident objects |
| `blender/davao/davao_master.blend` | Palma Market, its waterfront plaza, utility lines and market |
| `blender/bgc/bgc_master.blend` | Ninth Grove, lobby entrances, planted medians and tower elevations |
| `blender/bgc/marquee.blend` and `marquee.py` | Flat and curved screen hardware with raised animated display pieces |
| `blender/shared/pavement.py` | Constrained triangulation inlays arrows, stripes and road repairs in the asphalt |
| `botany.py` and `vegetation.py` | Two palm and two rain tree variants, branching, leaf folds, ground cover and two additional tree detail levels |
| `automotive.py` and `transport.py` | Nine traffic types including a taxi, four player vehicles and three wheel meshes |
| `signals.py` and `streetlife.py` | Signal housings, service cabinets, shelters, exposed hardware, benches, curb works, commercial frontage and planting |
| `geometry.py`, `glazing.py` and `surface_detail.py` | Mesh creation, smooth corner normals, baked texture channels, Cycles glass, translucent leaves and material grain |
| `blender/showcase/inlet.blend` | Saved sunrise shot with ocean displacement, scatter, absorption and a moving outrigger |
| `blender/showcase/impact.blend` | Local fluid setup. The large external cache is distributed separately |

The browser uses grouped geometry and instances. Each batch retains per-vertex surface IDs, so glass, clear coat, rubber, bark and foliage can share one draw. The runtime approximates the offline materials. Branch movement, storm gusts and impact displacement affect the shadow pass too. The closest moving traffic influences nearby foliage. Lamps, optical faces, lit arrows, braking and wet tire spray respond to the simulation. All twenty footprint-based neighbourhoods reuse the planting system. They retain their original collision rules. The authored districts include physical tree and furniture colliders.

The district controller uses fourteen closed paths and thirty-six approaches at nine intersections. Both light colors and traffic decisions read the same phase clock. Vehicle lighting, turn and wheel presentation stay client-side. Parked cars share the body library. Gameplay still owns ride choice, driving and collisions. Vehicle interiors and dirt are visual approximations. There is no full weathering or body deformation simulation.

### Battlefield lighting

**Auto** is the default for new players and saves with the former `local` default. The old save format did not distinguish a deliberate map selection from an untouched default. Choose **Map default** once to keep using each map's original lighting. Saved fixed skies and **Day cycle** continue to work.

`src/rendering/forecast.js` shuffles all 14 district presets once per pass and prevents back-to-back repeats across passes. The server sends a single match seed in the game snapshot. Auto clients use that seed and the match clock to agree on a sky, even after a district change or reconnect. Each change starts 24–40 seconds after the previous one. Sky, sun direction, fog, wind and rain interpolate over four seconds. Surface wetness responds more slowly as the street dries. Tidebreak uses the same scheduler with its own three conditions and mission clock.

For repeatable visual comparisons, `tests/benchmark.py` defaults to **Map default**. With the game server running, `python tests/world/auto-weather.py` checks one full transition in two independent browsers. Run it separately from video capture on software rendering hosts.

The weather module integrates a wind offset instead of scaling elapsed time by the current wind speed. A shared cloud bank in `src/rendering/clouds.js` samples the same coordinates for the sky, solar transmission and reflected rays. High and above take four extra samples toward the sun for the sky. Projected attenuation affects direct light on masonry, asphalt and glass, plus the water shader. This is a thin layer approximation. Distant reflections use a simpler sky and a local probe. Wet pavement on High and above filters the live mirror along a short streak whose width decreases over pooled water. The moving panels of the Titan cast into the scene shadow map. The two foot contacts follow the stride and emissive surfaces stay out of the shadow pass.

For daylight select **Palma Market** and golden hour. For wet pavement select **Ninth Grove** and thunderstorm. **Titan Hunt** switches from evacuation to combat automatically. The two street sets use the same metre scale and weather clock. Gameplay remains real-time WebGL. The 4K regression camera explicitly requests a larger drawing buffer than the mobile resolution budget.

### Building video walls

Ninth Grove has six panels including two curved corners. The other BGC districts use three panels each. Each district shares one muted eight-second H.264 video, with three 704 × 320 feeds stacked in a 704 × 960 frame. The curved cabinet, trim and animated objects have independent 3D geometry. The feeds are original game captures and typography. Reduced motion and decode failures retain a still graphic. There is no remote video dependency.

The shipped MP4 can be reused directly. To edit its content, install FFmpeg with libx264, Sharp and the DejaVu and Noto Sans CJK JP fonts. Start the source server and run the following in order. The film tool writes the seven input reels to `artifacts/film`. The Blender download includes the original inputs so repeated encodes need no additional capture.

```sh
export VITE_URL=http://127.0.0.1:5192
FRAMES=48 SIZE=640 python tests/world/film.py
node tools/marquee-film.mjs
npm run build
WALLS=1 FRAMES=48 SIZE=1280 python tests/world/film.py
BATTLE=1 FRAMES=48 SIZE=960 python tests/world/film.py
```

### Mobile scaling

| Setting | Near tree radius | Near vehicle radius | Directional shadow | Planar reflection width |
| --- | ---: | ---: | ---: | ---: |
| Ultra Low | Mid mesh only near camera | 7 m | Contact shading | Off |
| Low | 6 m | 11 m | 512 | Off |
| Balanced | 12 m | 17 m | 1024 | Off |
| High | 19 m | 26 m | 1536 | 384 |
| Ultra | 27 m | 38 m | 2048 | 640 |
| Cinematic | 34 m | 50 m | 2048 | 960 |

Balanced is the medium setting. These are rendering budgets. Frame rate options are display caps. The renderer can adjust resolution and detail separately. Distant interiors are released, near facade groups and foliage use visibility and distance checks, and the compressed-byte cache is bounded. Empty lots, streets and skyline layers are shared within a district. These maps use spatial streaming of selected layers without simulating an entire city. The bridge, wet approaches and fountains share the same water and sky modules. Planar rendering is throttled to avoid recursive reflection passes. Other materials use environment lighting, including day and night Cycles probes for the two districts.

### Cinematic output and resumable jobs

```sh
"$BLENDER_PYTHON" blender/showcase/run.py inlet --project blender/showcase/inlet.blend --width 3840 --quality showcase --tiles 4 3 --resume --out artifacts/showcase/sunrise
node tools/assemble-regions.mjs artifacts/showcase/sunrise/inlet-showcase-3840-500-0001-regions
"$BLENDER_PYTHON" blender/showcase/run.py wheels --save --width 960 --preview 24 --out artifacts/showcase/avenue
"$BLENDER_PYTHON" blender/showcase/run.py botanical --save --prepare --out artifacts/showcase/avenue
"$BLENDER_PYTHON" blender/showcase/run.py botanical --project artifacts/showcase/avenue/botanical.blend --width 3840 --quality showcase --tiles 4 3 --resume --out artifacts/showcase/botanical
```

The street camera names are `botanical`, `wheels`, `crossing`, `davao`, `market`, `bgc`, `rain`, `after-rain` and `storm`. A saved project captures the actual asset state for a job. Always use the exact saved file and a new output folder when the scene or tile count changes. Completed regions have a PNG and JSON record. The assembler validates dimensions, bit depth and full coverage, then removes the denoising margins. Use whole frames where memory allows. Request `--width 7680` for 8K or `--frames 1 180` for a sequence. Preview sample overrides only apply to inspection frames. The standard, high and showcase presets cap adaptive sampling at 300, 400 and 500 respectively. The showcase configuration uses AgX, 16-bit RGB, OpenImageDenoise, threshold 0.005, 16 total bounces, 8 diffuse, 12 glossy, 12 transmission, 16 transparent and 4 volume. Cycles evaluates reflective and refractive caustics.

For an authorized GPU cloud instance run the probe first. Inspect the actual card, driver, CUDA library and Cycles render and bake result in its report. The device selector tries available backends and falls back to the CPU if a job fails. A backend compiled into Blender alone does not demonstrate GPU use. The development machine here exposed four CPU equivalents, 16 GiB of memory and no GPU device, NVIDIA driver, usable VRAM or CUDA library. The device check and measured bake metadata live under `docs/assets`.

### Localized FLIP and WebGL effects

Use the complete official Blender distribution for Mantaflow. The standalone binary supplies solver modules missing from some Python packages. Use a fresh output folder to regenerate the simulation.

```sh
blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/showcase/impact.py -- --resolution 96 --end 54 --out artifacts/splash96
cp artifacts/splash96/impact.json src/rendering/impact.json
```

The modular fluid bake stores the liquid grid and surface for editing and camera work. The game reads the extracted response in `src/rendering/impact.json` and scales pooled spray, foam, rings and droplets to motion and surface conditions. It does not run a fluid solver on a phone. The full cache is excluded from the game download.

### Validation

Start the built game on port 3000. Run the following with Chromium, Python Playwright and ffmpeg installed. Use a second terminal with `npm exec -- vite --port 5192` for the source-level cameras. The comparison tool requires a matching baseline capture saved under `artifacts/before`. Capture before changing assets, at identical resolution, camera, weather and simulation time.

```sh
npm test
python tests/world/touch.py
python tests/benchmark.py --field palma --weather day --preset 'Ultra Low' --seconds 9
python tests/benchmark.py --field prism --weather rain --preset 'Ultra Low' --seconds 9
export VITE_URL=http://127.0.0.1:5192
python tests/world/revisit.py
ARENA_URL=ws://127.0.0.1:3000/arena node tests/world/live-room.mjs
python tests/world/squad-browser.py
python tests/world/uhd.py
node tools/check-captures.mjs > docs/assets/battlefield-4k.json
FRAMES=1 SIZE=960 python tests/world/visual.py prism:grove:rain palma:garden:day prism:auto:golden palma:signal:night prism:grove:day
FRAMES=1 SIZE=960 python tests/world/visual.py prism:skyline:golden palma:corner:day prism:arcade:night palma:frontage:day prism:corner:day palma:arcade:golden
FRAMES=1 SIZE=800 python tests/world/visual.py prism:street:rain bucana:spans:golden
node tools/district-review.mjs
FRAMES=48 SIZE=640 python tests/world/film.py
```

The film advances a fixed simulation interval between captures and encodes playback at 24 fps. Playback speed is independent of measured rendering performance. Browser emulation cannot certify physical touch latency, memory pressure, thermal throttling or battery drain. Profile device builds on iOS and Android before choosing release defaults.


Each UHD capture includes a JSON record of the WebGL drawing buffer, simulation time and scene counters. Use `RESUME=1` only for unchanged shots. The 12 captures cover both city approaches, heavy damage, Colossus in combat, vegetation, vehicles, road paint, media façades and the bridge. The first seven detail frames and the six-second video-wall sequence precede the final atmospheric pass. The five battlefield and bridge frames include that pass. The separate nine 960-pixel Cycles previews illustrate an earlier asset checkpoint. Only the 4K inlet still used the 500-sample showcase configuration in this cloud run.

After making the native builds, run `node tools/check-world-build.mjs --native --android` to compare the hashes for all 24 GLB, WebP and MP4 resources in the offline file, web build, PWA cache inventory, both synced native projects, APK and AAB. See `docs/assets/packaged-world.json`. The Linux host can sync iOS resources but cannot build an Xcode archive. No store credentials or release keys are needed for the debug APK or unsigned bundle.

The [recorded measurements](engine.md#battlefield-rendering-measurements) separate software gameplay performance from fixed-time image capture. The BATTLE sequence is a six-second, three-shot render at 960 × 540 and 24 fps with the final cloud, shadow and wet road changes. It shows a Davao approach, the damaged BGC intersection and a Colossus encounter in a storm. The earlier WALLS sequence uses 1280 × 720. Both videos are silent.
