// 每日挑战：按日期种子确定性出题 + 服务端复算判定。
// 纯函数模块（不直接碰 HTTP / 文件），便于 node 单测；HTTP 层在 index.js，记录持久化在 daily-store.js。
//
// 出题口径：
//   - 同一日期永远生成同一关（种子 = 日期字符串哈希），客户端与服务端各自复算结果一致；
//   - 包裹数单趟 8–12、双趟 6–9，落在求解器枚举规模内；
//   - 运力从全部包裹总量按比例收紧，若求解不到合法非空组合则逐档放宽，直到全装可容；
//   - 最优解与目标值由核心求解器/判定口径复算，不信任客户端上报。
import { solveLevel } from '../src/core/dispatch/solver.js'
import { evaluate, violationText } from '../src/core/dispatch/judge.js'

const NAME_POOL = [
  '粮袋', '药材', '布匹', '兵器', '皮货', '盐包', '铁器', '茶叶', '酒坛', '麻袋',
  '弓箭', '皮革', '铜锭', '蜂蜜', '陶瓷', '丝绸', '药草', '干粮', '毡毯', '铁钉',
]

/** 日期字符串 → 32 位种子（FNV-1a） */
export function hashDate(dateStr) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** mulberry32 伪随机数发生器：返回 [0,1) */
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 校验 YYYY-MM-DD 且为真实日期 */
export function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

/** 本地时区今天，YYYY-MM-DD */
export function todayStr() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function shuffle(arr, rng) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * 按种子生成一关（含最优解与目标值）。每日挑战与双人竞速共用同一出题口径。
 * 返回内部关卡对象：level.optimal = { value, assignment }，level.goalValue。
 */
export function buildLevel(seed, label) {
  const rng = mulberry32(seed)
  const ri = (min, max) => min + Math.floor(rng() * (max - min + 1))

  const trips = rng() < 0.5 ? 1 : 2
  const count = trips === 1 ? ri(8, 12) : ri(6, 9)
  const names = shuffle(NAME_POOL, rng).slice(0, count)

  const items = names.map((name, i) => ({
    id: String.fromCharCode(97 + i),
    name,
    weight: ri(8, 30),
    volume: ri(6, 18),
    value: ri(20, 45),
  }))

  // 互斥对：1–2 组，成员互不重叠；绑定组：0–1 组（2–3 件），与互斥成员错开
  const mutexCount = ri(1, Math.min(2, Math.floor(count / 2)))
  const bindCount = rng() < 0.6 ? ri(2, Math.min(3, count - 2)) : 0
  const used = new Set()

  for (let g = 0; g < mutexCount; g++) {
    const pair = items.filter((it) => !used.has(it.id))
    if (pair.length < 2) break
    const a = pair[Math.floor(rng() * pair.length)]
    let b = pair[Math.floor(rng() * pair.length)]
    if (b.id === a.id) b = pair[(pair.indexOf(a) + 1) % pair.length]
    a.mutex = `m${g + 1}`
    b.mutex = `m${g + 1}`
    used.add(a.id)
    used.add(b.id)
  }

  if (bindCount > 0) {
    const pool = items.filter((it) => !used.has(it.id))
    const group = shuffle(pool, rng).slice(0, bindCount)
    for (const it of group) it.bind = 'g1'
  }

  // 新约束标签：易碎 / 不可堆叠 / 占地
  for (const it of items) {
    if (rng() < 0.25) it.fragile = true
    if (rng() < 0.2) it.noStack = true
    if (rng() < 0.35) it.footprint = ri(2, 6)
  }

  const totalW = items.reduce((s, it) => s + it.weight, 0)
  const totalV = items.reduce((s, it) => s + it.volume, 0)
  const totalF = items.reduce((s, it) => s + (it.footprint || 0), 0)
  const maxW = Math.max(...items.map((it) => it.weight))
  const maxV = Math.max(...items.map((it) => it.volume))
  const hasFootprint = totalF > 0

  const maxF = Math.max(0, ...items.map((it) => it.footprint || 0))

  // 运力逐档收紧；每档重新求解，保证存在合法非空组合
  const factors = [0.72, 0.8, 0.88, 0.95, 1.0]
  let level = null
  for (const f of factors) {
    const capacity = {
      weight: Math.max(maxW, Math.round(totalW * f)),
      volume: Math.max(maxV, Math.round(totalV * f)),
      ...(hasFootprint ? { footprint: Math.max(maxF, Math.round(totalF * f)) } : {}),
    }
    const candidate = {
      id: `level-${label}`,
      name: '挑战关卡',
      chapter: 0,
      trips,
      capacity,
      passRatio: 0.9,
      targetValue: 0,
      hints: 2,
      items,
    }
    const optimal = solveLevel(candidate)
    if (optimal.value > 0) {
      candidate.optimal = optimal
      level = candidate
      break
    }
  }
  if (!level) {
    // 兜底：全装可容（理论上 factors 末档 1.0 必然命中）
    const capacity = {
      weight: totalW,
      volume: totalV,
      ...(hasFootprint ? { footprint: totalF } : {}),
    }
    level = {
      id: `level-${label}`,
      name: '挑战关卡',
      chapter: 0,
      trips,
      capacity,
      passRatio: 0.9,
      targetValue: 0,
      hints: 2,
      items,
    }
    level.optimal = solveLevel(level)
  }

  level.goalValue = Math.round(level.optimal.value * level.passRatio)
  return level
}

/** 生成某日挑战关卡（确定性种子 = 日期哈希） */
export function generateDailyLevel(dateStr) {
  if (!isValidDate(dateStr)) throw new Error(`非法日期：${dateStr}`)
  return buildLevel(hashDate(dateStr), dateStr)
}

/** 下发给客户端的快照：不含最优装车方案，只给最优价值与目标值 */
export function dailySnapshot(dateStr) {
  const level = generateDailyLevel(dateStr)
  return {
    date: dateStr,
    trips: level.trips,
    capacity: level.capacity,
    hints: level.hints,
    items: level.items,
    optimalValue: level.optimal.value,
    goalValue: level.goalValue,
  }
}

/** 服务端复算玩家提交的方案，返回判定口径（与主关卡 judge 一致） */
export function verifyDaily(dateStr, assignment) {
  const level = generateDailyLevel(dateStr)
  const r = evaluate(level, assignment || {})
  return {
    legal: r.legal,
    pass: r.pass,
    value: r.value,
    goal: r.goal,
    optimal: r.optimal,
    star: r.star,
    gap: r.gap,
    violationCount: r.violations.length,
    violations: r.violations.map((v) => violationText(v)),
  }
}
