import { describe, expect, it } from 'vitest'
import type { MockPart, MockTest } from '../content/mock.ts'
import { createEmptySave } from '../storage/save.ts'
import { mergeSaves } from '../sync/merge.ts'
import { addMockResult, bandFor, nextMockTest, scoreMock } from './mock.ts'
import { applyAnswer, applyCompletion, usesHearts } from './progress.ts'

const now = new Date('2026-12-14T10:00:00')
const parts: Record<string, MockPart> = {}
for (let i = 1; i <= 20; i++) parts[`mock1-${String(i).padStart(2, '0')}`] = i <= 4 ? 'p1' : i <= 10 ? 'p2' : i <= 16 ? 'p5' : 'p7'
const tests = ['mock1', 'mock2', 'mock3'].map((id) => ({ id, title: id, questions: [] }) as MockTest)

describe('미니 모의고사', () => {
  it('맞힌 수로 점수대를 정한다 (20문제 기준)', () => {
    expect(bandFor(20, 20).label).toBe('600~700점대')
    expect(bandFor(19, 20).low).toBe(600)
    expect(bandFor(18, 20).low).toBe(500)
    expect(bandFor(13, 20).low).toBe(400)
    expect(bandFor(9, 20).low).toBe(300)
    expect(bandFor(8, 20).low).toBe(0)
    expect(bandFor(0, 0).low).toBe(0)
  })

  it('듣기·읽기를 나눠 채점한다', () => {
    const results = Object.fromEntries(Object.keys(parts).map((q, i) => [q, i % 2 === 0]))
    const r = scoreMock('mock1', parts, results, now)
    expect(r).toMatchObject({ correct: 10, total: 20, listening: { correct: 5, total: 10 }, reading: { correct: 5, total: 10 } })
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
    expect(done.mock?.band.low).toBe(400)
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
