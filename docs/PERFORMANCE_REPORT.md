# Tidebreak performance report

## Main lobby roster on 20 December 2026

`python tests/mobile_delivery.py` measured 489,534 encoded JavaScript bytes on the first roster build. Loading the glTF parser and Meshopt decoder on demand brought the final responsive build to 470,213 bytes, below the 480,000-byte limit. The lobby uses procedural geometry and needs neither decoder. City and camera models still use the same compressed assets.

The measurement covers script response bodies on a fresh 844 × 390 Chromium 156 profile with service workers disabled. It excludes image textures and offline precaching. It makes no prediction about frame rates on physical phones.

## Automatic weather on 20 December 2026

With a fresh Chromium 156 profile and service workers disabled, `python tests/mobile_delivery.py` measured 457,348 encoded script bytes for `f862f5c` and 458,086 for `cbea66e`. The change added 738 bytes and left 21,914 bytes under the mobile budget. The standalone HTML grew from 26,997,812 to 27,000,125 bytes.

Both [Bucana Bridge runs](../art/validation/Weather-benchmark.json) used a 640 × 360 viewport and a 550 × 309 render buffer. Auto happened to start partly cloudy. The baseline used that same preset. Each sample covers the first hold before a transition.

| Build | Frames | Median frame | p95 frame | Median draws | Textures |
| --- | ---: | ---: | ---: | ---: | ---: |
| `f862f5c` with Partly cloudy | 84 | 133.4 ms | 249.9 ms | 38 | 3 |
| `cbea66e` with Auto | 84 | 133.3 ms | 166.7 ms | 38 | 3 |

These single SwiftShader runs cannot establish a speedup or validate the 30 or 60 FPS hardware targets. To repeat, run the following on each revision with its server running. Replace `auto` with the observed fixed preset on the baseline.

```sh
python tests/benchmark.py --field bucana --weather auto --preset 'Ultra Low' --size 640x360 --seconds 9
```

### Results before camera integration, 16 December

The mobile delivery check measured 444,484 encoded script bytes against the 480,000-byte budget, up 772 bytes from the combined build at `754111c`. The standalone HTML is 25,229,363 bytes. A City Patrol run on Ultra Low at 544 × 300 reported 44 draws and six textures both before and after the change from cloudy daylight to golden hour. This single view does not measure the cost of rain, reflections or shadows on a physical GPU.

The weather scheduler operates on game time. It reuses its phase object, draws random numbers at condition boundaries and rebuilds the deck when exhausted. City lighting caches directions for fixed solar hours. The Tidebreak HUD replaces the icon only when the mode or condition changes.

## Character pass on 16 December 2026

The integrated r187 build emits 1,724.83 kB of JavaScript, 560.80 kB compressed, with the Vite size warning. Standalone HTML is 24,630,788 bytes and includes the city and camera modes. The optional review gallery is built separately. Its PNGs and the Blender projects are excluded from the game.

The [near mesh](../public/volt.glb) gained 3,938 triangles for new armor and straps, reaching 20,046 triangles in six primitives. The 4,308-triangle far mesh and 76-triangle collision hull retain their prior geometry. The GLB grew by 270,912 bytes to 2,748,164 bytes. Low still uses the far mesh. Other levels show the near mesh within 5.2 metres.

The hero lobby export contains 32,512 triangles and Volt contains 22,332, excluding overlay disks. The lobby still builds one selected pose at a time and batches by material. Its new shader uses derivatives and calculated studio highlights, with no additional render targets.

| CPU Cycles portrait | Resolution | Threads | Adaptive limit | Minimum | Threshold | Probe | Render |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [Bratatat](../art/validation/Bratatat-portrait.png) | 736 × 920 | 4 | 500 | 16 | 0.017 | 0.472 s | 476.39 s |
| [Volt](../art/validation/Volt-studio.png) | 392 × 440 | 2 | 500 | 32 | 0.01 | 8.849 s | 136.81 s |

The Blender 5.3.1 worker exposed an Intel Xeon Platinum 8573C. Browser checks ran concurrently. Adaptive sampling can stop before the cap. The older software frame rates below predate the new meshes.

### Integrated Tidebreak frame timing

[Raw measurements](../art/validation/Volt-benchmark.json) from Chromium 156 on SwiftShader at 768 × 432 cover 36 frame intervals per preset. Run `python tests/tide-benchmark.py --levels 0 1 --output measurement.json` against the production build. The offline render had finished. Software rendering missed both target rates. These figures cannot predict physical GPU or mobile performance.

| Preset | Mean FPS | Median interval | 95th percentile | Last sampled draws | Last sampled triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low | 7.37 | 125.0 ms | 200.0 ms | 65 | 111,576 |
| Medium | 2.12 | 458.4 ms | 583.4 ms | 100 | 301,932 |

## Real-time measurements, 14 December 2026

The application was served from a production Vite build. Chromium 156.0.8078.79 used ANGLE with Vulkan 1.3.0 on **SwiftShader**, a software implementation. This worker exposes an AMD EPYC 7763, five logical CPUs, a four-CPU cgroup budget and 16 GiB memory. It exposes no GPU device. The browser and build tasks share this machine. Part of the Medium run overlapped a CPU Blender job.

| Preset | Mean FPS | Median frame interval | 95th percentile | Last sampled draws | Last sampled triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low | 4.87 | 200.0 ms | 300.0 ms | 65 | 111,576 |
| Medium | 1.00 | 991.7 ms | 1,566.6 ms | 100 | 294,056 |

[Raw output](../art/validation/Chromium.json) comes from `python tests/tide-benchmark.py --levels 0 1 --output measurement.json` with `npm start` listening on port 3000. The benchmark waits for the first throughput measurement, then samples 36 consecutive browser animation-frame intervals at spawn in automatic weather. The CSS viewport is 768 × 432 at 1×. Dynamic resolution changed the backing buffer from 606 × 341 to 445 × 250 during the measured window. The interval includes browser scheduling. The draw and triangle counts include extra passes and vary with camera position. These results do not establish mobile, laptop or console performance.

**Neither performance target has been demonstrated.** The quality controller targets 30 FPS on Low and Medium and 60 FPS on the other four settings. The physics step is independently fixed at 1/60 s. Catch-up caps at 150 ms, so gameplay slows on this software renderer. The QA movie uses explicit 125 ms simulation ticks. Its playback FPS cannot be used for benchmarking.

## Original Arcade measurements and changes on 14 December

- Profiling showed 36,260 triangles in the distant palm crowns alone on Low. A curved blade representation reduces that batch to 4,144 triangles. Near foliage retains separate leaflets. Low uses fewer ground cells and distant canopy clusters. Collision proxies are independent of render detail.
- An earlier Low run near spawn with the pulse prop active submitted 174,354 triangles. The final idle sample submitted 111,576. Pose, visible equipment and CPU contention differed. This comparison describes submitted work, without inferring a hardware speedup.
- Low selects the 4,308-triangle character mesh. Higher tiers use 16,108 triangles close up. The exported collision hull contains 76 triangles. Fixed geometry is instanced or batched, including the prop and patrol bodies. Wake slots, spray particles and debris are bounded.
- A long sampling window kept software rendering near its maximum pixel budget too long. Six consecutive frames averaging over 100 ms now trigger a quicker reduction. Stable rates use a longer observation window. High and above incur additional planar mirror and HDR work. Medium adds MSAA and shadows. Resolve GPU bottlenecks with physical-device traces before raising defaults.
- The hosted build's main chunk is about 693 kB minified, 195 kB gzip. Vite emits its 500 kB warning. The 117 kB mission chunk loads on demand. The GLB is 2,477,252 bytes, the master is 2,908,848 bytes and the self-contained HTML is 12,287,942 bytes. The service worker caches the full asset set. The mission module and GLB are evaluated and decoded when entering the 3D scene.

## Offline rendering before the armor revision

[Cycles measurements](../art/validation/Volt-renders.json) used stable Blender 5.3.1, two CPU threads, OpenImageDenoise, a 32-sample minimum, noise threshold 0.01 and 500 maximum samples. The one-sample device test completed in 9.817 seconds including cold scene preparation. At 302 × 512 the front, side, rear, three-quarter and overhead renders took 162.23, 104.68, 95.53, 138.36 and 102.16 seconds respectively. These shared-host times are observational. The adaptive threshold can terminate before the cap. No quality optimum or actual per-pixel sample count was measured.

The [salvage simulation log](../art/validation/Salvage.json) covers 20 frames of a 56-division Mantaflow domain. The separate 512 × 288 CPU validation view at frame 11 took 129.88 seconds. No GPU measurements were obtained. Follow the [verification procedure](GPU_CAPABILITIES.md) on an authorized NVIDIA machine.

## Next benchmark

Repeat the full route and a ten-minute thermal soak on representative phones and desktop GPUs. Collect device, OS, browser, frame spacing, overdraw, GPU timings, memory pressure, resolution changes and long frames. Compare presets on the same scene and hardware, with fixed weather and no concurrent offline work. Investigate plant overdraw, shadow updates and the reflection pass first. Keep probe logs separate from gameplay traces.
