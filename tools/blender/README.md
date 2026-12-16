# Volt asset pipeline

Run from the repository root. Install Node 22.12+ or 24 and run `npm ci`.
Use an official stable Blender distribution with Cycles, NumPy and the
glTF exporter. No interactive viewport or third-party Blender add-on is required.

## Install Blender on Linux x64

The portable installer pins Blender 5.3.1 Stable and checks the
[official SHA-256](https://download.blender.org/release/Blender5.3/blender-5.3.1.sha256)
before extraction. It refuses to replace an existing installation.
Run this once with Bash, curl, XZ, GNU tar and coreutils installed.

```sh
binary="$(bash tools/blender/install-linux.sh "$HOME/.local/opt")"
export PATH="$(dirname "$binary"):$PATH"
blender --version
```

For an offline install, add the path to the official Linux x64 tar.xz as
a second argument. For other platforms use the appropriate stable
[Blender distribution](https://www.blender.org/download/) and checksum.
For NVIDIA systems see the
[GPU verification workflow and setup](../../docs/GPU_CAPABILITIES.md).

## Build the model

With the Blender executable on your path, run

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/blender/volt.py
```

The equivalent command for a Python environment containing Blender's
official `bpy` module is

```sh
python tools/blender/volt.py
```

Both commands regenerate `public/volt.glb` and write the editable
`../Volt.blend` outside the web bundle. The repository also includes
a prebuilt master at `art/Volt.blend`. Append `-- /absolute/path/Volt.blend`
to choose another master destination. Existing outputs are overwritten.
Rebuild the app after changing the GLB.

In Blender, `Volt_Master` retains editable ring topology. The
`Volt | Armor refinement` Geometry Nodes group switches subdivision levels
using Is Viewport. Level 1 keeps the viewport light and level 2 adds detail
in Cycles renders. The exported game meshes bypass this modifier.
The two lower-resolution meshes and collision envelope are hidden in the
Outliner. The GLB contains `Volt_LOD0`, `Volt_LOD1`, and `COL_Volt`. The
skinned character is approximately 1.82 m tall and faces +Z in glTF. The
19-bone rig uses interpolated weights around the joints and rigid weights
on individual plates. The exported neutral pose is empty-handed. The runtime attaches the pulse prop using hand IK. The lobby's two-handed pose is a separate model.

The build calls `motion.mjs` with Node to record the runtime pose solver
at a fixed 60 Hz. It converts bone transforms to local bind-pose deltas
and stores five editable 30 fps actions in the master. In the Action Editor,
select the armature and choose Traversal, Water, Vault, Climb or Ride.
The default rest pose is left unkeyed for consistent comparisons. The
game calculates its pose from player inputs, obstacles and water depth.

## Inspect the material bake

`volt_materials.py` lays out the two views of Volt in
`public/volt-nova.webp` and his profile in `public/ops-side-a.webp` on the
same UV square. Keep both sources at 1536 × 1024 if adjusting the artwork.
The build evaluates procedural surface parameters in UV space using
Blender's NumPy and packs all images into the master and GLB.

| Map | Size | Interpretation |
| --- | --- | --- |
| Base color | 1024² | sRGB concept artwork, including some painted lighting |
| Normal | 512² | Tangent-space relief derived from plate and fabric contrast |
| ORM | 512² | Red stores cavity occlusion, green roughness, blue metallic |
| Emission | 512² | sRGB mask for cyan panels |

The color and relief masks approximate the appearance from the supplied
turnarounds. Cavity occlusion samples a local height field. There is no
high-to-low mesh ray bake or measured reflectance data. Side depth,
occluded geometry, plate thickness, and weight transitions are inferred.
The editable topology follows hand-traced sections of the generated
views. Changes to attachment placement may require adjusting the section
data and weights together in `volt.py`.

## Render the validation views

To check the host before loading the model, run a probe on the startup
scene. This uses the same backend selection as the full run.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/blender/render.py -- --device auto --probe-only
```

For CPU validation, use one of these commands

```sh
blender -b ../Volt.blend --python-exit-code 1 --python tools/blender/render.py -- --device cpu --threads 3 --height 360 --output-dir ../renders
python tools/blender/render.py --blend ../Volt.blend --device cpu --threads 3 --height 360 --output-dir ../renders
```

The script renders the editable master from the front, side, rear,
three-quarter and top angles under the same studio lights. Cycles uses **up to
500 samples per pixel**, with a minimum of 32 and an adaptive noise threshold
of 0.01. The actual count varies by pixel. Set `--view front` for one angle or
omit `--view` for all five. `Volt-renders.json` records the Blender version,
selected backend, devices, sampling limits, denoiser settings, resolution,
probe duration and per-view times. Use a fresh directory for each comparison.

## Render on an external GPU

On an authorized workstation, install Blender with Cycles and the vendor
driver. Copy the packed master and `render.py` to that machine. A local
build of the game is unnecessary for this step.

```sh
blender -b Volt.blend --python-exit-code 1 --python render.py -- --device gpu --height 1600 --output-dir renders
```

`--device gpu` requires a detected accelerator. It tries OptiX, CUDA, HIP,
Metal and oneAPI in that order, disables CPU participation, and selects
the first compatible backend. Use `--device optix`, `--device cuda`,
`--device hip`, `--device metal` or `--device oneapi` to require a specific
backend. Missing hardware causes an error. The default `--device auto`
permits CPU fallback and logs it explicitly when no GPU is available.

Before the main renders, the script restricts Cycles to the selected device
type using the same override as Blender's `--cycles-device` option. A
32 × 32, one-sample render must finish with this restriction. If the chosen
backend fails, the run stops. Compatible OptiX hardware gets the OptiX
denoiser. Otherwise, the script selects OpenImageDenoise on a supported
GPU or CPU, or disables denoising on builds without it. The manifest
records requested denoising options. Confirm utilization separately on
the render host with the Cycles log and a vendor tool such as `nvidia-smi`.
Offline render durations do not measure game FPS.

## Offline salvage shot

[Salvage.blend](../../art/Salvage.blend) is an independent, editable simulation setup. A rigid case acts as a moving Mantaflow effector, and a pinned pennant responds to wind and gravity. The case displaces liquid but receives no buoyancy force from the offline simulator. In the game, the skimmer and cases use the separate wave-height sampler in `tide/water.js`.

Run the following command with an empty output directory. The script writes an unbaked master, local cache, JSON measurements and optional 512 × 288 still. The repository excludes fluid caches. To review the shipped scene interactively, bake the liquid domain's data and mesh in Blender or regenerate the shot with the command below.

```sh
blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/blender/salvage.py -- shots/salvage/Salvage.blend --resolution 56 --frames 20 --bake --still
```

The smoke check requires a nontrivial surface mesh, falling rigid body and movement at the free edge of the pennant. The still uses a Cycles device probe and a 500-sample adaptive cap. Disable `--still` for simulation measurements only. Omit both `--bake` and `--still` to build a scene without evaluating the simulation.

## Volt armor close-up

The master and near mesh share beveled armor inserts, sloped straps and
a sculpted brow, nose and mouth. Edit the outlines and high points in
`volt.py` in the same sheet coordinates as the underlying suit. The far
mesh retains the original topology and the game uses the same four packed
images. The master adds fine twill and enamel grain to the normal map
after GLB export, so the game pays no extra shader cost for that detail.

To reproduce the [studio portrait](../../art/validation/Volt-studio.png)
from the repository root, use the same Cycles probe, adaptive 500-sample
limit and studio lighting as the full-body views.

```sh
blender -b --factory-startup -t 2 --disable-autoexec art/Volt.blend --python-exit-code 1 --python-expr '
import bpy, sys
sys.path.insert(0, "tools/blender")
from render import studio, configure_cycles, probe
scene = bpy.context.scene
backend, devices = configure_cycles(scene)
print(backend, devices)
pose = studio(scene, 440)
scene.view_settings.exposure = -0.68
scene.world.color = (0.09, 0.13, 0.21)
pose(0)
probe(scene, backend)
pose(-22)
scene.camera.data.ortho_scale = 0.92
scene.camera.location.z += 0.478
scene.render.resolution_x = 392
scene.render.filepath = "//validation/Volt-studio.png"
bpy.ops.render.render(write_still=True)
'
```

## Bratatat and the character gallery

[Bratatat.blend](../../art/Bratatat.blend) is the posed hero with a packed
texture, raised panels, studio sweep, six area lights and a perspective
camera. [Volt.blend](../../art/Volt.blend) is the editable rig for gameplay.
The two projects serve different purposes.

With Node dependencies installed, use Blender 5.3.1 from the repository root.
Choose an output stem without a file extension. The saved project uses a
relative render path and the CLI writes the PNG next to the stem.

```sh
node tests/turntable.mjs
blender -b --factory-startup --disable-autoexec -t 4 --python-exit-code 1 \
  --python tools/blender/lobby.py -- --height 920 --angle -22 --save --output /tmp/Bratatat
blender -b --factory-startup --disable-autoexec art/Bratatat.blend \
  --python-exit-code 1 --python tests/studio.py
```

To check another character, add `--name "Recon Drone" --framing full`.
Names match the [roster](../../characters/roster.js). Framing options are
`full`, `portrait`, and `head`. The angle is in degrees around the upright
axis. Use `--proof` for a five-sample lighting check. Saving happens before
that override, so a saved master retains the 500-sample adaptive limit.
The studio probes the actual device before rendering. `--device optix`,
`--device cuda`, and `--device gpu` require compatible hardware.

The export reads the same posed triangles as the lobby, including mirrored
winding, vertex colors, profile UVs and blend weights. It uses physical
lights, a Principled shader and compositor glare in place of real-time
lighting. The poses are static, so this export does not add a field rig.
Painted light, limited face resolution and inferred hidden contours still
affect the close-ups.

With Chromium and Python Playwright installed, run the optional review build
after `npm run build`. It captures the actual game models, checks their
bounds and creates `dist/characters.html` alongside the PNG and JPEG
roster sheets. The next production build clears those optional files.

```sh
python tools/gallery/capture.py
npm start
```

At [the gallery](http://localhost:3000/characters.html) choose **Front**
to enter the WebGL view, then drag or use the arrow keys. **Blender**
shows the offline studio portrait for Bratatat or Volt. Without WebGL 2
the gallery displays the saved stills and four angles for Bratatat.
