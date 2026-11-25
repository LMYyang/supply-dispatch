// 判定：唯一对外的结果汇总入口。UI 只拿汇总字段，违规明细供提示与高亮使用。
import { evaluateManifest } from './constraints.js'
import { rateStar } from './levels.js'

/** 完整评估：约束明细 + 最优对比 + 通关/星级 */
export function evaluate(level, assignment) {
  const manifest = evaluateManifest(level, assignment)
  const optimal = level.optimal.value
  const goal = level.goalValue
  const value = manifest.totalValue
  const legal = manifest.legal
  const pass = legal && value >= goal
  const ratio = optimal > 0 ? value / optimal : 1
  const gap = optimal - value
  const star = rateStar({ pass, value, optimal })

  return {
    ...manifest,
    optimal,
    goal,
    legal,
    pass,
    value,
    ratio,
    gap,
    star,
  }
}

/** 违规码 → 展示文案 */
export function violationText(v) {
  if (v.code === 'weight') return '超重'
  if (v.code === 'volume') return '超容积'
  if (v.code === 'footprint') return '占地超限'
  if (v.code === 'nostack') return '不可堆叠货物只能装一件'
  if (v.code.startsWith('fragile:')) return '易碎品勿与重货同车'
  if (v.code.startsWith('mutex:')) return '互斥包裹同车'
  if (v.code.startsWith('bind:')) return '绑定组被拆散'
  return '装载不合法'
}

/** 对外精简口径：不暴露逐件明细 */
export function judgeForUi(result) {
  return {
    pass: result.pass,
    legal: result.legal,
    value: result.value,
    goal: result.goal,
    optimal: result.optimal,
    gap: result.gap,
    star: result.star,
    violationCount: result.violations.length,
  }
}
