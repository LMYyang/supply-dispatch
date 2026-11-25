import { describe, it, expect } from 'vitest'
import { validateAll } from '../src/core/dispatch/validate.js'
import { RAW } from './helpers.js'

const { ok, errors, levels } = validateAll(RAW)

describe('关卡数据 / 整体校验', () => {
  it('校验全部通过', () => {
    expect(ok, errors.join('; ')).toBe(true)
  })

  it('id 从 1 连续编号', () => {
    const ids = levels.map((l) => l.id)
    expect(ids).toEqual(levels.map((_, i) => i + 1))
  })

  it('章节非递减', () => {
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i].chapter).toBeGreaterThanOrEqual(levels[i - 1].chapter)
    }
  })

  it('每关最优解为正、目标值不高于最优解', () => {
    for (const l of levels) {
      expect(l.optimal.value).toBeGreaterThan(0)
      expect(l.goalValue).toBeLessThanOrEqual(l.optimal.value)
    }
  })

  it('包裹数量在求解器枚举上限内', () => {
    for (const l of levels) {
      const limit = l.trips === 2 ? 10 : 14
      expect(l.items.length).toBeLessThanOrEqual(limit)
    }
  })
})
