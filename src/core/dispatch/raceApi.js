// 双人竞速 ws 封装：单例连接、按需打开、消息订阅。
// 开发态直连本机 3007；生产态与页面同源（ws/wss 随协议）。
import { getDeviceId } from './dailyApi.js'

const WS_BASE = (() => {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV) {
    return 'ws://127.0.0.1:3007'
  }
  const proto = (typeof location !== 'undefined' && location.protocol === 'https:') ? 'wss' : 'ws'
  return `${proto}://${typeof location !== 'undefined' ? location.host : '127.0.0.1:3007'}`
})()

let socket = null
let connecting = null
const listeners = new Set()

function ensure() {
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return connecting || Promise.resolve()
  }
  connecting = new Promise((resolve, reject) => {
    socket = new WebSocket(WS_BASE)
    socket.onopen = () => { resolve(); connecting = null }
    socket.onmessage = (ev) => {
      let msg
      try { msg = JSON.parse(ev.data) } catch { return }
      listeners.forEach((fn) => fn(msg))
    }
    socket.onclose = () => { socket = null; connecting = null }
    socket.onerror = (err) => { reject(err); connecting = null }
  })
  return connecting
}

/** 订阅竞速消息，返回取消订阅函数 */
export function onRaceMessage(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

async function send(type, payload) {
  await ensure()
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type, payload }))
  }
}

/** 进入匹配队列 */
export function joinRace() {
  return send('race.join', { device: getDeviceId() })
}

/** 提交本局方案，由服务端复算并结算 */
export function submitRace(assignment) {
  return send('race.submit', { assignment })
}

/** 离开队列 / 房间 */
export function leaveRace() {
  return send('race.leave', {})
}
