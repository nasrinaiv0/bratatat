import { Rng } from '../field/rng.js'

export const minSeconds = 24, maxSeconds = 40
const fadeMs = 4000

// Each match draws a shuffled deck. Only the seed and simulation time need
// to travel over the network. Sampling never consumes randomness per frame.
export function createForecast(conditions, seed = Math.floor(Math.random() * 2 ** 32)) {
  if (!conditions.length) throw new RangeError('Weather needs at least one condition')
  const rng = new Rng(seed)
  const phase = { from: null, to: null, f: 1 }
  let deck = [], start = 0, end = 0

  function swap(a, b) {
    const value = deck[a]
    deck[a] = deck[b]
    deck[b] = value
  }

  function deal() {
    deck = conditions.slice()
    for (let i = deck.length - 1; i > 0; i--) swap(i, rng.int(0, i))
    // Draw from the end. Never repeat the last card of the preceding deck.
    const last = deck.length - 1
    if (last > 0 && deck[last] === phase.to) swap(last, rng.int(0, last - 1))
  }

  // The returned phase is reused. Rebuild only when a correction moves the
  // clock back across a boundary, or the simulation restarts.
  return function sample(timeMs) {
    const t = Number.isFinite(timeMs) ? Math.max(0, timeMs) : 0
    if (t < start) {
      rng.seed(seed)
      deck.length = start = end = 0
      phase.to = null
    }
    while (t >= end) {
      if (!deck.length) deal()
      phase.from = phase.to ?? deck.at(-1)
      phase.to = deck.pop()
      start = end
      end += rng.int(minSeconds, maxSeconds) * 1000
    }
    phase.f = start === 0 ? 1 : Math.min(1, (t - start) / fadeMs)
    return phase
  }
}
