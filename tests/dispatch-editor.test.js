import { describe, it, expect } from 'vitest'
import { analyzeLevel, analyzeLevels, emptyLevel, normalizeLevel } from '../src/core/dispatch/editor.js'

function sampleRaw() {
  return {
    id: 1,
    name: '样例',
    chapter: 1,
    trips: 1,
    capacity: { weight: 50, volume: 25, footprint: 8 },
    items: [
      { id: 'a', name: '甲', weight: 20, volume: 10, value: 30, footprint: 4, fragile: true },
      { id: 'b', name: '乙', weight: 15, volume: 8, value: 25, footprint: 3, noStack: true },
      { id: 'c', name: '丙', weight: 10, volume: 6, value: 18 },
    ],
  }
}

describe('编辑器 / 单关分析', () => {
  it('合法关卡产出完整报表', () => {
    const r = analyzeLevel(sampleRaw())
    expect(r.ok).toBe(true)
    expect(r.feasible).toBe(true)
    expect(r.optimalValue).toBeGreaterThan(0)
    expect(r.itemCount).toBe(3)
    expect(r.tags.fragile).toBe(1)
    expect(r.tags.noStack).toBe(1)
    expect(r.tags.footprint).toBe(2)
    expect(r.utilization.weight).toBeGreaterThan(0)
  })

  it('贪心差距非负', () => {
    const r = analyzeLevel(sampleRaw())
    expect(r.greedyGap).toBeGreaterThanOrEqual(0)
    expect(r.greedyValue).toBeLessThanOrEqual(r.optimalValue)
  })

  it('运力不足时记录错误且不可行', () => {
    const raw = sampleRaw()
    raw.capacity.weight = 5
    const r = analyzeLevel(raw)
    expect(r.ok).toBe(false)
    expect(r.errors.length).toBeGreaterThan(0)
  })

  it('整包分析汇总合法与失败数量', () => {
    const bad = sampleRaw()
    bad.capacity.weight = 1
    const out = analyzeLevels({ levels: [sampleRaw(), bad] })
    expect(out.summary.total).toBe(2)
    expect(out.summary.valid).toBe(1)
    expect(out.summary.failed).toBe(1)
  })

  it('空白模板可被装配分析', () => {
    const r = analyzeLevel(emptyLevel(9))
    expect(r.ok).toBe(true)
    expect(r.optimalValue).toBeGreaterThan(0)
  })

  it('归一化去掉默认空标签与零占地', () => {
    const n = normalizeLevel(sampleRaw())
    expect(n.items[0]).toHaveProperty('fragile')
    expect(n.items[1]).toHaveProperty('noStack')
    expect(n.items[2]).not.toHaveProperty('fragile')
    expect(n.items[2]).not.toHaveProperty('footprint')
    expect(n.capacity).toHaveProperty('footprint')
  })
})
