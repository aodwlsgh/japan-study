// 단어 코스: 매일 새 단어 10개 배우기 + 잊을 때쯤 다시 풀기(간격 반복).
// - 배운 단어는 save.course.seen 에 "처음 배운 날"과 함께 적는다.
// - 확인 퀴즈는 단어장과 같은 문제 id(word:apple)를 써서, 외운 정도(복습 칸)를 단어장과 함께 쓴다.
import type { CourseLevel, CourseWord } from '../content/course.ts'
import type { ChoiceQuestion } from '../content/types.ts'
import { makeWordQuestion, type WordDict } from '../content/words.ts'
import type { SaveData } from '../storage/save.ts'
import { MASTERED_BOX } from './review.ts'
import { timesQuizzed, wordCards } from './words.ts'

/** 하루에 새로 배우는 단어 수 */
export const COURSE_NEW_PER_DAY = 10
/** 확인 퀴즈 한 판에 나오는 복습 단어 최대 수 (새 단어와 합쳐서) */
export const COURSE_QUIZ_MAX = 20

/** 배운 단어 → 처음 배운 날 */
export function courseSeen(save: SaveData): Record<string, string> {
  const seen = save.course?.seen
  return seen && typeof seen === 'object' ? seen : {}
}

/** 오늘 이미 새로 배운 단어 수 */
export function learnedToday(save: SaveData, today: string): number {
  return Object.values(courseSeen(save)).filter((d) => d === today).length
}

/** 오늘 새로 배울 단어 (코스 순서대로, 하루 10개까지) */
export function newWordsToday(words: CourseWord[], save: SaveData, today: string): CourseWord[] {
  const left = Math.max(0, COURSE_NEW_PER_DAY - learnedToday(save, today))
  if (left === 0) return []
  const seen = courseSeen(save)
  const out: CourseWord[] = []
  for (const w of words) {
    if (seen[w.w]) continue
    out.push(w)
    if (out.length === left) break
  }
  return out
}

/**
 * 오늘 다시 풀 단어: 배웠지만 아직 퀴즈를 안 푼 단어 + 복습 날이 된 단어.
 * 오래 기다린 단어부터, 같으면 코스 순서대로.
 */
export function dueCourseWords(words: CourseWord[], save: SaveData, today: string): string[] {
  const seen = courseSeen(save)
  const cards = wordCards(save.history)
  const order = new Map(words.map((w, i) => [w.w, i]))
  const due: [string, string][] = []
  for (const w of Object.keys(seen)) {
    if (!order.has(w)) continue
    const c = cards.get(w)
    if (!c) due.push([w, ''])
    else if (c.due !== null && c.due <= today) due.push([w, c.due])
  }
  due.sort((a, b) => a[1].localeCompare(b[1]) || order.get(a[0])! - order.get(b[0])!)
  return due.map(([w]) => w)
}

/** 배운 단어로 적기 (이미 배운 단어는 처음 배운 날을 그대로 둔다) */
export function markSeen(save: SaveData, words: string[], today: string): SaveData {
  const seen = { ...courseSeen(save) }
  let changed = false
  for (const w of words) {
    if (seen[w]) continue
    seen[w] = today
    changed = true
  }
  return changed ? { ...save, course: { seen } } : save
}

/**
 * 확인 퀴즈: 방금 배운 단어 먼저, 그다음 복습할 단어 (최대 20개).
 * 방금 배운 단어는 영어 → 뜻, 복습 단어는 풀 때마다 방향을 번갈아.
 */
export function buildCourseQuiz(dict: WordDict, save: SaveData, today: string, fresh: string[], words: CourseWord[]): ChoiceQuestion[] {
  const freshSet = new Set(fresh)
  const list = [...fresh, ...dueCourseWords(words, save, today).filter((w) => !freshSet.has(w))].slice(0, COURSE_QUIZ_MAX)
  const out: ChoiceQuestion[] = []
  for (const w of list) {
    const reverse = !freshSet.has(w) && timesQuizzed(save.history, w) % 2 === 1
    const q = makeWordQuestion(dict, w, reverse) ?? makeWordQuestion(dict, w)
    if (q) out.push(q)
  }
  return out
}

export type CourseLevelProgress = { id: string; title: string; desc: string; total: number; seen: number; mastered: number }

/** 코스 단계별 진도: 배운 단어 수, 다 외운 단어 수(복습 칸 끝까지 간 단어) */
export function courseProgress(levels: CourseLevel[], save: SaveData): CourseLevelProgress[] {
  const seen = courseSeen(save)
  const cards = wordCards(save.history)
  return levels.map((l) => ({
    id: l.id,
    title: l.title,
    desc: l.desc,
    total: l.words.length,
    seen: l.words.filter((w) => seen[w.w]).length,
    mastered: l.words.filter((w) => seen[w.w] && (cards.get(w.w)?.box ?? 0) >= MASTERED_BOX).length,
  }))
}
