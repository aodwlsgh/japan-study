import { describe, expect, it } from 'vitest'
import { createEmptySave } from '../storage/save.ts'
import { daysLeftInWeek, inLeague, weekStart, weekXp, withMyXp } from './league.ts'
import { logXp } from './progress.ts'

describe('주간 친구 랭킹', () => {
  it('주의 시작은 월요일', () => {
    expect(weekStart('2026-12-14')).toBe('2026-12-14') // 월요일
    expect(weekStart('2026-12-20')).toBe('2026-12-14') // 일요일
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
    expect(weekStart('2027-01-01')).toBe('2026-12-28') // 해가 바뀌어도
    expect(daysLeftInWeek('2026-12-14')).toBe(7)
    expect(daysLeftInWeek('2026-12-20')).toBe(1)
  })

  it('이번 주에 얻은 경험치만 더함', () => {
    const s = { ...createEmptySave(new Date('2026-12-01T10:00:00')), xpLog: { '2026-12-13': 100, '2026-12-14': 30, '2026-12-16': 20 } }
    expect(weekXp(s, '2026-12-16')).toBe(50)
    expect(weekXp(s, '2026-12-13')).toBe(100)
    expect(weekXp(s, '2026-12-21')).toBe(0)
  })

  it('날짜별 경험치는 최근 14일만 남김', () => {
    let s = createEmptySave(new Date('2026-12-01T10:00:00'))
    for (let d = 1; d <= 20; d++) s = { ...s, xpLog: logXp(s, `2026-12-${String(d).padStart(2, '0')}`, 10) }
    s = { ...s, xpLog: logXp(s, '2026-12-20', 5) }
    expect(Object.keys(s.xpLog ?? {})).toHaveLength(14)
    expect(s.xpLog?.['2026-12-20']).toBe(15)
    expect(logXp(s, '2026-12-20', 0)).toBe(s.xpLog)
  })

  it('기본은 참여, 끄면 빠짐', () => {
    const s = createEmptySave(new Date())
    expect(inLeague(s)).toBe(true)
    expect(inLeague({ ...s, settings: { ...s.settings, leagueOff: true } })).toBe(false)
  })
})

describe('순위표에 내 최신 경험치 합치기', () => {
  it('창고보다 이 폰 경험치가 크면 그걸로, 다시 줄 세움', () => {
    const rows = [
      { loginId: 'aaa', xp: 100, me: false },
      { loginId: 'mine', xp: 40, me: true },
      { loginId: 'bbb', xp: 60, me: false },
    ]
    expect(withMyXp(rows, 'mine', 80).map((r) => `${r.loginId}:${r.xp}`)).toEqual(['aaa:100', 'mine:80', 'bbb:60'])
    expect(withMyXp(rows, 'mine', 10).find((r) => r.me)?.xp).toBe(40)
  })
  it('창고에 아직 내가 없으면 넣어 줌', () => {
    expect(withMyXp([{ loginId: 'aaa', xp: 5, me: false }], 'new', 0).map((r) => r.loginId)).toEqual(['aaa', 'new'])
  })
})
