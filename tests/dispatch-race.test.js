import { describe, it, expect } from 'vitest'
import { joinRace, submitRace, leaveRace } from '../server/race.js'

function mockConn() {
  return { sent: [], send(obj) { this.sent.push(obj) } }
}
function lastOf(conn, type) {
  return conn.sent.filter((m) => m.type === type).pop()
}

describe('双人竞速 / 匹配开房', () => {
  it('两人加入后互发 matched，题目快照一致', () => {
    const a = mockConn()
    const b = mockConn()
    joinRace(a, '甲')
    joinRace(b, '乙')

    const ma = lastOf(a, 'race.matched')
    const mb = lastOf(b, 'race.matched')
    expect(ma).toBeTruthy()
    expect(mb).toBeTruthy()
    expect(ma.payload.snapshot.items.length).toBeGreaterThan(0)
    expect(ma.payload.snapshot.goalValue).toBeGreaterThan(0)
    expect(ma.payload.snapshot.items).toEqual(mb.payload.snapshot.items)
    expect(ma.payload.seat).not.toBe(mb.payload.seat)
  })
})

describe('双人竞速 / 提交结算', () => {
  it('双方提交后下发 result，未达标时按价值定胜负', () => {
    const a = mockConn()
    const b = mockConn()
    joinRace(a, '甲')
    joinRace(b, '乙')

    // a 装下第一件，b 空装；a 价值更高应获胜
    const firstId = a.sent[0].payload.snapshot.items[0].id
    submitRace(a, { [firstId]: 1 })
    submitRace(b, {})

    const ra = lastOf(a, 'race.result')
    const rb = lastOf(b, 'race.result')
    expect(ra).toBeTruthy()
    expect(rb).toBeTruthy()
    expect(ra.payload.outcome).toBe('win')
    expect(rb.payload.outcome).toBe('lose')
    expect(ra.payload.you.value).toBeGreaterThanOrEqual(0)
  })

  it('中途离开通知对手', () => {
    const a = mockConn()
    const b = mockConn()
    joinRace(a, '甲')
    joinRace(b, '乙')
    leaveRace(a)
    expect(lastOf(b, 'race.opponent-left')).toBeTruthy()
  })
})
