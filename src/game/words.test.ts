import { describe, expect, it } from 'vitest'
import { checkDict, lookupWord, makeWordQuestion, missingWords, wordMarkup, wordOfId, wordQuestionById, type WordDict } from '../content/words.ts'
import { createEmptySave } from '../storage/save.ts'
import { addWord, buildWordQuiz, dueWordCount, hasWord, questionHistory, removeWord, wordCards } from './words.ts'
import { difficultyFor } from './quest.ts'

const dict: WordDict = {
  りんご: { ko: '사과', pos: 'noun' },
  ねこ: { ko: '고양이', pos: 'noun' },
  いぬ: { ko: '개', pos: 'noun' },
  ぶた: { ko: '돼지', pos: 'noun' },
  食べる: { ko: '먹다', pos: 'verb', kana: 'たべる' },
  食べます: { of: '食べる', note: 'ます형 (정중하게 말할 때)' },
  大きい: { ko: '큰', pos: 'adj', kana: 'おおきい' },
  わたし: { ko: '나', pos: 'pron' },
  は: { ko: '~은/는', pos: 'particle' },
  を: { ko: '~을/를', pos: 'particle' },
}
const NOW = new Date('2026-12-10T12:00:00+09:00')
const at = (day: string) => new Date(`${day}T12:00:00+09:00`).toISOString()

describe('사전 찾기', () => {
  it('바뀐 모양은 기본형과 설명을 알려 준다', () => {
    expect(lookupWord(dict, '食べます')).toEqual({ surface: '食べます', head: '食べる', entry: dict['食べる'], note: 'ます형 (정중하게 말할 때)' })
    expect(lookupWord(dict, 'ねこ')?.head).toBe('ねこ')
    expect(lookupWord(dict, 'しまうま')).toBeNull()
  })

  it('한자가 있는 단어는 후리가나 표기로 보여 준다', () => {
    expect(wordMarkup(dict, '食べる')).toBe('{食べる|たべる}')
    expect(wordMarkup(dict, 'ねこ')).toBe('ねこ')
  })

  it('사전에 없는 조각을 찾아낸다 (/ 로 나눈 조각 기준, 문장 부호 빼고)', () => {
    expect(missingWords(dict, ['わたし/は/りんご/を/{食|た}べます。', 'しまうま/が/いる。'])).toEqual(['いる', 'が', 'しまうま'])
  })

  it('사전 검사: 뜻이 겹치거나 기본형이 없거나 읽기가 빠지면 알려 준다', () => {
    expect(checkDict(dict)).toEqual([])
    const bad: WordDict = { ...dict, にゃんこ: { ko: '고양이', pos: 'noun' }, 飲みます: { of: '飲む', note: 'ます형' }, 水: { ko: '물', pos: 'noun' } }
    expect(checkDict(bad)).toHaveLength(3)
  })
})

describe('뜻 맞히기 문제', () => {
  it('정답 뜻 1개 + 다른 뜻 3개, 보기가 겹치지 않는다', () => {
    const q = makeWordQuestion(dict, 'りんご')!
    expect(q.id).toBe('word:りんご')
    expect(q.question).toBe('りんご')
    expect(q.choices).toHaveLength(4)
    expect(new Set(q.choices).size).toBe(4)
    expect(q.choices[q.answer]).toBe('사과')
  })

  it('같은 품사(명사)를 먼저 보기로 쓴다', () => {
    const q = makeWordQuestion(dict, 'りんご')!
    const wrong = q.choices.filter((_, i) => i !== q.answer)
    expect(wrong.sort()).toEqual(['개', '고양이', '돼지'])
  })

  it('같은 단어는 언제나 같은 문제 (이어 풀기 때 바뀌지 않게)', () => {
    expect(makeWordQuestion(dict, 'ねこ')).toEqual(makeWordQuestion(dict, 'ねこ'))
  })

  it('바뀐 모양이나 사전에 없는 단어로는 문제를 만들지 않는다', () => {
    expect(makeWordQuestion(dict, '食べます')).toBeNull()
    expect(makeWordQuestion(dict, 'しまうま')).toBeNull()
  })

  it('거꾸로 문제: 뜻을 보고 일본어 단어 4개 중 고르기', () => {
    const q = makeWordQuestion(dict, 'りんご', true)!
    expect(q.id).toBe('word:りんご:r')
    expect(q.question).toBe('사과')
    expect(q.choices[q.answer]).toBe('りんご')
    expect(new Set(q.choices).size).toBe(4)
    expect(q.choices.filter((_, i) => i !== q.answer).sort()).toEqual(['いぬ', 'ねこ', 'ぶた'])
  })

  it('id로 문제를 다시 만들면 똑같다 (이어 풀기)', () => {
    expect(wordQuestionById(dict, 'word:りんご:r')).toEqual(makeWordQuestion(dict, 'りんご', true))
    expect(wordQuestionById(dict, 'word:りんご')).toEqual(makeWordQuestion(dict, 'りんご'))
    expect(wordOfId('word:りんご:r')).toBe('りんご')
  })

  it('한자 단어 문제는 후리가나 표기로 나온다', () => {
    expect(makeWordQuestion(dict, '食べる')!.question).toBe('{食べる|たべる}')
  })
})

describe('단어장', () => {
  it('담기 / 빼기 / 두 번 담아도 하나', () => {
    let s = createEmptySave(NOW)
    s = addWord(s, 'ねこ', NOW)
    s = addWord(s, 'ねこ', NOW)
    expect(Object.keys(s.words!)).toEqual(['ねこ'])
    expect(hasWord(s, 'ねこ')).toBe(true)
    s = removeWord(s, 'ねこ')
    expect(hasWord(s, 'ねこ')).toBe(false)
  })

  it('퀴즈 순서: 처음 보는 단어·복습 날 된 단어 → 못 외운 단어 → 외운 단어', () => {
    let s = createEmptySave(NOW)
    for (const w of ['ねこ', 'いぬ', 'ぶた', '食べる']) s = addWord(s, w, NOW)
    s.history = [
      { q: 'word:ねこ', ok: true, at: at('2026-12-09'), retry: false }, // 1번 칸, 12일에 복습 (아직)
      { q: 'word:いぬ', ok: false, at: at('2026-12-09'), retry: false }, // 0번 칸, 오늘 복습
    ]
    const ids = buildWordQuiz(dict, s, '2026-12-10').map((q) => wordOfId(q.id))
    expect(ids.slice(0, 3).sort()).toEqual(['いぬ', 'ぶた', '食べる'].sort())
    expect(ids[3]).toBe('ねこ')
    expect(dueWordCount(s, '2026-12-10')).toBe(3)
  })

  it('한 판 안에서 일본어→뜻 / 뜻→일본어가 번갈아 나온다', () => {
    let s = createEmptySave(NOW)
    for (const w of ['ねこ', 'いぬ', 'ぶた', '食べる']) s = addWord(s, w, NOW)
    const rev = buildWordQuiz(dict, s, '2026-12-10').map((q) => q.id.endsWith(':r'))
    expect(rev).toEqual([false, true, false, true])
  })

  it('일본어→뜻, 뜻→일본어 기록은 한 단어 카드로 합쳐진다', () => {
    const history = [
      { q: 'word:ねこ', ok: true, at: at('2026-12-01'), retry: false },
      { q: 'word:ねこ:r', ok: true, at: at('2026-12-05'), retry: false },
    ]
    const c = wordCards(history).get('ねこ')!
    expect(c.box).toBe(2)
    expect([...wordCards(history).keys()]).toEqual(['ねこ'])
  })

  it('단어 퀴즈 기록은 일반 문제 통계(난이도·복습 카드)에 섞이지 않는다', () => {
    const history = [
      ...Array.from({ length: 10 }, (_, i) => ({ q: `q${i}`, ok: true, at: at('2026-12-09'), retry: false })),
      ...Array.from({ length: 10 }, () => ({ q: 'word:ねこ', ok: false, at: at('2026-12-10'), retry: false })),
    ]
    expect(difficultyFor(history).rate).toBe(1)
    expect(questionHistory(history)).toHaveLength(10)
    expect([...wordCards(history).keys()]).toEqual(['ねこ'])
  })
})
