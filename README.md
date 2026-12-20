# BRATATAT · Titan Protocol

A mobile-first Three.js game with offline modes, WebSocket rooms and fictional Philippine city battlefields. The WebGL 2 renderer shares its game logic with the PWA, Capacitor clients and Node server. The armory keeps seven original models with 43 finish slots each, including unpainted options. Unlocks use earned coins.

## Characters

Open **Characters** in the main lobby or go straight to [all 21 models](https://bratatat.nasrinai.com/?mode=characters). Select a portrait, drag to turn the model, or use the side arrows to browse. **Gun** and **Pilot** switch back to your city equipment and playable pilot.

The lobby and Arcade remember the same display model. **Play as Volt** launches [Tidebreak](https://bratatat.nasrinai.com/?mode=tidebreak), the third-person lagoon mission. Only Volt has a playable Tidebreak rig. Browsing the roster leaves your match pilot and equipment unchanged.

## Camera play

Open **Online → Camera Party** for 2–6 players. Choose **Create room** to show the invite QR, **Scan QR** on a friend's phone to join, or **Public room** to find nearby players without a code. These games need no printed tags. They use the live rear camera, floating virtual rings, and an approved venue. **Camera Rush** is solo. **Play a tag duel** keeps the optional paired-marker game.

See the [camera guide](docs/camera.md) for multiplayer setup, privacy, tests and native release instructions, and the [implementation report](docs/camera-report.md) for results and limitations.

## Explore a battlefield

- Open **Battlefields** and choose **Palma Market** in Davao or **Ninth Grove** in BGC. Use **City Patrol** for free exploration, **Drone Rush** for waves or **Titan Hunt** for the Colossus encounter. **Bucana Bridge** has an open crossing and animated coastal water.
- **Auto** starts each city match with a random sky and shuffles through 14 conditions every 24–40 seconds of play. Open **City & weather** to pick a fixed preset, **Map default** or **Day cycle**. Use **High** or above for live wet-road reflections. The game can reduce detail automatically under load.
- For a private room, choose **Online → 10v10 battlefield** on the running service. Share the invite with other players on the same server. A full room has ten seats per side. Practice with CPU fill or use the smaller room option.
- The [district and Blender guide](docs/urban-pipeline.md) covers controls, asset editing, the video-wall workflow, render budgets, reproducible 4K captures and validation. See the [engine evaluation](docs/engine.md) for device testing.

## Mobile graphics

Start with **Settings → Graphics → Auto**. Enable the FPS counter to see a local frame-time summary after a match. The [mobile rendering report](docs/mobile-rendering.md) covers camera lighting, frame pacing, game captures, measured costs, and how to repeat the tests.

## Mobile combat

![Practice mode in Palma Market with the tactical touch controls](docs/assets/field-palma.jpg)

**Settings → Graphics → Field lighting** enables the worn finish and the charge counter on compatible first-person models. High and above add a cinematic color pass in 3D districts. [See the rainy offline scene](docs/assets/field-prism.jpg) and the [implementation and test notes](docs/field.md).

Keep one thumb on **MOVE**. You can drag **FIRE** with your other thumb to turn while firing, or steer with **AIM** and use a third finger for **FIRE**. Tap **Scope**, **Jump**, **Duck**, **Swap**, **Drone**, your ability or the ammo counter without releasing movement. Tap **Duck** while sprinting to slide. Vehicle space, cooldowns and match rules still apply. Pausing clears held input.

Under **Settings → Controls → Actions**, **Swipe to look** controls drag aiming and **Tactical HUD** switches between the gold and classic layouts for each profile. Camera modes retain their compact controls.

- The compass follows your view, with a marker for the flag or control point in objective matches. The radar shows nearby building footprints in city districts. Red arcs show where incoming virtual hits came from. White, cyan and orange hit markers indicate direct hits, armor absorption and eliminations.
- The three marks below the radar track direct eliminations in one life. Fill them to earn a five-second team scan. Companion finishes and destroyed companions do not count. Respawning resets progress. Camera matches have no streak scans.

## Run

Use Node 22.12+ or Node 24. From this folder run `npm ci`, `npm run build` and `npm start`. Open http://localhost:3000. Set PORT to change the listener. The Node service serves dist, HTTP routes at /api/arena and /api/transport and WebSockets at /arena. Use HTTPS and forward WebSocket upgrades on /arena for remote hosting. Use a single process for shared in-memory rooms. A server restart clears those rooms.

The build also writes Bratatat.html. Open it in a modern desktop browser for standalone solo play. No CDN or server is required. For an installed PWA, load the hosted version online over HTTPS once to let the service worker cache all assets, then add it to your home screen. Offline storage availability depends on browser settings.

## Progress and connectivity

The Node room server advances a shared simulation in 25 ms steps and validates player input. Local progress, MMR and cosmetics remain client-side and can differ between a standalone file and the hosted game. This build does not provide a production identity service or cross-device inventory reconciliation. The native projects bundle the game. Public multiplayer requires a reachable configured server. Camera video stays local. Physical venue matches send temporary location fixes to the service for eligibility checks.

## Checks

Run `npm run test:world` to check the world simulation and packed assets. With the server listening on port 3000, Python Playwright and Chromium installed, run `npm test` for the single-file and cached PWA paths. Run `python tests/world/multitouch.py` for sustained walking, simultaneous contacts, secondary taps, rotation, cancellation and pause. Run `python tests/world/reticle.py` for pulse alignment in a rotated phone viewport and desktop view, `python tests/world/touch.py` for the two district controls and `node tests/world/live-room.mjs` for a simulated 20-client room. These checks use cloud software rendering and simulated clients. Verify performance, thermal behavior and permissions on physical devices before distribution.

See [map licensing](maps/LICENSE.md) and [font and icon credits](public/credits.txt).

## Arcade and Tidebreak

Open **Game mode** and choose **Arcade** for classic drone games and live duels, or **Tidebreak** for the 3D lagoon mission. In Arcade, use the name under the model to open the roster. Choose **Main lobby** in the mode menu to return to city and camera modes. The two lobbies store loadouts and progress separately. Forward both `/arena` and `/duel` WebSocket paths to the Node server. See [Arcade controls and tests](ARCADE.md), the [character roster](art/validation/Roster.jpg) and the [Blender 5 studio](tools/blender/README.md#bratatat-and-the-character-gallery).
