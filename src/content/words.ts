// 단어 사전 (content/words.json) 다루기.
// 사전의 열쇠는 문장 속에 나오는 조각 모양 그대로다 (후리가나 표기 없이). 예: "食べます"
//  - 기본형(표제어): { ko: 뜻, pos: 품사, kana: 읽기 (한자가 있을 때) }
//  - 바뀐 모양: { of: 기본형, note: 어떻게 바뀌었는지 }  예: 食べます → 食べる (ます형)
// 단어장에는 항상 기본형으로 담는다.
import { HIRAGANA, KANJI, KATAKANA, pieceKey, splitJaPieces } from './ja.ts'
import type { ChoiceQuestion } from './types.ts'

export type WordPos = 'noun' | 'verb' | 'adj' | 'particle' | 'pron' | 'greet' | 'other'
/** kana: 한자가 들어 있는 단어의 읽기 (후리가나로 보여 줌) */
export type HeadEntry = { ko: string; pos: WordPos; kana?: string }
export type FormEntry = { of: string; note: string }
export type WordDict = Record<string, HeadEntry | FormEntry>

export const POS_LABEL: Record<WordPos, string> = {
  noun: '명사 · 이름표',
  verb: '동사 · 움직임',
  adj: '형용사 · 꾸미기',
  particle: '조사 · 뒤에 붙는 말',
  pron: '대명사 · 이름 대신',
  greet: '인사말',
  other: '기타',
}

/** 단어장 문제 id 앞에 붙는 이름표 (일반 문제와 구별) */
export const WORD_ID_PREFIX = 'word:'

/** 거꾸로 문제(뜻 → 일본어) id 끝에 붙는 이름표: word:学生:r */
export const REVERSE_SUFFIX = ':r'

export function isWordId(id: string): boolean {
  return id.startsWith(WORD_ID_PREFIX)
}

/** 단어 문제 id → 기본형 단어 (word:apple, word:apple:r → apple) */
export function wordOfId(id: string): string {
  const rest = id.slice(WORD_ID_PREFIX.length)
  return rest.endsWith(REVERSE_SUFFIX) ? rest.slice(0, -REVERSE_SUFFIX.length) : rest
}

/** 단어 문제 id로 문제 다시 만들기 (이어 풀기용) */
export function wordQuestionById(dict: WordDict, id: string): ChoiceQuestion | null {
  if (!isWordId(id)) return null
  return makeWordQuestion(dict, wordOfId(id), id.endsWith(REVERSE_SUFFIX))
}

export function isHead(e: HeadEntry | FormEntry | undefined): e is HeadEntry {
  return !!e && 'ko' in e
}

export type LookupResult = {
  /** 문장에 나온 모양 (예: 食べます) */
  surface: string
  /** 기본형 (예: 食べる) */
  head: string
  entry: HeadEntry
  /** 바뀐 모양이면 설명 */
  note?: string
}

/** 문장 속 단어 하나의 뜻 찾기 (사전에 없으면 null) */
export function lookupWord(dict: WordDict, word: string): LookupResult | null {
  const surface = word
  const e = dict[surface]
  if (!e) return null
  if (isHead(e)) return { surface, head: surface, entry: e }
  const head = dict[e.of]
  return isHead(head) ? { surface, head: e.of, entry: head, note: e.note } : null
}

/** 화면에 보여 줄 단어 모양 (일본어는 그대로. 토익 앱 시절 대문자 처리는 뺐다) */
export function displayWord(head: string): string {
  return head
}

/** 후리가나 표기를 붙인 단어: 学生 → {学生|がくせい} (한자가 없거나 읽기가 없으면 그대로) */
export function wordMarkup(dict: WordDict, head: string): string {
  const e = dict[head]
  return isHead(e) && e.kana && KANJI.test(head) ? `{${head}|${e.kana}}` : head
}

/** 뜻 조각 나누기: "할인 (가격을 깎음), 세일" → ["할인", "세일"] */
export function meaningParts(ko: string): string[] {
  return ko
    .replace(/\([^)]*\)/g, ' ')
    .replace(/~/g, ' ')
    .split(/[,·/;]/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
}

/** 두 뜻이 헷갈릴 만큼 겹치는지 (한쪽 뜻 조각이 다른 쪽 조각을 품고 있으면 겹친다) */
export function meaningsOverlap(a: string, b: string): boolean {
  const pa = meaningParts(a)
  const pb = meaningParts(b)
  return pa.some((x) => pb.some((y) => x === y || (Math.min(x.length, y.length) >= 2 && (x.includes(y) || y.includes(x)))))
}

/** 글자에서 만든 고정 주사위 (같은 단어는 언제나 같은 보기 순서 → 이어 풀기 때도 같은 문제) */
function seeded(seed: string): () => number {
  let h = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
    h ^= h >>> 15
    return (h >>> 0) / 4294967296
  }
}

/**
 * 단어장 "뜻 맞히기" 문제 만들기
 *  - 기본: 일본어 단어를 보고 한국어 뜻 4개 중 고르기
 *  - reverse: 한국어 뜻을 보고 일본어 단어 4개 중 고르기
 */
export function makeWordQuestion(dict: WordDict, head: string, reverse = false): ChoiceQuestion | null {
  const entry = dict[head]
  if (!isHead(entry)) return null
  const random = seeded(head + (reverse ? REVERSE_SUFFIX : ''))
  const others = Object.entries(dict).filter(
    (e): e is [string, HeadEntry] => e[0] !== head && isHead(e[1]) && e[1].ko !== entry.ko && !meaningsOverlap(e[1].ko, entry.ko),
  )
  // 같은 품사를 먼저 섞어서 고르고, 모자라면 다른 품사에서 채운다 (너무 쉽지 않게)
  const shuffle = <T,>(list: T[]) => {
    const copy = [...list]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }
  const same = shuffle(others.filter(([, e]) => e.pos === entry.pos))
  const rest = shuffle(others.filter(([, e]) => e.pos !== entry.pos))
  const wrong: string[] = []
  for (const [w, e] of [...same, ...rest]) {
    const shown = reverse ? wordMarkup(dict, w) : e.ko
    if (!wrong.includes(shown)) wrong.push(shown)
    if (wrong.length === 3) break
  }
  if (wrong.length < 3) return null
  const word = wordMarkup(dict, head)
  const answer = Math.floor(random() * 4)
  const choices = [...wrong]
  choices.splice(answer, 0, reverse ? word : entry.ko)
  const base = { type: 'choice' as const, level: 1 as const, choices, answer, explanation: `${word} = ${entry.ko} (${POS_LABEL[entry.pos]})` }
  if (reverse) {
    return {
      ...base,
      id: WORD_ID_PREFIX + head + REVERSE_SUFFIX,
      prompt: '이 뜻을 가진 일본어 단어는 무엇일까요?',
      question: entry.ko,
      hint: `${POS_LABEL[entry.pos]} 단어예요. 보기를 하나씩 소리 내어 읽어 봐요.`,
    }
  }
  return {
    ...base,
    id: WORD_ID_PREFIX + head,
    prompt: '이 단어의 뜻은 무엇일까요?',
    question: word,
    hint: `${POS_LABEL[entry.pos]} 단어예요. 🔊로 들어 보고 생각해 봐요.`,
  }
}

/** 사전 검사: 바뀐 모양이 기본형을 가리키는지, 기본형 뜻이 겹치지 않는지 */
export function checkDict(dict: WordDict): string[] {
  const problems: string[] = []
  const seen = new Map<string, string>()
  for (const [key, e] of Object.entries(dict)) {
    if (/[{}|/]/.test(key)) problems.push(`words.json: "${key}" 열쇠에는 후리가나 표기나 / 를 쓰지 않아요 (보이는 글자 그대로)`)
    if (isHead(e)) {
      if (KANJI.test(key) && !e.kana) problems.push(`words.json: "${key}" 는 한자가 있어서 kana(읽기)를 적어야 해요`)
      if (e.kana !== undefined && [...e.kana].some((c) => !HIRAGANA.test(c) && !KATAKANA.test(c))) problems.push(`words.json: "${key}" 의 kana는 가나로만 적어요`)
      if (!e.ko.trim()) problems.push(`words.json: "${key}" 의 뜻이 비어 있어요`)
      if (!(e.pos in POS_LABEL)) problems.push(`words.json: "${key}" 의 품사 "${e.pos}" 를 알 수 없어요`)
      const dup = seen.get(e.ko)
      if (dup) problems.push(`words.json: "${dup}" 와 "${key}" 의 뜻이 똑같아요 (뜻 맞히기 보기가 겹쳐요)`)
      seen.set(e.ko, key)
    } else if ('of' in e) {
      if (!isHead(dict[e.of])) problems.push(`words.json: "${key}" 가 가리키는 기본형 "${e.of}" 가 사전에 없어요`)
      if (!e.note?.trim()) problems.push(`words.json: "${key}" 의 설명(note)이 비어 있어요`)
    } else {
      problems.push(`words.json: "${key}" 의 모양이 이상해요 (ko+pos 또는 of+note)`)
    }
  }
  return problems
}

/** 사전에 없는 조각 찾기 (/ 로 나눈 일본어 문장들 → 빠진 조각 목록) */
export function missingWords(dict: WordDict, texts: string[]): string[] {
  const missing = new Set<string>()
  for (const t of texts) {
    for (const p of splitJaPieces(t)) if (p.word && !lookupWord(dict, pieceKey(p.markup))) missing.add(pieceKey(p.markup))
  }
  return [...missing].sort()
}
