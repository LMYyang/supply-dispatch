// 关卡数据校验（CI / 编辑器保存后都跑）：返回错误清单，不抛异常。
// 规则来自需求文档 §6.4「关卡数据硬约束」。
import { hydrateLevel, CHAPTERS } from './levels.js'

export function validateAll(data) {
  const errors = []
  const out = []
  const levels = data?.levels
  if (!Array.isArray(levels) || levels.length === 0) {
    return { ok: false, errors: ['levels 不是非空数组'], levels: [] }
  }

  const ids = new Set()
  let prevChapter = 0
  for (const raw of levels) {
    const tag = `L${raw?.id}`
    try {
      if (ids.has(raw.id)) errors.push(`${tag}: id 重复`)
      ids.add(raw.id)

      if (!Number.isInteger(raw.chapter) || raw.chapter < 1 || raw.chapter > CHAPTERS.length) {
        errors.push(`${tag}: chapter=${raw.chapter} 非法`)
      }
      if (raw.chapter < prevChapter) errors.push(`${tag}: 章节倒序（${raw.chapter} < ${prevChapter}）`)
      prevChapter = raw.chapter

      // 互斥组 / 绑定组至少要有两件包裹，否则标签无意义
      const byMutex = new Map()
      const byBind = new Map()
      for (const it of raw.items || []) {
        if (it.mutex) {
          if (!byMutex.has(it.mutex)) byMutex.set(it.mutex, [])
          byMutex.get(it.mutex).push(it.id)
        }
        if (it.bind) {
          if (!byBind.has(it.bind)) byBind.set(it.bind, [])
          byBind.get(it.bind).push(it.id)
        }
        if (it.footprint != null && (!Number.isInteger(it.footprint) || it.footprint < 0)) {
          errors.push(`${tag}: 包裹 ${it.id} footprint 必须是非负整数`)
        }
        if (it.fragile != null && typeof it.fragile !== 'boolean') {
          errors.push(`${tag}: 包裹 ${it.id} fragile 必须是布尔值`)
        }
        if (it.noStack != null && typeof it.noStack !== 'boolean') {
          errors.push(`${tag}: 包裹 ${it.id} noStack 必须是布尔值`)
        }
      }
      for (const [g, members] of byMutex) {
        if (members.length < 2) errors.push(`${tag}: 互斥组 ${g} 只有一件包裹，互斥无意义`)
      }
      for (const [g, members] of byBind) {
        if (members.length < 2) errors.push(`${tag}: 绑定组 ${g} 只有一件包裹，绑定无意义`)
      }

      const level = hydrateLevel(raw)

      // 关卡文件里记录的最优解必须与求解器复算结果一致（黄金快照用途）
      if (Number.isInteger(raw.optimalValue) && raw.optimalValue > 0 &&
          raw.optimalValue !== level.optimal.value) {
        errors.push(`${tag}: optimalValue=${raw.optimalValue} 与求解复算 ${level.optimal.value} 不一致`)
      }
      if (level.goalValue > level.optimal.value) {
        errors.push(`${tag}: 通关目标值 ${level.goalValue} 高于最优解 ${level.optimal.value}`)
      }
      out.push(level)
    } catch (e) {
      errors.push(`${tag}: ${e.message}`)
    }
  }

  // id 必须 1..N 连续
  const maxId = Math.max(...levels.map((l) => l.id))
  for (let i = 1; i <= maxId; i++) if (!ids.has(i)) errors.push(`缺号：第 ${i} 关不存在`)

  return { ok: errors.length === 0, errors, levels: out }
}
