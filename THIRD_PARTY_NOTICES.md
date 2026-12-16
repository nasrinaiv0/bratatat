# BRATATAT third-party notices

This inventory covers the Arcade branch before integration. Its [original npm lockfile](https://github.com/nasrinaiv0/bratatat/blob/19c18b6da65cfdba7fc198fc8f9e176ec8231a6b/package-lock.json) records six direct packages and 41 additional entries, including 29 optional packages for different platforms. The software evaluated in the [open source review](docs/research/OPEN_SOURCE_INTELLIGENCE.md) has a separate status. A research citation does not add that software or its artwork to the project.

The [integrated lockfile](package-lock.json) uses Three.js 0.187.0 under the MIT license. Its updated 2010–2026 copyright notice is included in [the game credits](public/credits.txt). The integrated version also includes the city, camera and native dependencies listed in [package.json](package.json).

## Claude of Duty

[Claude of Duty, revision d9b237b](https://github.com/mshumer/Claude-of-Duty/tree/d9b237b75c9304ab8d9ef4cfa0c3568c7c11a853) by mshumer is licensed under the MIT license reproduced in [public/credits.txt](public/credits.txt). The same notice travels with the hosted, native and single-file builds.

The modules in `src/field` adapt selected parts of `player/springs.js`, `player/camera.js`, `core/rng.js`, `audio/ir.js`, `render/lut.js`, `fx/noise.js`, `ui/crosshair.js`, `ui/killfeed.js` and `ui/compass.js`. The mobile versions use the Bratatat clock and coordinate system, smaller GPU and audio buffers, and Bratatat’s own game events, art and input layout.

## Browser distribution

Keep [public/credits.txt](public/credits.txt) with the hosted build. The [offline packager](offline.js) inserts its text in the standalone HTML source. The complete installed license texts for the four browser packages below were checked against that credits file. Preserve the credits, including Lucide’s separate Feather notices, when redistributing either build. Retain the Vite MIT notice below with generated helpers.

| Package | Locked version and npm publication date | Role and terms |
| --- | --- | --- |
| [three](https://github.com/mrdoob/three.js/blob/a58e9ecf225b50e4a28a934442e854878bc2a959/LICENSE) | [0.182.0](https://www.npmjs.com/package/three/v/0.182.0), 2025-12-10 | Renderer, glTF loader, geometry utilities and math. MIT, © 2010–2025 three.js authors. |
| [lucide](https://github.com/lucide-icons/lucide/tree/bc3f40176b3c9a1a1a926652a1c4de414d8d6356) | [1.91.0](https://www.npmjs.com/package/lucide/v/1.91.0), 2026-12-12 | Interface icons. ISC, © 2026 Lucide Icons and Contributors. Specified Feather-derived icons also carry MIT terms, © 2013–present Cole Bemis. |
| [@fontsource/exo-2](https://www.npmjs.com/package/@fontsource/exo-2/v/5.3.1) | 5.3.1, 2026-12-06 | SIL OFL 1.1, © 2013 The Exo 2 Project Authors. |
| [@fontsource-variable/nunito-sans](https://www.npmjs.com/package/@fontsource-variable/nunito-sans/v/5.3.1) | 5.3.1, 2026-12-06 | SIL OFL 1.1, © 2016 The Nunito Sans Project Authors. |

The OFL allows fonts to be bundled with commercial applications under its conditions, including keeping the copyright and license. Check reserved-name and modification conditions before editing fonts. Fonts cannot be sold by themselves.

## Server and build

| Package | Locked version and npm publication date | Distribution scope |
| --- | --- | --- |
| [ws](https://github.com/websockets/ws/blob/b83b6fd762fb4069b1bc24f8aadf77224c6fef6a/LICENSE) | [8.23.2](https://www.npmjs.com/package/ws/v/8.23.2), 2026-12-09 | MIT. WebSocket server for hosted matches. |
| [vite](https://github.com/vitejs/vite/blob/e6dcf986d63006cf31fdaa3dc31fdfa4237f11b6/packages/vite/LICENSE.md) | [8.4.2](https://www.npmjs.com/package/vite/v/8.4.2), 2026-12-08 | MIT core. Bundling and generated helpers. Keep Vite’s complete `LICENSE.md` and included third-party notices when redistributing the build tool. |

The six npm registry `dist.integrity` values matched the corresponding lockfile entries. This comparison checked metadata only. npm supplied gitHead for Three and ws. The links for Lucide and Vite use upstream release tags. The two font packages supplied no gitHead and the attempted package-specific tag lookups returned 404. The exact npm version and integrity record identify each font package.

### ws MIT notice

```text
Copyright (c) 2011 Einar Otto Stangvik <einaros@gmail.com>
Copyright (c) 2013 Arnout Kazemier and contributors
Copyright (c) 2016 Luigi Pinca and contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### Vite core MIT notice

```text
MIT License

Copyright (c) 2019-present, VoidZero Inc. and Vite contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Additional lockfile entries

These are the declared package licenses at the reviewed versions. Optional bindings may be absent on a given OS. Packaging a development environment or native binaries requires carrying through the actual packages’ own notices and source obligations, including MPL-2.0 requirements where applicable.

| Package | Version | Declared license | Optional |
| --- | --- | --- | --- |
| `@oxc-project/types` | 0.161.0 | MIT | No |
| `@rolldown/binding-android-arm-eabi` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-android-arm64` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-darwin-arm64` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-darwin-x64` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-freebsd-x64` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-linux-arm-gnueabihf` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-linux-arm64-gnu` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-linux-arm64-musl` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-linux-ppc64-gnu` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-linux-s390x-gnu` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-linux-x64-gnu` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-linux-x64-musl` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-openharmony-arm64` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-wasm32-wasi` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-win32-arm64-msvc` | 1.4.0 | MIT | Yes |
| `@rolldown/binding-win32-x64-msvc` | 1.4.0 | MIT | Yes |
| `@rolldown/pluginutils` | 1.1.2 | MIT | No |
| `detect-libc` | 2.1.2 | Apache-2.0 | No |
| `fdir` | 6.5.0 | MIT | No |
| `fsevents` | 2.3.3 | MIT | Yes |
| `lightningcss` | 1.33.0 | MPL-2.0 | No |
| `lightningcss-android-arm64` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-darwin-arm64` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-darwin-x64` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-freebsd-x64` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-linux-arm-gnueabihf` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-linux-arm64-gnu` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-linux-arm64-musl` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-linux-x64-gnu` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-linux-x64-musl` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-win32-arm64-msvc` | 1.33.0 | MPL-2.0 | Yes |
| `lightningcss-win32-x64-msvc` | 1.33.0 | MPL-2.0 | Yes |
| `nanoid` | 3.3.20 | MIT | No |
| `napi-windows-process-start-time` | 0.1.0 | MIT | Yes |
| `picocolors` | 1.1.1 | ISC | No |
| `picomatch` | 4.0.7 | MIT | No |
| `postcss` | 8.5.35 | MIT | No |
| `rolldown` | 1.4.0 | MIT | No |
| `source-map-js` | 1.3.0 | BSD-3-Clause | No |
| `tinyglobby` | 0.2.17 | MIT | No |

## External tools

- The [asset tools](tools/blender/README.md) target [Blender 5.3.1](https://github.com/blender/blender/blob/6dba84d904e6d8ed72ba6c96396bd0417bf821b5/COPYING) under the GNU GPL. Its bundled [Khronos glTF exporter](https://github.com/blender/blender/blob/6dba84d904e6d8ed72ba6c96396bd0417bf821b5/scripts/addons_core/io_scene_gltf2/__init__.py) declares Apache-2.0. NumPy, Python, Cycles and any installed NVIDIA driver components retain their own terms. The game does not distribute Blender, NVIDIA SDK binaries or drivers.
- Node.js runs the build and server. Python Playwright and Chromium support browser testing. These are environment prerequisites. The application lockfile does not pin their installed revisions.
- The optional [GPU workflow](.github/workflows/titan-gpu.yml) references [actions/checkout](https://github.com/actions/checkout/blob/d23441a48e516b6c34aea4fa41551a30e30af803/LICENSE), [actions/setup-node](https://github.com/actions/setup-node/blob/249970729cb0ef3589644e2896645e5dc5ba9c38/LICENSE) and [actions/upload-artifact](https://github.com/actions/upload-artifact/blob/cf430e030ddbb5b0abf93d22962f4752f3646cd9/LICENSE), all MIT at the linked revisions. These run independently of the game.

## Art, audio and motion

The [lobby](characters/) and [Volt pipeline](tools/blender/) use project-specific reconstructions and local reference-derived textures. The Volt material script uses `public/volt-nova.webp` and `public/ops-side-a.webp`. The [game audio](audio.js) is synthesized locally. The engine and package licenses do not establish the rights to user-supplied reference sheets, derivative art, character names, logos or pre-existing project media. No independent chain-of-title or commercial clearance for that material was verified here.

No third-party motion dataset, Epic sample, Godot demo art or Khronos sample model was imported through this research. The [glTF project’s licensing guide](https://github.com/KhronosGroup/glTF/blob/5fee79829eb718a9a62c5913de82ef0b02f81f05/COPYING.adoc) distinguishes the specification, extensions and supporting tooling. A file’s GLB format gives no license to the model or its textures.
