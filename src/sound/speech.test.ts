import { describe, expect, it } from 'vitest'
import { japaneseVoiceList, pickVoice, speakableText } from './speech.ts'

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService })

describe('일본어 목소리 고르기', () => {
  it('일본어 목소리를 고른다', () =>
    expect(pickVoice([v('Samantha', 'en-US'), v('Yuna', 'ko-KR'), v('Kyoko', 'ja-JP')])?.name).toBe('Kyoko'))
  it('일본어 목소리가 없으면 null (영어·한국어 목소리로 일본어를 읽지 않음)', () =>
    expect(pickVoice([v('Yuna', 'ko-KR'), v('Samantha', 'en-US')])).toBeNull())
  it('밑줄 표기(ja_JP)도 알아봄', () => expect(pickVoice([v('X', 'ja_JP')])?.name).toBe('X'))
  it('폰에 들어 있는 목소리 우선', () =>
    expect(pickVoice([v('Online', 'ja-JP', false), v('Local', 'ja-JP', true)])?.name).toBe('Local'))
})

describe('고품질 목소리 / 직접 고른 목소리', () => {
  const list = [
    { name: 'Kyoko', lang: 'ja-JP', localService: true, voiceURI: 'com.apple.voice.compact.ja-JP.Kyoko' },
    { name: 'Otoya', lang: 'ja-JP', localService: true, voiceURI: 'com.apple.voice.enhanced.ja-JP.Otoya' },
    { name: 'Bubbles', lang: 'ja-JP', localService: true },
    { name: 'Samantha', lang: 'en-US', localService: true },
  ]
  it('향상된(고품질) 목소리를 먼저', () => expect(pickVoice(list)?.name).toBe('Otoya'))
  it('직접 고른 목소리가 있으면 그것', () =>
    expect(pickVoice(list, 'com.apple.voice.compact.ja-JP.Kyoko')?.name).toBe('Kyoko'))
  it('고른 목소리가 사라졌으면 자동으로', () => expect(pickVoice(list, 'gone')?.name).toBe('Otoya'))
  it('설정 목록: 일본어만, 장난 목소리 빼고, 좋은 순서', () =>
    expect(japaneseVoiceList(list).map((v) => v.name)).toEqual(['Otoya', 'Kyoko']))
})

describe('읽을 글자 다듬기', () => {
  it('후리가나 한자는 읽기로, 단어 경계는 지움', () =>
    expect(speakableText('わたし/は/{学生|がくせい}/です。')).toBe('わたしはがくせいです。'))
  it('보내는 가나는 그대로', () => expect(speakableText('{食|た}べます')).toBe('たべます'))
  it('빈칸은 쉬기로', () => expect(speakableText('わたし/は/___/です。')).toBe('わたしは、です。'))
})
