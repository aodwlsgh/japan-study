// 미니 모의고사: 회차 고르기, 채점, 예상 점수대.
// 예상 점수대는 쉬운 20문제로 잰 "대략적인 눈금"이다. 진짜 토익 점수 계산법은 공개되어 있지 않다.
import { LISTENING_PARTS, type MockPart, type MockTest } from '../content/mock.ts'
import type { MockResult, SaveData } from '../storage/save.ts'

/** 목표 점수 */
export const MOCK_GOAL = 600
/** 남겨 둘 결과 수 */
export const MOCK_KEEP = 30

export type MockBand = { label: string; low: number; note: string }

/** 20문제 기준 맞힌 수 → 점수대 (문제 수가 다르면 20문제로 환산) */
const BANDS: { min: number; band: MockBand }[] = [
  { min: 19, band: { label: '600~700점대', low: 600, note: '목표 점수대예요! 진짜 시험 연습을 시작해도 좋아요.' } },
  { min: 16, band: { label: '500~600점대', low: 500, note: '목표가 바로 앞이에요. 틀린 파트를 복습해요.' } },
  { min: 13, band: { label: '400~500점대', low: 400, note: '토익의 기본기가 생겼어요.' } },
  { min: 9, band: { label: '300~400점대', low: 300, note: '뼈대가 서고 있어요. 레슨을 계속해요.' } },
  { min: 0, band: { label: '300점 아래', low: 0, note: '지금은 기초를 다지는 때예요. 괜찮아요!' } },
]

export function bandFor(correct: number, total: number): MockBand {
  const scaled = total > 0 ? Math.round((correct / total) * 20) : 0
  return BANDS.find((b) => scaled >= b.min)!.band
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

/** 채점: 문제 id → 처음 시도에 맞혔는지 */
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

export function addMockResult(save: SaveData, result: MockResult): SaveData {
  return { ...save, mock: { results: [...mockResults(save), result].slice(-MOCK_KEEP) } }
}
