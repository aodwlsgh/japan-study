import { describe, expect, it } from 'vitest'
import { isSpeakable, pickSpeakSentences, scoreSpeech, speechWords } from './speaking.ts'
import type { Question } from '../content/types.ts'

describe('따라 말하기 채점', () => {
  it('문장 부호·대문자·줄임말·숫자를 같게 본다', () => {
    expect(speechWords("I'm a student.")).toEqual(['i', 'am', 'a', 'student'])
    expect(speechWords('She has 2 cats!')).toEqual(['she', 'has', 'two', 'cats'])
    expect(speechWords("You can't run here.")).toEqual(['you', 'cannot', 'run', 'here'])
  })

  it('똑같이 말하면 100%, great', () => {
    const s = scoreSpeech('I am a student.', ["I'm a student"])
    expect(s.ratio).toBe(1)
    expect(s.verdict).toBe('great')
  })

  it('빠진 단어는 표시되고, 절반 넘으면 good', () => {
    const s = scoreSpeech('He drinks milk every day.', ['he drink milk every day'])
    expect(s.hits).toEqual([true, false, true, true, true])
    expect(s.verdict).toBe('great') // 4/5 = 80%
    const t = scoreSpeech('He drinks milk every day.', ['he milk'])
    expect(t.verdict).toBe('retry')
  })

  it('후보 여러 개 중 가장 잘 맞는 것으로 채점', () => {
    const s = scoreSpeech('I like cats.', ['I like hats', 'I like cats'])
    expect(s.ratio).toBe(1)
    expect(s.heard).toBe('I like cats')
  })

  it('순서가 뒤죽박죽이면 점수가 낮다', () => {
    expect(scoreSpeech('I am happy today', ['today happy am I']).ratio).toBeLessThan(0.5)
  })
})

describe('따라 말할 문장 고르기', () => {
  const q = (id: string, question: string, choices: string[], answer = 0): Question => ({ id, type: 'choice', question, choices, answer, level: 1 }) as Question
  it('채점 규칙(영어 단어 2~9개)은 그대로 남아 있다', () => {
    expect(isSpeakable('사과')).toBe(false)
    expect(isSpeakable('cat')).toBe(false)
    expect(isSpeakable('I like cats.')).toBe(true)
  })
  it('일본어 따라 말하기는 아직 준비 중: 일본어 문장은 고르지 않는다 (리뷰 탭 카드도 숨김)', () => {
    const qs = [q('a', 'りんご', ['사과', '배']), q('b', '고양이는?', ['いぬ', 'ねこ'], 1)]
    expect(pickSpeakSentences(qs, 5, () => 0.3)).toEqual([])
  })
})
