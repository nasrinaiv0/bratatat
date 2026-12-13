# Urban expansion audit

Inspected the full tracked tree of nasrinaiv0/bratatat on codex/bratatat, including Android and Apple projects, shared match state, map importer, rendering, PWA, tests and both server adapters. Verified the upstream checkpoint c1a45ec9def10e6f523810f233078293e4b325e6. Its tree matches the cloud checkout at b57ba3b. The newer working copy adds the armory, graphics profiles and air traffic.

## Current systems and upgrade boundary

- Vite bundles vanilla ES modules and Three.js 0.187. The game uses a WebGL 2 world pass and a separate first-person rig with a transparent Canvas 2D reticle, pulse and hit effects. The lobby also uses real 3D models. Keep the same rendering client in the offline HTML file, PWA and Capacitor 9 apps. See [the engine comparison and benchmark](engine.md).
- The collection uses seven base models and 43 finish slots. IDs, coins, XP, inventory and rank persist under the bratatat storage key. Retain numeric equipment IDs, existing pilot styles and all saved fields. New settings have defaults. The character design pass is paused.
- The same JavaScript physics runs in local matches, Node and the D1 adapter. Room updates use WebSockets or HTTP, and authoritative room snapshots contain the match clock and event IDs. Keep geometry queries independent of Three.js. Never require Blender or a native graphics driver on the multiplayer server.
- Existing play paths include Drone Rush, Practice, Camera Rush, ranked duels, private squad matches and Titan Hunt. Camera Party and Boss Raid are listed in the lobby and still require transport integration at this checkpoint. Do not infer parity just from menu entries.
- The 21 initial districts use simplified OSM extracts or a reconstructed bridge deck. Urban roads are painted onto a plane. Buildings have facade meshes and solid collision footprints. The five smaller scenic arenas use illustrated backgrounds. Street dynamics, detailed interiors and an authored light cycle are missing at this point.
- Service worker generation enumerates dist. The standalone HTML originally embeds WebP files only. The Node static allowlist and hosted content types need GLB and nested asset support. Native clients bundle dist. The existing Playwright smoke test failed because it requires a visible fallback illustration, expects 294 items and targets the old arcade HUD. Replace those assumptions with checks of the loaded model, 301-item inventory, live input and state.

## Cloud environment

The Linux execution environment provides a 4-vCPU quota, 16 GiB RAM limit and approximately 27 GiB available workspace storage at audit. Verified headless Blender 4.3.2 with embedded Python 3.13.5, glTF export and Cycles. Blender enumerated only its CPU device. No DRM render node or NVIDIA device was present. Build tools include Node 24.22.3, Python 3.12, Chromium with SwiftShader, Java 21 and Android SDK 37. This machine cannot certify iOS builds or provide physical-device frame times.

## Safe integration

1. Preserve the existing field IDs and all original maps. Add separately selectable Davao and BGC slices. Treat the new roads, interiors and fictional brands as game design, clearly distinct from surveyed map data.
2. Author one metre per Blender unit. Export GLB with Y up, using X east and negative Z north in Three.js. Scripting and simulation use X east and Z north, with eye level 1.72 m. Emit collision and interaction metadata from the same scene description on both client and server.
3. Start with Davao. Check the spawn, signal behavior, interior and roof access, collision and daylight response before adding BGC. Use the same asset and simulation pipeline for the second district.
4. Test real inputs, offline caching, reconnect, navigation, modes, graphics and timing on the cloud renderer. Keep gameplay validation separate from optional visual detail. Retain software measurements and release gates for hardware validation. No production deployment or store submission.
