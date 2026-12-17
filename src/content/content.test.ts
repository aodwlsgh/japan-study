import { describe, expect, it } from 'vitest'
import { loadContentFromDisk, loadDictionary } from './load-from-disk.ts'
import { validateCoach, validateCurriculum, validateLessons } from './validate.ts'
import type { Lesson } from './types.ts'

const root = process.cwd()

describe('콘텐츠 자동 검사 (content/ 폴더 전체)', () => {
  it('레슨 JSON에 문제가 없음', () => {
    const { lessons } = loadContentFromDisk(root)
    expect(validateLessons(lessons)).toEqual([])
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

describe('검사기가 실수를 진짜로 잡아내는지 (일본어)', () => {
  const ok = { id: 'x', type: 'blank', level: 1, prompt: 'p', hint: 'h', explanation: 'e',
    sentence: 'わたし/は/{学生|がくせい}/___。', translation: '나는 학생이에요.', choices: ['です', 'か'], answer: 0 }
  const run = (q: object) =>
    validateLessons([{ id: 'l', title: 't', intro: 'i', questions: [q] } as Lesson]).map((p) => p.message)

  it('정상 문제는 통과', () => expect(run(ok)).toEqual([]))
  it('보기 중복 (후리가나 표기만 다르고 글자는 같음)', () =>
    expect(run({ ...ok, choices: ['{学生|がくせい}', '学生'], sentence: 'わたし/は/___/です。' }).join()).toContain('같음'))
  it('정답 없음', () => expect(run({ ...ok, answer: 5 }).join()).toContain('정답 없음'))
  it('빈칸 개수 오류', () => expect(run({ ...ok, sentence: 'わたし/は/___/___。' }).join()).toContain('빈칸(___)이 2개'))
  it('문장 끝 부호 빠짐', () => expect(run({ ...ok, sentence: 'わたし/は/{学生|がくせい}/___' }).join()).toContain('문장 끝'))
  it('영어 문장 부호', () => expect(run({ ...ok, sentence: 'わたし/は/{学生|がくせい}/___.' }).join()).toContain('영어 문장 부호'))
  it('단어 경계 / 가 없는 긴 문장', () => expect(run({ ...ok, sentence: 'わたしは{学生|がくせい}で{日本語|にほんご}の___。' }).join()).toContain('단어 경계'))
  it('후리가나 없는 한자', () => expect(run({ ...ok, sentence: 'わたし/は/学生/___。' }).join()).toContain('후리가나 없는 한자'))
  it('후리가나 읽기에 한글', () => expect(run({ ...ok, sentence: 'わたし/は/{学生|학생}/___。' }).join()).toContain('가나로만'))
  it('후리가나 괄호 짝', () => expect(run({ ...ok, sentence: 'わたし/は/{学生|がくせい/___。' }).join()).toContain('짝'))
  it('가나에 후리가나', () => expect(run({ ...ok, sentence: 'わたし/は/{がくせい|がくせい}/___。' }).join()).toContain('한자가 없음'))
  it('일본어 자리에 한글', () => expect(run({ ...ok, sentence: 'わたし/는/{学生|がくせい}/___。' }).join()).toContain('한글'))
  it('작은 ゃ 앞에 い단 글자가 없음 (오타)', () => expect(run({ ...ok, choices: ['です', 'かゃ'] }).join()).toContain('작은'))
  it('작은 っ 뒤에 소리가 없음 (오타)', () => expect(run({ ...ok, choices: ['です', 'かっ'] }).join()).toContain('작은'))
  it('히라가나 뒤 ー (오타)', () => expect(run({ ...ok, choices: ['です', 'おかーさん'] }).join()).toContain('긴소리'))
  it('반각 가타카나', () => expect(run({ ...ok, choices: ['です', 'ｶﾀｶﾅ'] }).join()).toContain('반각'))
  it('정중체·보통체 둘 다 맞는 보기', () =>
    expect(run({ ...ok, sentence: 'わたし/は/___。', choices: ['{学生|がくせい}です', '{学生|がくせい}だ'] }).join()).toContain('정중체·보통체'))
  it('ます / る 짝도 잡음', () =>
    expect(run({ ...ok, sentence: 'わたし/は/___。', choices: ['{食|た}べます', '{食|た}べる'] }).join()).toContain('정중체·보통체'))
  it('진단 문제 id가 레슨에 없음', () => {
    const problems = validateLessons([{ id: 'l', title: 't', intro: 'i', placement: 'zz', questions: [ok] } as unknown as Lesson])
    expect(problems.map((p) => p.message).join()).toContain('placement')
  })
  it('진단 문제가 레슨에 있으면 통과', () => {
    expect(validateLessons([{ id: 'l', title: 't', intro: 'i', placement: 'x', questions: [ok] } as unknown as Lesson])).toEqual([])
  })

  it('id 중복', () => {
    const problems = validateLessons([{ id: 'l', title: 't', intro: 'i', questions: [ok, ok] } as unknown as Lesson])
    expect(problems.map((p) => p.message).join()).toContain('겹침')
  })

  describe('순서 맞추기', () => {
    const order = { id: 'o', type: 'order', level: 1, prompt: 'p', hint: 'h', explanation: 'e',
      translation: '나는 학생이에요.', words: ['わたし', 'は', '{学生|がくせい}', 'です'], ending: '。' }
    it('정상 문제는 통과', () => expect(run(order)).toEqual([]))
    it('조각에 문장 부호가 붙음', () => expect(run({ ...order, words: ['わたし', 'は', 'です。'] }).join()).toContain('문장 부호'))
    it('끝 부호는 일본어로', () => expect(run({ ...order, ending: '.' }).join()).toContain('ending'))
  })

  describe('읽기 문제 (bare)', () => {
    const reading = { id: 'r', type: 'choice', level: 1, bare: true, prompt: 'p', hint: 'h', explanation: 'e',
      question: '学生', choices: ['がくせい', 'せんせい'], answer: 0 }
    it('한자 읽기 문제는 맨 한자 허용', () => expect(run(reading)).toEqual([]))
    it('읽기 문제에 후리가나를 달면 답이 보임', () =>
      expect(run({ ...reading, question: '{学生|がくせい}' }).join()).toContain('bare'))
    it('보통 문제에서는 맨 한자 금지', () => expect(run({ ...reading, bare: undefined }).join()).toContain('후리가나 없는 한자'))
  })

  describe('설명 카드', () => {
    const card = {
      title: '조사 は', picture: '🔗', body: ['주제를 알려 줘요'], chips: [{ ja: 'は', ko: '와 (~은/는)', tag: 'particle' }],
      examples: [{ ja: 'わたし/は/{学生|がくせい}/です。', ko: '나는 학생이에요.', marks: [{ word: 'は', tag: 'particle' }] }],
    }
    const runCard = (c: object) =>
      validateLessons([{ id: 'l', title: 't', intro: 'i', cards: [c], questions: [ok] } as unknown as Lesson])
        .map((p) => p.message)
    it('정상 카드는 통과', () => expect(runCard(card)).toEqual([]))
    it('색칠할 조각이 예문에 없음', () =>
      expect(runCard({ ...card, examples: [{ ...card.examples[0], marks: [{ word: 'が', tag: 'particle' }] }] }).join()).toContain('"が"'))
    it('설명 없음', () => expect(runCard({ ...card, body: [] }).join()).toContain('body'))
    it('설명 속 한자에도 후리가나', () => expect(runCard({ ...card, body: ['学生는 학생'] }).join()).toContain('후리가나 없는 한자'))
    it('표 칸 수 오류', () =>
      expect(runCard({ ...card, table: { head: ['a', 'b'], rows: [['あ']] } }).join()).toContain('칸이 2개'))
  })

  describe('듣고 고르기', () => {
    const listen = { id: 'li', type: 'listen', level: 1, prompt: 'p', hint: 'h', explanation: 'e',
      audio: 'か', translation: '"카" 소리', choices: ['が', 'か'], answer: 1 }
    it('정상 문제는 통과', () => expect(run(listen)).toEqual([]))
    it('들려주는 말과 정답 보기가 다름', () => expect(run({ ...listen, answer: 0 }).join()).toContain('audio'))
    it('소리가 같은 보기 두 개 (후리가나 읽기로 비교)', () =>
      expect(run({ ...listen, audio: 'がくせい', choices: ['がくせい', '{学生|がくせい}'], answer: 0 }).join()).toContain('두 개'))
    it('뜻 보기(한국어)는 audio 비교 안 함', () => expect(run({ ...listen, choices: ['고양이', '개'], answer: 0 })).toEqual([]))
  })

  describe('질문-응답 듣기 (respond)', () => {
    const respond = { id: 're', type: 'listen', respond: true, level: 2, prompt: 'p', hint: 'h', explanation: 'e',
      audio: 'お/{元気|げんき}/です/か。', translation: '잘 지내요?', choices: ['はい、{元気|げんき}です。', 'いいえ、{学生|がくせい}です。'], answer: 0 }
    it('정상 문제는 통과 (들려주는 말과 정답이 달라도 됨)', () => expect(run(respond)).toEqual([]))
    it('질문으로 끝나지 않음', () => expect(run({ ...respond, audio: 'お/{元気|げんき}/です。' }).join()).toContain('질문'))
    it('한국어 보기는 안 됨', () => expect(run({ ...respond, choices: ['네', '아니요'] }).join()).toContain('일본어 대답'))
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
    expect(validateLessons(mockAsLessons(mock.tests))).toEqual([])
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

describe('한 단어짜리 문장', () => {
  it('はじめまして。 처럼 짧은 한 단어 문장은 / 없이도 통과', () => {
    const q = { id: 'y', type: 'blank', level: 1, prompt: 'p', hint: 'h', explanation: 'e',
      sentence: 'はじめまして。/___/です。', translation: '처음 뵙겠습니다. 김이에요.', choices: ['キム', 'は'], answer: 0 }
    const problems = validateLessons([{ id: 'l2', title: 't', intro: 'i', questions: [q] } as unknown as Lesson])
    expect(problems.map((p) => p.message).join()).not.toContain('단어 경계')
  })
})
