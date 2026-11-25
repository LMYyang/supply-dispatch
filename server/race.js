// 双人竞速：服务端匹配房间、双方同题、提交后服务端复算并判定胜负。
// 纯模块（不直接碰 HTTP / ws 连接对象），连接收发在 index.js 注入 conn.send。
//
// 消息协议（type 前缀 race.）：
//   C→S  race.join      { device }
//   C→S  race.submit    { assignment }
//   C→S  race.leave
//   S→C  race.matched   { roomId, seat, snapshot, opponent:{ device } }
//   S→C  race.opponent-status { done }
//   S→C  race.opponent-left {}
//   S→C  race.result    { outcome:'win'|'lose'|'draw', you, opponent }
import { buildLevel, hashDate } from './daily.js'
import { evaluate, violationText } from '../src/core/dispatch/judge.js'

let roomSeq = 0
const waiting = [] // { conn, device }
const rooms = new Map() // roomId -> room
const refByConn = new Map() // conn -> { role:'waiting' } | { roomId, seat }

function cleanDevice(d) {
  const s = String(d || 'rival').trim().slice(0, 24)
  return /^[\w一-龥-]{1,24}$/.test(s) ? s : 'rival'
}

function snapshotOf(level) {
  return {
    trips: level.trips,
    capacity: level.capacity,
    hints: level.hints,
    items: level.items,
    optimalValue: level.optimal.value,
    goalValue: level.goalValue,
  }
}

function verifyRace(level, assignment) {
  const r = evaluate(level, assignment || {})
  return {
    legal: r.legal,
    pass: r.pass,
    value: r.value,
    goal: r.goal,
    optimal: r.optimal,
    gap: r.gap,
    violationCount: r.violations.length,
    violations: r.violations.map((v) => violationText(v)),
  }
}

function send(conn, type, payload) {
  if (conn && typeof conn.send === 'function') conn.send({ type, payload })
}

function createRoom(first, second) {
  roomSeq += 1
  const seed = `race-${roomSeq}-${Date.now()}`
  const level = buildLevel(hashDate(seed), seed)
  const room = {
    id: `r${roomSeq}`,
    level,
    snapshot: snapshotOf(level),
    players: [
      { conn: first.conn, device: first.device, seat: 1, verdict: null, doneAt: 0 },
      { conn: second.conn, device: second.device, seat: 2, verdict: null, doneAt: 0 },
    ],
  }
  rooms.set(room.id, room)

  for (const p of room.players) {
    refByConn.set(p.conn, { roomId: room.id, seat: p.seat })
    const opp = room.players.find((x) => x.seat !== p.seat)
    send(p.conn, 'race.matched', {
      roomId: room.id,
      seat: p.seat,
      snapshot: room.snapshot,
      opponent: { device: opp.device },
    })
  }
  return room
}

/** 加入匹配队列；凑齐两人即开房 */
export function joinRace(conn, device) {
  leaveRace(conn)
  const me = { conn, device: cleanDevice(device) }
  if (waiting.length === 0) {
    waiting.push(me)
    refByConn.set(conn, { role: 'waiting' })
    return { ok: true, state: 'waiting' }
  }
  const other = waiting.shift()
  refByConn.delete(other.conn)
  createRoom(other, me)
  return { ok: true, state: 'matched' }
}

/** 提交本方案，服务端复算；条件满足即结算 */
export function submitRace(conn, assignment) {
  const ref = refByConn.get(conn)
  if (!ref?.roomId) return { ok: false, code: 'NOT_IN_ROOM' }
  const room = rooms.get(ref.roomId)
  if (!room) return { ok: false, code: 'ROOM_GONE' }

  const me = room.players[ref.seat - 1]
  me.verdict = verifyRace(room.level, assignment)
  me.doneAt = Date.now()

  for (const p of room.players) {
    if (p.seat !== me.seat) send(p.conn, 'race.opponent-status', { done: true })
  }
  maybeFinish(room)
  return { ok: true }
}

/** 离开队列或房间；对手收到中断通知 */
export function leaveRace(conn) {
  const ref = refByConn.get(conn)
  if (!ref) return
  if (ref.role === 'waiting') {
    const i = waiting.findIndex((p) => p.conn === conn)
    if (i >= 0) waiting.splice(i, 1)
  } else if (ref.roomId) {
    const room = rooms.get(ref.roomId)
    if (room) {
      const opp = room.players.find((p) => p.seat !== ref.seat)
      if (opp) send(opp.conn, 'race.opponent-left', {})
      cleanup(room)
    }
  }
  refByConn.delete(conn)
}

function maybeFinish(room) {
  const [a, b] = room.players
  const someonePass = a.verdict?.pass || b.verdict?.pass
  const bothDone = a.verdict && b.verdict
  if (someonePass || bothDone) finishRoom(room)
}

function finishRoom(room) {
  const [a, b] = room.players
  let winner = 0 // 0 平局 / 1 先手 / 2 后手
  if (a.verdict.pass && b.verdict.pass) {
    if (a.doneAt < b.doneAt) winner = 1
    else if (b.doneAt < a.doneAt) winner = 2
  } else if (a.verdict.pass) {
    winner = 1
  } else if (b.verdict.pass) {
    winner = 2
  } else if (a.verdict.value > b.verdict.value) {
    winner = 1
  } else if (b.verdict.value > a.verdict.value) {
    winner = 2
  }

  const deliver = (p, opp) => {
    const outcome = winner === 0 ? 'draw' : winner === p.seat ? 'win' : 'lose'
    send(p.conn, 'race.result', { outcome, you: p.verdict, opponent: opp.verdict })
  }
  deliver(a, b)
  deliver(b, a)
  cleanup(room)
}

function cleanup(room) {
  for (const p of room.players) refByConn.delete(p.conn)
  rooms.delete(room.id)
}

/** 消息分发：由 index.js 的 ws message 回调调用 */
export function handleRace(conn, msg) {
  switch (msg?.type) {
    case 'race.join':
      return joinRace(conn, msg.payload?.device)
    case 'race.submit':
      return submitRace(conn, msg.payload?.assignment)
    case 'race.leave':
      return leaveRace(conn)
    default:
      return { ok: false, code: 'UNKNOWN_RACE_TYPE' }
  }
}
