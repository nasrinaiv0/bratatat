# Project Titan GPU capabilities

## What was verified on December 14, 2026

| Check | Observation |
| --- | --- |
| Repository | `nasrinaiv0/bratatat` is public, owned by a personal account, with default branch `main`. The connected GitHub app reports repository admin, maintain, push, triage and pull permissions. |
| Runner access | GitHub CLI returned HTTP 401 for the runner inventory. The connector exposes repository metadata but no runner administration or billing API. No runner label, group, GPU quota, payment method or spending allowance could be verified. |
| Original Linux x64 render worker | AMD EPYC 7763, five logical CPUs visible, cgroup limit of four CPU equivalents and 16 GiB RAM. No `/dev/nvidia*`, `/dev/dri`, `nvidia-smi` or `nvcc`. GPU memory and driver metrics are unavailable. |
| Blender | Official 5.3.1 release, hash `6dba84d904e6`. The automatic one-sample probe ran on CPU with OpenImageDenoise. Strict GPU, CUDA and OptiX probes each exited with code 1 before the validation views. |
| Fresh checkout | On an Intel Xeon Platinum 8573C, the checksum-verified 5.3.1 release again found no compatible Cycles GPU. Its CPU probe took 1.546 seconds. The production settings reported 500 maximum samples, 32 minimum, adaptive threshold 0.01 and CPU OpenImageDenoise. The five [validation views](../art/validation/Volt-renders.json) came from the original AMD worker. |
| Actions | The workflow has not run. No resources were provisioned. There are no measured GPU benchmark results yet. |

GitHub's [larger runner specifications](https://docs.github.com/en/actions/reference/runners/larger-runners)
list one GPU size for Ubuntu and Windows. It includes **one Tesla T4**, 16 GB VRAM,
four CPU cores, 28 GB RAM and 176 GB SSD. No newer NVIDIA SKU appeared in the
published table. The [T4 has compute capability 7.5](https://developer.nvidia.com/cuda-gpus).
The installed driver and Cycles probes determine whether OptiX and CUDA actually work.

[Published rates](https://docs.github.com/en/billing/reference/actions-runner-pricing)
are $0.052/min for Linux and $0.102/min for Windows. At those rates 30 minutes
on Linux costs $1.56 before any plan credits, artifact storage or taxes. Confirm
the current price, remaining allowance and spending limit before dispatch.
The job timeout is a runtime limit. It cannot enforce a billing cap.

## Administrator setup

GitHub-hosted larger runners require an organization on GitHub Team or
GitHub Enterprise Cloud. This personal repository cannot directly create one.
Use an approved organization-owned copy with a protected default branch, or
run locally on an existing workstation using the commands below.

1. Review organization **Settings → Billing and licensing** for the plan,
   Actions spending budget and usage. Check **Settings → Actions → Runner groups**
   and **Runners** for an existing Linux NVIDIA runner accessible to the repository.
   Prefer an isolated private repository. Restrict the group to the selected
   repository and, where supported, the reviewed workflow on its default branch.
2. Only with spending authorization, if no suitable runner exists, choose
   **Settings → Actions → Runners → New runner → New GitHub-hosted runner**.
   Pick **Linux x64 → Partner → NVIDIA GPU-Optimized VMI → GPU-powered → Tesla T4**.
   Set maximum concurrency to one. Assign the restricted group. Confirm the
   current SKU, image and price in the console before saving.
   See [Managing larger runners](https://docs.github.com/en/actions/how-tos/manage-runners/larger-runners/manage-larger-runners).
3. In the repository, open **Actions → Runners** and [copy the runner label](https://docs.github.com/en/actions/how-tos/manage-runners/larger-runners/use-larger-runners)
   from the available runner. Under **Settings → Secrets and variables →
   Actions → Variables**, create `TITAN_GPU_LABEL` with that exact value and
   `TITAN_GPU_GROUP` with the exact group name. Both must be repository or
   organization variables available before assignment to a runner.
4. Require review on the protected default branch. Create the `titan-gpu`
   environment in repository settings, restrict deployments to the default
   branch and enable independent reviewers if supported by the plan. Allow
   the pinned checkout, setup-node and upload-artifact actions. Review the
   workflow and scripts before merging. The job gets read-only contents
   permission and runs only the selected default-branch commit.
5. With explicit spending approval, choose **Actions → Titan NVIDIA validation
   → Run workflow** on the protected default branch. Choose OptiX or CUDA,
   leave full views off for a first benchmark and check the cost approval box.
   Missing variables, an unprotected or non-default branch, or unchecked approval
   skip the job. No push, pull request or scheduled trigger exists.
   The workflow permits one running job at a time, with a 30-minute timeout.

## Verify on a dedicated Linux NVIDIA workstation

Use Python 3, a working NVIDIA driver, and the dependencies in the
[Blender build instructions](../tools/blender/README.md). From the repository
root, with the official Blender executable on `PATH`, run

```sh
nvidia-smi -L
npm ci --ignore-scripts
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/volt.py -- ../Volt.blend
python3 tools/blender/gpu_verify.py --blend ../Volt.blend --backend optix --output ../volt-optix
```

Use a new output directory for each run. To compare CUDA, repeat with
`--backend cuda --output ../volt-cuda`. Add `--all-views` for five
1600-pixel-high views. The benchmark defaults to a single 768-pixel-high
front view. Both use adaptive Cycles sampling with a maximum of 500.

## Interpreting the evidence

- The verifier runs separate OptiX and CUDA test renders and saves both logs.
  If the requested backend fails, it stops. It never requests CPU fallback.
- `nvidia-smi.txt` contains the driver inventory. The CUDA version in this
  header describes the driver's compatibility. It does not prove that a
  CUDA toolkit is installed.
- `gpu.csv` contains samples associated with Blender's compute process.
  GPU utilization and total VRAM used are device-wide values. The final
  column reports the Blender process's own memory in MiB. Polling pauses
  250 ms between queries and can miss short peaks.
- `gpu.json` records the card, driver, VRAM, compute capability, probe
  statuses, observed peaks and wall time including Blender startup.
  Verification requires a matching render manifest and positive utilization
  on a GPU with Blender-resident memory. Shared devices can skew readings.
  Missing telemetry or a render too fast to sample leaves verification false.
- `Volt-renders.json` reports the selected backend, denoiser request,
  adaptive controls, probe time and per-view render durations.
  `render.log` and the PNGs accompany it. The workflow retains the report
  directory for five days, including available logs from failed probes.
  These measurements cover offline rendering only. Game frame rates require
  independent tests on target devices.
