# Character and animation matrix

## Roster

| Characters | Lobby | Tidebreak |
| --- | --- | --- |
| Volt | Two-handed pose, modeled earpieces, guards and 360° turntable | Controllable 1.82 m humanoid with 19 joints, skin weights, two LODs and separate collision envelope |
| Bratatat | [Posed human-scale hero](../art/Bratatat.blend) with a layered core, raised armor and separate helmet fittings | No field rig yet |
| Ghost, Nova, Bulwark, Glitch, Echo, Pyra, Frost, Rift, Sol | Individual operator silhouettes, materials and accessories | No field rigs yet |
| Robotic Soldier, Elite Android, Titan Guardian, Mini Titan, Colossus | Mechanical viewer models | No field rigs yet |
| Recon Drone | Rotatable viewer | Two independently animated patrols using the roster chassis, spinning fans, banking, light signals, dodges and temporary disable state |
| Assault, Shield, Medic and Heavy Drones | Rotatable viewer | No field controllers yet |

The original first-person modes retain their own drone entities. Lobby selections do not alter competitive geometry or scores.

## Volt motion

| Action | Runtime driver | Validation |
| --- | --- | --- |
| Idle, walking, running, sprint, strafe, turning | Damped velocity, angular speed limits, distance-driven gait, spine counterrotation, breathing | Fixed-step transitions, diagonal movement, turn and slope checks |
| Foot contact | Stance anchors, two-link leg solve, sampled floor normals, ankle roll, pelvis compensation | Checked planted ankle positions in `tests/traversal.mjs`. No universal zero-slip guarantee |
| Jump, fall, land | Gravity, buffered input, short edge grace, compression on landing | Flat-ground trajectories and continuous obstacle crossing |
| Crouch, slide, prone, crawl | Posture weights and lateral clearance, slope-aware horizontal pose, sprint momentum | Tight-cover fallback and open-ground tests |
| Vault and climb | Obstacle heights, approach and landing clearance, hip arc, hand reach | Independent ledge tests and a low crate on the continuous route |
| Wading, swimming, diving | Bathymetry, state hysteresis, vertical spring, arm sweep and leg kicks | Continuous lagoon route and browser dive |
| Board, ride and leave | Moving deck, transfer arc, stance change, side-exit clearance, hydrodynamic drag | Continuous route, waves, collision bounds and position continuity |
| Equip, focus, tag and recharge | Pulse prop follows right wrist, two-arm IK, additive motion, charge timer, short tracer and impacts | Runtime wrist attachment assertion, browser actions and pulse counter |
| Wave, salute, point, clap, taunt, victory, dance, laugh | Procedural arm targets blended over the base pose, locomotion cancels the gesture | Taunt and victory checked with keyboard and wheel. Other gestures need individual visual review |
| Damage and return | Recon light tags reduce shield points. Depletion temporarily disables controls and respawns Volt | Patrol damage tested in isolation. No full-body collapse or ragdoll |

The Blender master stores **Traversal, Water, Vault, Climb and Ride**, 567 frames at 30 fps in total. `tools/blender/motion.mjs` samples the JS solver and converts rotations into Blender local bind-space deltas. The GLB exports geometry, textures and skin. Gameplay calculates poses procedurally rather than playing a baked clip. Combat layers, signals and transfer timing live in the runtime. There is no licensed motion-capture database, motion matching, face rig, cloth solve on Volt or retargeted animation set for other bodies.

## Art review

The [front](../art/validation/Volt-front.png), [profile](../art/validation/Volt-side.png), [back](../art/validation/Volt-rear.png), [overhead](../art/validation/Volt-top.png) and [three-quarter](../art/validation/Volt-three-quarter.png) views use one scale and lighting rig for upright angles. The overhead view uses a closer crop. The red helmet, exposed face, round ear covers, red shoulder plates, cyan indicators, dark suit, thigh pouches and boots follow the supplied Volt drawings. The current chest and abdomen have fewer distinct pouch volumes. The boot and forearm silhouettes are narrower. Much of the fastening and wear detail is in the UV art. The face is a textured surface under a visor.

The reference does not establish accurate depth, hidden surfaces, helmet interior, panel cross sections, sole tread, facial profile at all angles, cloth construction or physical material values. These are inferred. The light-up core on the separate hero sheet was adapted to a human scale at the user's request. The machine roster follows the named entries on the ensemble sheet. No independent transcribed blueprints or source meshes were available.
