# BRATATAT · Titan Protocol

A mobile-first Three.js game with offline modes, WebSocket rooms and fictional Philippine city battlefields. The WebGL 2 renderer shares its game logic with the PWA, Capacitor clients and Node server. The armory keeps seven original models with 43 finish slots each, including unpainted options. Unlocks use earned coins.

## Camera play

Open **Online → Camera Party** for 2–6 players. Choose **Create room** to show the invite QR, **Scan QR** on a friend's phone to join, or **Public room** to find nearby players without a code. These games need no printed tags. They use the live rear camera, floating virtual rings, and an approved venue. **Camera Rush** is solo. **Play a tag duel** keeps the optional paired-marker game.

See the [camera guide](docs/camera.md) for multiplayer setup, privacy, tests and native release instructions, and the [implementation report](docs/camera-report.md) for results and limitations.

## Explore a battlefield

- Open **Battlefields** and choose **Palma Market** in Davao or **Ninth Grove** in BGC. Use **City Patrol** for free exploration, **Drone Rush** for waves or **Titan Hunt** for the Colossus encounter. **Bucana Bridge** has an open crossing and animated coastal water.
- Open **City & weather** to set the time, cloud cover and rain through presets. Try golden hour in Palma Market or a thunderstorm in Ninth Grove. Use **High** or above for live wet-road reflections. The game can reduce detail automatically under load.
- For a private room, choose **Online → 10v10 battlefield** on the running service. Share the invite with other players on the same server. A full room has ten seats per side. Practice with CPU fill or use the smaller room option.
- The [district and Blender guide](docs/urban-pipeline.md) covers controls, asset editing, the video-wall workflow, render budgets, reproducible 4K captures and validation. See the [engine evaluation](docs/engine.md) for device testing.

## Run

Use Node 22.12+ or Node 24. From this folder run `npm ci`, `npm run build` and `npm start`. Open http://localhost:3000. Set PORT to change the listener. The Node service serves dist, HTTP routes at /api/arena and /api/transport and WebSockets at /arena. Use HTTPS and forward WebSocket upgrades on /arena for remote hosting. Use a single process for shared in-memory rooms. A server restart clears those rooms.

The build also writes Bratatat.html. Open it in a modern desktop browser for standalone solo play. No CDN or server is required. For an installed PWA, load the hosted version online over HTTPS once to let the service worker cache all assets, then add it to your home screen. Offline storage availability depends on browser settings.

## Progress and connectivity

The Node room server advances a shared simulation in 25 ms steps and validates player input. Local progress, MMR and cosmetics remain client-side and can differ between a standalone file and the hosted game. This build does not provide a production identity service or cross-device inventory reconciliation. The native projects bundle the game. Public multiplayer requires a reachable configured server. Camera video stays local. Physical venue matches send temporary location fixes to the service for eligibility checks.

## Checks

Run `npm run test:world` to check the world simulation and packed assets. With the server listening on port 3000, Python Playwright and Chromium installed, run `npm test` for the single-file and cached PWA paths. Run `python tests/world/reticle.py` for pulse alignment in a rotated phone viewport and desktop view, `python tests/world/touch.py` for the two district controls and `node tests/world/live-room.mjs` for a simulated 20-client room. These checks use cloud software rendering and simulated clients. Verify performance, thermal behavior and permissions on physical devices before distribution.

See [map licensing](maps/LICENSE.md) and [font and icon credits](public/credits.txt).

## Arcade and Tidebreak

Open **Game mode** and choose **Arcade** for the 21-character viewer, classic drone games and live duels, or **Tidebreak** for the 3D lagoon mission. In Arcade, choose **Main lobby** in the mode menu to return to city and camera modes. The two lobbies store loadouts and progress separately. Forward both `/arena` and `/duel` WebSocket paths to the Node server. See [Arcade controls and tests](ARCADE.md).
