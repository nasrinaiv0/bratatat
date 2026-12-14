# Titan Protocol engine evaluation

The first release candidate uses the same Three.js/WebGL 2 client and pure JavaScript match simulation in a browser, an installed PWA and a Capacitor bundle. This is a provisional choice for the playable slice. It needs a physical-device performance gate before committing to a shipping engine.

| Candidate | Strengths for this project | Main cost and decision |
| --- | --- | --- |
| Three.js + Capacitor | Runs the current maps, rigs, simulation, touch HUD, server code and tests. One data format across offline and online clients. A project can ship its own assets and access OS APIs. | WebView frame pacing, texture memory and compositing cost must be measured. Use for the vertical slice. |
| Godot | Open source, native mobile renderer, good fit for procedural scenes, animation trees and input handling. | Web exports and native builds use different rendering paths. Rewrite the renderer and UI. First migration candidate if target hardware underperforms. |
| Unity | Mature profiling, mobile render pipeline, animation and native store support. | Requires a C# client, engine/tooling terms review and a separate web performance pass. Evaluate if the team needs an extensive artist pipeline. |
| Unreal Engine | Advanced lighting, animation and native profiling. | The most expensive replacement for the current browser distribution and low-end phone budget. A separate web solution would be needed. |

## Reproducible baseline

Run `npm ci`, `npm run build` and `npm start`. Install Python Playwright and Chromium. In another terminal run `python tests/benchmark.py --output /tmp/bratatat-result.json`. The test enters Titan Hunt in Palma Market by default. Use `--field bucana` to reproduce the original bridge scene. The test starts the match, holds fire, deploys a wing drone, skips the introductory 2.4 simulation seconds and records the next nine. It asserts that at least three enemies and the animated firing sequence were present. Counters are accumulated across both the scene and first-person render passes. The instrumented client emits frame metrics only with `?benchmark`. Use `--gpu` to omit forced software rendering.

The initial [JSON report](benchmarks/webgl-baseline.json) used a four-vCPU Linux container, Chromium 156, SwiftShader without hardware graphics, and an 844 × 390 viewport. The run observed 7.17 frames/s, 133.3 ms median and 250 ms p95 frame intervals. Median scene complexity was 56 draw calls and 46,826 triangles. The offline simulation caps each catch-up step, so simulated and real time diverge under severe load. These numbers document the test machine. They cannot predict the performance of a physical phone. No alternative engine was timed on this machine.

## Physical-device acceptance

Measure a low-memory Android phone, a midrange Android phone, a high-refresh Android phone, an older supported iPhone, a recent iPhone with a display cutout, an iPad and an Android tablet. Use release builds, record OS, hardware, refresh rate, WebView and GPU. Capture a cold start, three 60-second controlled encounters, four-player Colossus and a 20-minute thermal soak. Log median and 95th percentile frame times, 1% lows, dropped frames, peak memory, battery drain, thermal throttling and input latency with Instruments or Android Studio/Perfetto. Verify cutouts, calls, lock, loss of focus, Wi-Fi handoff and low power mode.

The product targets are 16.7 ms per frame on capable hardware and 33.3 ms on lower-end devices. Higher frame-rate settings are ceilings. No hardware tier is certified by the software benchmark. Investigate sustained missed budgets, allocation growth, overheating and OS terminations before release.

## Contingency migration

1. Freeze the network schema, time units, replay fixtures, district coordinates, movement scripts and outcome tests. Keep the authoritative match and account service independent.
2. Prototype the same bridge, animated first-person rig, drones and Colossus in Godot Mobile using the same scenario and capture schedule. Export the procedural models to glTF and keep JSON field data under ODbL.
3. Compare equivalent image quality, frame-time distribution, input latency, heat, installation size, accessibility and offline startup on the same phones. Measure Unity if the alternative fails.
4. Only replace the client after replay parity, WebSocket and HTTP interoperability, profile migration and the hardware gate pass. Retain the web client for browser access and cross-play during the transition.

## Battlefield rendering measurements

The district pass used the same four-vCPU cloud limit, Chromium 156 and ANGLE SwiftShader. The renderer drew 725 × 335 pixels in an 844 × 390 viewport on Ultra Low. Each run followed approximately nine simulated seconds of Titan Hunt with up to three enemies. The slower software renderer stretched these runs to 14.62 and 19.13 seconds of wall time.

| District and condition | Frames/s | Median frame | 95th percentile | Median draws | Median triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Palma Market in daylight](benchmarks/palma-objects.json) | 5.61 | 183.3 ms | 233.3 ms | 79 | 156,262 |
| [Ninth Grove in rain](benchmarks/prism-objects.json) | 4.29 | 233.2 ms | 283.4 ms | 95 | 178,632 |

These are software-rendered results below the 30 and 60 fps targets. Each row represents a different scene and weather condition. The measurements cannot isolate the cost of one effect or certify mobile performance. The Cinematic 4K frames and 24 fps movies were recorded at controlled simulation times. Their resolution and playback rate do not represent live throughput.

The repeated-load test switched districts four times on one context. WebGLRenderer counters returned to zero geometries and two retained baseline textures after each release. That checks renderer resource lifetime, not total device memory. The [room check](benchmarks/live-room.json) ran 20 simulated clients with a rejected extra join and one reconnect on a local server. It does not benchmark internet latency or 20 simultaneous displays.
