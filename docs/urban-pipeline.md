# Building and exploring the districts

## Play

Use **Battlefields** to select a city district. Choose **City Patrol** to explore without a timer or enemies, or keep **Drone Rush** for waves. Patrol markers lead to four stores and a roof. The first completed circuit in a district awards 175 local coins. Enter through the central doorway, walk to the glowing counter and press **Open** or **I**. Each service refreshes after 30 seconds of gameplay. The display models rotate with a drag. The currency and cosmetic inventory are the existing game save. Online and boss matches do not accept supply commands.

The two sticks move and look independently. The open area on the right also accepts a swipe. Tap **Run** to sprint, **Duck** while sprinting to slide, **Swap** to draw the backup and the top-right energy meter to reload. On desktop use WASD, arrow keys, Shift, B, F, X, R, C, L and Space. G toggles vehicles. T calls the shuttle where available. Controls and handedness are saved per profile.

The **City & weather** menu is available in Settings, in the battlefield picker and during offline district play. Traffic density controls the vehicle population separately from the visual tier. By mission uses civilian traffic in Patrol, Practice and Drone Rush, closes the junction during competitive play, and switches states as the Titan fight develops. Manual overrides are for offline sessions. Signals and collisions use match time. Pausing freezes the clock.

## Scope and provenance

These are authored fictional arenas. The street names, signs, shops, playable intersection grid and damage are art direction. They do not describe current street layouts or actual commercial or military sites. The existing location fields remain available. Local OpenStreetMap extracts inform the city context and distant footprints. See [map sources and licensing](../maps/LICENSE.md). Building height may be inferred. The player space uses metres throughout. Blender uses X east, Y north and Z up. The renderer converts to X east, negative Z north and Y up. Simulation uses x east, z north and y relative to a 1.72 metre eye.

## Rebuild

The committed models and JSON already run without a Python or Blender install. For a reproducible edit, change a layout or one of the shared generators. Use a cloud Linux host with Blender 4.3, embedded Python and NumPy, Node 24 and the npm lockfile. Run from the repository root.

```sh
npm ci
blender --background --factory-startup -t 4 --python-exit-code 1 -P blender/produce.py -- kit davao
node tools/pack-world.mjs shared davao
node --test --test-isolation=none tests/world/*.test.js
npm run build
npm start
```

Run `DISTRICTS=palma python tests/world/touch.py` in a second shell with Playwright and Chromium available. The screenshots in `artifacts/screens` are from the live client. The browser uses SwiftShader if hardware is unavailable. It cannot establish a physical phone frame rate or thermal limits.

Each build writes a source master, named collections and raw exports under the ignored .world-build directory. Rebuild a single district by passing only its city key to both commands. The shared Blender kit uses the generator name kit and the packing name shared. Hand edits to generated files are overwritten on regeneration. Back up independent Blender art before running a generator. Do not hand-edit the corresponding JSON in src/world.

- **Layout** defines one district with its own shops, landmarks, street furniture and greenery. **Town** exports meshes and colliders from the same dimensions.
- **Geometry** bakes procedural, tileable aggregate normals, albedo and packed occlusion, roughness and metallic textures. The GLB uses local planar UVs, baked cavity tint and a small set of shared materials. Geometry Nodes repeats and realizes the metal fins in the facade detail stream.
- **Kit** builds species with two levels of detail, lamp fixtures, eight vehicles with separate turning wheels and six incident props. The renderer uses instances, distance thresholds, light pools and a small set of local light sources.
- **Pack-world** validates each raw Blender GLB, welds redundant vertices, compresses textures to WebP and geometry with meshopt, reloads the packed result and checks the geometry. Reports go to docs/assets. The loader uses the matching meshopt decoder bundled locally.
- **Zone stream** requests collision-independent spawn layers first, then skyline, near facades and interiors. Distant interiors are released. A bounded cache only retains compressed bytes. Scene teardown frees material, shadow, texture and instance allocations.
- **Traffic** uses 14 closed paths on nine nodes with shared stop lines, braking, yield and protected turn phases, pedestrian timing and per-vehicle lamps. The analysis is a game simulation, not a model of actual traffic. Parked vehicles and active traffic are separate from the player's summonable rides.
- **Mission state** changes an immutable collision overlay and the rendered incident modules together. Each room has its own phase and destruction bit mask. The server uses the same collision and traffic code without a WebGL context.

## Rendering in the cloud

The build machine supplied CPU Cycles rendering and software WebGL. Baking and packing require no physical GPU. For visual QA on a GPU cloud runner, open the same Blender master, select an available Cycles device and render from the saved street camera. Compare the WebGL scene on that runner, then repeat mobile measurements on physical devices with thermal and battery telemetry. The desktop render is reference art. Gameplay always uses the 3D scene.
