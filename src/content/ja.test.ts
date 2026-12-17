import { describe, expect, it } from 'vitest'
import { checkFurigana, checkJaChars, longestWord, parseJa, plainJa, politePlainClash, readingJa, splitJaPieces } from './ja.ts'

describe('후리가나 표기 읽기', () => {
  const s = 'わたし/は/{学生|がくせい}/です。'
  it('조각으로 나누기 (/ 는 버리고, 한자는 읽기와 짝)', () =>
    expect(parseJa(s)).toEqual([{ text: 'わたしは' }, { base: '学生', reading: 'がくせい' }, { text: 'です。' }]))
  it('보이는 글자 그대로', () => expect(plainJa(s)).toBe('わたしは学生です。'))
  it('읽는 소리(가나)', () => expect(readingJa(s)).toBe('わたしはがくせいです。'))
  it('보내는 가나(오쿠리가나)는 괄호 밖', () => expect(readingJa('{食|た}べます')).toBe('たべます'))
  it('표기가 없는 글은 그대로', () => expect(parseJa('안녕하세요')).toEqual([{ text: '안녕하세요' }]))
  it('후리가나 한자 두 개 사이의 / 도 지운다 ({今|いま}/{何時|なんじ})', () =>
    expect(parseJa('{今|いま}/{何時|なんじ}/ですか。')).toEqual([
      { base: '今', reading: 'いま' },
      { base: '何時', reading: 'なんじ' },
      { text: 'ですか。' },
    ]))
  it('한국어 설명 속 일본어도', () =>
    expect(parseJa('{学生|がくせい}는 학생')).toEqual([{ base: '学生', reading: 'がくせい' }, { text: '는 학생' }]))
})

describe('누르면 뜻이 나오는 조각', () => {
  it('끝의 문장 부호는 따로 떼고 단어가 아니라고 표시', () =>
    expect(splitJaPieces('わたし/は/{学生|がくせい}/です。')).toEqual([
      { markup: 'わたし', word: true },
      { markup: 'は', word: true },
      { markup: '{学生|がくせい}', word: true },
      { markup: 'です', word: true },
      { markup: '。', word: false },
    ]))
  it('쉼표 뒤 조각', () =>
    expect(splitJaPieces('はい、/そう/です。').map((p) => p.markup)).toEqual(['はい', '、', 'そう', 'です', '。']))
})

describe('후리가나 검사', () => {
  it('정상', () => expect(checkFurigana('わたし/は/{学生|がくせい}/です。')).toEqual([]))
  it('맨 한자', () => expect(checkFurigana('学生')).toHaveLength(1))
  it('숫자 + 한자는 한 묶음으로 OK', () => {
    expect(checkFurigana('{7時|しちじ}/に/{起|お}きます。')).toEqual([])
    expect(checkFurigana('{300円|さんびゃくえん}')).toEqual([])
    expect(readingJa('{7時|しちじ}/です。')).toBe('しちじです。')
  })
  it('숫자와 한자가 떨어져 있으면 잡는다 (목소리가 7을 なな로 읽을 수 있음)', () => {
    expect(checkFurigana('7{時|じ}')).toHaveLength(1)
    expect(checkFurigana('{7|なな}')).toHaveLength(1)
  })
  it('맨 한자 허용 (읽기 문제)', () => expect(checkFurigana('学生', { allowBareKanji: true })).toEqual([]))
  it('읽기가 너무 짧음', () => expect(checkFurigana('{学生|が}').join()).toContain('짧음'))
  it('보내는 가나를 괄호 안에 넣음', () => expect(checkFurigana('{食べ|たべ}る').join()).toContain('한자만'))
})

describe('가나 오타 검사', () => {
  it('정상 문장', () => expect(checkJaChars('きょう/は/{学校|がっこう}/に/{行|い}きます。')).toEqual([]))
  it('가타카나 긴소리는 괜찮음', () => expect(checkJaChars('コーヒー')).toEqual([]))
  it('놀람 소리 あっ！ 는 괜찮음', () => expect(checkJaChars('あっ！')).toEqual([]))
  it('일본어 안의 띄어쓰기', () => expect(checkJaChars('わたし は').join()).toContain('띄어쓰기'))
})

describe('정중체·보통체 짝', () => {
  it('です / だ', () => expect(politePlainClash('{学生|がくせい}です。', '{学生|がくせい}だ。')).toBe(true))
  it('ません / ない (食べません / 食べない)', () => expect(politePlainClash('{食|た}べません', '{食|た}べない')).toBe(true))
  it('한계: 말끝 앞 글자까지 바뀌는 짝(行きません / 行かない)은 못 잡음 → 사람이 확인', () =>
    expect(politePlainClash('{行|い}きません', '{行|い}かない')).toBe(false))
  it('뜻이 다른 보기는 괜찮음', () => expect(politePlainClash('です', 'ます')).toBe(false))
})

describe('한국어 속 / 는 지우지 않음', () => {
  it('일본어 단어 경계만 지우고 "은/는" 같은 한국어 / 는 남긴다', () => {
    expect(plainJa('わたし/は/{学生|がくせい}/です。')).toBe('わたしは学生です。')
    expect(plainJa('"~은/는"이라는 뜻이에요')).toBe('"~은/는"이라는 뜻이에요')
    expect(parseJa('~을/를 (を)')).toEqual([{ text: '~을/를 (を)' }])
    expect(readingJa('{水|みず}/を/ください。')).toBe('みずをください。')
  })
})

describe('소리가 같은 가나 보기', () => {
  it('を=お, ぢ=じ, づ=ず, 가타카나=히라가나는 같은 소리로 본다', async () => {
    const { kanaSoundKey } = await import('./ja.ts')
    expect(kanaSoundKey('を')).toBe(kanaSoundKey('お'))
    expect(kanaSoundKey('ぢ')).toBe(kanaSoundKey('じ'))
    expect(kanaSoundKey('ア')).toBe(kanaSoundKey('あ'))
    expect(kanaSoundKey('きゃ')).not.toBe(kanaSoundKey('きや'))
    expect(kanaSoundKey('사')).toBeNull()
    expect(kanaSoundKey('{山|やま}')).toBeNull()
  })
})

describe('longestWord', () => {
  it('후리가나 읽기는 빼고 가장 긴 낱말 글자 수를 센다', () => {
    expect(longestWord('お{待|ま}ちしております。')).toBe(9)
    expect(longestWord('{社長|しゃちょう}/は/もう/お{帰|かえ}りになりました。')).toBe(9)
    expect(longestWord('こちら/で/お{待|ま}ちください。')).toBe(7)
  })
  it('문장 부호는 낱말이 아니다', () => expect(longestWord('うん、/{行|い}く！')).toBe(2))
})
