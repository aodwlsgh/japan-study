import { describe, expect, it } from 'vitest'
import { newStreak, recordStudyDay, settleStreak, type Streak } from './streak.ts'

const s = (over: Partial<Streak>): Streak => ({ ...newStreak(), ...over })

describe('연속 학습일', () => {
  it('처음 공부한 날: 1일', () => {
    const { streak, events } = recordStudyDay(newStreak(), '2026-12-09')
    expect(streak).toMatchObject({ count: 1, best: 1, lastDay: '2026-12-09' })
    expect(events).toEqual([{ kind: 'extended', count: 1 }])
  })
  it('같은 날 두 번 공부해도 1일', () => {
    const once = recordStudyDay(newStreak(), '2026-12-09').streak
    const twice = recordStudyDay(once, '2026-12-09')
    expect(twice.streak.count).toBe(1)
    expect(twice.events).toEqual([])
  })
  it('다음 날 공부하면 +1', () => {
    const r = recordStudyDay(s({ count: 3, best: 3, lastDay: '2026-12-09' }), '2026-12-10')
    expect(r.streak.count).toBe(4)
  })
  it('7일째에 보호권 +1 (최대 2개)', () => {
    const r = recordStudyDay(s({ count: 6, lastDay: '2026-12-09', freezes: 1 }), '2026-12-10')
    expect(r.streak.freezes).toBe(2)
    expect(r.events).toContainEqual({ kind: 'freeze-earned' })
    const full = recordStudyDay(s({ count: 13, lastDay: '2026-12-09', freezes: 2 }), '2026-12-10')
    expect(full.streak.freezes).toBe(2)
  })
  it('어제 공부했으면 아무 일 없음', () => {
    const r = settleStreak(s({ count: 5, lastDay: '2026-12-09' }), '2026-12-10')
    expect(r.streak.count).toBe(5)
    expect(r.events).toEqual([])
  })
  it('하루 빼먹으면 보호권 1개 사용, 오늘 공부하면 이어짐', () => {
    const r = settleStreak(s({ count: 5, lastDay: '2026-12-08', freezes: 1 }), '2026-12-10')
    expect(r.streak).toMatchObject({ count: 5, freezes: 0, lastDay: '2026-12-09' })
    expect(r.events).toEqual([{ kind: 'freeze-used', used: 1 }])
    expect(recordStudyDay(r.streak, '2026-12-10').streak.count).toBe(6)
  })
  it('이틀 빼먹었는데 보호권이 1개뿐이면 기록이 끊김', () => {
    const r = settleStreak(s({ count: 5, best: 5, lastDay: '2026-12-07', freezes: 1 }), '2026-12-10')
    expect(r.streak).toMatchObject({ count: 0, best: 5, freezes: 1 })
    expect(r.events).toEqual([{ kind: 'broken', previous: 5 }])
    expect(recordStudyDay(r.streak, '2026-12-10').streak.count).toBe(1)
  })
  it('이틀 빼먹고 보호권 2개면 둘 다 써서 지킴', () => {
    const r = settleStreak(s({ count: 9, lastDay: '2026-12-07', freezes: 2 }), '2026-12-10')
    expect(r.streak).toMatchObject({ count: 9, freezes: 0 })
  })
  it('기록이 0이면 보호권을 쓰지 않음', () => {
    const r = settleStreak(s({ count: 0, lastDay: null, freezes: 1 }), '2026-12-10')
    expect(r.streak.freezes).toBe(1)
  })
})
