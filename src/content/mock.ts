// 미니 모의고사 (content/mock-tests.json): 토익 모양 20문제. 회차마다 듣기 10 + 읽기 10.
import type { Lesson, Question } from './types.ts'

/** p1 사진 묘사(듣고 그림 고르기) / p2 질문-응답 / p5 문법·어휘 빈칸 / p7 독해 */
export type MockPart = 'p1' | 'p2' | 'p5' | 'p7'
export type MockQuestion = Question & { part: MockPart }
export type MockTest = { id: string; title: string; questions: MockQuestion[] }
export type MockTests = { tests: MockTest[] }

export const LISTENING_PARTS: MockPart[] = ['p1', 'p2']

export const PART_NAMES: Record<MockPart, string> = {
  p1: 'Part 1 사진 묘사',
  p2: 'Part 2 질문-응답',
  p5: 'Part 5 문법·어휘',
  p7: 'Part 7 독해',
}

/** 문제 id → 파트 */
export function mockParts(tests: MockTest[]): Record<string, MockPart> {
  return Object.fromEntries(tests.flatMap((t) => t.questions.map((q) => [q.id, q.part] as const)))
}

/** 검사기에 넣으려고 레슨 모양으로 바꾸기 */
export function mockAsLessons(tests: MockTest[]): Lesson[] {
  return tests.map((t) => ({ id: t.id, title: t.title, intro: '미니 모의고사', questions: t.questions }) as unknown as Lesson)
}

/** 모의고사 모양 검사: 회차마다 20문제, 파트 구성, 문제 id 겹침 */
export function checkMockTests(tests: MockTest[]): string[] {
  const problems: string[] = []
  const ids = new Set<string>()
  for (const t of tests) {
    if (t.questions.length !== 20) problems.push(`${t.id}: 문제가 ${t.questions.length}개예요 (20개여야 해요)`)
    const count = (parts: MockPart[]) => t.questions.filter((q) => parts.includes(q.part)).length
    if (count(LISTENING_PARTS) !== 10) problems.push(`${t.id}: 듣기 문제가 10개가 아니에요`)
    for (const q of t.questions) {
      if (ids.has(q.id)) problems.push(`${t.id}: 문제 id "${q.id}" 가 두 번 나와요`)
      ids.add(q.id)
      if (!(q.part in PART_NAMES)) problems.push(`${q.id}: 파트 "${q.part}" 를 알 수 없어요`)
      if ((q.part === 'p1' || q.part === 'p2') && q.type !== 'listen') problems.push(`${q.id}: 듣기 파트인데 듣기 문제가 아니에요`)
      if (q.part === 'p2' && !(q.type === 'listen' && q.respond)) problems.push(`${q.id}: Part 2는 질문-응답(respond) 문제여야 해요`)
    }
  }
  return problems
}
