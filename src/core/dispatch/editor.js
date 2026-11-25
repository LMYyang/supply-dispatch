// 关卡编辑器核心：纯函数。对一份原始关卡 JSON 做装配校验、最优求解、
// 运力利用率 / 标签统计 / 贪心对照，产出平衡性报表；不依赖 uni 与 DOM。
import { hydrateLevel } from './levels.js'
import { solveLevel } from './solver.js'
import { evaluateManifest } from './constraints.js'

/** 贪心基线：按「单位重量价值」降序逐件装入，作为与枚举最优解的对照。 */
function greedyValue(level) {
  const order = [...level.items].sort(
    (a, b) => b.value / b.weight - a.value / a.weight,
  )
  const assignment = {}
  const used = level.trips === 2
    ? [{ w: 0, v: 0, f: 0 }, { w: 0, v: 0, f: 0 }]
    : [{ w: 0, v: 0, f: 0 }]

  const fits = (it, slot) => {
    const c = level.capacity
    return slot.w + it.weight <= c.weight
      && slot.v + it.volume <= c.volume
      && (!c.footprint || slot.f + (it.footprint || 0) <= c.footprint)
  }

  for (const it of order) {
    for (let t = 0; t < used.length; t++) {
      if (fits(it, used[t])) {
        assignment[it.id] = t + 1
        used[t].w += it.weight
        used[t].v += it.volume
        used[t].f += it.footprint || 0
        break
      }
    }
  }

  const m = evaluateManifest(level, assignment)
  return m.legal ? m.totalValue : 0
}

/** 单关分析报表 */
export function analyzeLevel(raw) {
  const report = {
    ok: false,
    errors: [],
    itemCount: 0,
    tripCount: raw?.trips ?? null,
    optimalValue: 0,
    goalValue: null,
    goalRatio: null,
    feasible: false,
    totals: { weight: 0, volume: 0, footprint: 0, value: 0 },
    optimalLoad: { weight: 0, volume: 0, footprint: 0, value: 0 },
    utilization: { weight: 0, volume: 0, footprint: 0 },
    greedyValue: 0,
    greedyGap: 0,
    tags: { mutexGroups: 0, bindGroups: 0, fragile: 0, noStack: 0, footprint: 0 },
  }

  let level
  try {
    level = hydrateLevel(raw)
  } catch (e) {
    report.errors.push(e.message)
    return report
  }

  report.itemCount = level.items.length
  report.tripCount = level.trips
  report.goalValue = level.goalValue

  for (const it of level.items) {
    report.totals.weight += it.weight
    report.totals.volume += it.volume
    report.totals.footprint += it.footprint || 0
    report.totals.value += it.value
  }

  const optimal = solveLevel(level)
  report.optimalValue = optimal.value
  report.feasible = optimal.value > 0

  const m = evaluateManifest(level, optimal.assignment)
  report.optimalLoad = {
    weight: m.totalWeight,
    volume: m.totalVolume,
    footprint: m.totalFootprint,
    value: m.totalValue,
  }

  const cap = level.capacity
  const slots = level.trips
  report.utilization.weight = cap.weight ? m.totalWeight / (cap.weight * slots) : 0
  report.utilization.volume = cap.volume ? m.totalVolume / (cap.volume * slots) : 0
  report.utilization.footprint = cap.footprint
    ? m.totalFootprint / (cap.footprint * slots)
    : 0

  report.goalRatio = optimal.value > 0 ? level.goalValue / optimal.value : null

  const mutexGroups = new Set()
  const bindGroups = new Set()
  for (const it of level.items) {
    if (it.mutex) mutexGroups.add(it.mutex)
    if (it.bind) bindGroups.add(it.bind)
    if (it.fragile) report.tags.fragile += 1
    if (it.noStack) report.tags.noStack += 1
    if (it.footprint) report.tags.footprint += 1
  }
  report.tags.mutexGroups = mutexGroups.size
  report.tags.bindGroups = bindGroups.size

  report.greedyValue = greedyValue(level)
  report.greedyGap = optimal.value - report.greedyValue

  report.ok = true
  return report
}

/** 整包分析：逐关报表 + 汇总 */
export function analyzeLevels(data) {
  const levels = Array.isArray(data?.levels) ? data.levels : []
  const perLevel = levels.map((raw, index) => ({
    index,
    id: raw?.id,
    report: analyzeLevel(raw),
  }))
  const failed = perLevel.filter((p) => !p.report.ok)
  const summary = {
    total: perLevel.length,
    valid: perLevel.length - failed.length,
    failed: failed.length,
    avgOptimal: perLevel.length
      ? Math.round(perLevel.reduce((s, p) => s + p.report.optimalValue, 0) / perLevel.length)
      : 0,
    avgGreedyGap: perLevel.length
      ? Math.round(perLevel.reduce((s, p) => s + p.report.greedyGap, 0) / perLevel.length)
      : 0,
  }
  return { perLevel, summary }
}

/** 生成一份空白关卡模板 */
export function emptyLevel(seq = 1) {
  return {
    id: seq,
    name: `第 ${seq} 关`,
    chapter: 1,
    trips: 1,
    passRatio: 0.9,
    targetValue: 0,
    hints: 1,
    capacity: { weight: 60, volume: 30 },
    items: [
      { id: 'p1', name: '货物一', weight: 20, volume: 10, value: 30 },
      { id: 'p2', name: '货物二', weight: 15, volume: 8, value: 22 },
    ],
  }
}

/** 导出前归一化：去掉默认值与空标签，保持 JSON 紧凑 */
export function normalizeLevel(raw) {
  const items = (raw.items || []).map((it) => {
    const out = {
      id: it.id,
      name: it.name || it.id,
      weight: Number(it.weight),
      volume: Number(it.volume),
      value: Number(it.value),
    }
    if (Number(it.footprint) > 0) out.footprint = Number(it.footprint)
    if (it.fragile) out.fragile = true
    if (it.noStack) out.noStack = true
    if (it.mutex) out.mutex = it.mutex
    if (it.bind) out.bind = it.bind
    return out
  })
  const capacity = {
    weight: Number(raw.capacity.weight),
    volume: Number(raw.capacity.volume),
  }
  if (raw.capacity.footprint) capacity.footprint = Number(raw.capacity.footprint)
  return {
    id: Number(raw.id),
    name: raw.name,
    chapter: Number(raw.chapter),
    trips: Number(raw.trips),
    ...(raw.passRatio != null ? { passRatio: Number(raw.passRatio) } : {}),
    ...(Number(raw.targetValue) > 0 ? { targetValue: Number(raw.targetValue) } : {}),
    ...(raw.hints != null ? { hints: Number(raw.hints) } : {}),
    capacity,
    items,
  }
}
