// 일본어로 쓰기 채점 (짧은 문장 write, 긴 글 essay)
//
// 사람이 쓴 글은 한자로도, 히라가나로도, 섞어서도 쓸 수 있다: 私は学生です = わたしはがくせいです = 私はがくせいです
// 그래서 비교하기 전에 둘 다 "읽는 소리(히라가나)"로 바꾼다.
//  1. 사람이 쓴 글: 아는 한자 덩어리(정답의 후리가나 + 단어 사전의 읽기)를 긴 것부터 읽기로 바꾼다
//  2. 정답: 표기법의 후리가나로 읽기를 만든다 (readingJa)
//  3. 둘 다 가타카나 → 히라가나, 문장 부호·빈칸 빼기, 반각·전각 맞추기 (NFKC)
// 사전에 없는 한자를 쓰면 읽기를 몰라서 틀린 것으로 나온다 → 화면에서 "히라가나로 써 보세요"라고 알려 준다.
import { KANJI, parseJa, readingJa } from '../content/ja.ts'
import type { EssayQuestion } from '../content/types.ts'
import type { WordDict } from '../content/words.ts'

/** [한자가 든 글자, 읽기] 짝 목록 */
export type Readings = [string, string][]

let dictReadings: Readings = []

/** 단어 사전에서 한자 읽기를 모아 둔다 (앱이 시작할 때 content/index.ts 가 한 번 부른다) */
export function setKanjiReadings(readings: Readings): void {
  dictReadings = readings
}

/** 히라가나·가타카나만으로 된 글자인가 */
const KANA_ONLY = /^[\u3041-\u309F\u30A0-\u30FF]+$/

/**
 * 단어 사전 → 한자 읽기 짝
 *  - 읽기(kana)가 있는 말: 食べます → たべます, 그리고 앞뒤 같은 가나를 떼어 낸 한자 덩어리: 食 → た
 *  - 가나로 된 말의 "한자로 쓴 모양": 私 → わたし, 今日 → きょう
 */
export function readingsFromDict(dict: WordDict): Readings {
  const out = new Map<string, string>()
  for (const [key, e] of Object.entries(dict)) {
    if (!KANJI.test(key)) continue
    if ('kana' in e && e.kana) {
      out.set(key, e.kana)
      const core = trimSame(key, e.kana)
      if (core && KANJI.test(core[0])) out.set(core[0], core[1])
    } else if ('of' in e && KANA_ONLY.test(e.of)) {
      out.set(key, e.of)
    }
  }
  return [...out]
}

/** 앞뒤로 똑같은 가나를 떼어 한자 덩어리만 남긴다: (お会計, おかいけい) → (会計, かいけい) */
function trimSame(word: string, kana: string): [string, string] | null {
  const a = [...word]
  const b = [...kana]
  while (a.length && b.length && a[0] === b[0]) {
    a.shift()
    b.shift()
  }
  while (a.length && b.length && a[a.length - 1] === b[b.length - 1]) {
    a.pop()
    b.pop()
  }
  return a.length && b.length ? [a.join(''), b.join('')] : null
}

/** 정답 표기 속 후리가나 짝: {学生|がくせい} → [学生, がくせい] */
function rubyPairs(markup: string): Readings {
  return parseJa(markup).flatMap((p): Readings => ('base' in p ? [[p.base, p.reading]] : []))
}

/** 비교용으로 다듬기: 반각·전각 맞추기, 가타카나 → 히라가나, 문장 부호·빈칸 빼기 */
export function normalizeKana(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s。、，．,.!?！？・「」『』（）()〜~…:：;；"'“”‘’]/g, '')
    .toLowerCase()
}

/**
 * 사람이 쓴 글을 읽기(히라가나)로: 앞에서부터 읽어 가며, 그 자리에서 시작하는 아는 덩어리 중 가장 긴 것으로 바꾼다.
 * (글 전체에서 긴 단어부터 바꾸면 "電話します"의 話します가 먼저 바뀌어 電이 혼자 남는다)
 * 길이가 같으면 정답 표기의 후리가나(extra)를 먼저 쓴다.
 */
export function toReading(text: string, extra: Readings = []): string {
  const byFirst = new Map<string, Readings>()
  for (const pair of [...extra, ...dictReadings]) {
    const first = [...pair[0]][0]
    byFirst.set(first, [...(byFirst.get(first) ?? []), pair])
  }
  for (const list of byFirst.values()) list.sort((a, b) => [...b[0]].length - [...a[0]].length)
  const chars = [...text.normalize('NFKC')]
  let out = ''
  for (let i = 0; i < chars.length; ) {
    const hit = (byFirst.get(chars[i]) ?? []).find(([k]) => chars.slice(i, i + [...k].length).join('') === k)
    if (hit) {
      out += hit[1]
      i += [...hit[0]].length
    } else {
      out += chars[i]
      i++
    }
  }
  return normalizeKana(out)
}

/** 짧은 문장 쓰기: 정답 중 하나와 읽기가 같으면 정답 */
export function isWriteCorrect(text: string, answers: string[]): boolean {
  const extra = answers.flatMap(rubyPairs)
  const mine = toReading(text, extra)
  if (!mine) return false
  return answers.some((a) => normalizeKana(readingJa(a)) === mine)
}

/** 사람이 쓴 글에 아직 읽기로 못 바꾼 한자가 남았나 (사전에 없는 한자 → "히라가나로 써 보세요" 안내) */
export function hasUnknownKanji(text: string, answers: string[] = []): boolean {
  return KANJI.test(toReading(text, answers.flatMap(rubyPairs)))
}

export type EssayResult = {
  /** must 항목마다 찾았는지 */
  found: boolean[]
  /** 글자 수 (읽기 가나로 센 것) */
  length: number
  ok: boolean
}

/** 긴 글 쓰기: 꼭 들어갈 표현이 다 있고, 글자 수가 충분하면 통과 */
export function checkEssay(text: string, q: Pick<EssayQuestion, 'must' | 'minLength' | 'model'>): EssayResult {
  const extra = [...rubyPairs(q.model), ...q.must.flatMap((m) => m.any.flatMap(rubyPairs))]
  const mine = toReading(text, extra)
  const found = q.must.map((m) => m.any.some((expr) => mine.includes(normalizeKana(readingJa(expr)))))
  const length = [...mine].length
  return { found, length, ok: found.every(Boolean) && length >= q.minLength }
}
