# Tidebreak performance report

## Real-time measurements, 14 December 2026

The application was served from a production Vite build. Chromium 156.0.8078.79 used ANGLE with Vulkan 1.3.0 on **SwiftShader**, a software implementation. This worker exposes an AMD EPYC 7763, five logical CPUs, a four-CPU cgroup budget and 16 GiB memory. It exposes no GPU device. The browser and build tasks share this machine. Part of the Medium run overlapped a CPU Blender job.

| Preset | Mean FPS | Median frame interval | 95th percentile | Last sampled draws | Last sampled triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low | 4.87 | 200.0 ms | 300.0 ms | 65 | 111,576 |
| Medium | 1.00 | 991.7 ms | 1,566.6 ms | 100 | 294,056 |

[Raw output](../art/validation/Chromium.json) comes from `python tests/tide-benchmark.py --levels 0 1 --output measurement.json` with `npm start` listening on port 3000. The benchmark waits for the first throughput measurement, then samples 36 consecutive browser animation-frame intervals at spawn in automatic weather. The CSS viewport is 768 × 432 at 1×. Dynamic resolution changed the backing buffer from 606 × 341 to 445 × 250 during the measured window. The interval includes browser scheduling. The draw and triangle counts include extra passes and vary with camera position. These results do not establish mobile, laptop or console performance.

**Neither performance target has been demonstrated.** The quality controller targets 30 FPS on Low and Medium and 60 FPS on the other four settings. The physics step is independently fixed at 1/60 s. Catch-up caps at 150 ms, so gameplay slows on this software renderer. The QA movie uses explicit 125 ms simulation ticks. Its playback FPS cannot be used for benchmarking.

## Changes driven by inspection

- Profiling showed 36,260 triangles in the distant palm crowns alone on Low. A curved blade representation reduces that batch to 4,144 triangles. Near foliage retains separate leaflets. Low uses fewer ground cells and distant canopy clusters. Collision proxies are independent of render detail.
- An earlier Low run near spawn with the pulse prop active submitted 174,354 triangles. The final idle sample submitted 111,576. Pose, visible equipment and CPU contention differed. This comparison describes submitted work, without inferring a hardware speedup.
- Low selects the 4,308-triangle character mesh. Higher tiers use 16,108 triangles close up. The exported collision hull contains 76 triangles. Fixed geometry is instanced or batched, including the prop and patrol bodies. Wake slots, spray particles and debris are bounded.
- A long sampling window kept software rendering near its maximum pixel budget too long. Six consecutive frames averaging over 100 ms now trigger a quicker reduction. Stable rates use a longer observation window. High and above incur additional planar mirror and HDR work. Medium adds MSAA and shadows. Resolve GPU bottlenecks with physical-device traces before raising defaults.
- The hosted build's main chunk is about 693 kB minified, 195 kB gzip. Vite emits its 500 kB warning. The 117 kB mission chunk loads on demand. The GLB is 2,477,252 bytes, the master is 2,908,848 bytes and the self-contained HTML is 12,287,942 bytes. The service worker caches the full asset set. The mission module and GLB are evaluated and decoded when entering the 3D scene.

## Offline rendering

[Cycles measurements](../art/validation/Volt-renders.json) used stable Blender 5.3.1, two CPU threads, OpenImageDenoise, a 32-sample minimum, noise threshold 0.01 and 500 maximum samples. The one-sample device test completed in 9.817 seconds including cold scene preparation. At 302 × 512 the front, side, rear, three-quarter and overhead renders took 162.23, 104.68, 95.53, 138.36 and 102.16 seconds respectively. These shared-host times are observational. The adaptive threshold can terminate before the cap. No quality optimum or actual per-pixel sample count was measured.

The [salvage simulation log](../art/validation/Salvage.json) covers 20 frames of a 56-division Mantaflow domain. The separate 512 × 288 CPU validation view at frame 11 took 129.88 seconds. No GPU measurements were obtained. Follow the [verification procedure](GPU_CAPABILITIES.md) on an authorized NVIDIA machine.

## Next benchmark

Repeat the full route and a ten-minute thermal soak on representative phones and desktop GPUs. Collect device, OS, browser, frame spacing, overdraw, GPU timings, memory pressure, resolution changes and long frames. Compare presets on the same scene and hardware, with fixed weather and no concurrent offline work. Investigate plant overdraw, shadow updates and the reflection pass first. Keep probe logs separate from gameplay traces.
