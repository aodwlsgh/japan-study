import { describe, expect, it } from 'vitest'
import type { MockPart, MockTest } from '../content/mock.ts'
import { createEmptySave } from '../storage/save.ts'
import { mergeSaves } from '../sync/merge.ts'
import { addMockResult, estimateN5, nextMockTest, partScores, scoreMock } from './mock.ts'
import { applyAnswer, applyCompletion, usesHearts } from './progress.ts'

const now = new Date('2026-12-14T10:00:00')
const parts: Record<string, MockPart> = {}
for (let i = 1; i <= 20; i++) parts[`mock1-${String(i).padStart(2, '0')}`] = i <= 6 ? 'vocab' : i <= 11 ? 'grammar' : i <= 14 ? 'reading' : 'listening'
const tests = ['mock1', 'mock2', 'mock3'].map((id) => ({ id, title: id, questions: [] }) as MockTest)

describe('미니 모의고사', () => {
  it('맞힌 비율을 N5 점수(언어지식·독해 120 + 청해 60)로 늘린다', () => {
    const r = (lc: number, lt: number, hc: number, ht: number) => ({ id: 'm', at: '', correct: lc + hc, total: lt + ht, reading: { correct: lc, total: lt }, listening: { correct: hc, total: ht } })
    expect(estimateN5(r(14, 14, 6, 6))).toMatchObject({ language: 120, listening: 60, total: 180, passed: true, gap: 0 })
    expect(estimateN5(r(0, 14, 0, 6))).toMatchObject({ total: 0, passed: false, gap: 80, below: ['language', 'listening'] })
    // 7/14 → 60, 2/6 → 20: 총점 80 = 합격
    expect(estimateN5(r(7, 14, 2, 6))).toMatchObject({ language: 60, listening: 20, total: 80, passed: true })
    // 총점은 넘어도 청해가 최소 기준(19) 아래면 불합격
    const low = estimateN5(r(14, 14, 1, 6))
    expect(low).toMatchObject({ total: 130, gap: 0, passed: false, below: ['listening'] })
    expect(low.note).toContain('최소 기준')
    expect(estimateN5(r(5, 14, 2, 6)).note).toContain('합격선까지 17점')
    expect(estimateN5(r(0, 0, 0, 0)).total).toBe(0)
  })

  it('언어지식·독해와 청해, 파트별로 나눠 채점한다', () => {
    const results = Object.fromEntries(Object.keys(parts).map((q, i) => [q, i % 2 === 0]))
    const r = scoreMock('mock1', parts, results, now)
    expect(r).toMatchObject({ correct: 10, total: 20, listening: { correct: 3, total: 6 }, reading: { correct: 7, total: 14 } })
    expect(partScores('mock1', parts, results)).toEqual([
      { part: 'vocab', correct: 3, total: 6 },
      { part: 'grammar', correct: 3, total: 5 },
      { part: 'reading', correct: 1, total: 3 },
      { part: 'listening', correct: 3, total: 6 },
    ])
  })

  it('안 본 회차부터, 다 보면 가장 오래전에 본 회차', () => {
    let save = createEmptySave(now)
    expect(nextMockTest(tests, save).id).toBe('mock1')
    save = addMockResult(save, { id: 'mock1', at: '2026-12-01T00:00:00Z', correct: 5, total: 20, listening: { correct: 2, total: 10 }, reading: { correct: 3, total: 10 } })
    expect(nextMockTest(tests, save).id).toBe('mock2')
    save = addMockResult(save, { ...save.mock!.results[0], id: 'mock2', at: '2026-12-02T00:00:00Z' })
    save = addMockResult(save, { ...save.mock!.results[0], id: 'mock3', at: '2026-12-03T00:00:00Z' })
    expect(nextMockTest(tests, save).id).toBe('mock1')
  })

  it('푸는 동안에는 하트·기록·XP가 그대로, 끝내면 결과를 남기고 XP와 연속 학습일을 준다', () => {
    const save = { ...createEmptySave(now), hearts: 0 }
    expect(usesHearts('mock')).toBe(false)
    const a = applyAnswer(save, { q: 'mock1-01', ok: false, at: now.toISOString(), retry: false }, 'mock', now)
    expect(a.save).toBe(save)
    const results = Object.fromEntries(Object.keys(parts).map((q, i) => [q, i < 14]))
    const done = applyCompletion(save, { kind: 'mock', lessonId: 'mock1', firstTryCorrect: 14, total: 20, results }, now, { mock: { parts } })
    expect(done.mock?.result.correct).toBe(14)
    // 14문제 모두 언어지식·독해 → 120점, 청해 0점 → 총점은 넘어도 청해 기준 아래
    expect(done.mock?.estimate).toMatchObject({ language: 120, listening: 0, passed: false })
    expect(done.mock?.parts).toHaveLength(4)
    expect(done.save.mock?.results).toHaveLength(1)
    expect(done.save.history).toHaveLength(0)
    expect(done.save.xp).toBe(20 + 14 * 10)
    expect(done.save.streak.count).toBe(1)
    const again = applyCompletion(done.save, { kind: 'mock', lessonId: 'mock2', firstTryCorrect: 0, total: 20, results: {} }, now, { mock: { parts } })
    expect(again.mock?.previous?.correct).toBe(14)
  })

  it('두 기기의 결과를 모두 모은다', () => {
    const base = createEmptySave(now)
    const r = { id: 'mock1', at: '2026-12-01T00:00:00Z', correct: 5, total: 20, listening: { correct: 2, total: 10 }, reading: { correct: 3, total: 10 } }
    const local = addMockResult(base, r)
    const remote = addMockResult(addMockResult(base, r), { ...r, id: 'mock2', at: '2026-12-02T00:00:00Z' })
    expect(mergeSaves(base, local, remote).mock?.results.map((x) => x.id)).toEqual(['mock1', 'mock2'])
  })
})
