# Field lighting and mobile controls

[Palma Market at golden hour](assets/field-palma.jpg) · [Ninth Grove in rain](assets/field-prism.jpg)

These captures use the High preset on an 844 × 390 Chromium touch viewport with device scale factor 2. The first ran on the local server. The second ran from the standalone build with networking disabled.

## Play

Choose **Battlefields → Palma Market** and start **Practice**. Drag **MOVE**, turn with **AIM**, then hold **FIRE** or tap **Scope** without lifting your movement thumb. The sight moves to center independently of model sway. The HUD and server still use the same projected aiming pixel.

- **Graphics → Field lighting** is on by default. Unpainted first-person models use muted alloy. Detailed, unscoped models with a panel show the simulation's remaining charge. Painted skins keep their colors. New profiles start with neon electricity off. Saved preferences take precedence.
- **Controls → Actions → Tactical HUD** adds a scrolling compass, a bounded three-row elimination feed and city building outlines. In Capture and Domination, the cyan compass marker points to the virtual objective. Enemy visibility on the radar still depends on the game's team scan.
- Turning off **Motion effects** suppresses the new visual sway, reticle expansion and smoke. Footstep sound still follows distance traveled. Sound uses separate stereo responses for streets, interiors and open environments.
- Camera play retains the compact AIM and FIRE controls. The camera feed never enters the new grading or smoke passes. The effects use game state and procedural assets. They require no additional camera, microphone or location access.

## Code and cost

The [licensed source](../THIRD_PARTY_NOTICES.md#claude-of-duty) supplied the spring integration, seeded noise and random generator, audio response generation, lookup-table math and HUD patterns adapted in [src/field](../src/field). The art, gameplay rules, movement simulation and room protocol remain Bratatat's.

- [arena.js](../arena.js), [controls.js](../controls.js), [sight.js](../sight.js) and [combat.css](../combat.css) connect the visual springs, objectives and pooled feed to the existing game. The map path is built once per loaded city. The compass ticks move as a single strip.
- [view3d.js](../view3d.js), [models.js](../models.js) and [alloy.js](../alloy.js) share the coat texture across equipped models. The 96 × 56 display updates only when its value changes. A single instanced draw supports up to 12 drifting clouds and 36 impact puffs. Battery Saver and Low omit both the display and smoke.
- High, Ultra and Cinematic add one fullscreen pass for 3D districts. The 17³ RGBA lookup texture takes 19,652 bytes. The extra color and depth target scales with render resolution and costs more when multisampling is enabled. Falling below High releases it.
- [audio.js](../audio.js) creates one active Web Audio convolver. Its deterministic stereo responses are generated on demand, cached and limited to 560 ms. No audio downloads are needed.

## Validation

The production web build and all 104 world tests passed on Node 24.22.3. The movement and duel suites passed. In Chromium 156, the high-detail tests checked both camera perspectives, the live charge display after firing, the street reverb buffer and the offline rain scene. Separate reticle tests checked 1× and 3× projections. Simultaneous input passed on 844 × 390 and 390 × 844 touch viewports.

The hosted lobby transferred 432,447 bytes of JavaScript with its service worker disabled, up from 425,609 at `0ac3de1`. Both native asset trees matched all 88 files in `dist`. No signed native package was produced on this Linux host without the Android SDK, Xcode or signing identities.

The local 20-client room processed 640 inputs, refused a 21st seat and reconnected a client. Team voice relay, blocking and reporting passed with synthetic audio. Camera tests covered QR joining, manual codes, invite links, public matchmaking, location and camera denial, tracking loss, reconnection and revocation with simulated video and location. These tests used isolated browser contexts on one machine.

The simulation-only test exercised ten rooms of ten players each. The median tick took 0.605 ms and the 95th percentile took 1.815 ms. All 280 ticks stayed within the 25 ms budget. These timings exclude transport and serialization.

Chromium used ANGLE SwiftShader on the CPU. Three separate Low daylight Titan Hunt runs in Palma Market kept the full 844 × 390 drawing buffer. Each sampled about five seconds of simulation, with the simulation step capped on long frames.

| Run | FPS | Frame interval p95 | Frames | Elapsed wall time |
| --- | ---: | ---: | ---: | ---: |
| 1 | 3.73 | 300.0 ms | 47 | 12.32 s |
| 2 | 3.64 | 300.0 ms | 45 | 12.08 s |
| 3 | 3.80 | 283.4 ms | 46 | 11.83 s |

The median of 3.73 FPS was 7.7% below the [previous single sample](mobile-rendering.md#measurements) of 4.04 FPS. The median p95 interval improved from 333.3 to 300 ms. The synthetic camera test sampled one of two 800 × 400 clients at 10.10 FPS with a 426 × 213 drawing buffer. Short CPU runs are sensitive to host load and provide no evidence of a phone GPU speedup.

## Reproduce

Use Node 24, Python with Playwright, and Chromium. Run the following from the project root. The texture bake is deterministic and only needed after changing the generator.

```sh
npm ci
node tools/bake-field.mjs
npm run build
npm run test:world
npm run test:logic
python tests/camera.py
python tests/camera_rooms.py
node tests/world/live-audio.mjs
node tests/world/tick-budget.mjs
npx cap sync
```

Run `npm start` and use another terminal for the hosted checks. Run the benchmark by itself.

```sh
python tests/world/mobile-visual.py
python tests/world/reticle.py
python tests/world/multitouch.py
npm test
python tests/mobile_delivery.py
node tests/world/live-room.mjs
python tests/benchmark.py --field palma --preset Low --weather day --seconds 5 --output artifacts/field-palma.json
```

The [native release guide](camera.md#native-releases) covers the production HTTPS origin, platform build commands and signing. Physical phone testing is still needed for sustained frame rates, camera tracking, heat and battery.
