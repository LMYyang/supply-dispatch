// 约束与汇总：纯函数，无 uni 依赖。测试、校验脚本、前端共用同一份实现。
//
// 装载方案（assignment）：{ [itemId]: 0 | 1 | 2 }
//   0 = 未装车；1 = 第一趟（A）；2 = 第二趟（B）。单趟关只允许 0 / 1。
//
// 违规码（violation.code）：
//   'weight'          本趟超重
//   'volume'          本趟超容积
//   'footprint'       本趟占地超限（第三项运力）
//   'mutex:<group>'   同一互斥组的包裹被装进了同一趟
//   'bind:<group>'    同一绑定组被拆散（部分装车，或分到了两趟）
//   'fragile:<id>'    易碎品与重型货混装同一趟
//   'nostack'         同趟出现 ≥2 件不可堆叠包裹

/** 易碎品不得同车的重型货单件重量阈值（kg） */
export const FRAGILE_HEAVY_WEIGHT = 25

/** 以 id 建立包裹索引 */
export function indexItems(items) {
  const map = new Map()
  for (const it of items) map.set(it.id, it)
  return map
}

/** 汇总一趟货物的重量 / 体积 / 占地 / 价值 */
export function totalsOf(items, ids) {
  const by = indexItems(items)
  let weight = 0
  let volume = 0
  let footprint = 0
  let value = 0
  for (const id of ids) {
    const it = by.get(id)
    if (!it) continue
    weight += it.weight
    volume += it.volume
    footprint += it.footprint || 0
    value += it.value
  }
  return { weight, volume, footprint, value }
}

/** 把方案规整成 {id: 0|1|2}，非法值回落为 0 */
export function normalizeAssignment(items, assignment) {
  const out = {}
  for (const it of items) {
    const v = assignment ? assignment[it.id] : 0
    out[it.id] = v === 1 || v === 2 ? v : 0
  }
  return out
}

/** 按趟拆分包裹 id 列表 */
export function tripLists(items, assignment) {
  const A = []
  const B = []
  for (const it of items) {
    const a = assignment[it.id]
    if (a === 1) A.push(it.id)
    else if (a === 2) B.push(it.id)
  }
  return { A, B }
}

/**
 * 校验一趟货物。
 * 返回违规数组：[{ code, group?, trip }]。trip 由调用方回填。
 * 绑定组在「单趟内只装了一部分」在此判违规；跨趟拆分在 manifest 层判。
 */
export function checkTrip(items, ids, capacity) {
  const by = indexItems(items)
  const violations = []
  const totals = totalsOf(items, ids)

  if (totals.weight > capacity.weight) violations.push({ code: 'weight' })
  if (totals.volume > capacity.volume) violations.push({ code: 'volume' })
  if (capacity.footprint && totals.footprint > capacity.footprint) {
    violations.push({ code: 'footprint' })
  }

  // 不可堆叠：同趟至多一件
  const noStackIds = ids.filter((id) => by.get(id)?.noStack)
  if (noStackIds.length > 1) violations.push({ code: 'nostack' })

  // 易碎品：不得与重型货同车
  for (const id of ids) {
    const it = by.get(id)
    if (it?.fragile) {
      const heavy = ids.some((other) => other !== id && (by.get(other)?.weight || 0) >= FRAGILE_HEAVY_WEIGHT)
      if (heavy) violations.push({ code: `fragile:${id}`, item: id })
    }
  }

  // 互斥：同组包裹不得同车
  const mutexGroups = new Map()
  for (const id of ids) {
    const it = by.get(id)
    if (it?.mutex) {
      if (!mutexGroups.has(it.mutex)) mutexGroups.set(it.mutex, [])
      mutexGroups.get(it.mutex).push(id)
    }
  }
  for (const [group, members] of mutexGroups) {
    if (members.length > 1) violations.push({ code: `mutex:${group}`, group })
  }

  // 绑定：本趟只能整组装入；组内其余成员不在本趟即视为拆散
  const bindInTrip = new Map()
  for (const id of ids) {
    const it = by.get(id)
    if (it?.bind) {
      if (!bindInTrip.has(it.bind)) bindInTrip.set(it.bind, [])
      bindInTrip.get(it.bind).push(id)
    }
  }
  const allBindGroups = new Map()
  for (const it of items) {
    if (it.bind) {
      if (!allBindGroups.has(it.bind)) allBindGroups.set(it.bind, [])
      allBindGroups.get(it.bind).push(it.id)
    }
  }
  for (const [group, members] of bindInTrip) {
    const full = allBindGroups.get(group) || []
    if (members.length !== full.length) {
      violations.push({ code: `bind:${group}`, group })
    }
  }

  return { totals, violations }
}

/**
 * 校验整套装载方案（单趟 / 双趟通用）。
 * 返回每趟明细、合计值、全部违规与 legal 标志。
 */
export function evaluateManifest(level, assignment) {
  const items = level.items
  const capacity = level.capacity
  const norm = normalizeAssignment(items, assignment)
  const { A, B } = tripLists(items, norm)

  const tripDefs = level.trips === 2
    ? [{ key: 2, label: '第二趟', ids: B }]
    : []
  const trips = [{ key: 1, label: '第一趟', ids: A }, ...tripDefs]

  const violations = []
  let totalWeight = 0
  let totalVolume = 0
  let totalFootprint = 0
  let totalValue = 0

  for (const trip of trips) {
    const { totals, violations: vv } = checkTrip(items, trip.ids, capacity)
    trip.weight = totals.weight
    trip.volume = totals.volume
    trip.footprint = totals.footprint
    trip.value = totals.value
    totalWeight += totals.weight
    totalVolume += totals.volume
    totalFootprint += totals.footprint
    totalValue += totals.value
    for (const v of vv) violations.push({ ...v, trip: trip.key })
  }

  // 绑定组跨趟拆分：同组成员同时出现在 A 与 B
  const bindOwners = new Map()
  for (const it of items) {
    if (!it.bind) continue
    const a = norm[it.id]
    if (a === 0) continue
    if (!bindOwners.has(it.bind)) bindOwners.set(it.bind, new Set())
    bindOwners.get(it.bind).add(a)
  }
  for (const [group, owners] of bindOwners) {
    if (owners.size > 1) violations.push({ code: `bind:${group}`, group, trip: 0 })
  }

  return {
    assignment: norm,
    trips,
    totalWeight,
    totalVolume,
    totalFootprint,
    totalValue,
    violations,
    legal: violations.length === 0,
  }
}
