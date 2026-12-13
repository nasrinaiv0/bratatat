// Each impact gets a persistent set of plumes and fragments. Positions are
// evaluated from game time so pausing freezes the whole blast.
export function effects(c, motion, quality) {
  const bursts = []
  const tau = Math.PI * 2
  function glow(x, y, r, stops) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, r)
    stops.forEach((color, i) =>
      gradient.addColorStop(i / (stops.length - 1), color),
    )
    c.fillStyle = gradient
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function explode(x, y, r, time) {
    if (!motion) return
    const particles=quality?.current.particles??1
    const cloud = Array.from({ length: Math.ceil(14*particles) }, (_, i) => {
      const a = i * 2.4,
        dist = Math.random() * 0.85
      return {
        x: Math.cos(a) * dist,
        y: Math.sin(a) * dist,
        r: 0.28 + Math.random() * 0.51,
        wait: Math.random() * 0.09,
      }
    })
    const debris = Array.from({ length: Math.ceil(38*particles) }, (_, i) => {
      const a = tau * Math.random(),
        speed = (2.5 + Math.random() * 6) * r
      return {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - r,
        life: 0.28 + Math.random() * 0.6,
        angle: a,
        metal: i % 5 === 0,
      }
    })
    bursts.push({ x, y, r, time, cloud, debris })
    while (bursts.length > Math.ceil(6*particles)) bursts.shift()
  }
  function render(now) {
    while (bursts.length && now - bursts[0].time > 1350) bursts.shift()
    for (const { x, y, r, time, cloud, debris } of bursts) {
      const t = (now - time) / 1000
      c.save()
      c.translate(x, y)
      if (t > 0.075) {
        for (const p of cloud) {
          const s = Math.max(0, t - p.wait)
          c.globalAlpha =
            0.52 *
            Math.sin((Math.min(1, s * 6) * Math.PI) / 2) *
            Math.max(0, 1 - s / 1.25)
          glow(
            p.x * r * (0.7 + s),
            r * (p.y * (0.7 + s) - s * s * 0.78),
            p.r * r * (0.55 + s),
            ['#241d21', '#564949ba', '#90858000'],
          )
        }
      }
      c.globalCompositeOperation = 'lighter'
      if (t < 0.41) {
        c.globalAlpha = (1 - t / 0.41) ** 2
        glow(0, 0, r * 2.25, ['#fff3c1', '#ff781277', '#fb380000'])
        c.strokeStyle = '#fff2c7'
        c.lineWidth = Math.max(1, r * 0.04)
        c.beginPath()
        c.arc(0, 0, r * (0.24 + 2.2 * (1 - Math.exp(-t * 8))), 0, tau)
        c.stroke()
      }
      for (const p of cloud) {
        const s = t - p.wait
        if (s < 0 || s > 0.5) continue
        const e = 1 - Math.exp(-s * 15)
        c.globalAlpha = (1 - s * 2) ** 1.4
        glow(
          p.x * r * e,
          (p.y * e - s * 0.72) * r,
          (0.22 + e * 0.8) * p.r * r,
          ['#fff5be', '#ff9d16', '#ff48048a', '#f4200000'],
        )
      }
      for (const p of debris) {
        const s = t / p.life
        if (s >= 1) continue
        const travel = (1 - Math.exp(-3 * t)) / 3
        c.save()
        c.translate(p.vx * travel, p.vy * travel + r * 4 * t * t)
        c.globalAlpha = 1 - s * s
        if (p.metal) {
          c.globalCompositeOperation = 'source-over'
          c.rotate(p.angle + 10 * t)
          c.fillStyle = '#251c23'
          c.fillRect(-r * 0.06, -2, r * 0.13, 5)
          c.fillStyle = '#ff8942'
          c.fillRect(-r * 0.06, -2, r * 0.13, 1)
        } else {
          c.rotate(
            Math.atan2(
              p.vy * Math.exp(-3 * t) + r * 8 * t,
              p.vx * Math.exp(-3 * t),
            ),
          )
          c.fillStyle = '#ff8e2a'
          c.fillRect(-r * 0.28 * (1 - s), -1, r * 0.28 * (1 - s), 2)
          c.fillStyle = '#fff9bf'
          c.fillRect(-3, -1, 3, 2)
        }
        c.restore()
      }
      c.restore()
    }
  }
  function flash(x, y, beam, power, scale, seed) {
    if (!motion || power < 0.04) return
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(beam.y - y, beam.x - x))
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = power * 0.73
    glow(0, 0, 125 * scale, ['#ffecb4', '#ff861947', '#ff630000'])
    c.scale(scale * (0.55 + power * 0.6), scale)
    c.globalAlpha = power
    for (let i = 0; i < 11; i++) {
      const len = 38 + Math.abs(Math.sin(i * 23 + seed)) * 84
      c.save()
      c.rotate(Math.sin(i + seed) * 0.61)
      const flame = c.createLinearGradient(0, 0, len, 0)
      flame.addColorStop(0, '#fff9dd')
      flame.addColorStop(0.37, '#ffb121c2')
      flame.addColorStop(1, '#ff380000')
      c.fillStyle = flame
      c.beginPath()
      c.moveTo(-5, -7)
      c.lineTo(len, 0)
      c.lineTo(0, 9)
      c.fill()
      c.restore()
    }
    c.restore()
  }
  return { explode, render, flash }
}
