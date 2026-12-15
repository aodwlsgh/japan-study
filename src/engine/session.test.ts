import { describe, expect, it } from 'vitest'
import type { ChoiceQuestion } from '../content/types.ts'
import { currentQuestion, goNext, progress, resumeSession, startSession, submitAnswer, toBookmark } from './session.ts'

const q = (id: string): ChoiceQuestion => ({
  id, type: 'choice', level: 1, prompt: 'p', hint: 'h', explanation: 'e', question: id, choices: ['O', 'X'], answer: 0,
})
const right = { kind: 'choice' as const, index: 0 }
const wrong = { kind: 'choice' as const, index: 1 }
const now = new Date('2026-12-09T10:00:00Z')

describe('레슨 진행', () => {
  it('모두 맞히면 문제 수만큼 풀고 끝남', () => {
    let s = startSession([q('a'), q('b')])
    expect(progress(s)).toBe(0)
    s = goNext(submitAnswer(s, right, now))
    expect(progress(s)).toBe(0.5)
    s = goNext(submitAnswer(s, right, now))
    expect(s.finished).toBe(true)
    expect(s.firstTryCorrect).toBe(2)
    expect(s.records.map((r) => r.ok)).toEqual([true, true])
  })

  it('틀린 문제는 맨 끝에 한 번 더 나옴', () => {
    let s = startSession([q('a'), q('b')])
    s = goNext(submitAnswer(s, wrong, now))
    expect(currentQuestion(s)?.id).toBe('b')
    s = goNext(submitAnswer(s, right, now))
    expect(currentQuestion(s)?.id).toBe('a')
    s = goNext(submitAnswer(s, right, now))
    expect(s.finished).toBe(true)
    expect(s.firstTryCorrect).toBe(1)
    expect(s.records).toEqual([
      { q: 'a', ok: false, at: now.toISOString(), retry: false },
      { q: 'b', ok: true, at: now.toISOString(), retry: false },
      { q: 'a', ok: true, at: now.toISOString(), retry: true },
    ])
  })

  it('다시 나온 문제를 또 틀려도 무한 반복하지 않음', () => {
    let s = startSession([q('a')])
    s = goNext(submitAnswer(s, wrong, now))
    s = goNext(submitAnswer(s, wrong, now))
    expect(s.finished).toBe(true)
    expect(s.firstTryCorrect).toBe(0)
  })

  it('진행률: 틀리면 다시 나올 문제만큼 분모가 늘어남', () => {
    let s = startSession([q('a'), q('b')])
    s = submitAnswer(s, wrong, now)
    expect(progress(s)).toBeCloseTo(1 / 3)
    s = goNext(s)
    expect(progress(s)).toBeCloseTo(1 / 3)
  })

  it('확인을 두 번 눌러도 한 번만 기록됨', () => {
    let s = startSession([q('a')])
    s = submitAnswer(s, right, now)
    s = submitAnswer(s, wrong, now)
    expect(s.records).toHaveLength(1)
    expect(s.lastCorrect).toBe(true)
  })
})

describe('책갈피 (이어 풀기)', () => {
  const qs = [q('a'), q('b'), q('c'), q('d')]
  const find = (id: string) => qs.find((x) => x.id === id)

  it('3문제 풀고 멈추면 4번째 문제부터 이어서', () => {
    let s = startSession(qs)
    for (let i = 0; i < 3; i++) s = goNext(submitAnswer(s, right, now))
    const resumed = resumeSession(toBookmark(s), find)!
    expect(currentQuestion(resumed)?.id).toBe('d')
    expect(resumed.firstTryCorrect).toBe(3)
    expect(progress(resumed)).toBeCloseTo(3 / 4)
    expect(resumed.records).toEqual([]) // 이미 저장된 기록은 다시 넣지 않음
  })

  it('답 확인 직후(계속 누르기 전)에 멈춰도 그 문제는 푼 것으로', () => {
    let s = startSession(qs)
    s = submitAnswer(s, right, now) // 1번 맞힘, 아직 '계속' 안 누름
    expect(currentQuestion(resumeSession(toBookmark(s), find)!)?.id).toBe('b')
  })

  it('틀린 문제는 이어 풀 때도 맨 뒤에 다시 나옴', () => {
    let s = startSession(qs)
    s = submitAnswer(s, wrong, now)
    const resumed = resumeSession(toBookmark(s), find)!
    expect(resumed.queue.map((x) => [x.question.id, x.retry])).toEqual([['b', 0], ['c', 0], ['d', 0], ['a', 1]])
  })

  it('이어 풀어서 끝까지 하면 처음부터 맞힌 수가 합쳐짐', () => {
    let s = startSession(qs)
    s = goNext(submitAnswer(s, right, now))
    let r = resumeSession(toBookmark(s), find)!
    for (let i = 0; i < 3; i++) r = goNext(submitAnswer(r, right, now))
    expect(r.finished).toBe(true)
    expect(r.firstTryCorrect).toBe(4)
    expect(r.records).toHaveLength(3)
  })

  it('문제 파일이 바뀌어 문제를 못 찾으면 null (처음부터)', () => {
    const s = startSession(qs)
    expect(resumeSession(toBookmark(s), () => undefined)).toBeNull()
  })
})
