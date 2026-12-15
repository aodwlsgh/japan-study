import { describe, expect, it } from 'vitest'
import type { BlankQuestion, ChoiceQuestion, ListenQuestion, OrderQuestion } from '../content/types.ts'
import { answerSpeech, correctAnswerText, isCorrect, questionSpeech, shuffleOrder, shuffleWords } from './grade.ts'

const base = { level: 1 as const, prompt: 'p', hint: 'h', explanation: 'e' }
const choice: ChoiceQuestion = { ...base, id: 'c', type: 'choice', question: 'りんご', choices: ['사과', '배'], answer: 0 }
const blank: BlankQuestion = {
  ...base, id: 'b', type: 'blank', sentence: 'わたし/は/{学生|がくせい}/___。', translation: 't', choices: ['です', 'ます', 'か'], answer: 0,
}
const order: OrderQuestion = { ...base, id: 'o', type: 'order', translation: 't', words: ['わたし', 'は', '{学生|がくせい}', 'です'], ending: '。' }

describe('정답 판정', () => {
  it('보기 문제: 정답 번호만 맞음', () => {
    expect(isCorrect(choice, { kind: 'choice', index: 0 })).toBe(true)
    expect(isCorrect(choice, { kind: 'choice', index: 1 })).toBe(false)
    expect(isCorrect(blank, { kind: 'choice', index: 0 })).toBe(true)
    expect(isCorrect(blank, { kind: 'choice', index: 2 })).toBe(false)
  })
  it('순서 문제: 순서가 정확히 같아야 맞음', () => {
    expect(isCorrect(order, { kind: 'order', words: ['わたし', 'は', '{学生|がくせい}', 'です'] })).toBe(true)
    expect(isCorrect(order, { kind: 'order', words: ['は', 'わたし', '{学生|がくせい}', 'です'] })).toBe(false)
    expect(isCorrect(order, { kind: 'order', words: ['わたし', 'は'] })).toBe(false)
  })
  it('종류가 다른 답은 틀림', () => {
    expect(isCorrect(order, { kind: 'choice', index: 0 })).toBe(false)
    expect(isCorrect(choice, { kind: 'order', words: ['사과'] })).toBe(false)
  })
  it('정답 글자 만들기 (순서 문제는 조각 사이에 보이지 않는 경계 / 를 넣음)', () => {
    expect(correctAnswerText(choice)).toBe('사과')
    expect(correctAnswerText(blank)).toBe('わたし/は/{学生|がくせい}/です。')
    expect(correctAnswerText(order)).toBe('わたし/は/{学生|がくせい}/です。')
  })
})

describe('단어 섞기', () => {
  it('섞은 결과가 정답 순서와 같지 않음 (주사위가 섞지 않는 값만 나와도)', () => {
    // 항상 0.999...가 나오면 피셔-예이츠 섞기가 아무것도 안 바꾼다
    const result = shuffleWords(['I', 'am', 'hungry'], () => 0.9999)
    expect(result).not.toEqual(['I', 'am', 'hungry'])
    expect([...result].sort()).toEqual(['I', 'am', 'hungry'].sort())
  })
  it('단어 수와 종류는 그대로', () => {
    let seed = 1
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 50; i++) {
      const r = shuffleWords(['a', 'b', 'c', 'd'], rand)
      expect([...r].sort()).toEqual(['a', 'b', 'c', 'd'])
      expect(r).not.toEqual(['a', 'b', 'c', 'd'])
    }
  })
})

describe('듣고 고르기 + 읽어 줄 일본어', () => {
  const listen: ListenQuestion = {
    ...base, id: 'l', type: 'listen', audio: 'か', translation: '"카" 소리', choices: ['か', 'が'], answer: 0,
  }
  it('듣고 고르기 판정', () => {
    expect(isCorrect(listen, { kind: 'choice', index: 0 })).toBe(true)
    expect(isCorrect(listen, { kind: 'choice', index: 1 })).toBe(false)
    expect(correctAnswerText(listen)).toBe('か')
  })
  it('답을 확인한 뒤 읽어 줄 일본어 (한글이 섞인 글은 읽지 않음)', () => {
    expect(answerSpeech(choice)).toBe('りんご')
    expect(answerSpeech({ ...choice, question: '고양이 🐱', choices: ['いぬ', 'ねこ'], answer: 1 })).toBe('ねこ')
    expect(answerSpeech({ ...choice, question: 'こんにちは (곤니치와)', choices: ['안녕하세요', '고마워요'] })).toBeNull()
    expect(answerSpeech({ ...choice, question: '다음 중 명사는?', choices: ['명사', '동사'] })).toBeNull()
    expect(answerSpeech(blank)).toBe('わたし/は/{学生|がくせい}/です。')
    expect(answerSpeech(order)).toBe('わたし/は/{学生|がくせい}/です。')
    // 한자 읽기 문제: 정답 읽기를 후리가나로 붙여서 읽는다
    expect(answerSpeech({ ...choice, bare: true, question: '山', choices: ['やま', 'かわ'], answer: 0 })).toBe('{山|やま}')
    // 가나 읽기 문제: 글자 그대로
    expect(answerSpeech({ ...choice, bare: true, question: 'あ', choices: ['아', '이'], answer: 0 })).toBe('あ')
    expect(answerSpeech(listen)).toBe('か')
  })
  it('문제 화면 🔊: 답을 알려 주지 않는 것만', () => {
    expect(questionSpeech(choice)).toBe('りんご')
    expect(questionSpeech({ ...choice, question: 'あ', choices: ['아', '이'], bare: true })).toBeNull()
    expect(questionSpeech(blank)).toBeNull()
    expect(questionSpeech(order)).toBeNull()
    expect(questionSpeech(listen)).toBe('か')
  })
})

describe('shuffleOrder (보기 순서 섞기)', () => {
  it('0~n-1 번호를 하나씩 빠짐없이 돌려준다', () => {
    let seed = 7
    const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
    for (let t = 0; t < 30; t++) expect([...shuffleOrder(4, rand)].sort()).toEqual([0, 1, 2, 3])
  })
  it('정답(0번)이 여러 자리로 골고루 간다', () => {
    let seed = 3
    const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
    const where = new Set<number>()
    for (let t = 0; t < 40; t++) where.add(shuffleOrder(4, rand).indexOf(0))
    expect(where.size).toBe(4)
  })
})
