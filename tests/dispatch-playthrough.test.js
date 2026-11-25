import { describe, it, expect } from 'vitest'
import { LEVELS } from '../src/core/dispatch/levelData.js'
import { evaluate } from '../src/core/dispatch/judge.js'

describe('全量通关演练', () => {
  it.each(LEVELS.map((l) => [l.id, l]))('L%d 最优方案合法、三星、差距 0', (_, lv) => {
    const r = evaluate(lv, lv.optimal.assignment)
    expect(r.pass).toBe(true)
    expect(r.legal).toBe(true)
    expect(r.star).toBe(3)
    expect(r.gap).toBe(0)
    expect(r.value).toBe(lv.optimal.value)
  })

  it.each(LEVELS.map((l) => [l.id, l]))('L%d 空方案不通过', (_, lv) => {
    const empty = Object.fromEntries(lv.items.map((it) => [it.id, 0]))
    const r = evaluate(lv, empty)
    expect(r.pass).toBe(false)
    expect(r.star).toBe(0)
  })

  it('全部包裹的价值合计可作为上界参考（不参与合法性判定）', () => {
    const lv = LEVELS[0]
    const allValue = lv.items.reduce((s, it) => s + it.value, 0)
    const all = Object.fromEntries(lv.items.map((it) => [it.id, 1]))
    const r = evaluate(lv, all)
    expect(r.value).toBe(allValue)
  })
})
