import { describe, expect, it } from 'vitest'
import { loadContentFromDisk, loadDictionary } from './load-from-disk.ts'
import { validateCoach, validateCurriculum, validateLessons } from './validate.ts'
import type { Lesson } from './types.ts'

const root = process.cwd()
const dictionary = loadDictionary(root)
// 검사기 자체를 시험할 때 쓰는 작은 영어 단어 목록 (영어 사전 패키지는 뺐다. 일본어 검사 규칙은 Phase 2에서)
const testWords = new Set(['i', 'am', 'is', 'a', 'student', 'hungry', 'like', 'cats', 'dogs', 'fan', 'pan', 'where', 'the',
  'bank', 'big', 'it', 'on', 'main', 'street', 'yes', 'at', 'three', 'five', 'meeting'])

describe('콘텐츠 자동 검사 (content/ 폴더 전체)', () => {
  it('레슨 JSON에 문제가 없음', () => {
    const { lessons } = loadContentFromDisk(root)
    expect(validateLessons(lessons, dictionary)).toEqual([])
  })
  it('학습 지도에 문제가 없음', () => {
    const { lessons, curriculum } = loadContentFromDisk(root)
    expect(validateCurriculum(curriculum, lessons)).toEqual([])
  })
  it('지도에 없는 레슨 / 없는 레슨 파일을 잡아냄', () => {
    const { lessons } = loadContentFromDisk(root)
    const bad = { stages: [{ id: 's', title: 't', units: [{ id: 'u', title: 't', lessons: ['nope'] }] }] }
    const messages = validateCurriculum(bad, lessons).map((p) => p.message).join()
    expect(messages).toContain('"nope" 파일이 없음')
    expect(messages).toContain('지도(curriculum.json)에 없음')
  })
  it('코치 대사 JSON에 문제가 없음', () => {
    expect(validateCoach(loadContentFromDisk(root).coach)).toEqual([])
  })
})

describe('검사기가 실수를 진짜로 잡아내는지', () => {
  const ok = { id: 'x', type: 'blank', level: 1, prompt: 'p', hint: 'h', explanation: 'e',
    sentence: 'I ___ a student.', translation: '나는 학생이에요.', choices: ['am', 'is'], answer: 0 }
  const run = (q: object) =>
    validateLessons([{ id: 'l', title: 't', intro: 'i', questions: [q] } as Lesson], testWords).map((p) => p.message)

  it('정상 문제는 통과', () => expect(run(ok)).toEqual([]))
  it('보기 중복', () => expect(run({ ...ok, choices: ['am', 'Am'] }).join()).toContain('두 번 나옴'))
  it('정답 없음', () => expect(run({ ...ok, answer: 5 }).join()).toContain('정답 없음'))
  it('빈칸 개수 오류', () => expect(run({ ...ok, sentence: 'I ___ a ___.' }).join()).toContain('빈칸(___)이 2개'))
  it('오타', () => expect(run({ ...ok, sentence: 'I ___ a studnet.' }).join()).toContain('studnet'))
  it('보기 오타', () => expect(run({ ...ok, choices: ['am', 'iss'] }).join()).toContain('iss'))
  it('문장 부호 빠짐', () => expect(run({ ...ok, sentence: 'I ___ a student' }).join()).toContain('문장 끝'))
  it('id 중복', () => {
    const problems = validateLessons(
      [{ id: 'l', title: 't', intro: 'i', questions: [ok, ok] } as unknown as Lesson],
      testWords,
    )
    expect(problems.map((p) => p.message).join()).toContain('겹침')
  })
  it('순서 문제에 문장 부호가 단어에 붙음', () => {
    const order = { id: 'o', type: 'order', level: 1, prompt: 'p', hint: 'h', explanation: 'e',
      translation: 't', words: ['I', 'am', 'hungry.'], ending: '.' }
    expect(run(order).join()).toContain('문장 부호')
  })

  describe('설명 카드', () => {
    const card = {
      title: '명사', picture: '🏷️', body: ['이름이에요'],
      examples: [{ en: 'I like cats.', ko: '나는 고양이를 좋아해요.', marks: [{ word: 'cats', tag: 'noun' }] }],
    }
    const runCard = (c: object) =>
      validateLessons([{ id: 'l', title: 't', intro: 'i', cards: [c], questions: [ok] } as unknown as Lesson], testWords)
        .map((p) => p.message)
    it('정상 카드는 통과', () => expect(runCard(card)).toEqual([]))
    it('색칠할 단어가 예문에 없음', () =>
      expect(runCard({ ...card, examples: [{ ...card.examples[0], marks: [{ word: 'dogs', tag: 'noun' }] }] }).join()).toContain('"dogs"'))
    it('예문 오타', () =>
      expect(runCard({ ...card, examples: [{ en: 'I lkie cats.', ko: 'k' }] }).join()).toContain('lkie'))
    it('설명 없음', () => expect(runCard({ ...card, body: [] }).join()).toContain('body'))
    it('표 칸 수 오류', () =>
      expect(runCard({ ...card, table: { head: ['a', 'b'], rows: [['I']] } }).join()).toContain('칸이 2개'))
  })

  describe('듣고 고르기', () => {
    const listen = { id: 'li', type: 'listen', level: 1, prompt: 'p', hint: 'h', explanation: 'e',
      audio: 'fan', translation: '선풍기', choices: ['pan', 'fan'], answer: 1 }
    it('정상 문제는 통과', () => expect(run(listen)).toEqual([]))
    it('들려주는 말과 정답 보기가 다름', () => expect(run({ ...listen, answer: 0 }).join()).toContain('audio'))
    it('뜻 보기(한국어)는 audio 비교 안 함', () => expect(run({ ...listen, choices: ['냄비', '선풍기'] })).toEqual([]))
    it('audio 오타', () => expect(run({ ...listen, audio: 'fna', choices: ['냄비', '선풍기'] }).join()).toContain('fna'))
  })
  describe('질문-응답 듣기 (respond)', () => {
    const respond = { id: 're', type: 'listen', respond: true, level: 3, prompt: 'p', hint: 'h', explanation: 'e',
      audio: 'Where is the bank?', translation: '은행은 어디에 있나요?', choices: ['It is on Main Street.', 'Yes, I am.'], answer: 0 }
    it('정상 문제는 통과 (들려주는 말과 정답이 달라도 됨)', () => expect(run(respond)).toEqual([]))
    it('질문이 ? 로 끝나지 않음', () => expect(run({ ...respond, audio: 'The bank is big.' }).join()).toContain('? 로 끝나지'))
    it('대답 끝 부호 빠짐', () => expect(run({ ...respond, choices: ['It is on Main Street', 'Yes, I am.'] }).join()).toContain('끝에'))
    it('한국어 보기는 안 됨', () => expect(run({ ...respond, choices: ['은행', '공원'] }).join()).toContain('영어 대답'))
  })
  describe('독해 지문 (passage)', () => {
    const reading = { id: 'rd', type: 'choice', level: 3, prompt: 'p', hint: 'h', explanation: 'e',
      question: '회의는 언제인가요?', choices: ['At three.', 'At five.'], answer: 0,
      passage: { title: '이메일', picture: '📧', lines: [{ en: 'The meeting is at three.', ko: '회의는 3시예요.' }] } }
    it('정상 문제는 통과', () => expect(run(reading)).toEqual([]))
    it('지문 오타', () =>
      expect(run({ ...reading, passage: { ...reading.passage, lines: [{ en: 'The meetng is at three.', ko: '회의' }] } }).join()).toContain('meetng'))
    it('지문 문장 부호 빠짐', () =>
      expect(run({ ...reading, passage: { ...reading.passage, lines: [{ en: 'The meeting is at three', ko: '회의' }] } }).join()).toContain('문장 끝'))
  })
})


describe('단어 코스', () => {
  it('코스 검사에 걸리는 곳이 없다', async () => {
    const { checkCourse, mergeCourseIntoDict } = await import('./course.ts')
    const { course, words } = loadContentFromDisk(root)
    const merged = mergeCourseIntoDict(words, course)
    expect(checkCourse(course, merged, loadDictionary(root))).toEqual([])
    // 일본어 단어 코스는 아직 비어 있다 (단어 코스 단계에서 채운다)
  })
})

describe('미니 모의고사', () => {
  it('회차마다 20문제(듣기 10 + 읽기 10), 문제 검사 통과', async () => {
    const { checkMockTests, mockAsLessons } = await import('./mock.ts')
    const { mock } = loadContentFromDisk(root)
    // 일본어 모의고사는 아직 없다 (모의고사 단계에서 JLPT 모양으로 새로 만든다)
    expect(checkMockTests(mock.tests)).toEqual([])
    expect(validateLessons(mockAsLessons(mock.tests), dictionary)).toEqual([])
  })
})

describe('진짜 학습 지도로 만든 수준 진단 테스트', () => {
  it('유닛마다 두 문제, 맛보기는 빼고, 같은 문제 없음', async () => {
    const { buildPlacementTest } = await import('../game/placement.ts')
    const { lessons, curriculum } = loadContentFromDisk(root)
    const units = curriculum.stages.slice(0, 4).flatMap((s) =>
      s.units
        .filter((u) => u.id !== 's1-u0')
        .map((u) => ({ id: u.id, title: u.title, stage: s.id, lessons: u.lessons.map((id) => lessons.find((l) => l.id === id)!) })),
    )
    const test = buildPlacementTest(units)
    expect(test.length).toBe(units.length * 2)
    expect(new Set(test.map((q) => q.id)).size).toBe(test.length)
  })
})

describe('단계 완료 선물', () => {
  it('맛보기 레슨은 단계 선물 계산에 넣지 않는다 (맛보기만 끝내고 선물을 받으면 안 됨)', async () => {
    const { stageLessons, WARMUP_UNIT } = await import('./unlock.ts')
    const { curriculum } = loadContentFromDisk(root)
    const warmup = curriculum.stages[0].units.find((u) => u.id === WARMUP_UNIT)?.lessons ?? []
    expect(warmup.length).toBeGreaterThan(0)
    for (const st of stageLessons(curriculum)) for (const id of warmup) expect(st.lessons).not.toContain(id)
  })
})
