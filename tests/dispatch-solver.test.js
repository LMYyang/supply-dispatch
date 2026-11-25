import { describe, it, expect } from 'vitest'
import { solveLevel } from '../src/core/dispatch/solver.js'

describe('求解器 / 单趟', () => {
  it('载重受限：挑两件刚好装满的组合', () => {
    const level = {
      trips: 1,
      capacity: { weight: 100, volume: 100 },
      items: [
        { id: 'a', weight: 60, volume: 10, value: 50 },
        { id: 'b', weight: 50, volume: 10, value: 40 },
        { id: 'c', weight: 50, volume: 10, value: 40 },
      ],
    }
    const sol = solveLevel(level)
    expect(sol.value).toBe(80)
    expect(Object.values(sol.assignment).filter((v) => v === 1).sort()).toEqual([1, 1])
  })

  it('容积受限：低容高价值优先', () => {
    const level = {
      trips: 1,
      capacity: { weight: 100, volume: 12 },
      items: [
        { id: 'a', weight: 20, volume: 10, value: 30 },
        { id: 'b', weight: 20, volume: 6, value: 26 },
        { id: 'c', weight: 20, volume: 6, value: 26 },
      ],
    }
    const sol = solveLevel(level)
    expect(sol.value).toBe(52)
  })
})

describe('求解器 / 双趟', () => {
  it('一件一趟，两趟运走两件', () => {
    const level = {
      trips: 2,
      capacity: { weight: 60, volume: 30 },
      items: [
        { id: 'a', weight: 50, volume: 10, value: 50 },
        { id: 'b', weight: 50, volume: 10, value: 50 },
        { id: 'c', weight: 50, volume: 10, value: 50 },
      ],
    }
    const sol = solveLevel(level)
    expect(sol.value).toBe(100)
    const trips = [1, 2].map((t) => Object.values(sol.assignment).filter((v) => v === t).length)
    expect(trips.sort()).toEqual([1, 1])
  })

  it('互斥包裹可分趟装载', () => {
    const level = {
      trips: 2,
      capacity: { weight: 60, volume: 30 },
      items: [
        { id: 'a', weight: 30, volume: 10, value: 40, mutex: 'm1' },
        { id: 'b', weight: 30, volume: 10, value: 40, mutex: 'm1' },
      ],
    }
    const sol = solveLevel(level)
    expect(sol.value).toBe(80)
  })
})
