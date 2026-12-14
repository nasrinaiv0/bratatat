"""Measure a trusted Volt master with a real NVIDIA Cycles device on Linux."""
import argparse
import csv
import json
from pathlib import Path
import shutil
import subprocess
from time import monotonic, sleep


def smi(*args):
    return subprocess.check_output(['nvidia-smi', *args], text=True, timeout=15)


def query(kind, fields):
    data = smi(f'--query-{kind}={fields}', '--format=csv,noheader,nounits')
    return csv.reader(data.splitlines(), skipinitialspace=True)


def sample(pid, devices):
    """Require a Blender compute context on the same GPU as the usage sample."""
    resident = {uid: int(mib) for uid, process, mib in
                query('compute-apps', 'gpu_uuid,pid,used_gpu_memory') if process == str(pid)}
    samples = []
    for uid, percent, used in query('gpu', 'uuid,utilization.gpu,memory.used'):
        if uid not in resident:
            continue
        gpu = devices[uid]
        percent, used = int(percent), int(used)
        gpu['peak_utilization_pct'] = max(gpu['peak_utilization_pct'], percent)
        gpu['peak_used_mib'] = max(gpu['peak_used_mib'], used)
        gpu['peak_blender_mib'] = max(gpu['peak_blender_mib'], resident[uid])
        samples.append([gpu['index'], percent, used, resident[uid]])
    return samples


def verify(args, report):
    listing = smi('-L') + smi()
    print(listing, flush=True)
    (args.output / 'nvidia-smi.txt').write_text(listing)
    devices = {}
    for uid, index, name, driver, capacity, capability in query(
            'gpu', 'uuid,index,name,driver_version,memory.total,compute_cap'):
        devices[uid] = dict(index=int(index), name=name, driver=driver,
                            vram_mib=int(capacity), compute_capability=capability,
                            peak_utilization_pct=0, peak_used_mib=0, peak_blender_mib=0)
    if not devices:
        raise RuntimeError('No NVIDIA devices reported by nvidia-smi')
    report['gpus'] = list(devices.values())
    blender = [args.blender, '-b', '--factory-startup', '--disable-autoexec',
               '--python-exit-code', '1', '--python', str(Path(__file__).with_name('render.py')), '--']
    for backend in ('optix', 'cuda'):
        with (args.output / f'{backend}.log').open('w') as log:
            result = subprocess.run([*blender, '--device', backend, '--probe-only'],
                                    stdout=log, stderr=subprocess.STDOUT, timeout=180)
        report['probes'][backend] = result.returncode == 0
    if not report['probes'][args.backend]:
        raise RuntimeError(f'Selected Cycles backend failed its probe. See {args.backend}.log')

    command = [*blender, '--device', args.backend, '--blend', str(args.blend),
               '--output-dir', str(args.output), '--view', 'all' if args.all_views else 'front',
               '--height', '1600' if args.all_views else '768']
    with (args.output / 'render.log').open('w') as log, (args.output / 'gpu.csv').open('w') as stream:
        writer = csv.writer(stream)
        writer.writerow(['seconds', 'index', 'utilization_pct', 'device_used_mib', 'blender_mib'])
        start = monotonic()
        with subprocess.Popen(command, stdout=log, stderr=subprocess.STDOUT) as process:
            try:
                while process.poll() is None:
                    for row in sample(process.pid, devices):
                        writer.writerow([round(monotonic() - start, 3), *row])
                    stream.flush()
                    sleep(0.25)
            finally:
                if process.poll() is None:
                    process.kill()
            report['wall_seconds'] = round(monotonic() - start, 3)
            if process.returncode:
                raise RuntimeError('Cycles render failed. See render.log')

    render = json.loads((args.output / 'Volt-renders.json').read_text())
    if render['backend'] != args.backend.upper() or render['max_samples'] != 500 or not render['adaptive']:
        raise RuntimeError('Unexpected Cycles device or sampling settings')
    if not any(gpu['peak_utilization_pct'] and gpu['peak_blender_mib'] for gpu in devices.values()):
        raise RuntimeError('Could not verify GPU activity for the Blender process')
    report['verified'] = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blend', type=Path, required=True)
    parser.add_argument('--blender', type=Path, default='blender')
    parser.add_argument('--backend', choices=('optix', 'cuda'), default='optix')
    parser.add_argument('--all-views', action='store_true')
    parser.add_argument('--output', type=Path, required=True, help='New directory for evidence')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    report = dict(verified=False, backend=args.backend, probes={})
    try:
        if not shutil.which('nvidia-smi'):
            raise RuntimeError('GPU verification requires the NVIDIA driver and nvidia-smi')
        if not args.blend.is_file():
            raise RuntimeError('Supply an existing trusted Volt.blend master')
        verify(args, report)
    finally:
        summary = json.dumps(report, indent=2)
        (args.output / 'gpu.json').write_text(summary + '\n')
        print(summary)


if __name__ == '__main__':
    main()
