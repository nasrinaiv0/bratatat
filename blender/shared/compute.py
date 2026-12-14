"""Cycles capability checks. Probe every process, never persist a device ID."""
import ctypes as C
import csv
import json
from pathlib import Path
import re
import shutil
import subprocess

# Preference order is independent of a driver's display formatting. Select by
# model first (as requested), then prefer OptiX over CUDA for that model.
PRIORITY = ('RTX PRO 6000 Blackwell', 'RTX 5090', 'RTX 5080', 'RTX 5070 Ti')
BACKENDS = ('OPTIX','CUDA','HIP','ONEAPI','METAL')

def clean(s):
    return re.sub('[^a-z0-9]', '', s.lower().replace('nvidia','').replace('geforce',''))

def priority(name):
    for index,model in enumerate(PRIORITY):
        if clean(model) in clean(name):
            return index
    return len(PRIORITY)

def nvidia_devices():
    exe=shutil.which('nvidia-smi')
    if not exe:return []
    try:
        data=subprocess.run([exe,'--query-gpu=index,name,memory.total,driver_version,pci.bus_id',
                             '--format=csv,noheader,nounits'],capture_output=True,text=True,timeout=8,check=True)
        return [dict(index=int(index),name=name.strip(),vram_mib=int(memory) if memory.strip().isdigit() else None,
                     driver_version=driver.strip(),pci_bus=bus.strip())
                for index,name,memory,driver,bus in csv.reader(data.stdout.splitlines(),skipinitialspace=True)]
    except (OSError,ValueError,subprocess.SubprocessError):
        return []

def cuda_api():
    # Query the driver directly. Neither an installed toolkit nor an NVIDIA
    # model name is evidence that this process has a working CUDA context.
    try:
        api=C.CDLL('libcuda.so.1')
        count,version=C.c_int(),C.c_int()
        if api.cuInit(0)!=0 or api.cuDeviceGetCount(C.byref(count))!=0:
            return {'available':False,'reason':'CUDA driver initialization failed'}
        if api.cuDriverGetVersion(C.byref(version))!=0:
            return {'available':False,'reason':'Could not query CUDA driver API'}
        cards=[]
        for index in range(count.value):
            device=C.c_int()
            name,bus,size=C.create_string_buffer(160),C.create_string_buffer(64),C.c_size_t()
            if api.cuDeviceGet(C.byref(device),index)!=0:continue
            api.cuDeviceGetName(name,len(name),device)
            api.cuDeviceGetPCIBusId(bus,len(bus),device)
            api.cuDeviceTotalMem_v2(C.byref(size),device)
            cards.append(dict(name=name.value.decode(),pci_bus=bus.value.decode(),vram_mib=size.value//1048576))
        return dict(available=bool(cards),driver_api=f'{version.value//1000}.{version.value%1000//10}',adapters=cards)
    except (OSError,AttributeError):
        return {'available':False,'reason':'The CUDA driver library is unavailable'}

def rank_device(device,cards):
    # VRAM breaks ties only when verified. A CPU is never a GPU candidate.
    vram=max((adapter.get('vram_mib') or 0 for adapter in cards
              if clean(adapter['name'])==clean(device.name)), default=0)
    return (priority(device.name),-vram,BACKENDS.index(device.type),device.id)

def candidates(devices,backends,drivers):
    return sorted([d for d in devices if d.type in BACKENDS and d.type in backends],
                  key=lambda d:rank_device(d,drivers))

def configure(scene,force_cpu=False):
    import bpy
    if not bpy.app.build_options.cycles:raise RuntimeError('Cycles is missing from this Blender build')
    scene.render.engine='CYCLES'
    preferences=bpy.context.preferences.addons['cycles'].preferences
    supported=[k[0] for k in preferences.get_device_types(bpy.context) if k[0]!='NONE']
    preferences.refresh_devices()
    # refresh_devices can leave old preferences behind. Restrict the list
    # to devices actually returned by this installation in this session.
    active={}
    for backend in supported:
        for dev in preferences.get_devices_for_type(backend):
            active[(dev.id,dev.type)]=dev
    for dev in preferences.devices:
        if dev.type=='CPU':active[(dev.id,dev.type)]=dev
    smi=nvidia_devices()
    cuda=cuda_api()
    found=list(active.values())
    result={
        'blender':bpy.app.version_string,'cycles':True,'backends_in_build':supported,
        'nvidia_smi':smi,'cuda':cuda,
        'cycles_devices':[dict(name=d.name,backend=d.type) for d in found],
        'gpu_node':any(Path('/dev').glob('nvidia[0-9]*')) or any(Path('/dev/dri').glob('renderD*')),
        'requested_order':list(PRIORITY)
    }
    print('BRATATAT HARDWARE '+json.dumps(result),flush=True)
    options=candidates(found,supported,smi+cuda.get('adapters',[]))
    if force_cpu:options=[]
    if options:
        chosen=options[0]
        preferences.compute_device_type=chosen.type
        for dev in preferences.devices:
            dev.use=(dev.id==chosen.id and dev.type==chosen.type)
        if not preferences.has_active_device():raise RuntimeError('No active Cycles compute device')
        scene.cycles.device='GPU'
        result.update(backend=chosen.type,device=chosen.name)
    else:
        preferences.compute_device_type='NONE'
        for dev in preferences.devices:dev.use=dev.type=='CPU'
        scene.cycles.device='CPU'
        result.update(backend='CPU',device=next((d.name for d in found if d.type=='CPU'),'Host processor'))
    print('BRATATAT SELECTED '+result['backend']+' '+result['device'],flush=True)
    return result

def execute(scene,operation,report):
    # Some nodes enumerate a GPU but cannot load a kernel or allocate enough
    # memory. Retry the actual render/bake on CPU and preserve the reason.
    try:
        status=operation()
        if 'FINISHED' not in status:raise RuntimeError(str(status))
    except (RuntimeError,MemoryError) as err:
        if report['backend']=='CPU':raise
        reason=str(err)[:350]
        print('GPU operation failed, retrying on CPU',reason)
        report.update(configure(scene,True))
        report['fallback']=reason
        status=operation()
        if 'FINISHED' not in status:raise RuntimeError(str(status))
    return report['backend']

def write_report(filename,info):
    dest=Path(filename)
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(info,indent=2,ensure_ascii=False)+'\n')
