import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import { LEVELS } from '../src/core/dispatch/levelData.js'

const GOLDEN = JSON.parse(
  fs.readFileSync(new URL('./fixtures/level-optimal.golden.json', import.meta.url), 'utf8')
)

describe('最优解黄金快照', () => {
  it('快照关数与当前关卡一致', () => {
    expect(GOLDEN.count).toBe(LEVELS.length)
  })

  it.each(LEVELS.map((l) => [l.id, l]))('L%d 最优值 / 目标值 / 装车方案与快照一致', (_, lv) => {
    const g = GOLDEN.levels.find((x) => x.id === lv.id)
    expect(g).toBeTruthy()
    expect(g.optimal).toBe(lv.optimal.value)
    expect(g.goal).toBe(lv.goalValue)
    expect(g.assignment).toEqual(lv.optimal.assignment)
  })
})
