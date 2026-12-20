# Bratatat · Firegun play

A touch and desktop arcade game with first-person drone rounds and a third-person coastal mission. Seven original loadouts each have 42 finishes, including the original finish. All 294 combinations are searchable by model and finish, with five rarity tiers. Unlocks cost in-game coins only.

## Play

- Launch Drone Rush from the lobby. Tap or hold directly on drones. On desktop, aim with the mouse and click or hold Space. R or the charge counter reloads. Esc pauses solo play.
- Survive to face the first boss at the end of wave five. Green drones restore a heart, shielded drones absorb extra hits and the boss costs three hearts if it escapes. Practice has unlimited health and no rewards.
- Select the mode card above Play for real-time Online Duel. Two active clients on the same server are needed. In a private preview, test with two separate browser profiles. Matchmaking picks the nearest available MMR. Both players have the same scoring, shot rate and target sequence for 45 seconds.
- Camera background is opt-in through Settings. It uses local video only, with screen-space targets. It does not map or track physical objects. No audio or camera stream is sent to the server.
- Every 100 XP earns one star. Every five stars advance your rank until General. Destroyed drones give 5 XP, a cleared wave adds 10 and a duel win adds 50. Each XP gives two coins. Progress lives in this browser's local storage and is separate between the standalone file and the hosted version.

## Tidebreak · Project Titan

[![Volt at the lagoon on High](art/validation/Tidebreak-high.jpg)](art/validation/)

Choose **Tidebreak** on the mode card, use **Tidebreak 3D** in the desktop lobby, or open [the local mission](http://localhost:3000/?mode=tidebreak) after starting the server. This solo vertical slice loads Volt's skinned GLB on demand. The other experiences remain playable from the mode picker.

**Link three relays** in order. Approach the gold ring on the beach, follow the pier to its far end, then dive to the relay under the lagoon. The arrow and distance track the current relay. The red skimmer is moored beside the pier. Approach it to board and interact again to get off. The two Recon drones respond to signals. A depleted shield sends Volt back to shore.

| Default controls | Action |
| --- | --- |
| WASD or arrows, Ctrl, Shift | Move, walk, sprint |
| Drag, scroll | Orbit, adjust follow distance |
| Space | Jump or traverse a low crate or ledge while moving towards it |
| C, Z | Crouch or dive, go prone or crawl. Press C during a sprint to slide |
| E, Q | Interact, send a survey pulse |
| F, X or right mouse, V or left mouse, R | Toggle the pulse prop, focus, tag a drone, recharge |
| G or 1–8 | Open the emote wheel or perform a gesture while idle |
| Escape, weather button | Pause, cycle through Auto, Clear, Rain and Night |

Tidebreak starts in **Auto**. The icon shows the current weather. Clear, Rain and Night appear in a random order, changing every 24–40 seconds of mission time. Tap the weather button to hold a particular condition. Cycle back to **Auto** to rejoin the running forecast. Pausing freezes the forecast.

On touchscreens, drag the left pad to move, drag the view to look around, and use the action buttons. The largest stick deflections sprint. **Settings → Tidebreak controls** adjusts sensitivity, field of view, action keys and gestures. Assigning an occupied slot swaps the two entries. Six presets range from Low to Cinematic. Choose a preset before entering the mission. The 3D scene needs WebGL 2. The original modes remain available if 3D cannot start.

[Complete mission](art/validation/Mission.mp4) · [Movement and controls](art/validation/Tidebreak.mp4) · [Editable Volt master](art/Volt.blend) · [Game asset](public/volt.glb) · [Blender build](tools/blender/README.md) · [Project status](docs/MASTER_ROADMAP.md) · [Checks](docs/TEST_RESULTS.md) · [Measurements](docs/PERFORMANCE_REPORT.md) · [Limitations](docs/KNOWN_LIMITATIONS.md)

Both captures play actual browser frames at a fixed simulation rate of eight frames per second. Wall-clock performance is measured separately.

## Character lobby

[All 21 models](art/validation/Roster.jpg) · [Bratatat portrait](art/validation/Bratatat-portrait.png) · [Volt portrait](art/validation/Volt-studio.png) · [Blender projects and optional gallery build](tools/blender/README.md#bratatat-and-the-character-gallery)

New players start with **Bratatat**, a human hero in red and white armor with a glowing orange chest core. Choose **Characters** in the main lobby or tap the name under the model in Arcade. **All 21** includes Bratatat, ten operators, five robots and mechs, and five drones. Both lobbies share your choice by name on this device. Use `/?mode=characters` to open the picker directly.

Drag horizontally with a mouse or finger to turn the model through 360°. With the model focused, arrow keys turn 15° at a time and Home returns to the front. In the main lobby the side arrows browse the active category. In Arcade the side arrows always switch weapons.

Character selection is cosmetic. The main lobby's **Pilot** tab controls your city pilot and **Gun** controls equipment. Arcade's Drone Rush, Practice and Online Duel remain first person. **Play as Volt** launches Tidebreak, which currently uses Volt. Operators share a two-handed pose and a stylized blaster. Its default colors match each suit and Arcade loadouts tint it. Robots, mechs and drones have their own equipment. Without WebGL 2, the picker still shows portraits and Arcade retains swipeable weapon artwork.

The models in `characters/` are procedural reconstructions of the supplied concept sheets. They use generated face textures and a local thumbnail sheet in `public/`. The hosted and standalone builds include all of these assets. The viewer builds only the selected model, batches parts by material and redraws on changes.

## Run

Use Node 24. From this folder run `npm ci`, `npm run build`, then `npm start`. Open http://localhost:3000/?mode=arcade. Set PORT to change the listener. The production server serves dist and WebSocket traffic on /duel and /arena. Use HTTPS and forward WebSocket upgrades on both paths for remote hosting. Use a single server process for a shared queue.

The build also writes Bratatat.html. Open it in a modern desktop browser for standalone solo play. No CDN or server is required. For installed mobile use, load the hosted version online over HTTPS once to let the service worker cache all assets, then add it to your home screen. Offline storage availability depends on browser settings.

## Scope

This is a casual multiplayer implementation. The server reconstructs the active targets from timed inputs, bounds the camera projection and resolves scores. The client reconciles its predicted HUD with acknowledgements. MMR lives on the device. See [networking](docs/NETWORKING.md). There is no account service, cross-device synchronization, anti-cheat or public hosting included. The first-person view shares a stylized blaster with per-loadout color and size changes. The armory contains seven distinct side-view designs.

## Checks

Run `npm run test:logic` for the local controller, animation, patrol and duel rules. Run `python tests/tidebreak.py`, `python tests/tidebreak.py --offline` and `python tests/tide-ui.py` for the browser route, offline copy, controls, phone layout and High preset. The [test report](docs/TEST_RESULTS.md) covers capture and profiling commands. The [license inventory](THIRD_PARTY_NOTICES.md) covers direct and transitive dependencies.

With the server running on port 3000, Python Playwright and Chromium installed, run `python tests/arcade-play.py` for offline loading, unlocking, persistence, pause, waves, boss and results. Run `python tests/duel.py` against an empty queue for a real-time two-browser duel. The browser tests use local Chromium. Third-party notices for Three.js and the included fonts and icons are in public/credits.txt.

Run `python tests/character_lobby.py` for main-lobby selection, filters, the direct link, touch rotation in a rotated viewport, loadout isolation across lobbies and the shortcut into Volt's mission.

Run `python tests/rotation.py` to check the default hero, a full turn, mouse, touch and keyboard input, all 21 character selections, saved selection, navigation, and the fallback when WebGL 2 is unavailable.

Run `python tests/mobile.py` to check a simulated camera, stream cleanup, settings, matchmaking cancellation, and hit targets across eight viewport sizes. This does not verify camera hardware or permissions on a physical phone. The standalone test supplies the downloaded HTML as the sole response while the browser is offline.

Run `python tests/glass.py` to check for borderless buttons and gradient-free controls in the lobby, armory, ranks, dialogs, arcade and Tidebreak on desktop and phone layouts.

## Philippine arenas and sound

Select **Arena** in the lobby to switch between Mayon Volcano, El Nido’s Big Lagoon, the Chocolate Hills, Batad’s rice terraces, Neon City and your live camera. The four Philippine scenes are generated landscape illustrations inspired by real places. Drone Rush and Practice use your saved selection. Online duels use the city by default. The solo maps are included in both offline editions.

Settings includes a master volume slider and independent sound and motion switches. Shot, impact and reward sounds are synthesized locally. Turning motion off disables flash bursts, camera kick, blast clouds and animated recharge movement. Use `python tests/locations.py` with the local server running to verify offline scene changes and hit registration.
