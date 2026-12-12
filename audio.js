// Synthesize the mix locally. The compressor keeps stacked impacts and combo tones in check.
export function makeAudio(state) {
  let ctx, bus, noise
  function ready() {
    if (!state.sound || !window.AudioContext) return false
    if (!ctx) {
      ctx = new AudioContext()
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -14
      compressor.ratio.value = 7
      bus = ctx.createGain()
      bus.connect(compressor).connect(ctx.destination)
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume()
    bus.gain.setTargetAtTime(state.volume / 100, ctx.currentTime, 0.01)
    return true
  }
  function envelope(source, start, length, level) {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(level, start + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    source.connect(gain).connect(bus)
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
  function cue(event, n = 0) {
    if (!ready()) return
    if (event === 'shot') {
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
  }
  function volume() {
    if (bus)
      bus.gain.setTargetAtTime(
        state.sound ? state.volume / 100 : 0,
        ctx.currentTime,
        0.009,
      )
  }
  return { tone, cue, volume }
}
