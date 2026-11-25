import { describe, it, expect } from 'vitest'
import {
  emptyProgress, loadProgress, saveProgress, recordWin, recordAttempt,
  isUnlocked, starOf, chapterStars, resetProgress,
} from '../src/core/dispatch/progress.js'
import { memStorage } from './helpers.js'

describe('进度存档', () => {
  it('空存档字段齐全', () => {
    const p = emptyProgress()
    expect(p).toMatchObject({ cleared: 0, stars: {}, totalStars: 0, plays: 0 })
  })

  it('recordWin 推进解锁并记录星级，星级不降级', () => {
    let p = emptyProgress()
    p = recordWin(p, { levelNo: 1, star: 1 })
    expect(p.cleared).toBe(1)
    expect(starOf(p, 1)).toBe(1)
    p = recordWin(p, { levelNo: 1, star: 3 })
    expect(starOf(p, 1)).toBe(3)
    p = recordWin(p, { levelNo: 1, star: 2 })
    expect(starOf(p, 1)).toBe(3) // 不降级
    expect(p.totalStars).toBe(3)
  })

  it('解锁规则：第 1 关永远可玩，其余需上一关通关', () => {
    const p = emptyProgress()
    expect(isUnlocked(p, 1)).toBe(true)
    expect(isUnlocked(p, 2)).toBe(false)
    const after = recordWin(p, { levelNo: 1, star: 1 })
    expect(isUnlocked(after, 2)).toBe(true)
  })

  it('recordAttempt 累计尝试次数', () => {
    let p = emptyProgress()
    p = recordAttempt(p)
    p = recordAttempt(p)
    expect(p.plays).toBe(2)
  })

  it('storage 读写与脏数据兜住', () => {
    const storage = memStorage()
    let p = saveProgress(recordWin(emptyProgress(), { levelNo: 2, star: 2 }), storage)
    const back = loadProgress(storage)
    expect(back.cleared).toBe(2)
    expect(starOf(back, 2)).toBe(2)

    storage.set('dispatch_progress_v1', { stars: { abc: 9, 3: 2 } })
    const dirty = loadProgress(storage)
    expect(dirty.stars).toEqual({ 3: 2 })
  })

  it('chapterStars 汇总章节星级', () => {
    const p = recordWin(recordWin(emptyProgress(), { levelNo: 1, star: 3 }), { levelNo: 2, star: 1 })
    const levels = [{ id: 1 }, { id: 2 }, { id: 3 }]
    expect(chapterStars(p, levels)).toBe(4)
  })

  it('resetProgress 清空存档', () => {
    const storage = memStorage({ cleared: 3 })
    const p = resetProgress(storage)
    expect(p.cleared).toBe(0)
    expect(storage.peek()).toBeNull()
  })
})
