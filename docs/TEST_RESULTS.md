# Project Titan test record

Run from the repository root with Node 24, Python 3, Python Playwright and Chromium. Use FFmpeg with libx264 for recording. All checks below ran on Linux in the development worker. The browser used software WebGL. A browser camera simulation does not certify a physical camera or phone.

## Reproduce

```sh
npm ci --ignore-scripts
npm run build
npm run test:logic
npm run test:world
npm start
```

Use a second shell for browser tests. Keep the duel queue empty before either duel test and run those two tests separately. Use a fresh directory for recordings.

```sh
python tests/arcade-play.py
python tests/movement.py
python tests/mobile.py
python tests/rotation.py
python tests/character_lobby.py
python tests/glass.py
python tests/locations.py
python tests/duel.py
python tests/duel-network.py
python tests/tide-ui.py
python tests/tidebreak.py --record /tmp/tidebreak-frames
python tests/tidebreak.py --offline
python tests/tidebreak.py --offline --mission --record /tmp/mission-frames
python tests/tide-benchmark.py --levels 0 1 --output /tmp/tidebreak-benchmark.json
```

## Main lobby characters on 20 December 2026

The main lobby and Arcade passed `tests/character_lobby.py` in Chromium using software WebGL. The test covers character filters, wrapped browsing, selection across reloads and both games, the direct picker URL, separate game saves, touch rotation in a portrait viewport, keyboard rotation, entering Tidebreak as Volt and the WebGL-disabled portrait fallback.

`tests/rotation.py` exercised the 21 entries and a full turn. The asset checks in `tests/turntable.mjs`, all 145 world tests and the logic suite passed. `tests/lobbies.py` passed for the hosted build and standalone file. `tests/play.py` passed for the standalone city match and the offline PWA. The synthetic camera check `python tests/camera_showcase.py --models 2 --quality Low --density 1` loaded an articulated glove, baked equipment and airborne targets after the glTF loading change.

A separate Chromium sweep checked toolbar clearance and button hit targets in 425 viewport cases with a returning profile. Eight regression sizes are in the lobby test. To check an installed copy, start on `6c62471` and let the game cache, switch the same origin to the new build, then reopen online. Wait for the new service worker to activate and reload offline. This upgrade kept Ghost selected and preserved both balances. The previous lobby can appear during the first online update. Clearing site data would erase saves.

## Automatic weather

On 20 December 2026, `cbea66e` combined the weather changes with the newer camera arena at `f862f5c`. The production and standalone builds, all 145 world tests, five gameplay suites and 21 turntable checks passed. Both clients in `tests/world/auto-weather.py` saw daylight change to blue hour after 26 seconds. The 20-seat room test verified 640 inputs and a reconnect. The 5v5 camera transport test processed 750 frames and rejoined without bot replacement.

The cached PWA and standalone HTML retained the manual weather selection. Tidebreak passed its offline movement, water and weather controls check. The two-client camera duel and cooperative Titan encounter passed with synthetic camera, location and orientation inputs.

### Results before camera integration, 16 December

The initial weather build used `754111c`. The production and standalone builds, all five logic suites, 122 world tests and 21 turntable mesh checks passed. Vite still flags the two largest chunks.

- `tests/world/forecast.test.js` checks shuffled decks, timing bounds, manual overrides, interrupted playback, server snapshots, daylight, rain and solar direction. The shuffle test samples 30 minutes of simulation for each of 64 seeds in each environment.
- In Chromium, City Patrol shifted from cloudy daylight to golden hour at 34 seconds. In a separate Tidebreak session the first change began at 31 seconds and went from night to rain. The Tidebreak capture used a controlled frame clock. These timings describe the simulation.
- `node tests/world/live-room.mjs` verified a common seed across 20 clients, 640 inputs and a reconnect. Two independent Chromium players in Ninth Grove both saw night change to high wind. The first attempt timed out during concurrent video capture. The pair passed in isolation.
- The menu fit nine viewport sizes from 568 × 320 through 1440 × 900, including rotated phone layouts. A saved `local` default opened in Auto and an explicit Map default selection persisted across a reload. Cached and standalone builds retained manual rain. The portrait Tidebreak icon was visible at 390 × 844. The offline mission reached all three relays in 146 simulated frames.

To repeat the weather browser checks, run one command at a time with the local server running.

```sh
python tests/play.py
python tests/mobile_delivery.py
python tests/tide-ui.py
python tests/tidebreak.py
python tests/tidebreak.py --offline --mission
python tests/world/squad-browser.py
node tests/world/live-room.mjs
python tests/world/auto-weather.py
node tests/world/live-camera.mjs
python tests/camera_battle.py
```

## Blender 5 character pass on 16 December 2026

Checked the integrated build based on `822a0a9` with Three.js 0.187.0. Standard builds produced the hosted game and standalone HTML. Vite still reports a large bundle.

- All five `npm run test:logic` scripts and all 87 `npm run test:world` cases passed. The integrated browser checks passed rotation, fallback, 390 × 844 and 1440 × 900 button fills, and hosted and offline lobby navigation.
- `python tests/tidebreak.py --mission --offline` linked all three relays in 146 simulated frames. `python tests/tidebreak.py --level 1 --record /tmp/volt-frames` exercised the updated near mesh and returned to idle after rain, a dive and a swim. The [recording](../art/validation/Tidebreak.mp4) contains 135 gameplay frames at 896 × 504 and 8 fps. This is fixed-step playback. See [performance](PERFORMANCE_REPORT.md) for wall-clock results.
- `node tests/turntable.mjs` checked finite positions, normals, index ranges, UVs, material data and painted plate winding. All 21 exports passed. The [roster sheet](../art/validation/Roster.jpg) contains 24 unclipped WebGL captures. Checked the review gallery with live WebGL in Chromium and with WebGL disabled and networking offline at phone width.
- `tests/studio.py` reopened the Blender 5.3.1 [hero project](../art/Bratatat.blend) and matched the 69 groups against the current JavaScript geometry. Texture packing, two UV maps and adaptive 500-sample Cycles settings passed. The [studio instructions](../tools/blender/README.md#bratatat-and-the-character-gallery) include the exact command. Ghost, Pyra, Shield Drone and Colossus were also checked with five-sample proofs.
- The [Volt rig](../art/Volt.blend) produced finite deformed positions in nine samples from each of the five actions. Khronos glTF Validator reported zero errors, four warnings and seven informational notices. Two warnings cover the runtime tangent frames and two cover the skinned children of the identity `VoltRig` node. Three.js computes the frame from the UVs and surface derivatives. The pose solver moves the common scene root. Unsampled poses and other renderers still need review.

## Earlier results

The fresh-checkout pass through `f361160` repeated the production build, five logic suites, offline mission, hosted movement script and `npm test`. The arcade smoke test reached Wave 6. Opening the committed `art/Volt.blend` with script auto-execution disabled in Blender 5.3.1 confirmed four meshes, 19 bones, five actions and 500 adaptive Cycles samples. The remaining results below describe earlier checks on the same draft.

| Check | Result and coverage |
| --- | --- |
| Clean archive install, Vite build and standalone writer | Passed with the pinned npm versions, using ignored lifecycle scripts. Vite reports a main chunk size warning |
| `npm run test:logic` | Passed all five scripts. First-person movement, fixed-step traversal, foot planting, rig sampling, Recon flight and reactions, mission and duel rules |
| `tests/field.mjs` | Passed one 35.07 s simulated circuit without player resets. Walked, turned, ran, sprinted, jumped over a crate, landed, crouched, crawled, vaulted, equipped and used the arcade prop, recharged, signaled, traversed the pier, mounted, drove and dismounted, swam ashore, returned to dive and completed all three links. The test also checks finite rig transforms, positional continuity, a wrist attachment and actual water impulse state. It drives the simulation via controller inputs without rendering |
| `tests/tidebreak.py` | Passed hosted and offline. Keyboard and pointer events enter the real UI. Tested pause, movement, jump, prone, relay, pulse counter, reload, emotes, swimming, diving, rain and exit onto sand |
| `tests/tidebreak.py --offline --mission` | Passed in headless Chromium at Low, using the standalone build with network access disabled. Keyboard inputs linked the beach and pier relays, boarded and drove the skimmer, dismounted, swam, dived and linked the submerged relay. The game displayed “Signal restored” and reported three links in 18.0 simulation seconds |
| `tests/tide-ui.py` | Passed in emulated touch portrait and on desktop. Tests action and gesture reassignment, saved FOV and sensitivity, touch stick, emote and toggle, leaving, restarting from the lobby, High scene and orbit. No reported JS or WebGL errors |
| Preset module smoke | All six presets rendered in Chromium with the coast, weather and water modules. Cinematic resize and submersion checked. See [rendering architecture](RENDERING_ARCHITECTURE.md) |
| Solo and offline | `npm test` passed standalone, installed offline, unlock persistence, pause, boss and Wave 6 reward screen |
| `tests/glass.py` | Passed at 390 × 844 with touch and 1440 × 900 with a mouse. Checks the computed backgrounds of controls and their pseudo-elements for gradients across menus, arena and character pickers, the arcade HUD, Tidebreak and the emote wheel |
| Existing UI and modes | Movement, phone layout, simulated camera, stream cleanup, borderless controls, location changes, 360° mouse, touch and keyboard rotation, all 21 lobby models and WebGL-disabled fallback passed |
| Duel | Two-browser match and delayed, missing and disconnected client checks passed. The [network test](NETWORKING.md) describes the application-level delay model |
| Blender | 5.3.1 build and GLB validation passed. The armature has 19 joints, five stored actions and 567 total frames. A separate comparison of the 10,773 posed joint locations against the exported animation samples found less than 0.008 mm maximum discrepancy |
| Cycles | CPU probe and all five [render views](../art/validation/Volt-renders.json) completed. Required GPU, OptiX and CUDA each failed closed on the CPU worker, as expected |
| Blender simulations | Fluid data and mesh bake, rigid case descent and cloth displacement passed. The 20-frame validation has 66,616 surface faces at its last frame. See the [still](../art/validation/Salvage.png) and [motion data](../art/validation/Salvage.json). Offline fluid and cloth results may vary with thread scheduling |
| GPU workflow | YAML, actionlint 1.7.9 and shell syntax checks passed. Installer checks included a corrupt download and a pre-existing destination. The verifier rejected missing NVIDIA hardware. No Actions job ran |

## Visual evidence and limitations

The four Tidebreak screenshots and complete mission replay show the flat controls from `deb140a`. The shorter movement and emotes video shows the updated Volt model on Medium.

- [High preset](../art/validation/Tidebreak-high.jpg), [front orbit with the pulse prop](../art/validation/Tidebreak-orbit.jpg), [portrait touch](../art/validation/Tidebreak-phone.jpg) and [gameplay video](../art/validation/Tidebreak.mp4). The video is a sequence of 135 actual browser screenshots with an explicitly stepped animation clock. Playback is 8 fps, lasting 16.875 seconds. It has no audio track.
- [Complete mission replay](../art/validation/Mission.mp4) and [skimmer frame](../art/validation/Tidebreak-skimmer.jpg). The 146 frames include the initial idle and final result. FFprobe reported 896 × 504 H.264, 8 fps and 18.25 seconds of playback. The test advances the game clock in 125 ms intervals. For measured frame times see the [performance report](PERFORMANCE_REPORT.md).
- During the first run the lobby lost keyboard focus while switching models, a borrowed CSS class hid a button, and an unfogged sky showed through the underwater horizon. The fix keeps the canvas focusable while loading, isolates the new controls and uses the underwater fog color for distant rays. The offline timeout was also increased to accommodate slower startup. Repeated checks passed.
- This is engineering validation of a vertical slice. Visual comparison is manual. There is no pixel-accuracy guarantee, physical-device FPS certification, soak test, full ragdoll test or sign-off on every joint and interaction. See [performance](PERFORMANCE_REPORT.md) and [limitations](KNOWN_LIMITATIONS.md).
