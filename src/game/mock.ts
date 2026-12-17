// 미니 모의고사: 회차 고르기, 채점, 예상 N5 점수.
// 예상 점수는 20문제로 잰 "대략적인 눈금"이다. 진짜 JLPT는 문제 수와 점수 계산법(척도 점수)이 다르다.
// N5 점수 기준 (jlpt.jp 공식): 총점 0~180, 합격 80점 이상.
//   언어지식(문자·어휘·문법)·독해 0~120 (최소 38), 청해 0~60 (최소 19). 한 영역이라도 최소 기준 아래면 불합격.
import { LISTENING_PARTS, MOCK_PARTS, type MockPart, type MockTest } from '../content/mock.ts'
import type { MockResult, SaveData } from '../storage/save.ts'

export const N5 = {
  total: 180,
  pass: 80,
  language: { max: 120, min: 38 },
  listening: { max: 60, min: 19 },
} as const

/** 남겨 둘 결과 수 */
export const MOCK_KEEP = 30

export type MockEstimate = {
  /** 언어지식·독해 예상 점수 (0~120) */
  language: number
  /** 청해 예상 점수 (0~60) */
  listening: number
  /** 예상 총점 (0~180) */
  total: number
  /** 합격선(총점 80, 영역 최소 기준)을 모두 넘었는지 */
  passed: boolean
  /** 총점 합격선까지 남은 점수 (넘었으면 0) */
  gap: number
  /** 최소 기준 아래인 영역 */
  below: ('language' | 'listening')[]
  note: string
}

const scale = (s: { correct: number; total: number }, max: number) => (s.total > 0 ? Math.round((s.correct / s.total) * max) : 0)

/** 맞힌 비율을 진짜 N5 점수 크기로 늘려서 예상 점수 만들기 */
export function estimateN5(result: MockResult): MockEstimate {
  const language = scale(result.reading, N5.language.max)
  const listening = scale(result.listening, N5.listening.max)
  const total = language + listening
  const below: MockEstimate['below'] = []
  if (language < N5.language.min) below.push('language')
  if (listening < N5.listening.min) below.push('listening')
  const gap = Math.max(0, N5.pass - total)
  const passed = gap === 0 && below.length === 0
  let note: string
  if (passed && total >= 120) note = '합격선을 넉넉히 넘었어요! 진짜 N5에 도전해 볼 만해요.'
  else if (passed) note = '합격선을 넘었어요! 실수를 줄이면 더 안전해져요.'
  else if (gap === 0) note = `${below.map((b) => (b === 'language' ? '언어지식·독해' : '청해')).join('·')} 점수가 최소 기준보다 낮아요. 한 영역이라도 기준 아래면 불합격이에요.`
  else note = `합격선까지 ${gap}점 남았어요. 레슨을 계속하면 금방 올라가요.`
  return { language, listening, total, passed, gap, below, note }
}

export function mockResults(save: SaveData): MockResult[] {
  const r = save.mock?.results
  return Array.isArray(r) ? r : []
}

/** 다음에 볼 회차: 안 본 회차부터 차례로, 다 봤으면 가장 오래전에 본 회차 */
export function nextMockTest(tests: MockTest[], save: SaveData): MockTest {
  const last = new Map<string, string>()
  for (const r of mockResults(save)) if ((last.get(r.id) ?? '') < r.at) last.set(r.id, r.at)
  const fresh = tests.find((t) => !last.has(t.id))
  if (fresh) return fresh
  return [...tests].sort((a, b) => last.get(a.id)!.localeCompare(last.get(b.id)!))[0]
}

/** 채점: 문제 id → 처음 시도에 맞혔는지. reading = 언어지식·독해, listening = 청해 */
export function scoreMock(id: string, parts: Record<string, MockPart>, results: Record<string, boolean>, now: Date): MockResult {
  const listening = { correct: 0, total: 0 }
  const reading = { correct: 0, total: 0 }
  for (const [q, part] of Object.entries(parts)) {
    if (!q.startsWith(`${id}-`)) continue
    const s = LISTENING_PARTS.includes(part) ? listening : reading
    s.total++
    if (results[q]) s.correct++
  }
  return {
    id,
    at: now.toISOString(),
    correct: listening.correct + reading.correct,
    total: listening.total + reading.total,
    listening,
    reading,
  }
}

export type PartScore = { part: MockPart; correct: number; total: number }

/** 파트별 맞힌 수 (결과 화면용, 저장하지 않음) */
export function partScores(id: string, parts: Record<string, MockPart>, results: Record<string, boolean>): PartScore[] {
  return MOCK_PARTS.map((part) => {
    const qs = Object.entries(parts).filter(([q, p]) => p === part && q.startsWith(`${id}-`))
    return { part, total: qs.length, correct: qs.filter(([q]) => results[q]).length }
  }).filter((s) => s.total > 0)
}

export function addMockResult(save: SaveData, result: MockResult): SaveData {
  return { ...save, mock: { results: [...mockResults(save), result].slice(-MOCK_KEEP) } }
}
