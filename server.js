import http from 'node:http'
import fs from 'node:fs'
import { WebSocketServer } from 'ws'
const types = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  woff: 'font/woff',
  woff2: 'font/woff2',
  png: 'image/png',
  webp: 'image/webp',
  glb: 'model/gltf-binary',
  webmanifest: 'application/manifest+json',
}
const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0],
    file = 'dist' + (path === '/' ? '/index.html' : path)
  if (
    !/^dist\/(assets\/)?[\w.-]+$/.test(file) ||
    !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
  )
    return res.writeHead(404).end()
  res.writeHead(200, {
    'Content-Type': types[file.split('.').pop()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  })
  fs.createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
})
const wss = new WebSocketServer({ server, path: '/duel', maxPayload: 512 })
const send = (socket, data) => {
  if (socket.readyState === 1) socket.send(JSON.stringify(data))
}
let queue = []
wss.on('connection', (ws) => {
  ws.alive = true
  ws.on('pong', () => (ws.alive = true))
  ws.on('message', (raw) => {
    let msg
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    if (msg?.join && !ws.match && !queue.includes(ws)) {
      ws.rating = Math.min(9999, Math.max(0, Number(msg.join) || 0))
      queue.push(ws)
    }
    const m = ws.match
    if (!m || m.done || Date.now() < m.start || Date.now() > m.start + 45000)
      return
    if (
      Number.isInteger(msg?.hit) &&
      msg.hit >= 0 &&
      msg.hit < 60 &&
      msg.hit * 750 <= Date.now() - m.start + 300 &&
      !ws.hits.has(msg.hit)
    ) {
      ws.hits.add(msg.hit)
      send(ws.other, { score: ws.hits.size * 100 })
    }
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
      m = { start: Date.now() + 3500 },
      seed = Math.floor(Math.random() * 1e6)
    for (const s of [a, b]) {
      s.other = s === a ? b : a
      s.hits = new Set()
      s.match = m
      send(s, { seed, delay: 3500, rival: s.other.rating })
    }
    m.timer = setTimeout(() => {
      m.done = true
      for (const s of [a, b])
        send(s, {
          end: true,
          mine: s.hits.size * 100,
          theirs: s.other.hits.size * 100,
        })
    }, 48600)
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
server.listen(process.env.PORT || 3000, '0.0.0.0')
