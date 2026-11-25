// 最优解求解器：暴力枚举合法组合，取总价值最高者。
// 关卡包裹数很小（单趟 ≤14、双趟 ≤10），枚举量级 2^14 ≈ 1.6 万、3^10 ≈ 5.9 万，
// 装配关卡时跑一次即可，运行期不重复求解（结果挂在 level.optimal 上）。
import { evaluateManifest } from './constraints.js'

/** 单趟：枚举所有子集（位掩码） */
function enumerateSingle(items, capacity) {
  const n = items.length
  let bestValue = -1
  let bestAssignment = {}
  for (let mask = 0; mask < (1 << n); mask++) {
    const assignment = {}
    for (let i = 0; i < n; i++) assignment[items[i].id] = (mask >> i) & 1
    const m = evaluateManifest({ items, capacity, trips: 1 }, assignment)
    if (m.legal && m.totalValue > bestValue) {
      bestValue = m.totalValue
      bestAssignment = m.assignment
    }
  }
  return { value: bestValue, assignment: bestAssignment }
}

/** 双趟：枚举三态分配（0 不装 / 1 第一趟 / 2 第二趟） */
function enumerateTwo(items, capacity) {
  const n = items.length
  const total = 3 ** n
  let bestValue = -1
  let bestAssignment = {}
  for (let t = 0; t < total; t++) {
    let x = t
    const assignment = {}
    for (let i = 0; i < n; i++) {
      assignment[items[i].id] = x % 3
      x = Math.floor(x / 3)
    }
    const m = evaluateManifest({ items, capacity, trips: 2 }, assignment)
    if (m.legal && m.totalValue > bestValue) {
      bestValue = m.totalValue
      bestAssignment = m.assignment
    }
  }
  return { value: bestValue, assignment: bestAssignment }
}

/** 求解一关，返回 { value, assignment }；空方案作为合法兜底 */
export function solveLevel(level) {
  const best = level.trips === 2
    ? enumerateTwo(level.items, level.capacity)
    : enumerateSingle(level.items, level.capacity)
  const empty = Object.fromEntries(level.items.map((it) => [it.id, 0]))
  if (best.value < 0) return { value: 0, assignment: empty }
  return { value: best.value, assignment: best.assignment }
}
