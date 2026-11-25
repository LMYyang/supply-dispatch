import { describe, it, expect } from 'vitest'
import { evaluateManifest, checkTrip, totalsOf } from '../src/core/dispatch/constraints.js'

const CAP = { weight: 100, volume: 50 }

function items() {
  return [
    { id: 'a', name: '甲', weight: 30, volume: 12, value: 40 },
    { id: 'b', name: '乙', weight: 20, volume: 10, value: 30, mutex: 'm1' },
    { id: 'c', name: '丙', weight: 25, volume: 15, value: 35, mutex: 'm1' },
    { id: 'd', name: '丁', weight: 18, volume: 9, value: 26, bind: 'g1' },
    { id: 'e', name: '戊', weight: 12, volume: 8, value: 20, bind: 'g1' },
  ]
}

describe('约束 / 汇总', () => {
  it('totalsOf 汇总重量体积占地价值', () => {
    const t = totalsOf(items(), ['a', 'b'])
    expect(t).toEqual({ weight: 50, volume: 22, footprint: 0, value: 70 })
  })

  it('超重给出 weight 违规', () => {
    const lv = { items: items(), capacity: CAP, trips: 1 }
    const m = evaluateManifest(lv, { a: 1, b: 1, c: 1, d: 1, e: 1 })
    expect(m.violations.some((v) => v.code === 'weight')).toBe(true)
  })

  it('超容给出 volume 违规', () => {
    const lv = { items: items(), capacity: { weight: 200, volume: 18 }, trips: 1 }
    const m = evaluateManifest(lv, { a: 1, b: 1 })
    expect(m.violations.some((v) => v.code === 'volume')).toBe(true)
  })

  it('互斥同车违规，分开装则不违规', () => {
    const lv = { items: items(), capacity: { weight: 200, volume: 100 }, trips: 1 }
    const same = evaluateManifest(lv, { b: 1, c: 1 })
    expect(same.violations.some((v) => v.code === 'mutex:m1')).toBe(true)

    const split = evaluateManifest({ ...lv, trips: 2 }, { b: 1, c: 2 })
    expect(split.violations.some((v) => v.code.startsWith('mutex'))).toBe(false)
  })

  it('绑定组只装一部分违规，整组同车合法', () => {
    const lv = { items: items(), capacity: { weight: 200, volume: 100 }, trips: 1 }
    const partial = evaluateManifest(lv, { d: 1 })
    expect(partial.violations.some((v) => v.code === 'bind:g1')).toBe(true)

    const whole = evaluateManifest(lv, { d: 1, e: 1 })
    expect(whole.violations.some((v) => v.code.startsWith('bind'))).toBe(false)
  })

  it('绑定组拆分到两趟违规', () => {
    const lv = { items: items(), capacity: { weight: 200, volume: 100 }, trips: 2 }
    const m = evaluateManifest(lv, { d: 1, e: 2 })
    expect(m.violations.some((v) => v.code === 'bind:g1')).toBe(true)
  })

  it('双趟每趟独立判定：一趟超不影响另一趟合计', () => {
    const lv = { items: items(), capacity: { weight: 40, volume: 30 }, trips: 2 }
    const m = evaluateManifest(lv, { a: 1, b: 2 })
    // a 重 30 容 12 合法；b 重 20 容 10 合法
    expect(m.legal).toBe(true)
    expect(m.trips).toHaveLength(2)
    expect(m.totalValue).toBe(70)
  })

  it('空方案合法且合计为 0', () => {
    const lv = { items: items(), capacity: CAP, trips: 1 }
    const m = evaluateManifest(lv, {})
    expect(m.legal).toBe(true)
    expect(m.totalValue).toBe(0)
  })
})

describe('约束 / 新约束类型', () => {
  const extraItems = [
    { id: 'a', name: '甲', weight: 20, volume: 10, value: 30, footprint: 4 },
    { id: 'b', name: '乙', weight: 15, volume: 8, value: 25, footprint: 3 },
    { id: 'c', name: '丙', weight: 30, volume: 12, value: 35 },
    { id: 'd', name: '丁', weight: 10, volume: 6, value: 20, fragile: true },
    { id: 'e', name: '戊', weight: 12, volume: 7, value: 22, noStack: true },
    { id: 'f', name: '己', weight: 14, volume: 7, value: 24, noStack: true },
  ]

  it('占地超限给出 footprint 违规', () => {
    const lv = { items: extraItems, capacity: { weight: 200, volume: 100, footprint: 5 }, trips: 1 }
    const m = evaluateManifest(lv, { a: 1, b: 1 })
    expect(m.violations.some((v) => v.code === 'footprint')).toBe(true)
  })

  it('不可堆叠两件同车违规，单件合法', () => {
    const lv = { items: extraItems, capacity: { weight: 200, volume: 100 }, trips: 1 }
    const both = evaluateManifest(lv, { e: 1, f: 1 })
    expect(both.violations.some((v) => v.code === 'nostack')).toBe(true)
    const one = evaluateManifest(lv, { e: 1 })
    expect(one.violations.some((v) => v.code === 'nostack')).toBe(false)
  })

  it('易碎品与重货（≥25）同车违规，与轻货同车合法', () => {
    const lv = { items: extraItems, capacity: { weight: 200, volume: 100 }, trips: 1 }
    const withHeavy = evaluateManifest(lv, { d: 1, c: 1 })
    expect(withHeavy.violations.some((v) => v.code.startsWith('fragile'))).toBe(true)
    const withLight = evaluateManifest(lv, { d: 1, b: 1 })
    expect(withLight.violations.some((v) => v.code.startsWith('fragile'))).toBe(false)
  })

  it('汇总包含占地合计', () => {
    const lv = { items: extraItems, capacity: { weight: 200, volume: 100, footprint: 10 }, trips: 1 }
    const m = evaluateManifest(lv, { a: 1, b: 1 })
    expect(m.totalFootprint).toBe(7)
    expect(m.trips[0].footprint).toBe(7)
  })
})
