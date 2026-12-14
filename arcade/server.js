import { DUEL, duelPlayer } from '../duel.js'

export function bindDuels(wss, security) {
  const send = (socket, data) => {
    if (socket.readyState === 1) socket.send(JSON.stringify(data))
  }
  let queue = []
  wss.on('connection', (ws, req) => {
    const address = req.socket.remoteAddress
    ws.alive = true
    ws.on('error', () => ws.terminate())
    ws.on('pong', () => (ws.alive = true))
    ws.on('message', (raw, binary) => {
      if (binary || !security.allow('duel:' + address, 240)) return ws.close(1008)
      let msg
      try {
        msg = JSON.parse(raw)
      } catch {
        return
      }
      if (msg?.join && !ws.match && !queue.includes(ws)) {
        if (!security.verify(msg)) return ws.close(1008)
        if (msg.protocol !== 2) {
          send(ws, { upgrade: true })
          ws.close(1000, 'Refresh for new duel rules')
          return
        }
        ws.rating = Math.min(9999, Math.max(0, Number(msg.join) || 0))
        queue.push(ws)
      }
      const m = ws.match
      if (!m || m.done || !Number.isFinite(msg?.hit?.t)) return
      const changed = ws.player.resolve(msg.hit, performance.now() - m.start)
      send(ws, { score: { ack: msg.hit.t, mine: ws.player.score } })
      if (changed) send(ws.other, { score: ws.player.score })
    })
    ws.on('close', () => {
      queue = queue.filter((x) => x !== ws)
      if (ws.match && !ws.match.done) {
        ws.match.done = true
        clearTimeout(ws.match.timer)
        send(ws.other, { left: true })
      }
    })
  })
  setInterval(() => {
    while (queue.length >= 2) {
      const a = queue.shift()
      queue.sort(
        (x, y) => Math.abs(x.rating - a.rating) - Math.abs(y.rating - a.rating),
      )
      const b = queue.shift(),
        m = { start: performance.now() + 3500 },
        seed = Math.floor(Math.random() * 1e6)
      for (const s of [a, b]) {
        s.other = s === a ? b : a
        s.player = duelPlayer(seed)
        s.match = m
        send(s, { protocol: 2, seed, delay: 3500, rival: s.other.rating })
      }
      m.timer = setTimeout(() => {
        m.done = true
        for (const s of [a, b])
          send(s, {
            end: true,
            mine: s.player.score,
            theirs: s.other.player.score,
          })
      }, 3500 + DUEL.duration + DUEL.grace)
    }
  }, 500)
  setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate()
      else {
        ws.alive = false
        ws.ping()
      }
    }
  }, 15000)
}
