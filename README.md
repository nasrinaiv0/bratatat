# Bratatat · Firegun play

A first-person arcade drone game for touch and desktop. Seven original loadouts each have 42 finishes, including the original finish. All 294 combinations are searchable by model and finish, with five rarity tiers. Unlocks cost in-game coins only.

## Play

- Launch Drone Rush from the lobby. Tap or hold directly on drones. On desktop, aim with the mouse and click or hold Space. R or the charge counter reloads. Esc pauses solo play.
- Survive to face the first boss at the end of wave five. Green drones restore a heart, shielded drones absorb extra hits and the boss costs three hearts if it escapes. Practice has unlimited health and no rewards.
- Select the mode card above Play for real-time Online Duel. Two active clients on the same server are needed. In a private preview, test with two separate browser profiles. Matchmaking picks the nearest available MMR. Both players have the same scoring, shot rate and target sequence for 45 seconds.
- Camera background is opt-in through Settings. It uses local video only, with screen-space targets. It does not map or track physical objects. No audio or camera stream is sent to the server.
- Every 100 XP earns one star. Every five stars advance your rank until General. Destroyed drones give 5 XP, a cleared wave adds 10 and a duel win adds 50. Each XP gives two coins. Progress lives in this browser's local storage and is separate between the standalone file and the hosted version.

## Character lobby

New players start with **Bratatat**, a human hero with realistic proportions, red and white armor and a glowing orange chest core. Select the name under the model to open the 21-character roster. Bratatat has a separate entry above the original ten operators, five robots and mechs, and five drones. The game saves your choice by name, so returning players keep their selected character.

Drag horizontally with a mouse or finger to turn the model through 360°. With the model focused, arrow keys turn 15° at a time and Home returns to the front. Use the side arrows or the loadout slots to switch equipment.

Character selection is cosmetic, saves on this device and applies to the lobby. Matches remain first person. The operators share a two-handed pose and a stylized blaster. Its default colors match each suit and other loadouts tint it. Robots, mechs and drones have their own equipment. The 3D viewer requires WebGL 2. Browsers without it retain the swipeable weapon artwork.

The models in `characters/` are procedural reconstructions of the supplied concept sheets. They use generated face textures and a local thumbnail sheet in `public/`. The hosted and standalone builds include all of these assets. The viewer builds only the selected model, batches parts by material and redraws on changes.

## Run

Use Node 22.12+ or Node 24. From this folder run `npm ci`, `npm run build`, then `npm start`. Open http://localhost:3000. Set PORT to change the listener. The production server serves dist and WebSocket traffic on /duel. Use HTTPS and forward WebSocket upgrades on that path for remote hosting. Use a single server process for a shared queue.

The build also writes Bratatat.html. Open it in a modern desktop browser for standalone solo play. No CDN or server is required. For installed mobile use, load the hosted version online over HTTPS once to let the service worker cache all assets, then add it to your home screen. Offline storage availability depends on browser settings.

## Scope

This is a casual multiplayer implementation. The server coordinates match timing, unique target IDs, scoring and results. Client-reported hits and locally stored MMR are trusted. There is no account service, cross-device synchronization, anti-cheat or public hosting included. The first-person view shares a stylized blaster with per-loadout color and size changes. The armory contains seven distinct side-view designs.

## Checks

With the server running on port 3000, Python Playwright and Chromium installed, run `npm test` for offline loading, unlocking, persistence, pause, waves, boss and results. Run `python tests/duel.py` against an empty queue for a real-time two-browser duel. The browser tests use local Chromium. Third-party notices for Three.js and the included fonts and icons are in public/credits.txt.

Run `python tests/rotation.py` to check the default hero, a full turn, mouse, touch and keyboard input, all 21 character selections, saved selection, navigation, and the fallback when WebGL 2 is unavailable.

Run `python tests/mobile.py` to check a simulated camera, stream cleanup, settings, matchmaking cancellation, and hit targets across eight viewport sizes. This does not verify camera hardware or permissions on a physical phone. The standalone test supplies the downloaded HTML as the sole response while the browser is offline.

Run `python tests/glass.py` to check for borderless buttons in desktop and phone layouts across the lobby, armory, ranks, dialogs, and game.

## Philippine arenas and sound

Select **Arena** in the lobby to switch between Mayon Volcano, El Nido’s Big Lagoon, the Chocolate Hills, Batad’s rice terraces, Neon City and your live camera. The four Philippine scenes are generated landscape illustrations inspired by real places. Drone Rush and Practice use your saved selection. Online duels use the city by default. The solo maps are included in both offline editions.

Settings includes a master volume slider and independent sound and motion switches. Shot, impact and reward sounds are synthesized locally. Turning motion off disables flash bursts, camera kick, blast clouds and animated recharge movement. Use `python tests/locations.py` with the local server running to verify offline scene changes and hit registration.
