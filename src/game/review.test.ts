import { describe, expect, it } from 'vitest'
import type { AnswerRecord } from '../engine/session.ts'
import { boxCounts, dueCards, MASTERED_BOX, reviewCards, scheduleText, weakCards } from './review.ts'

/** 'YYYY-MM-DD' 낮 12시에 푼 기록 */
const rec = (day: string, ok: boolean, q = 'a', retry = false): AnswerRecord => ({
  q,
  ok,
  at: new Date(`${day}T12:00:00`).toISOString(),
  retry,
})

describe('라이트너 상자 규칙', () => {
  it('처음에 틀리면 0번 칸, 다음 날 복습', () => {
    const c = reviewCards([rec('2026-12-10', false)]).get('a')!
    expect(c).toMatchObject({ box: 0, due: '2026-12-11' })
  })
  it('처음에 맞히면 1번 칸, 3일 뒤 복습', () => {
    const c = reviewCards([rec('2026-12-10', true)]).get('a')!
    expect(c).toMatchObject({ box: 1, due: '2026-12-13' })
  })
  it('틀림 → 1일 → 3일 → 7일 → 14일 → 30일 → 졸업', () => {
    const history = [
      rec('2026-12-01', false), // 0번 칸, 12-02
      rec('2026-12-02', true), // 1번 칸, 12-05
      rec('2026-12-05', true), // 2번 칸, 12-12
      rec('2026-12-12', true), // 3번 칸, 12-26
      rec('2026-12-26', true), // 4번 칸, 2027-01-25
    ]
    expect(reviewCards(history).get('a')).toMatchObject({ box: 4, due: '2027-01-25' })
    const done = reviewCards([...history, rec('2027-01-25', true)]).get('a')!
    expect(done).toMatchObject({ box: MASTERED_BOX, due: null })
  })
  it('복습 날이 되기 전에 맞힌 것은 칸이 안 올라감', () => {
    const c = reviewCards([rec('2026-12-10', true), rec('2026-12-11', true)]).get('a')!
    expect(c).toMatchObject({ box: 1, due: '2026-12-13' })
  })
  it('늦게 복습해도(날짜 지남) 맞히면 칸이 올라감', () => {
    const c = reviewCards([rec('2026-12-10', true), rec('2026-12-20', true)]).get('a')!
    expect(c).toMatchObject({ box: 2, due: '2026-12-27' })
  })
  it('높은 칸에서 틀리면 0번 칸으로', () => {
    const c = reviewCards([rec('2026-12-01', true), rec('2026-12-04', true), rec('2026-12-11', false)]).get('a')!
    expect(c).toMatchObject({ box: 0, due: '2026-12-12' })
  })
  it('졸업한 문제도 틀리면 다시 0번 칸', () => {
    const c = reviewCards([rec('2026-12-01', true), rec('2026-12-04', true), rec('2026-12-11', true), rec('2026-12-25', true), rec('2027-01-24', true), rec('2027-02-01', false)]).get('a')!
    expect(c).toMatchObject({ box: 0, due: '2027-02-02' })
  })
  it('같은 판에서 "다시 도전"으로 푼 것(retry)은 일정에 넣지 않음', () => {
    const c = reviewCards([rec('2026-12-10', false), rec('2026-12-10', true, 'a', true)]).get('a')!
    expect(c).toMatchObject({ box: 0, due: '2026-12-11' })
  })
  it('기록 순서가 섞여 있어도 시간 순서대로 계산', () => {
    const c = reviewCards([rec('2026-12-02', true), rec('2026-12-01', false)]).get('a')!
    expect(c).toMatchObject({ box: 1, due: '2026-12-05' })
  })
})

describe('오늘 복습할 문제 고르기', () => {
  const cards = reviewCards([
    rec('2026-12-01', false, 'old'), // 12-02부터 복습
    rec('2026-12-09', false, 'new'), // 12-10부터 복습
    rec('2026-12-09', true, 'later'), // 12-12부터 복습
  ])
  it('날짜가 된 것만, 오래 기다린 것부터', () => {
    expect(dueCards(cards, '2026-12-10').map((c) => c.q)).toEqual(['old', 'new'])
  })
  it('약한 카드: 낮은 칸부터', () => {
    expect(weakCards(cards).map((c) => c.q).slice(-1)).toEqual(['later'])
  })
  it('칸별 개수', () => {
    expect(boxCounts(cards)).toEqual([2, 1, 0, 0, 0, 0])
  })
})

describe('복습 안내 문구', () => {
  const cards = reviewCards([rec('2026-12-10', false, 'a'), rec('2026-12-10', true, 'b')])
  it('내일 / n일 뒤 / 오늘', () => {
    expect(scheduleText(cards.get('a'), '2026-12-10')).toBe('내일 복습')
    expect(scheduleText(cards.get('b'), '2026-12-10')).toBe('3일 뒤 복습')
    expect(scheduleText(cards.get('a'), '2026-12-11')).toBe('오늘 복습')
  })
})
