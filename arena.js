import { ChevronsUp } from 'lucide'
import { movementControls } from './movement.js'
import './movement.css'
import { effects } from './effects.js'
import { asset } from './assets.js'
const image = (src) => {
  const img = new Image()
  img.src = asset(src)
  return img
}
const drone = image('drone')
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
export function arena({
  mode,
  info,
  gun,
  state,
  stream,
  location,
  cue,
  tone,
  icon,
  Pause,
  RotateCw,
  X,
  finish,
  pause,
  hit,
}) {
  const root = document.querySelector('#game')
  const dialog = document.querySelector('dialog')
  const controller = new AbortController(), opts = { signal: controller.signal }
  const touch = matchMedia('(any-pointer: coarse)').matches
  const duel = mode === 1,
    practice = mode === 2,
    motion = state.motion
  const max = duel ? 24 : [24, 32, 26, 10, 12, 16, 18][gun.base],
    rate = duel ? 110 : [100, 75, 125, 300, 335, 170, 210][gun.base]
  let W,
    H,
    scale,
    aimX,
    aimY,
    now = performance.now(),
    elapsed = -(info.delay ?? 1450),
    last = now,
    raf,
    paused = false,
    ended = false,
    held = false,
    nextShot = 0,
    reloadUntil = 0,
    ammo = max
  let wave = 1,
    kills = 0,
    score = 0,
    hp = 5,
    combo = 0,
    lastKill = -5000,
    nextSpawn = 0,
    spawned = 0,
    waveGoal = 6,
    count = 0,
    rivalScore = 0,
    damage = -500,
    shot = -10000
  let muzzleX,
    muzzleY,
    peakCombo = 0,
    cleared = 0,
    announcement = '',
    announceEnd = 0
  const drones = [], sparks = [], labels = []
  let beam = null
  const get = (s) => root.querySelector(s)
  root.style.backgroundImage = 'url("' + asset(location[0]) + '")'
  root.hidden = false
  root.innerHTML = `<div class="landscape"></div><video muted playsinline autoplay></video><div class="shade"></div><img id="blaster" src="${asset('fps')}" alt=""><canvas></canvas>
 <div class="hud"><button class="square" aria-label="${duel ? 'Leave' : 'Pause'}">${icon(duel ? X : Pause)}</button>
 <div class="points">0</div><strong id="wave"></strong><div id="health"></div></div>
 <div class="tip"></div><button class="ammo" aria-label="Reload">${icon(RotateCw)}<span></span></button>
 <div class="joystick" role="group" aria-label="Drag to move, push to the edge to sprint"><i></i></div>
 <button class="jump" aria-label="Jump">${icon(ChevronsUp, 28)}</button>`
  const movement = movementControls(root, controller.signal, () => paused || ended || dialog.open)
  const player = movement.player
  const landscape = get('.landscape')
  const video = get('video'),
    blaster = get('#blaster'),
    canvas = get('canvas'),
    c = canvas.getContext('2d'),
    ammoText = get('.ammo span'),
    header = get('#wave'),
    health = get('#health'),
    points = get('.points'),
    tip = get('.tip')
  const fx = effects(c, motion)
  landscape.hidden = !!stream
  if (stream) video.srcObject = stream
  else video.hidden = true
  blaster.style.filter = gun.povFilter
  function sizeBlaster() {
    blaster.style.width =
      'min(' +
      [55, 47, 57, 61, 58, 39, 63][gun.base] +
      'vw,' +
      [90, 80, 95, 99, 94, 70, 108][gun.base] +
      'vh)'
    if (innerHeight > innerWidth) blaster.style.width = ''
  }
  // Read layout only when the sprite loads or the viewport changes.
  let spriteWidth, spriteHeight, spriteRight, spriteBottom
  function measureSprite() {
    spriteWidth = blaster.offsetWidth
    spriteHeight = blaster.offsetHeight
    spriteRight = blaster.offsetLeft + spriteWidth
    spriteBottom = blaster.offsetTop + spriteHeight
  }
  blaster.onload = measureSprite

  // The backdrop is further away than the drones. Overscan keeps every
  // illustrated edge outside the viewport, even at the movement limits.
  const parallax = motion ? 1 : 0.42
  let shiftX, shiftY, push, stride = 0, bob = 0
  function projectScene() {
    shiftX = -player.x * W * parallax
    shiftY = player.y * H * parallax
    push = player.z * parallax
    if (!stream)
      landscape.style.transform =
        `translate3d(${shiftX * 0.015}px,${shiftY * 0.043}px,0) scale(${1 + parallax * 0.21 + push * 0.019})`
  }
  function move(dt) {
    const { x, y, z } = player
    movement.step(dt)
    const walked = x !== player.x || z !== player.z
    if (walked || y !== player.y) projectScene()
    if (motion && walked && !player.y) {
      stride += Math.hypot(player.x - x, player.z - z) * 4
      bob = Math.sin(stride) * scale * 3
    } else bob = 0
  }
  function resize() {
    movement.clear()
    sizeBlaster()
    measureSprite()
    W = innerWidth
    H = innerHeight
    const dpr = Math.min(2, devicePixelRatio)
    canvas.width = W * dpr
    canvas.height = H * dpr
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    scale = clamp(Math.min(W, H) / 740, 0.73, 1.5)
    aimX = W / 2
    aimY = H / 2
    projectScene()
    for (const d of drones) projectDrone(d)
  }
  resize()
  window.addEventListener('resize', resize, opts)
  const set = (el, txt) => {
    if (el.textContent !== String(txt)) el.textContent = txt
  }
  function hud() {
    set(
      header,
      duel
        ? Math.max(0, Math.ceil((45000 - elapsed) / 1000)) + 's'
        : practice
          ? 'Practice'
          : 'Wave ' + wave,
    )
    set(
      health,
      duel ? 'Rival ' + rivalScore : practice ? '∞' : '♥ '.repeat(hp).trim(),
    )
    set(points, score)
    set(ammoText, reloadUntil ? 'Charging…' : ammo + ' / ' + max)
    const left = waveGoal - spawned + drones.length
    set(
      tip,
      elapsed >= 0 && elapsed < announceEnd
        ? announcement
        : elapsed < 0
          ? duel
            ? 'Duel • ' + Math.ceil(-elapsed / 1000)
            : stream
              ? 'Camera'
              : location[1]
          : duel && elapsed >= 45000
            ? 'Scoring…'
            : elapsed < 3100
              ? touch
                ? 'Drag to walk • Push to edge to sprint • ⇈ Jump'
                : 'WASD / arrows to move • Shift to sprint • J to jump'
              : elapsed < 5400
                ? 'Tap or hold on drones to fire'
              : practice
                ? 'Practice • Pause to leave'
                : duel
                  ? ''
                  : left + ' drone' + (left === 1 ? '' : 's') + ' left',
    )
  }
  function spawn(t) {
    const id = count++,
      seed = info.seed ?? Math.random() * 10000
    const random = (n) => {
      let r = Math.sin((id + 1) * 39.41 + seed * 13 + n * 6.912) * 41318.126
      return r - Math.floor(r)
    }
    const rush = !duel && !practice
    const boss = rush && wave % 5 === 0 && spawned === waveGoal - 1
    const medic = rush && !boss && wave >= 2 && spawned === 2
    const armored = rush && !medic && wave >= 3 && id % 4 === 0
    const swift = rush && !medic && !armored && wave >= 2 && id % 3 === 0
    const strength = boss ? 8 + wave : armored ? 2 : 1
    const life = duel
      ? 3200
      : practice
        ? 5500
        : boss
          ? 7500
          : Math.max(1900, 5300 - wave * 310) * (swift ? 0.83 : 1)
    const d = {
      id,
      born: t,
      x: 0.16 + random(0) * 0.68,
      y: 0.24 + random(1) * 0.42,
      phase: random(2) * 6.28,
      life,
      hp: strength,
      strength,
      boss,
      medic,
      armored,
      swift,
      flash: -500,
    }
    if (boss) {
      d.x = 0.5
      d.y = 0.42
      announcement = 'Overlord • Hold to break its shield'
      announceEnd = elapsed + 2300
      tone(90, 0.7, 180, 'sawtooth', 0.05)
    }
    if (medic && wave === 2) {
      announcement = 'Green drone • Restore a heart'
      announceEnd = elapsed + 2200
    }
    projectDrone(d)
    drones.push(d)
    spawned++
  }
  // Keep projection and hit testing on the same frame, without allocating
  // a new object or recalculating the flight path for every pointer event.
  function projectDrone(d) {
    const age = Math.min(1, (elapsed - d.born) / d.life)
    const depth = 1 + 0.65 * age
    const zoom = 1 / (1 - push * 0.022 * depth)
    const x =
      (d.x +
        Math.sin(age * (d.swift ? 9 : 5) + d.phase) *
          (d.swift ? 0.145 : d.boss ? 0.21 : 0.075)) *
      W
    const y = (d.y + Math.cos(age * 6 + d.phase) * 0.055) * H
    const r =
      clamp(Math.min(W, H) * 0.11, 46, 120) *
      (0.7 + 0.55 * age) * zoom *
      (d.boss ? 1.85 : d.armored ? 1.15 : d.swift ? 0.87 : 1)
    const projectedX = W / 2 + (x - W / 2 + shiftX * 0.024 * depth) * zoom
    const projectedY = H / 2 + (y - H / 2 + shiftY * 0.067 * depth) * zoom
    d.screenX = clamp(projectedX, r + 8, W - r - 8)
    d.screenY = clamp(projectedY, Math.min(H * 0.33, 80 + r * 0.45), H * 0.74)
    d.r = r
    d.age = age
  }
  function reload() {
    if (paused || ended || reloadUntil || ammo === max) return
    reloadUntil = elapsed + 950
    cue('reload')
  }
  function burst(x, y, color, num) {
    if (!motion) num = Math.min(4, num)
    for (let i = 0; i < num; i++) {
      const a = Math.random() * 6.28,
        s = (40 + Math.random() * 270) * scale
      sparks.push({
        x,
        y,
        dx: s * Math.cos(a),
        dy: s * Math.sin(a),
        color: i % 3 ? color : 'white',
        t: elapsed,
      })
    }
  }
  function fire() {
    if (
      paused ||
      ended ||
      elapsed < nextShot ||
      reloadUntil ||
      elapsed < 0 ||
      (duel && elapsed >= 45000)
    )
      return
    shot = elapsed
    nextShot = elapsed + rate
    ammo--
    cue('shot', gun.base)
    beam = { x: aimX, y: aimY }
    let best = Infinity,
      target
    for (const d of drones) {
      const { screenX: x, screenY: y, r } = d
      const dist = Math.hypot(aimX - x, (aimY - y) * 1.38)
      const bonus = duel ? 0 : [0, 0, 3, 10, 25, 8, 15][gun.base]
      if (dist < r * 0.95 + 12 + bonus && dist < best) {
        best = dist
        target = d
      }
    }
    if (target) {
      const { screenX: x, screenY: y } = target
      target.flash = elapsed
      if (!duel && [3, 4, 6].includes(gun.base)) target.hp -= 2
      else target.hp--
      if (target.hp > 0) burst(x, y, '#56ffef', 12)
      if (target.hp <= 0) {
        drones.splice(drones.indexOf(target), 1)
        kills++
        if (duel) hit(target.id)
        combo = elapsed - lastKill < 1550 ? Math.min(combo + 1, 5) : 1
        lastKill = elapsed
        peakCombo = Math.max(peakCombo, combo)
        const healed = target.medic && hp < 5
        if (healed) hp++
        const value = duel ? 100 : (target.boss ? 1000 : 100) * combo
        score += value
        labels.push({
          x,
          y,
          text:
            (healed ? '+♥  ' : '') +
            '+' +
            value +
            (combo > 1 && !duel ? '  ×' + combo : ''),
          t: elapsed,
        })
        fx.explode(x, y, target.r, elapsed)
        cue('boom', target.boss)
        cue('combo', combo)
      }
    } else burst(aimX, aimY, '#bc96ff', 4)
    if (!ammo) reload()
  }
  function aim(e) {
    aimX = e.clientX
    aimY = e.clientY
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    aim(e)
    held = true
    fire()
  }
  canvas.onpointermove = aim
  canvas.onpointercancel =
    canvas.onpointerup =
    canvas.onlostpointercapture =
      () => (held = false)
  canvas.oncontextmenu = (e) => e.preventDefault()
  function clearInput() {
    held = false
    movement.clear()
  }
  window.addEventListener('blur', clearInput, opts)
  document.addEventListener('visibilitychange', clearInput, opts)
  window.addEventListener(
    'keydown',
    (e) => {
      if (paused || ended || dialog.open) return
      if (e.code === 'Space') {
        e.preventDefault()
        held = true
        fire()
      }
      if (e.code === 'KeyR') reload()
    },
    opts,
  )
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.code === 'Space') held = false
    },
    opts,
  )
  get('.square').onclick = pause
  get('.ammo').onclick = reload
  function ring(x, y, r, color, width, part = 1) {
    c.beginPath()
    c.arc(x, y, r, -Math.PI / 2, (part * 2 - 0.5) * Math.PI)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function draw() {
    c.clearRect(0, 0, W, H)
    const recoil = clamp(1 - (elapsed - shot) / 120, 0, 1)
    const offsetX = motion ? (aimX / W - 0.5) * W * 0.17 : 0,
      offsetY = motion ? (aimY / H - 0.5) * H * 0.09 : 0
    // Transform the flash anchor with the sprite, including the recovery arc.
    const dip =
      motion && reloadUntil
        ? Math.sin(Math.PI * clamp((reloadUntil - elapsed) / 950, 0, 1))
        : 0
    const degrees = motion ? recoil * 3 + dip * 11 : 0
    const angle = (degrees * Math.PI) / 180
    const dx = offsetX,
      dy =
        offsetY + bob +
        (motion ? recoil * 23 + Math.sin(elapsed / 530) * 3 : 0) +
        dip * spriteHeight * 0.36
    const localX = -spriteWidth * 0.939,
      localY = -spriteHeight * 0.85
    muzzleX =
      spriteRight +
      dx +
      localX * Math.cos(angle) -
      localY * Math.sin(angle)
    muzzleY =
      spriteBottom +
      dy +
      localX * Math.sin(angle) +
      localY * Math.cos(angle)
    blaster.style.transform = `translate(${dx}px,${dy}px) rotate(${degrees}deg)`
    if (motion)
      blaster.style.filter =
        recoil > 0
          ? `${gun.povFilter} brightness(${1 + 0.32 * recoil * recoil})`
          : gun.povFilter
    for (const d of drones) {
      const { screenX: x, screenY: y, r, age } = d
      c.save()
      c.translate(x, y)
      if (motion) c.rotate(Math.sin(age * 5 + d.phase) * 0.15)
      ring(0, 0, r * 0.69, '#15133188', 4)
      ring(
        0,
        0,
        r * 0.69,
        age > 0.72 ? '#ff536c' : d.armored ? '#69f2ff' : '#ffbd68',
        3,
        age,
      )
      if (d.armored && d.hp > 1) ring(0, 0, r * 0.76, '#40faff', 2)
      if (d.boss || d.armored || d.swift || d.medic)
        c.filter =
          'hue-rotate(' +
          (d.boss ? 280 : d.medic ? 120 : d.swift ? 325 : 180) +
          'deg) saturate(1.65)'
      if (drone.naturalWidth) c.drawImage(drone, -r, -r * 0.5, r * 2, r)
      c.filter = 'none'
      if (d.boss) {
        c.fillStyle = '#251332'
        c.fillRect(-r * 0.65, -r * 0.7, r * 1.3, 10)
        c.fillStyle = '#ff59ed'
        c.fillRect(-r * 0.65, -r * 0.7, (r * 1.3 * d.hp) / d.strength, 10)
      }
      if (d.medic) {
        c.fillStyle = '#aeff57'
        c.font = 'bold 25px Nunito'
        c.textAlign = 'center'
        c.fillText('+', 0, -r * 0.77)
      }
      if (elapsed - d.flash < 80) ring(0, 0, r * 0.8, 'white', 6)
      c.restore()
    }
    if (beam && recoil) {
      c.save()
      c.globalAlpha = motion ? recoil ** 3 * 0.66 : 0.16
      c.beginPath()
      c.moveTo(muzzleX, muzzleY)
      c.lineTo(beam.x, beam.y)
      c.strokeStyle = 'hsl(' + gun.h + ' 100% 75%)'
      c.lineWidth = 3 * scale
      c.shadowColor = '#ffab4a'
      c.shadowBlur = 16
      c.stroke()
      c.strokeStyle = 'white'
      c.lineWidth = 2 * scale
      c.stroke()
      c.restore()
    }
    if (beam && recoil)
      fx.flash(muzzleX, muzzleY, beam, recoil ** 1.5, scale, shot)
    fx.render(elapsed)
    while (sparks.length && elapsed - sparks[0].t >= 420) sparks.shift()
    for (const p of sparks) {
      const t = (elapsed - p.t) / 1000
      c.globalAlpha = 1 - t / 0.42
      c.fillStyle = p.color
      c.fillRect(
        p.x + t * p.dx,
        p.y + t * p.dy + t * t * 200,
        5 * scale,
        4 * scale,
      )
    }
    while (labels.length && elapsed - labels[0].t >= 720) labels.shift()
    c.textAlign = 'center'
    c.font = 'italic 900 ' + Math.round(31 * scale) + 'px "Exo 2"'
    for (const l of labels) {
      const t = (elapsed - l.t) / 720,
        y = l.y - (motion ? t * 63 : 20)
      c.globalAlpha = 1 - t * t
      c.strokeStyle = '#191535'
      c.lineWidth = 5
      c.strokeText(l.text, l.x, y)
      c.fillStyle = '#ceff58'
      c.fillText(l.text, l.x, y)
    }
    c.globalAlpha = 1
    if (motion && elapsed - damage < 300 && damage >= 0) {
      c.fillStyle =
        'rgba(255,40,70,' + (1 - (elapsed - damage) / 300) * 0.25 + ')'
      c.fillRect(0, 0, W, H)
    }
    const r = 13 + 5 * recoil
    ring(aimX, aimY, r, '#131131b3', 5)
    ring(aimX, aimY, r, 'white', 2)
    ring(aimX, aimY, 1.6, 'white', 3)
    for (let a = 0; a < 4; a++) {
      c.save()
      c.translate(aimX, aimY)
      c.rotate((a * Math.PI) / 2)
      c.fillStyle = 'white'
      c.fillRect(-1, r - 4, 2, 10)
      c.restore()
    }
  }
  function frame(t) {
    if (paused || ended) return
    const dt = Math.max(0, t - last)
    elapsed += dt
    move(dt / 1000)
    for (const d of drones) projectDrone(d)
    last = t
    if (reloadUntil && elapsed >= reloadUntil) {
      reloadUntil = 0
      ammo = max
      tone(690, 0.16, 990)
    }
    if (held) fire()
    if (
      elapsed >= nextSpawn &&
      (practice || (duel && count < 60) || (!duel && spawned < waveGoal))
    ) {
      spawn(nextSpawn)
      nextSpawn += duel
        ? 750
        : practice
          ? 1200
          : Math.max(430, 1460 - wave * 115)
    }
    for (let i = 0; i < drones.length; i++) {
      const d = drones[i]
      if (elapsed - d.born >= d.life) {
        drones.splice(i--, 1)
        if (!practice && !duel && !d.medic) {
          damage = elapsed
          hp = Math.max(0, hp - (d.boss ? 3 : 1))
          tone(200, 0.36, 45, 'square', 0.055)
          if (hp <= 0) {
            ended = true
            finish({ score, wave, kills, peakCombo, cleared })
            return
          }
        }
      }
    }
    if (!duel && !practice && spawned === waveGoal && !drones.length) {
      cleared++
      wave++
      waveGoal = Math.min(24, 5 + wave)
      spawned = 0
      nextSpawn = elapsed + 1950
      announcement = 'Wave ' + (wave - 1) + ' clear  •  +10 XP'
      announceEnd = nextSpawn
      labels.push({ text: 'WAVE ' + wave, x: W / 2, y: H * 0.46, t: elapsed })
      hp = Math.min(5, hp + 1)
      tone(420, 0.5, 1100)
    }
    hud()
    draw()
    raf = requestAnimationFrame(frame)
  }
  hud()
  raf = requestAnimationFrame(frame)
  return {
    update(n) {
      rivalScore = n
    },
    end(msg) {
      ended = true
      finish({ ...msg, kills: msg.mine / 100, rival: info.rival })
    },
    pause() {
      paused = true
      clearInput()
      cancelAnimationFrame(raf)
    },
    resume() {
      paused = false
      last = performance.now()
      raf = requestAnimationFrame(frame)
    },
    destroy() {
      ended = true
      cancelAnimationFrame(raf)
      clearInput()
      controller.abort()
      video.srcObject = null
      root.hidden = true
      root.innerHTML = ''
    },
  }
}
