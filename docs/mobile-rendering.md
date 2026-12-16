# Mobile rendering and frame pacing

The comparison starts at `822a0a9`. The game runs in WebGL 2 on the web and in the Capacitor WebViews. The original seven science-fiction designs, touch layout and game rules are preserved.

[Palma Market at golden hour](assets/palma-golden.jpg) · [Ninth Grove in rain](assets/prism-rain.jpg)

Both images are gameplay captures from the High preset at a phone-sized viewport. The rainy scene ran with the standalone page offline.

## What changed

- **Materials and light** — First-person surfaces follow the district sun and sky. Higher presets sample the same day and night reflection maps as the city. Camera lighting uses 48 local samples at most every 400 ms to estimate light direction, exposure and warmth. Samples follow the display crop and rotation. The renderer has no camera recording or upload path.
- **Streets** — Building footprints, poles and trees contribute baked contact shading. A seamless road texture adds aggregate and cracks. Lower presets use a cheaper wet surface, cloud lighting and shadow filter. Large static batches keep a single draw per material and trim invisible index ranges separately for the player, shadow and reflection cameras.
- **Geometry** — First-person models reuse matching vertices and pack normals and colors into normalized 16-bit channels. Smaller models simplify bevels and round details. The Blender pipeline produces a separate preview and two lossless WebP surface maps. Only the game meshes and maps run on the phone.
- **Camera play** — After acquisition the marker decoder tracks a padded region, converting its corners back to full-frame coordinates before calculating the virtual ray. It falls back to the full frame on loss or rotation. Video callbacks limit duplicate work. In reduced motion, an unchanged hand can reuse its canvas for up to 390 ms. Tracking and game simulation continue independently. Camera Party still uses consenting players' virtual rings. The separate tag mode accepts registered markers.
- **Frame pacing** — Sustained overload reduces detail and resolution. When both are exhausted the adaptive controller caps presentation at 30 Hz. Recovery favors resolution first. The interface reuses its control references and skips unchanged state. The controller never changes the server tick rate or input rules.
- **Delivery** — Hosted and native builds split the main game, Arcade, Tidebreak and QR worker. The Node server shares gzip compression work between requests and caches hashed bundles. The standalone download still embeds all modes. The PWA caches all modes for offline use.

## On a phone

Open **Settings → Graphics**, turn on **FPS counter**, and play a match. After returning to the lobby, open Graphics again to see the mean FPS, 95th percentile frame interval, final quality and drawing buffer size. The report uses animation frame intervals, excludes pauses and tracking interruptions, and stays in memory until cleared or the game closes. Turning the counter off clears the report. Repeat at the same scene and settings after a sustained session to check thermal effects.

## Measurements

Chromium 156 on Linux used ANGLE SwiftShader on the CPU. The runs had no hardware GPU or physical phone. These are short, single-run comparisons under variable host load. They cannot establish sustained mobile FPS, input latency, visual parity with a commercial title or battery life.

| Scenario | Baseline FPS | Updated FPS | Baseline p95 | Updated p95 |
| --- | ---: | ---: | ---: | ---: |
| Two synthetic camera clients | 9.18 | 10.87 | 166.7 ms | 150.1 ms |
| Bucana Bridge | 5.40 | 6.31 | 266.6 ms | 266.7 ms |
| Palma Market | 3.61 | 4.04 | 433.3 ms | 333.3 ms |

The camera test sampled one of two clients using 800 × 400, adaptive Medium and reduced motion. Both ended at 426 × 213. The city runs used Titan Hunt, Low, daylight, 844 × 390 and a five-second simulation window. Palma's median triangle submissions fell from 162,439 to 140,898. Bucana's slowest 5% of frames showed no meaningful improvement. Every measured scene fell short of 30 FPS here.

| Resource | Before | After |
| --- | ---: | ---: |
| Hosted lobby JavaScript transferred | 1,715,595 B | 425,609 B |
| Hosted lobby JavaScript after decompression | 1,715,595 B | 1,377,941 B |
| Detailed model vertex and index buffers | 1,738,704 B | 910,456 B |
| Compact model vertex and index buffers | 1,115,664 B | 401,960 B |
| Compact camera gloves | 1,149,120 B | 112,992 B |

The lobby measurement excludes the service worker, fonts, artwork, browser headers and later mode changes. The buffer comparison uses the first base model with tier 2 and no modifications. It excludes textures, driver copies and temporary construction memory. The 24.6 MB standalone file contains all maps and modes.

See the raw [baseline](benchmarks/mobile/before) and [current](benchmarks/mobile/after) records. The [simulation check](benchmarks/mobile/after/tick.json) ran ten 5v5 rooms with nine CPU pilots each. Median simulation time was 0.602 ms and p95 was 2.003 ms with zero of 280 updates over 25 ms. This excludes serialization, transport and graphics. A separate [local WebSocket run](benchmarks/mobile/after/squad.json) used 20 clients and 640 inputs with reconnection and overflow rejection.

## Regression coverage

The 96 world and rendering checks and the movement and duel logic suites passed. Browser checks covered the private invite QR, manual and public joining, tracking loss and recovery, permission denial and revocation, reconnection, two-finger controls in both orientations, the installed PWA and the standalone download. The team audio test used synthetic packets. No personal location, real camera or microphone input was used.

## Reproduce

Use Node 24, Python with Playwright, and Chromium on the executable path. Run the timing tests one at a time with the same device, browser and settings. Set `BASELINE=1` for the delivery script when testing the earlier server without compression.

```sh
npm ci
npm run build
npm run test:world
npm run test:logic
node tests/world/tick-budget.mjs
node tests/world/live-audio.mjs
python tests/camera.py
python tests/camera_rooms.py
npm start
```

Run these commands in another terminal while the service listens on port 3000.

```sh
python tests/mobile_delivery.py
python tests/benchmark.py --field bucana --weather day --preset Low --seconds 5
python tests/benchmark.py --field palma --weather day --preset Low --seconds 5
python tests/world/mobile-visual.py
python tests/world/frame-report.py
python tests/world/multitouch.py
python tests/world/reticle.py
python tests/lobbies.py
node tests/world/live-room.mjs
npm test
```

The art pipeline uses Blender 4.3.2 and a 320-sample adaptive Cycles preview. A fresh export of the seven frames passed glTF validation with zero errors and zero warnings. To regenerate maps and preview files, run the following before the web build.

```sh
node tools/bake-streets.mjs
node tools/armory-export.mjs
blender -b --factory-startup --python-exit-code 1 -P tools/armory-bake.py
node tools/armory-pack.mjs
```

## Native release status

Vite still reports two chunks over 500 kB before compression. Capacitor copied all 86 production files identically to both native projects. Android lint and bundle creation stopped because the Android SDK was unavailable. The Linux host lacks Xcode. No signed binaries were produced.

Follow [native release instructions](camera.md#native-releases) with the intended HTTPS game origin, signing credentials and platform SDKs. Test camera consent, tracking, interruption recovery, touch, network loss and sustained frame times on actual devices. This build still needs venue and regional server provisioning, durable identities and operations, and hardware validation. Native spatial anchors, depth occlusion, obstacle detection and GPS attestation remain outside this WebView implementation.
