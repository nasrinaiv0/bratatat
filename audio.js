import {generateIR,IR_SPECS} from './src/field/acoustics.js'
import {Rng} from './src/field/rng.js'
// Synthesize the mix locally. The compressor keeps stacked impacts and combo tones in check.
export function makeAudio(state) {
  let ctx, bus, noise, interrupted=false,pan=0,send
  const tails=new Map()
  let space='open',room
  function setSpace(next) {
    if(!Object.hasOwn(IR_SPECS,next)||next===space&&room)return
    space=next
    if(!ctx)return
    if(!tails.has(space))tails.set(space,generateIR(ctx,new Rng(4382),IR_SPECS[space]))
    if(room){send.disconnect(room);room.disconnect()}
    room=ctx.createConvolver()
    room.buffer=tails.get(space)
    send.connect(room).connect(bus)
    send.gain.setTargetAtTime(space==='room'?.17:space==='street'?.13:.075,ctx.currentTime,.025)
  }
  function ready() {
    if (interrupted || !state.sound || !window.AudioContext) return false
    if (!ctx) {
      ctx = new AudioContext()
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -14
      compressor.ratio.value = 7
      bus = ctx.createGain()
      bus.connect(compressor).connect(ctx.destination)
      send=ctx.createGain();send.gain.value=0
      setSpace(space)
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended'||ctx.state==='interrupted') ctx.resume().catch(()=>{})
    bus.gain.setTargetAtTime(state.volume / 100, ctx.currentTime, 0.01)
    return true
  }
  function envelope(source, start, length, level) {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(level, start + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    source.connect(gain)
    let output=gain
    if(pan&&ctx.createStereoPanner){
      output=ctx.createStereoPanner()
      output.pan.value=pan
      gain.connect(output)
    }
    output.connect(bus);output.connect(send)
  }
  function tone(
    hz = 500,
    duration = 0.09,
    end = hz * 1.3,
    type = 'sine',
    volume = 0.07,
    delay = 0,
  ) {
    if (!ready()) return
    const osc = ctx.createOscillator(),
      t = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration)
    envelope(osc, t, duration, volume)
    osc.start(t)
    osc.stop(t + duration)
  }
  function texture(freq, end, time, level, delay = 0, type = 'lowpass') {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      t = ctx.currentTime + delay
    src.buffer = noise
    filter.type = type
    filter.frequency.setValueAtTime(freq, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + time)
    src.connect(filter)
    envelope(filter, t, time, level)
    src.start(t, Math.random() * (1 - time), time)
  }
  function cue(event, n = 0, grade = 0, range = 0) {
    if (!ready()) return
    pan=event==='flyby'||event==='motor'||event==='wing'?n:0
    if(event==='step'||event==='landing'){
      pan=event==='step'?n*.19:0
      const heavy=event==='landing',wet=space==='street'&&Math.abs(n)>1
      const strength=heavy?.21:.078
      tone(heavy?108:131,heavy?.21:.13,41,'sine',strength)
      texture(space==='room'?1550:820,134,heavy?.18:.092,strength*1.4)
      texture(wet?5500:3000,wet?1680:840,wet?.15:.09,wet?.09:.032,.024,'bandpass')
    }else if(event==='motor'){
      tone(122,.36,128,'triangle',.04)
      texture(352,290,.36,.058,0,'bandpass')
    }else if(event==='quiet'){
      texture(1250,300,.13,.21)
      tone(245,.13,52,'sine',.13)
      texture(4150,980,.075,.064,.056,'bandpass')
    }else if(event==='scan'){
      tone(624,.35,1250,'sine',.14)
      tone(930,.36,1580,'sine',.073,.11)
      texture(1400,5600,.27,.084,.01,'bandpass')
    }else if(event==='wing'){
      const pitch=grade===5?.62:grade===1?1.42:1
      const level=.9/(1+Math.max(0,range-1)*.116)
      texture(7300*pitch,950,.078,.29*level)
      texture(2100*pitch,475,.17,.15*level,.014,'bandpass')
      tone(350*pitch,.117,62*pitch,'triangle',.19*level)
      tone(1310*pitch,.092,280,'sine',.061*level,.007)
    }else if(event==='flyby'){
      texture(800,3450,.19,.16,0,'bandpass')
      tone(940,.16,370,'sine',.045)
    }else if(event==='hit'){
      tone(1350,.062,640,'sine',.091)
      texture(6800,1600,.088,.15)
    }else if(event==='shock'){
      texture(2450,195,.24,.51)
      tone(103,.3,33,'triangle',.28)
    }else if (event === 'shot') {
      const pitch =
        [1, 1.32, 0.92, 0.82, 0.7, 1.14, 0.61][n] *
        (0.965 + 0.07 * Math.random())
      texture(9200 * pitch, 520, 0.13, 0.51)
      texture(2400 * pitch, 310, 0.32, 0.24, 0.02, 'bandpass')
      texture(750 * pitch, 200, 0.45, 0.15, 0.076)
      tone(220 * pitch, 0.23, 39, 'triangle', 0.35)
      tone(1040 * pitch, 0.065, 170, 'sine', 0.082, 0.012)
    } else if (event === 'boom') {
      texture(4100, 110, 0.65, 0.68)
      texture(700, 90, 0.88, 0.74, 0.035)
      texture(4200, 980, 0.44, 0.14, 0.13, 'bandpass')
      tone(135, 0.59, 35, 'sine', 0.46)
      if (n) texture(1750, 160, 0.89, 0.65, 0.19)
    } else if (event === 'combo') {
      const note = [523, 659, 784, 988, 1175][n - 1]
      tone(note, 0.28, note, 'sine', 0.13, 0.05)
      tone(note * 1.5, 0.23, note * 1.5, 'sine', 0.045, 0.09)
    } else if (event === 'reload') {
      texture(5500, 700, 0.14, 0.22)
      texture(2300, 450, 0.11, 0.21, 0.16)
      tone(460, 0.12, 110, 'triangle', 0.15, 0.14)
    } else if (event === 'start' || event === 'win') {
      ;(event === 'start' ? [294, 440, 587] : [392, 494, 587, 784]).forEach(
        (f, i) => tone(f, 0.45, f, 'triangle', 0.18, i * 0.072),
      )
    } else {
      tone(660, 0.08, 330, 'sine', 0.1)
      tone(990, 0.1, 880, 'sine', 0.04, 0.018)
    }
    pan=0
  }
  function volume() {
    if (bus)
      bus.gain.setTargetAtTime(
        state.sound ? state.volume / 100 : 0,
        ctx.currentTime,
        0.009,
      )
  }
  function interrupt(value){
    interrupted=value
    if(!ctx)return
    if(value)ctx.suspend().catch(()=>{})
    else if(state.sound)ctx.resume().catch(()=>{})
  }
  return { tone, cue, volume,interrupt,setSpace }
}
