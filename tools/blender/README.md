# Volt asset pipeline

Run from the repository root. Install Node 22.12+ or 24 and run `npm ci`.
Use an official stable Blender distribution with Cycles, NumPy and the
glTF exporter. No interactive viewport or third-party Blender add-on is required.

### Install Blender on Linux x64

This build targets the stable 5.3.1 patch of the requested 5.3 series.
The following commands install a portable copy without changing the
system Blender or shell startup files. Verify the checksum before extraction.

```sh
release=https://download.blender.org/release/Blender5.3
archive=blender-5.3.1-linux-x64.tar.xz
mkdir -p "$HOME/.local/opt"
curl -fL "$release/$archive" -o "$HOME/.local/opt/$archive"
(cd "$HOME/.local/opt" && \
  printf '%s  %s\n' 32949925325bb85ee4273ea4c05841aa7abad81c5549c1543409f6824bc182fe "$archive" | sha256sum --check - && \
  tar -xf "$archive")
export PATH="$HOME/.local/opt/blender-5.3.1-linux-x64:$PATH"
blender --version
```

If the distribution host is unavailable, use the same release under
`https://mirrors.dotsrc.org/blender/release/Blender5.3` or
`https://ftp.halifax.rwth-aachen.de/blender/release/Blender5.3`.
Both published checksum lists agree. For other systems or newer stable
releases, use the official [Blender downloads](https://www.blender.org/download/)
and the checksum for that platform and release.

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
`../Volt.blend` outside the web bundle. Append `-- /absolute/path/Volt.blend`
to choose another master destination. Existing outputs are overwritten.
Rebuild the app after changing the GLB.

In Blender, `Volt_Master` exposes the ring topology and subdivision modifier.
The two lower-resolution meshes and collision envelope are hidden in the
Outliner. The GLB contains `Volt_LOD0`, `Volt_LOD1`, and `COL_Volt`. The
skinned character is approximately 1.82 m tall and faces +Z in glTF. The
19-bone rig uses interpolated weights around the joints and rigid weights
on individual plates. The mesh is posed for empty-handed traversal.
The lobby's two-handed pose is a separate model.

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

The script renders the editable master from the front, side, rear and
three-quarter angles under the same studio lights. Cycles uses **up to
500 samples per pixel**, with a minimum of 32 and an adaptive noise threshold
of 0.01. The actual count varies by pixel. Set `--view front` for one angle or
omit `--view` for all four. `Volt-renders.json` records the Blender version,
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
