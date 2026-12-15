// 수준 진단 테스트: 1~4단계 유닛마다 두 문제씩 풀어서, 이미 아는 유닛은 건너뛸 수 있게 열어 준다.
// - 유닛의 문제를 모두 맞혀야 그 유닛을 "건너뛰기 가능"으로 연다 (찍어서 통과하기 어렵게)
// - 한 단계에서 통과 못 한 유닛이 2개 이상이면, 그 뒤 단계는 건너뛰지 않는다 (찍어서 맞힌 것일 수 있어서)
// - 건너뛴 레슨은 열리기만 할 뿐 "완료(⭐)"는 아니다. 단계 완료 선물은 레슨을 직접 끝내야 받는다
// - 진단 테스트 기록은 오답노트·복습·약점 리포트에 넣지 않는다 (설명을 보기 전에 푼 문제라서)
import type { Lesson, Question } from '../content/types.ts'

export type PlacementUnit = { id: string; title: string; lessons: Lesson[]; stage?: string }

/** 이 개수 이상 통과 못 한 단계가 나오면 그 뒤 단계는 건너뛰지 않는다 */
export const PLACEMENT_STOP_FAILS = 2

/** 레슨 하나에서 진단 문제 하나 고르기: 가장 어려운 단계 중 듣기가 아닌 첫 문제 (없으면 첫 문제) */
export function placementQuestionOf(lesson: Lesson): Question | undefined {
  const top = Math.max(...lesson.questions.map((q) => q.level))
  const hardest = lesson.questions.filter((q) => q.level === top)
  return hardest.find((q) => q.type !== 'listen') ?? hardest[0]
}

/** 유닛에서 진단할 문제: 첫 레슨과 마지막 레슨에서 한 문제씩 (이야기 레슨은 빼고) */
function unitQuestions(u: PlacementUnit): Question[] {
  const plain = u.lessons.filter((l) => !l.story)
  const picked = plain.length <= 2 ? plain : [plain[0], plain[plain.length - 1]]
  return picked.map(placementQuestionOf).filter((q): q is Question => q !== undefined)
}

/** 진단 테스트 문제: 유닛 순서대로, 유닛마다 두 문제 (이야기 레슨 제외) */
export function buildPlacementTest(units: PlacementUnit[]): Question[] {
  return units.flatMap(unitQuestions)
}

export type PlacementOutcome = {
  /** blocked: 앞 단계에서 통과 못 한 유닛이 많아서 이 유닛은 건너뛰지 않음 */
  units: { id: string; title: string; passed: boolean; blocked?: boolean }[]
  /** 건너뛸 수 있게 열어 줄 레슨 id */
  lessons: string[]
}

/** results: 문제 id → 맞혔는지. warmup: 유닛을 하나라도 통과하면 함께 여는 레슨 (맛보기) */
export function placementOutcome(units: PlacementUnit[], results: Record<string, boolean>, warmup: string[] = []): PlacementOutcome {
  const out: PlacementOutcome = { units: [], lessons: [] }
  let stopped = false
  let stage: string | undefined
  let fails = 0
  for (const u of units) {
    if (u.stage !== stage) {
      if (fails >= PLACEMENT_STOP_FAILS) stopped = true
      stage = u.stage
      fails = 0
    }
    const qs = unitQuestions(u)
    const passed = !stopped && qs.length > 0 && qs.every((q) => results[q.id] === true)
    if (!passed) fails += 1
    out.units.push(stopped ? { id: u.id, title: u.title, passed, blocked: true } : { id: u.id, title: u.title, passed })
    if (passed) out.lessons.push(...u.lessons.map((l) => l.id))
  }
  if (out.lessons.length > 0) out.lessons.unshift(...warmup)
  return out
}
