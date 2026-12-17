// 미니 모의고사 (content/mock-tests.json): JLPT N5 모양 20문제.
// 회차마다 언어지식·독해 14문제(문자·어휘, 문법, 독해) + 청해(듣기) 6문제.
// 진짜 N5 점수 비율(언어지식·독해 120점 : 청해 60점 = 2 : 1)과 비슷하게 맞췄다.
import type { Lesson, Question } from './types.ts'

/** vocab 문자·어휘 / grammar 문법 / reading 독해 / listening 청해(듣기) */
export type MockPart = 'vocab' | 'grammar' | 'reading' | 'listening'
export type MockQuestion = Question & { part: MockPart }
export type MockTest = { id: string; title: string; questions: MockQuestion[] }
export type MockTests = { tests: MockTest[] }

export const LISTENING_PARTS: MockPart[] = ['listening']
export const MOCK_PARTS: MockPart[] = ['vocab', 'grammar', 'reading', 'listening']

export const PART_NAMES: Record<MockPart, string> = {
  vocab: '문자·어휘',
  grammar: '문법',
  reading: '독해',
  listening: '청해 (듣기)',
}

/** 회차 하나의 문제 수와 청해 문제 수 */
export const MOCK_SIZE = 20
export const MOCK_LISTENING = 6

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
    if (t.questions.length !== MOCK_SIZE) problems.push(`${t.id}: 문제가 ${t.questions.length}개예요 (${MOCK_SIZE}개여야 해요)`)
    const count = (part: MockPart) => t.questions.filter((q) => q.part === part).length
    if (count('listening') !== MOCK_LISTENING) problems.push(`${t.id}: 청해 문제가 ${MOCK_LISTENING}개가 아니에요`)
    for (const part of MOCK_PARTS) if (count(part) < 2) problems.push(`${t.id}: ${PART_NAMES[part]} 문제가 2개보다 적어요`)
    if (!t.questions.some((q) => q.type === 'listen' && q.respond)) problems.push(`${t.id}: 청해에 질문-응답(respond) 문제가 하나도 없어요`)
    for (const q of t.questions) {
      if (!q.id.startsWith(`${t.id}-`)) problems.push(`${q.id}: 문제 id는 "${t.id}-" 로 시작해야 해요 (채점에 씀)`)
      if (ids.has(q.id)) problems.push(`${t.id}: 문제 id "${q.id}" 가 두 번 나와요`)
      ids.add(q.id)
      if (!MOCK_PARTS.includes(q.part)) problems.push(`${q.id}: 파트 "${q.part}" 를 알 수 없어요`)
      if (q.part === 'listening' && q.type !== 'listen') problems.push(`${q.id}: 청해 파트인데 듣기 문제가 아니에요`)
      if (q.part !== 'listening' && q.type === 'listen') problems.push(`${q.id}: 듣기 문제는 청해 파트여야 해요`)
      if (q.part === 'reading' && !(q.type === 'choice' && q.passage)) problems.push(`${q.id}: 독해는 짧은 글(passage)이 있는 고르기 문제여야 해요`)
    }
  }
  return problems
}
