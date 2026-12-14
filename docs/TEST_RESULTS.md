# Project Titan test record

Run from the repository root with Node 24, Python 3, Python Playwright and Chromium. Use FFmpeg with libx264 for recording. All checks below ran on Linux in the development worker. The browser used software WebGL. A browser camera simulation does not certify a physical camera or phone.

## Reproduce

```sh
npm ci --ignore-scripts
npm run build
npm run test:logic
npm start
```

Use a second shell for browser tests. Keep the duel queue empty before either duel test and run those two tests separately. Use a fresh directory for recordings.

```sh
python tests/arcade-play.py
python tests/movement.py
python tests/mobile.py
python tests/rotation.py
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

## Results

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

The four Tidebreak screenshots and complete mission replay show the flat controls from `deb140a`. The shorter movement and emotes video documents the earlier UI.

- [High preset](../art/validation/Tidebreak-high.jpg), [front orbit with the pulse prop](../art/validation/Tidebreak-orbit.jpg), [portrait touch](../art/validation/Tidebreak-phone.jpg) and [gameplay video](../art/validation/Tidebreak.mp4). The video is a sequence of 135 actual browser screenshots with an explicitly stepped animation clock. Playback is 8 fps, lasting 16.875 seconds. It has no audio track.
- [Complete mission replay](../art/validation/Mission.mp4) and [skimmer frame](../art/validation/Tidebreak-skimmer.jpg). The 146 frames include the initial idle and final result. FFprobe reported 896 × 504 H.264, 8 fps and 18.25 seconds of playback. The test advances the game clock in 125 ms intervals. For measured frame times see the [performance report](PERFORMANCE_REPORT.md).
- During the first run the lobby lost keyboard focus while switching models, a borrowed CSS class hid a button, and an unfogged sky showed through the underwater horizon. The fix keeps the canvas focusable while loading, isolates the new controls and uses the underwater fog color for distant rays. The offline timeout was also increased to accommodate slower startup. Repeated checks passed.
- This is engineering validation of a vertical slice. Visual comparison is manual. There is no pixel-accuracy guarantee, physical-device FPS certification, soak test, full ragdoll test or sign-off on every joint and interaction. See [performance](PERFORMANCE_REPORT.md) and [limitations](KNOWN_LIMITATIONS.md).
