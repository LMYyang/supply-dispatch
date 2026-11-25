// 辎重调度服务器：单人玩法只负责「托管 H5 构建产物」+ 预留 ws 骨架。
// 端口：PORT 环境变量 > config.json(wsPort=3007) > 3007。
// 与星轨对位同构：同端口静态托管 + SPA 回退 + 心跳 + 64KB 帧上限，便于日后接每日挑战/双人竞速。
import { createServer } from 'node:http'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { readPort } from './port.js'
import { dailySnapshot, verifyDaily, todayStr, isValidDate } from './daily.js'
import { getRecord, saveRecord } from './daily-store.js'
import { handleRace } from './race.js'

const HEARTBEAT_MS = 15_000
const BODY_LIMIT = 64 * 1024

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(obj))
}

function cleanDevice(d) {
  const s = String(d || '').trim()
  return /^[\w-]{1,64}$/.test(s) ? s : 'anonymous'
}

function readBody(req, limit = BODY_LIMIT) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) { reject(new Error('BODY_TOO_LARGE')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {})
      } catch { reject(new Error('BAD_JSON')) }
    })
    req.on('error', reject)
  })
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

export function createServerApp(port = readPort(), { heartbeatMs = HEARTBEAT_MS } = {}) {
  const staticDir = process.env.STATIC_DIR
    ? path.resolve(process.env.STATIC_DIR)
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/build/h5')

  let staticReady = null
  const httpServer = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost')
      if (url.pathname === '/api/health') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ ok: true, service: 'supply-dispatch', time: Date.now() }))
        return
      }

      // 每日挑战：拉取当日（或指定日期）题目快照 + 历史最好成绩
      if (url.pathname === '/api/daily' && req.method === 'GET') {
        const date = url.searchParams.get('date') || todayStr()
        if (!isValidDate(date)) return json(res, 400, { ok: false, error: 'INVALID_DATE' })
        const device = cleanDevice(url.searchParams.get('device'))
        return json(res, 200, { ok: true, date, snapshot: dailySnapshot(date), record: getRecord(device, date) })
      }

      // 每日挑战：提交方案，服务端复算合法/价值/星级，并记录最好成绩
      if (url.pathname === '/api/daily/submit' && req.method === 'POST') {
        let body
        try { body = await readBody(req) } catch { return json(res, 400, { ok: false, error: 'BAD_JSON' }) }
        const date = body.date || todayStr()
        if (!isValidDate(date)) return json(res, 400, { ok: false, error: 'INVALID_DATE' })
        const device = cleanDevice(body.device)
        const verdict = verifyDaily(date, body.assignment)
        const record = saveRecord(device, date, { ...verdict, date })
        return json(res, 200, { ok: true, date, verdict, record })
      }

      let pathname = decodeURIComponent(url.pathname)
      if (pathname.includes('..')) { res.writeHead(403).end(); return } // 防目录穿越
      if (pathname === '/') pathname = '/index.html'
      const file = path.join(staticDir, pathname)
      if (!file.startsWith(staticDir)) { res.writeHead(403).end(); return }

      staticReady ||= fs.readdir(staticDir).then(() => true, () => false)
      if (!(await staticReady)) {
        res.writeHead(426).end('WebSocket only（未找到 dist/build/h5，请先 npm run build:h5）')
        return
      }

      const data = await fs.readFile(file).catch(() => null)
      if (data === null) {
        // SPA 路由回退：任何非资源路径都回 index.html
        const index = await fs.readFile(path.join(staticDir, 'index.html')).catch(() => null)
        if (index === null) { res.writeHead(404).end('Not Found'); return }
        res.writeHead(200, { 'Content-Type': TYPES['.html'] }).end(index)
        return
      }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' }).end(data)
    } catch (e) {
      console.error('[server] static error:', e.message)
      res.writeHead(500).end()
    }
  })

  const wss = new WebSocketServer({ server: httpServer, maxPayload: 64 * 1024 })

  wss.on('connection', (socket) => {
    const conn = {
      alive: true,
      send(obj) { if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(obj)) },
    }
    conn.send({ type: 'hello', payload: { service: 'supply-dispatch', ts: Date.now() } })

    socket.on('error', (err) => console.error('[server] socket error:', err.message))
    socket.on('pong', () => { conn.alive = true })
    socket.on('message', (raw) => {
      conn.alive = true
      let msg
      try { msg = JSON.parse(raw.toString()) } catch {
        conn.send({ type: 'error', payload: { code: 'BAD_JSON', message: '消息格式错误' } })
        return
      }
      const { type, requestId, payload } = msg || {}
      const reply = (t, p) => conn.send({ type: t, payload: p, ...(requestId ? { requestId } : {}) })
      switch (type) {
        case 'health':
          return reply('health.ok', { ok: true, ts: Date.now(), echo: payload?.echo ?? null })
        case 'race.join':
        case 'race.submit':
        case 'race.leave': {
          const res = handleRace(conn, msg)
          if (res && res.ok === false) reply('race.error', res)
          return
        }
        default:
          return reply('error', { code: 'UNKNOWN_TYPE', message: `未知消息类型: ${type}` })
      }
    })

    const beat = setInterval(() => {
      if (socket.readyState !== socket.OPEN) { clearInterval(beat); return }
      if (!conn.alive) { clearInterval(beat); socket.terminate(); return }
      conn.alive = false
      try { socket.ping() } catch { /* readyState 竞态：下一轮再判 */ }
    }, heartbeatMs)
    beat.unref?.()

    socket.on('close', () => clearInterval(beat))
  })

  return { httpServer, wss, port }
}

// 直接运行时启动（被 import 时不启动）
const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : ''
if (entry && entry === import.meta.url) {
  const app = createServerApp(Number(process.env.PORT || readPort()))
  app.httpServer.listen(app.port, () => {
    console.log(`[supply-dispatch] server listening on :${app.port}`)
  })
}
