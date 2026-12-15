import { describe, expect, it } from 'vitest'
import type { ChoiceQuestion, Question } from '../content/types.ts'
import type { AnswerRecord } from '../engine/session.ts'
import { buildWeakPractice, lessonStats, strongAreas, typeStats, weakAreas } from './weakness.ts'

const rec = (q: string, ok: boolean, i: number, retry = false): AnswerRecord => ({ q, ok, retry, at: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString() })
const lessons: Record<string, { id: string; title: string }> = {
  b: { id: 's1-be', title: 'be동사' },
  v: { id: 's1-verb', title: '일반동사' },
}
const lessonOf = (q: string) => lessons[q[0]]
const typeOf = (q: string): Question['type'] | undefined => (q.endsWith('L') ? 'listen' : q.startsWith('word:') ? undefined : 'choice')

describe('약점 찾기', () => {
  it('레슨별 정답률: 다시 도전·단어 퀴즈는 빼고 센다', () => {
    const h = [
      ...Array.from({ length: 10 }, (_, i) => rec('b' + i, i < 4, i)), // be동사 4/10
      ...Array.from({ length: 6 }, (_, i) => rec('v' + i, true, 20 + i)), // 일반동사 6/6
      rec('b1', true, 40, true),
      rec('word:cat', false, 41),
    ]
    const stats = lessonStats(h, lessonOf)
    expect(stats.find((s) => s.id === 's1-be')).toMatchObject({ total: 10, correct: 4, rate: 0.4 })
    expect(weakAreas(stats).map((s) => s.title)).toEqual(['be동사'])
    expect(strongAreas(stats).map((s) => s.title)).toEqual(['일반동사'])
  })

  it('최근 20개만 보기 때문에 연습해서 나아지면 약점에서 빠진다', () => {
    const h = [
      ...Array.from({ length: 20 }, (_, i) => rec('b' + i, false, i)),
      ...Array.from({ length: 20 }, (_, i) => rec('b' + i, true, 100 + i)),
    ]
    expect(weakAreas(lessonStats(h, lessonOf))).toEqual([])
  })

  it('4개 이하로 푼 레슨은 아직 판단하지 않는다', () => {
    const h = Array.from({ length: 4 }, (_, i) => rec('b' + i, false, i))
    expect(weakAreas(lessonStats(h, lessonOf))).toEqual([])
  })

  it('유형별 정답률 (고르기 → 듣기 순서)', () => {
    const h = [rec('b1L', false, 1), rec('b2L', true, 2), rec('b3', true, 3)]
    expect(typeStats(h, typeOf).map((s) => [s.id, s.correct, s.total])).toEqual([
      ['choice', 1, 1],
      ['listen', 1, 2],
    ])
  })
})

describe('약점 연습 문제 고르기', () => {
  const q = (id: string): ChoiceQuestion => ({ id, type: 'choice', level: 1, prompt: '', hint: '', explanation: '', question: id, choices: ['a', 'b'], answer: 0 })
  const qs = ['b1', 'b2', 'b3', 'b4', 'b5'].map(q)

  it('마지막에 틀린 것 → 자주 틀린 것 → 안 푼 것 → 나머지', () => {
    const h = [
      rec('b1', true, 1),
      rec('b2', false, 2),
      rec('b2', true, 3), // 틀린 적 있지만 마지막엔 맞힘
      rec('b4', false, 4), // 마지막에 틀림
      rec('b5', true, 5),
    ]
    expect(buildWeakPractice(qs, h).map((x) => x.id)).toEqual(['b4', 'b2', 'b3', 'b1', 'b5'])
  })

  it('최대 개수만큼만', () => {
    expect(buildWeakPractice(qs, [], 3)).toHaveLength(3)
  })
})
