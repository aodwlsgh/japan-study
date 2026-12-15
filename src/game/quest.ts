// 오늘의 퀘스트, 복습 퀘스트, 하트 충전 퀘스트에 낼 문제를 고른다.
import type { Question } from '../content/types.ts'
import type { AnswerRecord } from '../engine/session.ts'
import type { Random } from '../engine/grade.ts'
import { dueCards, reviewCards, weakCards } from './review.ts'
import { wrongNotes } from './stats.ts'

export const DAILY_QUEST_SIZE = 15
export const REVIEW_IN_QUEST = 5
export const REVIEW_QUEST_SIZE = 15
export const RECOVERY_QUEST_SIZE = 10
/** 오늘의 퀘스트에 꼭 넣을 듣기 문제 수 (있는 만큼) */
export const LISTEN_IN_QUEST = 3

/** 난이도 조절에 쓰는 최근 풀이 수 */
export const RECENT_FOR_LEVEL = 20

type Seen = { lastAt: string; lastOk: boolean }

function lastSeen(history: AnswerRecord[]): Map<string, Seen> {
  const map = new Map<string, Seen>()
  for (const r of history) map.set(r.q, { lastAt: r.at, lastOk: r.ok })
  return map
}

/** 마지막으로 틀린 문제들 (최근에 틀린 것부터) */
function recentlyWrong(pool: Question[], seen: Map<string, Seen>): Question[] {
  return pool
    .filter((q) => seen.get(q.id)?.lastOk === false)
    .sort((a, b) => seen.get(b.id)!.lastAt.localeCompare(seen.get(a.id)!.lastAt))
}

/** 오래전에 푼 것부터 */
function oldestSeenFirst(pool: Question[], seen: Map<string, Seen>): Question[] {
  return pool
    .filter((q) => seen.has(q.id))
    .sort((a, b) => seen.get(a.id)!.lastAt.localeCompare(seen.get(b.id)!.lastAt))
}

function takeUnique(groups: Question[][], size: number): Question[] {
  const out: Question[] = []
  const used = new Set<string>()
  for (const group of groups) {
    for (const q of group) {
      if (out.length >= size) return out
      if (used.has(q.id)) continue
      used.add(q.id)
      out.push(q)
    }
  }
  return out
}

/** 복습 문제를 새 문제 사이사이에 섞는다 */
function interleave(fresh: Question[], review: Question[], random: Random): Question[] {
  const out = [...fresh]
  for (const q of review) {
    const at = Math.floor(random() * (out.length + 1))
    out.splice(at, 0, q)
  }
  return out
}

/** 카드 목록을 문제 목록으로 (지금 열려 있는 문제만) */
function toQuestions(ids: string[], pool: Question[]): Question[] {
  const byId = new Map(pool.map((q) => [q.id, q]))
  return ids.map((id) => byId.get(id)).filter((q): q is Question => q !== undefined)
}

/** 오늘 복습할 날이 된 문제들 */
export function dueQuestions(pool: Question[], history: AnswerRecord[], today: string): Question[] {
  return toQuestions(dueCards(reviewCards(history), today).map((c) => c.q), pool)
}

export type Difficulty = 'easier' | 'normal' | 'harder'

/**
 * 난이도 자동 조절: 최근 20문제(처음 푼 것만)의 정답률을 본다.
 * 85% 이상이면 어려운 문제 먼저, 60% 미만이면 쉬운 문제 먼저. 5문제 미만이면 보통.
 */
export function difficultyFor(history: AnswerRecord[]): { level: Difficulty; rate: number | null } {
  // 단어장 퀴즈(word:…)는 빼고 일반 문제만으로 잰다
  const recent = history.filter((r) => !r.retry && !r.q.startsWith('word:')).slice(-RECENT_FOR_LEVEL)
  if (recent.length < 5) return { level: 'normal', rate: null }
  const rate = recent.filter((r) => r.ok).length / recent.length
  return { level: rate >= 0.85 ? 'harder' : rate < 0.6 ? 'easier' : 'normal', rate }
}

/** 새 문제 순서를 난이도에 맞게 바꾼다 (같은 난이도끼리는 원래 순서 유지) */
function orderByDifficulty(questions: Question[], level: Difficulty): Question[] {
  if (level === 'normal') return questions
  const dir = level === 'harder' ? -1 : 1
  return questions
    .map((q, i) => ({ q, i }))
    .sort((a, b) => dir * (a.q.level - b.q.level) || a.i - b.i)
    .map((x) => x.q)
}

/**
 * 오늘의 퀘스트: 복습 날이 된 문제 최대 5개 + 안 풀어 본 문제(난이도 조절) + 오래전에 푼 문제, 합쳐서 최대 15개.
 * pool은 지금 열려 있는 레슨들의 문제 (커리큘럼 순서).
 */
export function buildDailyQuest(
  pool: Question[],
  history: AnswerRecord[],
  random: Random,
  today: string,
  size = DAILY_QUEST_SIZE,
): Question[] {
  const seen = lastSeen(history)
  const review = dueQuestions(pool, history, today).slice(0, REVIEW_IN_QUEST)
  const reviewIds = new Set(review.map((q) => q.id))
  const unseen = orderByDifficulty(
    pool.filter((q) => !seen.has(q.id)),
    difficultyFor(history).level,
  )
  const old = oldestSeenFirst(pool, seen).filter((q) => !reviewIds.has(q.id))
  const fresh = takeUnique([unseen, old], size - review.length)
  return ensureListening(interleave(fresh, review, random), pool, seen, reviewIds)
}

/**
 * 듣기 문제가 LISTEN_IN_QUEST개보다 적으면, 듣기 문제로 몇 개를 바꿔 넣는다.
 * 안 풀어 본 듣기 문제 → 오래전에 푼 듣기 문제 순서로 고르고,
 * 복습 문제는 빼지 않으며, 바꿀 자리는 퀘스트 전체에 고르게 퍼뜨린다.
 */
function ensureListening(quest: Question[], pool: Question[], seen: Map<string, Seen>, keep: Set<string>): Question[] {
  const need = LISTEN_IN_QUEST - quest.filter((q) => q.type === 'listen').length
  if (need <= 0) return quest
  const inQuest = new Set(quest.map((q) => q.id))
  const listens = pool.filter((q) => q.type === 'listen' && !inQuest.has(q.id))
  const candidates = takeUnique(
    [listens.filter((q) => !seen.has(q.id)), oldestSeenFirst(listens, seen)],
    need,
  )
  if (candidates.length === 0) return quest
  const out = [...quest]
  // 남는 자리가 있으면(문제가 적은 날) 그냥 뒤에 붙이지 않고, 바꿀 수 있는 자리부터 고르게 바꾼다
  const slots = out.map((_, i) => i).filter((i) => out[i].type !== 'listen' && !keep.has(out[i].id))
  candidates.forEach((c, k) => {
    if (slots.length === 0) return
    const pos = Math.min(slots.length - 1, Math.floor(((k + 1) * slots.length) / (candidates.length + 1)))
    out[slots[pos]] = c
    slots.splice(pos, 1)
  })
  return out
}

/** 복습 퀘스트(리뷰 테스트): 복습 날이 된 문제만, 최대 15개 */
export function buildReviewQuest(pool: Question[], history: AnswerRecord[], today: string, size = REVIEW_QUEST_SIZE): Question[] {
  return dueQuestions(pool, history, today).slice(0, size)
}

/** 오답노트 "다시 풀기": 틀린 뒤 아직 다른 판에서 다시 못 맞힌 문제들, 최근에 틀린 것부터 */
export function buildWrongRetryQuest(pool: Question[], history: AnswerRecord[], size = REVIEW_QUEST_SIZE): Question[] {
  const ids = wrongNotes(history).filter((n) => !n.fixed).map((n) => n.q)
  return toQuestions(ids, pool).slice(0, size)
}

/**
 * 하트 충전 퀘스트: 복습 날이 된 문제 → 약한 문제(낮은 칸) → 최근에 틀린 문제 → 오래전에 푼 문제 → 아무 문제
 */
export function buildRecoveryQuest(
  pool: Question[],
  history: AnswerRecord[],
  today: string,
  size = RECOVERY_QUEST_SIZE,
): Question[] {
  const seen = lastSeen(history)
  const weak = toQuestions(weakCards(reviewCards(history)).map((c) => c.q), pool)
  return takeUnique(
    [dueQuestions(pool, history, today), weak, recentlyWrong(pool, seen), oldestSeenFirst(pool, seen), pool],
    size,
  )
}

/** 난이도를 화면에 보여 줄 글자 (기죽지 않게 응원하는 말투로) */
export function difficultyLabel(d: { level: Difficulty; rate: number | null }): {
  icon: string
  name: string
  note: string
} {
  const names = { easier: ['🌱', '쉽게'], normal: ['🙂', '보통'], harder: ['🔥', '어렵게'] } as const
  const [icon, name] = names[d.level]
  if (d.rate === null) return { icon, name, note: '5문제를 풀면 난이도가 맞춰져요' }
  const pct = `최근 정답률 ${Math.round(d.rate * 100)}%`
  const cheer = { easier: '기초부터 탄탄하게!', normal: '딱 좋은 속도예요', harder: '실력이 쑥쑥!' }[d.level]
  return { icon, name, note: `${pct} · ${cheer}` }
}
