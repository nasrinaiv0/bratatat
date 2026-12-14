# Bratatat Camera validation report

The starting point was commit `c5982b9` of `nasrinaiv0/bratatat`. The camera changes include the reticle alignment update from `2ac16e6`. The release archive contains the edited project, built web app, standalone HTML, Blender scene, generated preview and camera test screenshots. It has no live venue, production credentials, phone recordings, signed binaries or deployed server. The build is suitable for controlled testing. Store release remains open.

## Camera experience

**Online → Camera Party** now offers a private lobby QR, an in-game invitation scanner and public matchmaking. The host shares a short code or link as a fallback. Two to six consenting players compete using floating virtual rings on live rear video. No printed markers are required. Virtual positions do not represent real-world positions. The optional **Play a tag duel** choice preserves the original two-player QR marker game.

A room invitation does not open the recipient’s location watch or start the game. The server verifies each participant's current venue before play. Public rooms start automatically. Private rooms require host start and all players ready. The camera feed and lighting sample stay on the device. Temporary GPS fixes stay out of room state and snapshots.

## Implementation and modified files

| Area | What changed | Files |
| --- | --- | --- |
| Camera rooms | Invite generation and local decoding, same-service validation, camera and location lifecycle, consent, private roster, public queue, live virtual rings and readiness | `src/ar/invite.js`, `src/ar/camera.js`, `src/ar/party-ui.js`, `src/ar/party.css`, `src/ar/lobby.js`, `main.js`, `rooms.js`, `rules.js`, `sight.js` |
| Camera and controls | Rear camera, tag calibration, quaternion motion filtering, center aim, spring recovery, zoom, configurable AIM and FIRE, edge meters, drone menu and consent | `main.js`, `arena.js`, `tilt.js`, `controls.js`, `combat.css`, `preferences.js`, `src/ar/session.js`, `src/ar/decoder.js`, `src/ar/marker.js` |
| Rendering | Gloved view model, surface maps, exposure and color estimate, adaptive resolution, six quality levels, configurable frame cap and effects | `view3d.js`, `sight.js`, `models.js`, `alloy.js`, `graphics.js`, `src/ar/hands.js`, `src/ar/light.js`, `src/rendering/planar.js`, `src/rendering/weather.js`, `public/alloy.webp`, `public/grain.webp` |
| Rules | 5v5, free-for-all, flag capture, domination, cooperative Titan raid, server collisions, 100 HP and 100 armor in multiplayer, pickups, respawns, six companion roles with 150 HP | `rules.js`, `colossus.js`, `src/physics/combat.js`, `src/missions/objectives.js` |
| Networking | Signed anonymous seats, bounded input sizes, 40 Hz simulation, reconnect, compression, server checks, bounded latency compensation, private rooms and venue matching | `server.js`, `rooms.js`, `online-api.js`, `network.js`, `src/ar/access.js`, `src/ar/zones.js` |
| Sound | Game feedback and opt-in team audio with mute, match blocking and report metadata | `audio.js`, `src/ar/voice.js`, `src/ar/voice-relay.js` |
| Native setup | Region selection and platform permissions | `native.js`, `android/app/src/main/AndroidManifest.xml`, `ios/App/App/Info.plist` |
| Operator and art tools | Private venue generator, mesh export, shared surface maps and Cycles preview | `tools/venue.mjs`, `tools/armory-export.mjs`, `tools/armory-bake.py`, `tools/armory-pack.mjs` |
| Verification | Browser, server, gameplay, voice and timing checks | `tests/camera_rooms.py`, `tests/world/camera-rooms.test.js`, `tests/camera.py`, `tests/world/arena.test.js`, `tests/world/live-room.mjs`, `tests/world/live-audio.mjs`, `tests/world/tick-budget.mjs` |
| Documentation | Setup, release instructions, report, and the four measurements linked below | `README.md`, `docs/camera.md`, `docs/camera-report.md`, `docs/benchmarks/` |

## Verification results

- All 80 Node tests passed, including the seven reticle checks. Six cover the group invitation format, readiness, venue isolation, public countdown, capacity, host migration, departure, scoring and suspension. The original 53 passed before development. The extra tests cover tag geometry, eligibility, privacy, server validation, damage, cooldowns, room rules, a co-op victory, graphics and input size limits.
- The group browser test exercised a rendered QR, the local scanner, a private three-player game, public auto-start, reconnection, canceled scans and location revocation with synthetic video and GPS. The six-player capacity check ran in the server test.
- Two isolated Chromium contexts used synthetic QR video and location with a real local Node service. Camera and location denial, solo AIM and FIRE, utility deployment, teardown, matchmaking, tag loss, resumption, an off-tag miss, a forced socket disconnect, reconnection, on-tag damage and location revocation passed.
- Multi-touch movement, simultaneous aim and fire, weapon switching, zoom and vehicle controls passed in Palma Market and Ninth Grove. A regression where old partial saves inherited the camera loadout was fixed before this run. Standalone HTML and offline PWA tests passed.
- The audio integration test passed with synthetic packets. It checked invalid session rejection, team isolation, reporting and blocking. It did not measure microphone quality.
- Vite built successfully with a large chunk warning for the 1.41 MB main JavaScript bundle, about 450 kB gzipped. Capacitor synced both projects. All 62 distributed files matched the corresponding iOS and Android copies byte for byte. Both permission manifests parsed successfully.
- Blender 4.3.2 reopened the saved 26-object scene. The CPU Cycles preview uses an adaptive 320-sample cap. The original seven fictional meshes and 301 finish slots remain stylized. These assets use shared surface maps and do not match photorealistic AAA assets.

## Measurements

The measurements below were recorded before integrating the reticle alignment update. They describe the original camera build.

| Check | Observed result | Scope |
| --- | --- | --- |
| [Tag duel](benchmarks/camera-benchmark.json) | 9.46 FPS, median frame time 100 ms, p95 183.4 ms | Chromium 156, SwiftShader, two synthetic video clients, 48 frames on one client, 800 × 400 viewport, 426 × 213 final render size |
| [Titan Hunt](benchmarks/titan-bridge.json) | 4.72 FPS, median 200 ms, p95 250.1 ms | SwiftShader, Low preset, 844 × 390, 45 frames on Bucana Bridge |
| [Simulation](benchmarks/tick-budget.json) | Median 0.731 ms, p95 4.645 ms, max 21.957 ms, zero of 280 ticks over 25 ms | Node 24.22.3, ten concurrent 5v5 rooms with nine CPU pilots per room, excluding network, copying and serialization |
| [Local room](benchmarks/camera-release-room.json) | 20 WebSocket clients, 640 inputs, 140 simulated shots, extra seat rejected and reconnect passed | General 10v10 service with local loopback networking |

The browser used CPU software rendering. Neither browser test met 30 FPS. The real device frame rates, camera alignment, motion latency, sustained temperatures and wide-area network behavior are unknown. The timing run establishes computation cost under this workload only.

## Remaining release work

1. Provide an authorized venue and a trusted HTTPS and WSS deployment. Group rooms support 2–6 stationary players. The optional printed-tag mode supports two. Larger teams and the Titan encounter use the virtual arenas. Physical gameplay does not support free movement, markerless shared world tracking, calibrated depth, surface occlusion or physical obstacle warnings.
2. Qualify on real iOS and Android hardware. Test weak signals, interruptions, both landscape orientations, motion permissions, lighting, battery use, sustained load and audio routing. The current renderer uses WebGL 2 in the system WebView. There is no dedicated native ARKit, ARCore or Metal implementation.
3. Test operational scaling, privacy and abuse controls before public rollout. The Node service stores rooms in one process. Printed tags can be copied. The server cannot prove that a client actually saw a tag or supplied a genuine location. Account identity, durable moderation, device attestation and distributed matchmaking remain open.
4. Complete native builds and signing using the [platform commands](camera.md#native-releases). The Android release attempt reached Gradle with JDK 21 and stopped because the Android SDK was absent. SDK licenses were left unaccepted. This Linux environment has no Xcode. No AAB, APK or IPA was produced.
