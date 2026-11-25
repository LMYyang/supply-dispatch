// 关卡装配：原始 JSON → 运行期关卡对象（求解最优解、推导通关目标值）。
// 纯 JS，无 uni 依赖：测试、校验脚本、前端共用同一份实现。
import { solveLevel } from './solver.js'

/** 六章元信息（与需求文档 §6.3 一致） */
export const CHAPTERS = [
  { no: 1, name: '初试车', tag: '单趟基础', desc: '先学会在载重与容积之间取舍' },
  { no: 2, name: '双约束', tag: '载重 + 容积', desc: '两种运力同时受限，贪心容易翻车' },
  { no: 3, name: '二选一', tag: '互斥包裹', desc: '同组货物不能同车，挑更有利的一件' },
  { no: 4, name: '成组装载', tag: '绑定包裹', desc: '绑定组必须整组上车，拆开即失效' },
  { no: 5, name: '往返两趟', tag: '双趟运输', desc: '分两趟运送，每趟都要单独合法' },
  { no: 6, name: '混编车队', tag: '双趟 + 互斥 + 绑定', desc: '排序与装载一起规划' },
]

export const MAX_ITEMS_SINGLE = 14
export const MAX_ITEMS_TWO = 10

function asNonNegativeInt(v, field, tag) {
  if (!Number.isInteger(v) || v < 0) throw new Error(`关卡 ${tag}: ${field} 必须是非负整数`)
  return v
}

/** 单关装配：字段规范化 + 求解最优解 + 推导通关目标值 */
export function hydrateLevel(raw) {
  const tag = raw?.id
  if (!raw || typeof raw.id !== 'number' || !Number.isInteger(raw.id)) throw new Error('关卡缺少数字 id')
  if (![1, 2].includes(raw.trips)) throw new Error(`关卡 ${tag}: trips 必须是 1 或 2`)
  if (!Number.isInteger(raw.chapter) || raw.chapter < 1 || raw.chapter > CHAPTERS.length) {
    throw new Error(`关卡 ${tag}: chapter=${raw.chapter} 非法`)
  }
  if (!raw.capacity || !Number.isInteger(raw.capacity.weight) || raw.capacity.weight <= 0 ||
      !Number.isInteger(raw.capacity.volume) || raw.capacity.volume <= 0) {
    throw new Error(`关卡 ${tag}: capacity.weight/volume 必须是正整数`)
  }
  if (!Array.isArray(raw.items) || raw.items.length === 0) throw new Error(`关卡 ${tag}: 没有包裹`)
  const maxItems = raw.trips === 2 ? MAX_ITEMS_TWO : MAX_ITEMS_SINGLE
  if (raw.items.length > maxItems) throw new Error(`关卡 ${tag}: 包裹数 ${raw.items.length} 超过上限 ${maxItems}`)

  const passRatio = typeof raw.passRatio === 'number' ? raw.passRatio : 0.9
  if (passRatio < 0.5 || passRatio > 1) throw new Error(`关卡 ${tag}: passRatio 必须在 [0.5, 1]`)
  const targetValue = asNonNegativeInt(raw.targetValue ?? 0, 'targetValue', tag)
  const hints = Number.isInteger(raw.hints) ? raw.hints : 1
  if (hints < 0 || hints > 3) throw new Error(`关卡 ${tag}: hints 必须在 0..3`)

  const seen = new Set()
  const items = raw.items.map((it) => {
    if (!it || typeof it.id !== 'string' || it.id.length === 0) throw new Error(`关卡 ${tag}: 包裹缺少 id`)
    if (seen.has(it.id)) throw new Error(`关卡 ${tag}: 包裹 id 重复 ${it.id}`)
    seen.add(it.id)
    const weight = asNonNegativeInt(it.weight, `包裹 ${it.id} weight`, tag)
    const volume = asNonNegativeInt(it.volume, `包裹 ${it.id} volume`, tag)
    const value = asNonNegativeInt(it.value, `包裹 ${it.id} value`, tag)
    if (weight <= 0 || volume <= 0) throw new Error(`关卡 ${tag}: 包裹 ${it.id} 的重量/体积必须为正`)
    const footprint = it.footprint == null ? 0 : asNonNegativeInt(it.footprint, `包裹 ${it.id} footprint`, tag)
    return {
      id: it.id,
      name: it.name || it.id,
      weight,
      volume,
      value,
      footprint,
      fragile: Boolean(it.fragile),
      noStack: Boolean(it.noStack),
      mutex: typeof it.mutex === 'string' && it.mutex ? it.mutex : null,
      bind: typeof it.bind === 'string' && it.bind ? it.bind : null,
    }
  })

  // 占地运力：任一件包裹标注占地时，运力必须给占地上限
  const hasFootprint = items.some((it) => it.footprint > 0)
  if (hasFootprint) {
    if (!Number.isInteger(raw.capacity.footprint) || raw.capacity.footprint <= 0) {
      throw new Error(`关卡 ${tag}: 存在占地包裹，capacity.footprint 必须是正整数`)
    }
  }

  const level = {
    id: raw.id,
    name: raw.name || `第 ${raw.id} 关`,
    chapter: raw.chapter,
    trips: raw.trips,
    capacity: {
      weight: raw.capacity.weight,
      volume: raw.capacity.volume,
      ...(raw.capacity.footprint ? { footprint: raw.capacity.footprint } : {}),
    },
    passRatio,
    targetValue,
    hints,
    items,
  }

  // 求解最优解（装配期一次，运行期复用）
  const optimal = solveLevel(level)
  level.optimal = optimal
  if (optimal.value <= 0) throw new Error(`关卡 ${tag}: 不存在可装车的合法组合，请检查运力或包裹数值`)

  // 通关目标值：显式 targetValue 优先；否则按最优解的规定比例取整
  level.goalValue = targetValue > 0 ? targetValue : Math.round(optimal.value * passRatio)
  if (level.goalValue > optimal.value) {
    throw new Error(`关卡 ${tag}: 目标值 ${level.goalValue} 高于最优解 ${optimal.value}`)
  }

  return level
}

/** 整包装配：保持 id 升序，附带索引与分章视图 */
export function hydrateLevels(data) {
  if (!data || !Array.isArray(data.levels)) throw new Error('关卡数据缺少 levels 数组')
  const levels = data.levels.map(hydrateLevel).sort((a, b) => a.id - b.id)
  const byId = new Map(levels.map((l) => [l.id, l]))
  const chapters = CHAPTERS.map((c) => ({
    ...c,
    levels: levels.filter((l) => l.chapter === c.no),
  }))
  return { version: data.version || 1, levels, byId, chapters }
}

/**
 * 星级规则（唯一口径）：
 *   3★ 达到最优解；2★ 达到最优解的 95% 及以上；1★ 达到通关目标值。
 * 未通过一律 0★。
 */
export function rateStar({ pass, value, optimal }) {
  if (!pass) return 0
  if (optimal > 0 && value >= optimal) return 3
  if (optimal > 0 && value / optimal >= 0.95) return 2
  return 1
}
