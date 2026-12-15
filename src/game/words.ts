// 나만의 단어장: 담기/빼기, 뜻 맞히기 퀴즈 고르기.
// 외운 정도(복습 칸)는 일반 문제처럼 풀이 기록(history)에서 계산한다.
// 단어 퀴즈 기록은 문제 id가 "word:apple" 처럼 생겨서 일반 문제와 구별된다.
import { isWordId, makeWordQuestion, WORD_ID_PREFIX, wordOfId, type WordDict } from '../content/words.ts'
import type { ChoiceQuestion } from '../content/types.ts'
import type { AnswerRecord } from '../engine/session.ts'
import type { SaveData } from '../storage/save.ts'
import { MASTERED_BOX, reviewCards, type ReviewCard } from './review.ts'

/** 단어 퀴즈 한 판에 나오는 단어 수 */
export const WORD_QUIZ_SIZE = 10

export function savedWords(save: SaveData): string[] {
  return Object.keys(save.words ?? {})
}

export function hasWord(save: SaveData, head: string): boolean {
  return !!save.words?.[head]
}

export function addWord(save: SaveData, head: string, now: Date): SaveData {
  if (hasWord(save, head)) return save
  return { ...save, words: { ...save.words, [head]: { addedAt: now.toISOString() } } }
}

export function removeWord(save: SaveData, head: string): SaveData {
  if (!hasWord(save, head)) return save
  const words = { ...save.words }
  delete words[head]
  return { ...save, words }
}

/** 일반 문제 기록만 (단어 퀴즈 기록 빼고) */
export function questionHistory(history: AnswerRecord[]): AnswerRecord[] {
  return history.some((r) => isWordId(r.q)) ? history.filter((r) => !isWordId(r.q)) : history
}

/** 단어별 복습 카드 (열쇠: 기본형 단어). 영어→뜻, 뜻→영어 기록을 한 카드로 합친다 */
export function wordCards(history: AnswerRecord[]): Map<string, ReviewCard> {
  const records = history.filter((r) => isWordId(r.q)).map((r) => ({ ...r, q: WORD_ID_PREFIX + wordOfId(r.q) }))
  const cards = reviewCards(records)
  return new Map([...cards].map(([id, c]) => [id.slice(WORD_ID_PREFIX.length), c]))
}

/** 이 단어를 지금까지 퀴즈에서 몇 번 풀었는지 */
export function timesQuizzed(history: AnswerRecord[], head: string): number {
  let n = 0
  for (const r of history) if (!r.retry && isWordId(r.q) && wordOfId(r.q) === head) n++
  return n
}

/** 오늘 복습할 단어 수 (한 번도 안 푼 단어 포함) */
export function dueWordCount(save: SaveData, today: string): number {
  const cards = wordCards(save.history)
  return savedWords(save).filter((w) => {
    const c = cards.get(w)
    return !c || (c.due !== null && c.due <= today)
  }).length
}

/**
 * 뜻 맞히기 퀴즈 고르기 (최대 10개):
 * ① 한 번도 안 푼 단어 + 복습 날이 된 단어 → ② 아직 못 외운 단어(칸 낮은 것부터) → ③ 외운 단어
 */
export function buildWordQuiz(dict: WordDict, save: SaveData, today: string, size = WORD_QUIZ_SIZE): ChoiceQuestion[] {
  const cards = wordCards(save.history)
  const words = savedWords(save)
  const rank = (w: string): [number, string, number] => {
    const c = cards.get(w)
    if (!c) return [0, '', 0]
    if (c.due !== null && c.due <= today) return [0, c.due, c.box]
    if (c.box < MASTERED_BOX) return [1, c.due ?? '', c.box]
    return [2, c.lastDay, c.box]
  }
  const ordered = [...words].sort((a, b) => {
    const [ga, da, ba] = rank(a)
    const [gb, db, bb] = rank(b)
    return ga - gb || ba - bb || da.localeCompare(db) || a.localeCompare(b)
  })
  // 방향: 영어→뜻 / 뜻→영어를 번갈아 (같은 단어도 풀 때마다 방향이 바뀐다)
  const out: ChoiceQuestion[] = []
  for (const w of ordered) {
    const reverse = (out.length + timesQuizzed(save.history, w)) % 2 === 1
    const q = makeWordQuestion(dict, w, reverse) ?? makeWordQuestion(dict, w)
    if (q) out.push(q)
    if (out.length === size) break
  }
  return out
}
