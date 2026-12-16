# Tidebreak rendering architecture

Choose **Settings → Tidebreak graphics** before starting the mission. `main.js` persists the preset index in the Bratatat save. A new save defaults to Medium for a coarse pointer and High otherwise. The settings below apply to the Three.js WebGL 2 coastal mission.

| Preset | Max megapixels | Shadow map side | Reflection pixels | Mirror cadence | Ocean grid | Wake slots | Rain streaks |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: |
| Low | 0.51 | Off | Sky | — | 60 × 60 | 5 | 400 |
| Medium | 0.92 | 512 | Sky | — | 108 × 108 | 7 | 600 |
| High | 1.65 | 1,024 | 384 × 240 | 20 Hz | 148 × 148 | 9 | 800 |
| Ultra | 2.56 | 2,048 | 640 × 400 | 30 Hz | 192 × 192 | 12 | 1,000 |
| Extreme | 3.32 | 2,560 | 768 × 480 | 45 Hz | 216 × 216 | 14 | 1,100 |
| Cinematic | 4.15 | 3,072 | 896 × 560 | Every frame | 244 × 244 | 16 | 1,200 |

The ocean grid counts cells. Mirror rates are targets in simulation time, limited to one refresh per rendered frame. The mirror begins after the first main pass has initialized the shadow uniforms. It turns off below the waterline.

## Arcade turntable and studio

The Arcade viewer merges the chosen pose by finish, then redraws on selection, resize and rotation. New plates sample the same cross sections as the suit. Their UVs stay in the original front and rear paint islands, and the lower guards follow the leg transforms. The viewer estimates skin, shell and metal regions from linear texture values. It uses derivatives for fine relief, analytic studio reflections on hard surfaces and a soft additive glow around luminous parts. These material masks are artistic judgments.

The [Blender studio](../tools/blender/README.md#bratatat-and-the-character-gallery) maps the same pose to metre units, preserves winding under mirrors and reconstructs the two UV projections. The studio uses Cycles area lights, procedural scuffs, emissive geometry and glare. Volt's animated field mesh is exported independently with baked material maps, skin weights and reduced detail for lower settings.

## Frame sequence

1. `tide/game.js` advances gameplay at 60 fixed steps per simulation second. It updates the follow camera, weather, foliage, suit materials and water before drawing. Low forces Volt's distant mesh. Other presets switch to it beyond 5.2 world units. Suit texture anisotropy requests rise from 1× through 2× and 4× to 8× at Ultra and above.
2. `tide/weather.js` updates the directional and hemisphere lights, fog, sky and rain. Medium and higher use a PCF shadow map centered on the player. Terrain detail scales separately from collision geometry. Each planted foot also darkens a local region of sand or timber in the surface shader, including on Low. Extreme and Cinematic share maximum palm and ground cover detail.
3. `tide/water.js` renders a clipped, mirrored view on High and above. The sea stays hidden in that pass. All tiers use wave displacement, a depth field, local wake impulses and Fresnel blending. Ultra and above sample a copy of the opaque scene for refraction when an HDR target is available.
4. `tide/pipeline.js` renders Low and Medium directly with ACES filmic tone mapping. Medium requests browser multisampling. High and above use linear half-float color, mipmaps and a depth texture for bloom, contact occlusion and underwater distortion. If WebGL lacks `EXT_color_buffer_float`, these tiers also render directly, with alpha transmission in place of scene refraction.
5. Cinematic adds temporal antialiasing to the HDR path. Four subpixel offsets repeat over successive frames. The resolve reprojects history using camera matrices and depth, rejects inconsistent depths, and clamps history color against the current image. Two alternating buffers prevent feedback. A resize invalidates history. Independently moving objects lack motion vectors and can still show trails.

## Resolution and verification

The canvas starts at the smaller of the device pixel ratio and the preset's pixel budget. After the first simulation second, a normal sample spans at least 18 frames and 0.6 seconds. An average interval above 100 ms triggers an early adjustment after six frames. It adjusts each dimension between 58% and 100% of that initial scale. Its targets are 30 FPS on Low and Medium and 60 FPS on the other presets. These are control inputs. Target hardware performance remains unverified.

For a hardware run, record the device, browser, viewport, pixel ratio, weather, route and selected preset. Read `data-fps`, `data-draws` and `data-triangles` on the mission canvas alongside its drawing buffer dimensions. Compare above-water, submerged and rainy views and repeat after resizing. The counters include additional render passes on frames where the mirror refreshes.

A Chromium WebGL 2 smoke test on ANGLE SwiftShader rendered all six presets at 360 × 240 using the coast, weather, water and postprocessing modules with a simple test mesh. The test checked shadow size, ocean vertex count, wake slots, reflection width, refraction state and WebGL errors after a splash. Cinematic also exercised a 420 × 280 resize and a submerged frame. All checks passed on software rendering. A separate Node check confirmed finite coast vertices and the same 82 collision boxes on all six presets.
