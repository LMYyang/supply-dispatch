import { describe, it, expect } from 'vitest'
import {
  generateDailyLevel,
  dailySnapshot,
  verifyDaily,
  isValidDate,
  todayStr,
  hashDate,
  mulberry32,
} from '../server/daily.js'
import { mergeRecord } from '../server/daily-store.js'

const DATE = '2026-11-24'

describe('每日挑战 / 日期与随机种子', () => {
  it('合法日期通过，非法日期拒绝', () => {
    expect(isValidDate('2026-11-24')).toBe(true)
    expect(isValidDate('2026-13-01')).toBe(false)
    expect(isValidDate('2026-02-30')).toBe(false)
    expect(isValidDate('2026/11/24')).toBe(false)
    expect(isValidDate('')).toBe(false)
    expect(todayStr()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('同一日期哈希与随机序列确定', () => {
    expect(hashDate(DATE)).toBe(hashDate(DATE))
    const a = mulberry32(hashDate(DATE))
    const b = mulberry32(hashDate(DATE))
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
})

describe('每日挑战 / 出题', () => {
  it('同一日期生成同一关（确定性）', () => {
    const l1 = generateDailyLevel(DATE)
    const l2 = generateDailyLevel(DATE)
    expect(l1.items).toEqual(l2.items)
    expect(l1.capacity).toEqual(l2.capacity)
    expect(l1.optimal.value).toBe(l2.optimal.value)
    expect(l1.goalValue).toBe(l2.goalValue)
  })

  it('快照不含最优装车方案，数值字段齐全', () => {
    const snap = dailySnapshot(DATE)
    expect(snap).toHaveProperty('date', DATE)
    expect([1, 2]).toContain(snap.trips)
    expect(snap.capacity.weight).toBeGreaterThan(0)
    expect(snap.capacity.volume).toBeGreaterThan(0)
    expect(Array.isArray(snap.items)).toBe(true)
    expect(snap.optimalValue).toBeGreaterThan(0)
    expect(snap.goalValue).toBeLessThanOrEqual(snap.optimalValue)
    expect(snap).not.toHaveProperty('optimal')
    expect(snap).not.toHaveProperty('assignment')
  })

  it('包裹数落在枚举规模内', () => {
    const level = generateDailyLevel(DATE)
    const limit = level.trips === 2 ? 10 : 14
    expect(level.items.length).toBeGreaterThan(0)
    expect(level.items.length).toBeLessThanOrEqual(limit)
  })

  it('最优解合法且价值等于复算最优', () => {
    const level = generateDailyLevel(DATE)
    const r = verifyDaily(DATE, level.optimal.assignment)
    expect(r.legal).toBe(true)
    expect(r.value).toBe(level.optimal.value)
  })
})

describe('每日挑战 / 服务端判定', () => {
  it('最优方案通过、三星、差距为 0', () => {
    const level = generateDailyLevel(DATE)
    const v = verifyDaily(DATE, level.optimal.assignment)
    expect(v.pass).toBe(true)
    expect(v.star).toBe(3)
    expect(v.gap).toBe(0)
  })

  it('空方案合法但不通过', () => {
    const empty = Object.fromEntries(generateDailyLevel(DATE).items.map((it) => [it.id, 0]))
    const v = verifyDaily(DATE, empty)
    expect(v.legal).toBe(true)
    expect(v.pass).toBe(false)
    expect(v.star).toBe(0)
  })

  it('非法日期直接抛错', () => {
    expect(() => verifyDaily('not-a-date', {})).toThrow()
  })
})

describe('每日挑战 / 记录合并', () => {
  const base = { date: DATE, star: 1, value: 80, pass: true, at: 1 }

  it('无旧记录时直接采用新成绩', () => {
    const out = mergeRecord(null, base)
    expect(out.date).toBe(base.date)
    expect(out.star).toBe(base.star)
    expect(out.value).toBe(base.value)
    expect(out.pass).toBe(base.pass)
    expect(typeof out.at).toBe('number')
  })

  it('星级更高才覆盖', () => {
    const old = { ...base, star: 2, value: 100 }
    expect(mergeRecord(old, { ...base, star: 3, value: 90 })).toMatchObject({ star: 3 })
    expect(mergeRecord(old, { ...base, star: 1, value: 120 })).toBe(old)
  })

  it('同星级取价值更高者', () => {
    const old = { ...base, star: 2, value: 100 }
    expect(mergeRecord(old, { ...base, star: 2, value: 120 })).toMatchObject({ value: 120 })
    expect(mergeRecord(old, { ...base, star: 2, value: 90 })).toBe(old)
  })
})
