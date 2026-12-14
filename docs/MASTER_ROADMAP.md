# Project Titan roadmap

Last checked 14 December 2026. Development continues on [draft PR 2](https://github.com/nasrinaiv0/bratatat/pull/2), branch `codex/character-roster-360`. The first playable 3D slice is **Tidebreak**, a solo mission on a small tropical coast. The 21 entries in the lobby have distinct viewer models. Only Volt has a playable humanoid rig.

## Integration status

The draft started from `5036c0c`. While it was in development, [PR 3](https://github.com/nasrinaiv0/bratatat/pull/3) and [PR 4](https://github.com/nasrinaiv0/bratatat/pull/4) landed on `main`. A read-only merge check against `2ac16e6` found conflicts in 12 files, including the lobby, movement, server, dependency lock and tests. This branch's [mission replay](../art/validation/Mission.mp4) and measurements apply only to the draft.

Before merging, preserve Titan Protocol's city battles, native clients, reticle changes and multiplayer server while integrating the 3D lobby and coastal mission. Recheck the standalone build, both test suites and shared save data after reconciling the two app versions.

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
