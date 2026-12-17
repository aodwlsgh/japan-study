import { describe, expect, it } from 'vitest'
import { checkEssay, hasUnknownKanji, isWriteCorrect, normalizeKana, readingsFromDict, setKanjiReadings, toReading } from './write.ts'
import type { WordDict } from '../content/words.ts'

const dict: WordDict = {
  私: { of: 'わたし', note: '한자로 쓴 모양' },
  わたし: { ko: '나', pos: 'pron' },
  学生: { ko: '학생', pos: 'noun', kana: 'がくせい' },
  食べます: { ko: '먹습니다', pos: 'verb', kana: 'たべます' },
  話します: { ko: '이야기해요', pos: 'verb', kana: 'はなします' },
  電話: { ko: '전화', pos: 'noun', kana: 'でんわ' },
  お会計: { ko: '계산', pos: 'noun', kana: 'おかいけい' },
}

describe('쓰기 채점', () => {
  setKanjiReadings(readingsFromDict(dict))

  it('사전에서 한자 읽기를 모은다 (앞뒤 같은 가나를 떼어 낸 덩어리 포함)', () => {
    const r = new Map(readingsFromDict(dict))
    expect(r.get('私')).toBe('わたし')
    expect(r.get('学生')).toBe('がくせい')
    expect(r.get('食')).toBe('た')
    expect(r.get('会計')).toBe('かいけい')
  })

  it('문장 부호·빈칸·가타카나 차이는 무시한다', () => {
    expect(normalizeKana('コーヒー、 ください！')).toBe('こーひーください')
    expect(normalizeKana('ｶﾞｸｾｲ')).toBe('がくせい')
  })

  const answers = ['{私|わたし}は/{学生|がくせい}です。']
  it('한자로 써도, 히라가나로 써도, 섞어 써도 맞다', () => {
    expect(isWriteCorrect('私は学生です。', answers)).toBe(true)
    expect(isWriteCorrect('わたしはがくせいです', answers)).toBe(true)
    expect(isWriteCorrect('私はがくせいです', answers)).toBe(true)
    expect(isWriteCorrect('ワタシハガクセイデス', answers)).toBe(true)
  })

  it('다른 말이면 틀리다', () => {
    expect(isWriteCorrect('わたしはがくせいだ', answers)).toBe(false)
    expect(isWriteCorrect('', answers)).toBe(false)
    expect(isWriteCorrect('。', answers)).toBe(false)
  })

  it('정답이 여러 개면 하나만 맞아도 된다', () => {
    expect(isWriteCorrect('ごはんをたべます', ['ご{飯|はん}を/{食|た}べます。', 'ご{飯|はん}/{食|た}べます。'])).toBe(true)
    expect(isWriteCorrect('ご飯食べます', ['ご{飯|はん}を/{食|た}べます。', 'ご{飯|はん}/{食|た}べます。'])).toBe(true)
  })

  it('앞에서부터 읽는다: 電話します의 話します를 먼저 바꾸지 않는다', () => {
    expect(toReading('電話します')).toBe('でんわします')
    expect(toReading('話します')).toBe('はなします')
    expect(isWriteCorrect('歩きながら電話します。', ['{歩|ある}きながら/{電話|でんわ}/します。'])).toBe(true)
  })

  it('모르는 한자가 남으면 알려 준다', () => {
    expect(hasUnknownKanji('私は猫です', answers)).toBe(true)
    expect(hasUnknownKanji('私は学生です', answers)).toBe(false)
    expect(toReading('私')).toBe('わたし')
  })

  it('긴 글: 꼭 들어갈 표현과 글자 수를 본다', () => {
    const q = {
      must: [
        { label: '인사', any: ['はじめまして'] },
        { label: '끝인사', any: ['よろしくお{願|ねが}いします', 'よろしく'] },
      ],
      minLength: 15,
      model: 'はじめまして。{私|わたし}は/{学生|がくせい}です。よろしくお{願|ねが}いします。',
    }
    const good = checkEssay('はじめまして。私は学生です。よろしくお願いします。', q)
    expect(good).toEqual({ found: [true, true], length: [...'はじめましてわたしはがくせいですよろしくおねがいします'].length, ok: true })
    const short = checkEssay('はじめまして。よろしく。', q)
    expect(short.found).toEqual([true, true])
    expect(short.ok).toBe(false)
    const missing = checkEssay('わたしはがくせいです。よろしくおねがいします。', q)
    expect(missing.found).toEqual([false, true])
    expect(missing.ok).toBe(false)
  })
})
