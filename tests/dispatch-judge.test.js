import { describe, it, expect } from 'vitest'
import { hydrateLevel } from '../src/core/dispatch/levels.js'
import { evaluate, judgeForUi, violationText } from '../src/core/dispatch/judge.js'

function buildLevel(overrides = {}) {
  return hydrateLevel({
    id: 1,
    name: '测试关',
    chapter: 1,
    trips: 1,
    capacity: { weight: 100, volume: 50 },
    passRatio: 0.9,
    hints: 1,
    items: [
      { id: 'a', weight: 30, volume: 12, value: 40 },
      { id: 'b', weight: 20, volume: 10, value: 30 },
      { id: 'c', weight: 25, volume: 15, value: 35 },
    ],
    ...overrides,
  })
}

describe('判定 / 通关与星级', () => {
  it('最优方案通过，三星，差距为 0', () => {
    const lv = buildLevel()
    const r = evaluate(lv, lv.optimal.assignment)
    expect(r.pass).toBe(true)
    expect(r.legal).toBe(true)
    expect(r.star).toBe(3)
    expect(r.gap).toBe(0)
    expect(r.value).toBe(r.optimal)
  })

  it('空方案不通过（合法但价值不足）', () => {
    const lv = buildLevel()
    const r = evaluate(lv, { a: 0, b: 0, c: 0 })
    expect(r.pass).toBe(false)
    expect(r.legal).toBe(true)
    expect(r.star).toBe(0)
  })

  it('超限方案不合法', () => {
    const lv = buildLevel({ capacity: { weight: 60, volume: 20 } })
    const r = evaluate(lv, { a: 1, b: 1, c: 1 })
    expect(r.legal).toBe(false)
    expect(r.pass).toBe(false)
  })

  it('goal 不高于最优解', () => {
    const lv = buildLevel()
    expect(lv.goalValue).toBeLessThanOrEqual(lv.optimal.value)
  })

  it('judgeForUi 只暴露汇总字段', () => {
    const lv = buildLevel()
    const ui = judgeForUi(evaluate(lv, lv.optimal.assignment))
    expect(Object.keys(ui).sort()).toEqual([
      'gap', 'goal', 'legal', 'optimal', 'pass', 'star', 'value', 'violationCount',
    ])
  })
})

describe('判定 / 违规文案', () => {
  it('各违规码映射中文文案', () => {
    expect(violationText({ code: 'weight' })).toBe('超重')
    expect(violationText({ code: 'volume' })).toBe('超容积')
    expect(violationText({ code: 'mutex:m1' })).toBe('互斥包裹同车')
    expect(violationText({ code: 'bind:g1' })).toBe('绑定组被拆散')
  })
})
