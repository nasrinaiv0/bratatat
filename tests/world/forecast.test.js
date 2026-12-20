import assert from 'node:assert/strict'
import test from 'node:test'
import { DirectionalLight, Group, HemisphereLight, Scene, Vector3 } from 'three'
import { handle, memoryStore } from '../../rooms.js'
import { createForecast } from '../../src/rendering/forecast.js'
import { climates, weather } from '../../src/rendering/weather.js'
import { weatherPreference } from '../../src/world/options.js'
import { createWeather } from '../../tide/weather.js'

const citySkies = Object.keys(climates)
const coastalSkies = ['Clear', 'Rain', 'Night']

test('Auto replaces the old implicit default and preserves explicit overrides', () => {
  for (const key of [undefined, null, ['day'], 'local', 'invalid']) assert.equal(weatherPreference(key), 'auto')
  for (const key of ['auto', 'map', 'cycle', ...citySkies]) assert.equal(weatherPreference(key), key)
})

test('Auto shuffles every condition once per deck with varied holds and no boundary repeat', () => {
  for (const keys of [citySkies, coastalSkies]) {
    const starts = new Set(), holds = new Set()
    for (let seed = 0; seed < 64; seed++) {
      const sample = createForecast(keys, seed)
      let previous, since = 0, drawn = []
      starts.add(sample(0).to)
      for (let t = 0; t <= 1800000; t += 1000) {
        const { from, to, f } = sample(t)
        if (to === previous) {
          assert.ok(t - since < 40000)
          continue
        }
        if (previous) {
          assert.ok(t - since >= 24000 && t - since <= 40000)
          holds.add(t - since)
          assert.equal(from, previous)
          assert.equal(f, 0)
          assert.equal(sample(t + 500).f, 0.125)
        }
        since = t
        previous = to
        drawn.push(to)
        if (drawn.length === keys.length) {
          assert.deepEqual(new Set(drawn), new Set(keys))
          drawn = []
        }
      }
    }
    assert.ok(holds.size > 1 && starts.size > 1)
  }
})

test('late join, pause and clock correction give the same transition as continuous playback', () => {
  assert.throws(() => createForecast([]), RangeError)
  const playback = createForecast(citySkies, 0)
  for (let t = 0; t < 950000; t += 75) playback(t)
  for (const t of [950000, 952300, 952300, 24000, 0, 2500123, Infinity]) {
    const cold = createForecast(citySkies, 0)
    assert.deepEqual(playback(t), cold(t))
  }
})

test('two district players receive the same server weather seed on start and reconnect', async () => {
  const store = memoryStore()
  const host = 'weather-host-player-001', guest = 'weather-guest-player-002'
  const { room } = await handle(store, { op: 'create', district: 'prism', key: host })
  const send = (op, key) => handle(store, { op, room, key, weatherSeed: -1 })
  assert.ok(room)
  assert.equal((await send('join', guest)).error, undefined)
  const { game } = await send('start', host)
  assert.ok(Number.isInteger(game.weatherSeed) && game.weatherSeed >= 0 && game.weatherSeed < 2 ** 32)
  for (const op of ['poll', 'join']) {
    assert.equal((await send(op, guest)).game.weatherSeed, game.weatherSeed)
  }
})

test('district lights, shadows and rainfall blend on the match clock, including for a new viewer', () => {
  const scene = new Scene(), root = new Group(), camera = new Vector3()
  scene.add(root, new HemisphereLight(), new DirectionalLight())
  const sky = weather(scene, root, { shadowMap: {} }, { current: { detail: 1 }, economical: true }, 'day')
  const seed = 7, sample = createForecast(citySkies, seed)
  let transitions = 0
  for (let t = 0; t <= 600000; t += 1000) {
    const { from, to, f } = sample(t)
    if (f !== 0) continue
    transitions++
    sky.update(camera, t, 'auto', seed)
    assert.equal(sky.condition, to)
    assert.equal(sky.u.rainfall.value, climates[from].rain ?? 0)
    const sun = sky.u.sun.value.clone()
    sky.update(camera, t + 2000, 'auto', seed)
    const targetRain = climates[to].rain ?? 0
    assert.equal(sky.u.rainfall.value, ((climates[from].rain ?? 0) + targetRain) / 2)
    const mid = sky.u.sun.value.clone()
    sky.update(camera, t + 4000, 'auto', seed)
    assert.ok(mid.distanceTo(sun.add(sky.u.sun.value).normalize()) < 1e-6)
    assert.equal(sky.u.rainfall.value, targetRain)
    assert.equal(sky.u.top.value.getHex(), climates[to].sky)
  }
  assert.ok(transitions >= citySkies.length)
  for (let t = 601000; t < 605000; t += 100) sky.update(camera, t, 'map', seed)
  sky.update(camera, 750000, 'map', seed)
  assert.equal(sky.condition, 'day')
  assert.equal(sky.u.rainfall.value, 0)
  sky.destroy()
})

test('Tidebreak shuffles the real sun and rain, holds overrides, and resumes the running forecast', () => {
  const camera = { position: new Vector3(0, 2, 0) }, target = new Vector3()
  const coast = createWeather(new Scene(), { shadowMap: {} }, 0, 42)
  const forecast = createForecast(coastalSkies, 42)
  const seen = new Set()
  for (let i = 0; i <= 1300; i++) {
    coast.update(0.1, i / 10, camera, target)
    const { to, f } = forecast(i * 100)
    assert.equal(coast.condition, to)
    if (f === 1) {
      seen.add(to)
      assert.equal(coast.daylight, to === 'Night' ? 0 : 1)
      assert.equal(coast.rain, to === 'Rain' ? 1 : 0)
    }
  }
  assert.deepEqual(seen, new Set(coastalSkies))
  coast.mode = 2
  for (let t = 130; t < 190; t += 0.1) coast.update(0.1, t, camera, target)
  assert.equal(coast.rain, 1)
  assert.equal(coast.wet, 1)
  coast.mode = 0
  for (let i = 1900; i <= 1930; i++) coast.update(0.1, i / 10, camera, target)
  assert.equal(coast.condition, forecast(193000).to)
  coast.dispose()
})
