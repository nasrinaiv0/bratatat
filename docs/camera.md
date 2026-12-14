# Camera release and operator guide

This build extends the Three.js, WebGL 2 and Capacitor project at 2ac16e6. It is a release candidate for controlled testing. Real phone qualification, native store signing, privacy review and a hosted venue service remain open.

## Play

On a phone with a new save, the lobby selects Camera Rush and the unpainted pistol. Existing saves keep their selected gear. Choose Camera Rush for solo drone waves. Use the landscape rear view, move the phone or swipe in solo play, tap AIM to zoom, and hold FIRE. Both buttons use the screen center. The drone button opens the second row of actions. Use the controls editor to reposition the two buttons, change handedness or adjust their size. The game reloads automatically. Tap the ammunition meter for an early reload.

### Camera Party for two to six players

Open **Online → Camera Party** or select **Camera Party** from the game modes and tap **Play**. Each match is a 90-second free-for-all for real players. Everyone must stay stationary in a clear, authorized area away from roads, traffic and bystanders. Keep the game in the foreground.

| Action | How it works |
| --- | --- |
| **Create room** | The host gets an invite QR and five-character room code immediately. Show the QR to friends or tap **Copy link**. The host taps **Agree & ready up** first to confirm the venue. |
| **Scan QR** | Scan the host's QR with the in-game reader on the same service. The reader closes the camera after decoding. Check the code and tap **Join room**. You can also open the shared link or select **Enter room code**. |
| **Start match** | Each guest taps **Agree & ready up**. The host can start once at least two people are present and everyone is ready. The host role passes to another player if the host leaves the lobby. |
| **Public room** | Tap **Agree & join public room**. The service puts you into a waiting room at the same approved venue or opens one if needed. The countdown starts at two players and lasts ten seconds. A full room starts immediately. No QR or code is needed. |

The QR is an invitation only. It contains the game origin and room code. It includes no location, camera image or seat credential. Keep it private. The reader accepts matching service links only and never navigates to a scanned URL. Scanning alone grants no permission to enter a match. Private lobbies require neither a location fix nor a live camera until players ready up. Public matchmaking checks venue access before admission.

Play with the live camera and no printed tags. Turn your phone or swipe to center the crosshair on a named virtual ring. Use AIM and FIRE. Each occupied seat has one ring in the shared virtual scene. Their motion comes from the match clock, independently of physical locations and any people in the image. No characters appear over the video. Opponents have 100 health and 100 armor. The server awards 100 points per elimination and respawns players. The score compares you with the highest scoring remaining opponent.

An interrupted camera or connection pauses the round. A departing seat disappears without a bot replacement. Play continues with two or more players. Leaving, backgrounding or losing required permissions releases the local camera and location watch. A public room with only one player waits until another person joins. The host cannot start alone.

### Optional tag duel

Select **Play a tag duel** for the older stationary two-player marker game. This separate mode requires a matched pair of printed tags. Each participant holds one printed tag beside them, agrees to the session on their own device and keeps the other tag upright and visible. Each player can choose nearby matchmaking or use a private duel code. Only the paired tag square can score a player hit. The printed tags and the group invitation QR serve different purposes.

The tag needs to span at least 60 pixels in the 640-pixel-wide tracking image. Keep a clear white margin. Both clients pause if either loses reliable tracking. Reacquire the same tag to continue. An extended loss, camera or location failure, leaving or backgrounding ends the duel. No camera mode detects people or uses face or body recognition.

## Build and configure the service

Use Node 24, npm and the checked-in lockfile. From the repository root run the following.

```sh
npm ci
npm run build
npm start
```

The default service on port 3000 supports the non-location modes. A single-file Bratatat.html is available for offline solo play. On phones, use the hosted HTTPS version for camera permission reliability. A private TLS reverse proxy must preserve the Host header, route /api/transport and /api/arena without caching, and upgrade /arena to WSS. Keep the plain Node listener private. Do not log request bodies or WebSocket payloads. The SQL worker is a legacy non-venue deployment and lacks the Node service's signed sessions, voice relay and fixed tick.

### Configure camera rooms

The Node service supports creating and sharing private lobbies before a venue is configured. To play a match or join a public room, an operator must configure at least one approved play area. Set VENUE_LAT and VENUE_LON to the approved center in decimal degrees, and VENUE_RADIUS to the radius in meters from 10 through 500. Keep the values out of client builds and version control. Run these commands in the operator environment.

```sh
node tools/venue.mjs --new --rooms-only
NODE_ENV=production node --env-file=artifacts/venue.env server.js
```

This creates a private configuration without generating any tag images. Stop any previous local listener before starting the service. Use HTTPS with WebSocket upgrades so phones can grant camera and location access. A local file cannot host multiplayer. For managed hosting, set AR_ZONES as a secret containing a JSON array of objects with numeric lat, lon and radius. If areas overlap, the first enclosing zone is used for group matchmaking. No real venues are bundled.

For a new venue that also supports optional tag duels, omit `--rooms-only`. Print artifacts/venue-0-A.png and artifacts/venue-0-B.png separately. To regenerate the same images run `node --env-file=artifacts/venue.env tools/venue.mjs`. The generator refuses to overwrite an existing secret file. An existing configured venue with tags already works for group matches. Printed markers can be copied and should be rotated when compromised.

### Privacy and authority

The phone downsamples the video locally for QR decoding in one worker and meters a small color sample locally. Camera frames never enter a network packet. In Camera Party a current GPS fix, reported accuracy, optional speed and timestamp are transmitted to the service for admission and rechecking. Only tag duels also submit a marker ID. The service rejects stale or inaccurate fixes, fixes whose error radius crosses the boundary, reported mock flags and excessive reported speed. It retains the venue index, tag side, lock state and expiry in memory. It stores no raw fix or location trail. GPS is never used for scoring. Leaving clears the location watch and camera tracks.

The service signs anonymous, one-hour seat credentials and applies admission and message rate limits. Node runs 25 ms simulation steps. It owns ammo, fire intervals, hit resolution, cooldowns, armor, health, pickups, revives, objectives and match results. Input carries a sequence number and the last observed game time. Projectile catch-up is limited to 75 ms. Group camera clients send virtual view angles and controls. The server computes pulse collisions with the rings. In tag duels, a mobile client sends the center ray in the tag’s coordinate system and the server checks it against the square. Automatic companions in Camera Party may engage only virtual drones. In non-camera modes the simulator has separate avatar regions.

This design cannot attest that a modified client really saw a marker, did not automate input, or provided authentic GPS. Browser geolocation generally provides no reliable mock flag. Server state is process-local. Use one process per region until a shared matchmaking and simulation layer is available. The project retains local progression, ratings and cosmetics. There is no persistent account, inventory verification, distributed anti-cheat service or device attestation.

In team rooms, Team audio is optional. Joining requests the microphone and starts muted. Audio is forwarded over a second WebSocket to the same team only. Muting is local. Blocking stops both directions for the match. Reports block and emit room and seat metadata to the server log for operator review. No audio is recorded by the relay. There is no automatic enforcement or cross-match block list. Verify headset routing, echo suppression and audio focus on each native platform before release.

## Native releases

Set VITE_GAME_SERVER to the HTTPS origin of your Node deployment before building. Optionally set VITE_GAME_REGIONS to a build-time JSON object mapping region labels to trusted HTTPS origins. Selection is manual. No public service, region fleet or real venue was provisioned during development.

```sh
npm ci
npm run build
npx cap sync
```

**Android** requires a full JDK 21, the Android SDK with API level 37, platform tools, compatible build tools, and ANDROID_HOME. Run these commands on an SDK-equipped host after sync.

```sh
cd android
./gradlew :app:lintRelease :app:bundleRelease
```

Configure the release signing key in the build system or use Android Studio's signed bundle workflow. Verify the signed AAB in app/build/outputs/bundle/release. Never check in credentials or a keystore.

**iOS** requires macOS, Xcode, Swift Package Manager, an Apple team and distribution provisioning. Run `npx cap open ios`, select the App target, configure signing, then archive for a generic iOS device. For a command-line archive, run the following from the repository root with signing already configured.

```sh
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath artifacts/Bratatat.xcarchive archive
```

Use Organizer to validate and export. Verify camera, motion, location and microphone usage descriptions, store disclosures, age rating and data safety forms. Native rendering uses the system WebView and WebGL 2. Dedicated Metal, ARKit and ARCore renderers, depth occlusion, ground and obstacle detection, precise world-scale six-axis tracking and calibrated HDR reflections are outside this build. Group rooms use a shared virtual scene with local motion or swipe input. Tag duels use an upright planar marker with approximate depth. Camera lighting uses local color samples.

## Reproduce validation

Run these from the repository root with Chromium and Python Playwright installed. The tag, group room and audio tests each start a local Node service on ports 3106, 3117 and 3112 respectively. Run the browser tests sequentially to limit software-rendering contention.

```sh
npm run build
npm run test:world
node tests/world/tick-budget.mjs
python tests/camera.py
python tests/camera_rooms.py
node tests/world/live-audio.mjs
```

Run `npm start` in another terminal for the following checks.

```sh
node tests/world/live-room.mjs
npm test
python tests/world/touch.py
python tests/world/reticle.py
python tests/benchmark.py --field bucana --seconds 5 --preset Low --output artifacts/benchmark.json
```

The group test captures the real host QR, feeds the image through another browser’s synthetic camera, and checks invite review, manual entry, shared links, private start, public matchmaking, permission denial and cleanup. The tag test generates QR frames with Chromium media tracks, injects test coordinates and uses two separate browser contexts. It checks denial, teardown, off-tag misses, on-tag damage, a forced disconnect and permission loss. It writes the sampled frame times to `artifacts/camera-benchmark.json`. The audio test uses synthetic packets. The 20-client test measures the general multiplayer service. The tick budget test measures only the simulation. Browser and server results cannot establish mobile display rate, sensor accuracy or sustained thermals.

For hardware qualification repeat with two or more physical phones in an approved venue. Test QR invitations, public matchmaking, six simultaneous users and optional marker duels. Check rejection outside the zone, backgrounding, revocation, weak lighting, angle limits, interrupted network, marker substitution, both landscape orientations, audio interruption and prolonged heat. Verify packet contents and server log retention. Record sustained frame-time percentiles, camera latency, power and thermal state on representative low and high tiers. Measure 30, 60, 90 and 120 Hz separately.

## Art pipeline

The existing seven original procedural meshes and 301 finish slots are preserved. To rebuild the Blender source, the CPU preview and the shared packed surface textures, run the following with Blender 4.3.2 or a compatible version.

```sh
node tools/armory-export.mjs
blender -b --factory-startup -P tools/armory-bake.py
node tools/armory-pack.mjs
npm run build
```

The Blender script generates a tileable micro-normal texture and packed occlusion, roughness and metalness channels. The preview uses Cycles with adaptive sampling capped at 320 samples. Gameplay uses Three.js materials. These are stylized game assets. There are no per-mesh Cycles AO bakes or native GPU-compressed texture variants.
