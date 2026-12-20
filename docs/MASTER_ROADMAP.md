# Project Titan roadmap

Last checked 20 December 2026. The first playable 3D slice is **Tidebreak**, a solo mission on a tropical coast. All 21 characters have distinct lobby models. Volt is the only playable humanoid in Tidebreak.

## Integration status

[Mobile rendering](https://github.com/nasrinaiv0/bratatat/pull/8) merged at `1c83022`, the [Blender 5 character pass](https://github.com/nasrinaiv0/bratatat/pull/9) at `754111c` and the [camera arena changes](https://github.com/nasrinaiv0/bratatat/pull/10) at `f862f5c`. The [automatic weather update](urban-pipeline.md#battlefield-lighting) builds on all three and shares a match clock across city clients using Auto.

[PR 2](https://github.com/nasrinaiv0/bratatat/pull/2) merged into the city and camera build. The Blender 5.3.1 character pass starts from `822a0a9`, including [PR 7](https://github.com/nasrinaiv0/bratatat/pull/7). The main lobby and Arcade now share the [21-model roster](../art/validation/Roster.jpg). Select **Characters** or open `/?mode=characters` to browse it. **Play as Volt** launches Tidebreak with the [playable Volt rig](../art/Volt.blend). City pilot stats and equipment remain independent of the viewer.

The [Bratatat studio](../art/Bratatat.blend) imports the real turntable geometry. Volt has an updated close mesh and baked materials. The other characters share the lighting work. The next art review should focus on close facial detail, high-motion joints and matching the other suits against the original sheets.

## Repository audit

At base `5036c0c` the application used Vite, JavaScript modules, HTML and CSS for a touch-first arcade game. `main.js` owns navigation, local saves, loadouts, rank, selection, round lifetime and optional camera consent. `arena.js` draws first-person encounters on a 2D canvas. `audio.js` synthesizes sounds. WebP scenery and sprite sheets live in `public/`. There was no general-purpose 3D world, Blender character pipeline or bone animation library. The initial draft added the Three.js turntable. `cache.js` writes the offline service worker, `offline.js` embeds a standalone game, and `server.js` serves static files and an in-memory WebSocket match queue. The package lock fixes JS versions. Use Node 24 and `npm ci`.

Original modes, equipment progression, arenas, interface and saves remain available. The new route loads its code and GLB when needed. The service worker also caches local assets for offline play. The host must support `/duel` upgrades for multiplayer. Opening the single-file edition provides solo play. Source masters, video and validation images stay outside the web bundle.

| Phase | Implemented or evaluated | Next evidence needed |
| --- | --- | --- |
| 1–2 | Audit and [source review](research/OPEN_SOURCE_INTELLIGENCE.md) covering browser and native engines, controllers, animation, rendering, multiplayer and physics | Recheck pinned versions and rights before changing dependencies |
| 3 | Blender 5.3.1 Stable, strict device probes and manual [GPU pipeline](GPU_CAPABILITIES.md) | Eligible NVIDIA host and separately authorized benchmark |
| 4–5 | Reference-based Volt master, two runtime meshes, maps, collision hull, 19 bones, five editable actions and lobby roster | Art review against source views, topology and hand contact review |
| 6–8 | Fixed-step movement, terrain-aware leg IK, gestures, arcade pulse interactions, health, animated Recon patrols, skimmer transfers | Refine hand contacts, feedback and defeat animation |
| 9–11 | Lagoon waves, swimming and diving, wakes, salvage, weather, sunlight, shadows, scalable reflections and three objectives | Physical-device inspection of waterlines, joints and shadows |
| 12 | Existing Online Duel now resolves timed inputs on the server and reconciles predicted scores | Tidebreak is local only. Shared-world synchronization needs separate design and tests |
| 13–14 | Six quality levels, dynamic resolution, [measurements](PERFORMANCE_REPORT.md), controller, browser and network tests | Real device performance, thermal soak, accessibility, motion and rig review |

## Next session

1. Read [test results](TEST_RESULTS.md), [known limitations](KNOWN_LIMITATIONS.md) and [animation matrix](CHARACTER_ANIMATION_MATRIX.md). Check the branch head and local changes before editing.
2. Run the [README](../README.md) build and the continuous route. Inspect the [master](../art/Volt.blend) and the [reference views](../art/validation/).
3. Profile the same route on a physical low-end phone and a discrete GPU. Compare frame-time percentiles and memory use at fixed device pixel ratios. A CPU renderer cannot resolve this release gate.
4. Review the first playable rig before expanding. Ghost needs a fitted hood and flexible cloak. Titan needs its own proportions, actuator limits and contact timings. Recon already flies as an NPC, but needs a flight controller for player input. Keep these silhouettes separate.

The working release is a development slice. No production content approval, platform certification or paid infrastructure activation has taken place.
