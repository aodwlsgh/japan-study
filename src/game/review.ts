// 복습 일정 (라이트너 상자 = 단어 카드를 상자 칸에 옮겨 가며 외우는 방법)
//
//  틀림 → 0번 칸: 1일 뒤 다시
//  맞힘 → 1번 칸: 3일 뒤 → 2번 칸: 7일 뒤 → 3번 칸: 14일 뒤 → 4번 칸: 30일 뒤
//  4번 칸에서 또 맞히면 "완벽히 외움"(졸업). 중간에 한 번이라도 틀리면 0번 칸으로.
//
// 일정은 따로 저장하지 않고, 풀이 기록(history)에서 매번 다시 계산한다.
// 그래서 저장 양식을 바꿀 필요가 없고, 기록과 일정이 어긋날 일도 없다.
import type { AnswerRecord } from '../engine/session.ts'
import { dayKey } from './day.ts'
import { addDays } from './stats.ts'

/** 칸 번호별로 며칠 뒤에 다시 낼지 */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const
/** 이 칸에 도착하면 졸업 */
export const MASTERED_BOX = REVIEW_INTERVALS.length

export type ReviewCard = {
  q: string
  /** 0~4: 복습 칸, 5: 졸업 */
  box: number
  /** 다시 낼 날 (졸업하면 null) */
  due: string | null
  /** 마지막으로 푼 날 */
  lastDay: string
}

/** 풀이 기록을 처음부터 따라가며 문제마다 복습 카드를 만든다 */
export function reviewCards(history: AnswerRecord[]): Map<string, ReviewCard> {
  const cards = new Map<string, ReviewCard>()
  const ordered = history.filter((r) => !r.retry).sort((a, b) => a.at.localeCompare(b.at))
  for (const r of ordered) {
    const day = dayKey(new Date(r.at))
    const card = cards.get(r.q)
    cards.set(r.q, nextCard(card, r.q, r.ok, day))
  }
  return cards
}

function nextCard(card: ReviewCard | undefined, q: string, ok: boolean, day: string): ReviewCard {
  if (!ok) return { q, box: 0, due: addDays(day, REVIEW_INTERVALS[0]), lastDay: day }
  if (!card) return { q, box: 1, due: addDays(day, REVIEW_INTERVALS[1]), lastDay: day }
  // 날짜가 되기 전에 미리 맞힌 것은 칸을 올리지 않는다 (진짜로 오래 기억했는지 봐야 하니까)
  if (card.due === null || day < card.due) return { ...card, lastDay: day }
  const box = card.box + 1
  if (box >= MASTERED_BOX) return { q, box: MASTERED_BOX, due: null, lastDay: day }
  return { q, box, due: addDays(day, REVIEW_INTERVALS[box]), lastDay: day }
}

/** 오늘(또는 그 전에) 복습할 날이 된 카드. 오래 기다린 것, 낮은 칸부터 */
export function dueCards(cards: Map<string, ReviewCard>, today: string): ReviewCard[] {
  return [...cards.values()]
    .filter((c) => c.due !== null && c.due <= today)
    .sort((a, b) => a.due!.localeCompare(b.due!) || a.box - b.box)
}

/** 아직 졸업 못 한 카드 중 약한 것부터 (칸이 낮은 것, 최근에 푼 것) */
export function weakCards(cards: Map<string, ReviewCard>): ReviewCard[] {
  return [...cards.values()]
    .filter((c) => c.box < MASTERED_BOX)
    .sort((a, b) => a.box - b.box || b.lastDay.localeCompare(a.lastDay))
}

/** 화면에 보여 줄 다음 복습 안내 */
export function scheduleText(card: ReviewCard | undefined, today: string): string {
  if (!card) return ''
  if (card.due === null) return '완벽히 외웠어요'
  if (card.due <= today) return '오늘 복습'
  const [y1, m1, d1] = today.split('-').map(Number)
  const [y2, m2, d2] = card.due.split('-').map(Number)
  const days = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
  return days === 1 ? '내일 복습' : `${days}일 뒤 복습`
}

/** 칸별 카드 수 (0~4번 칸 + 졸업) */
export function boxCounts(cards: Map<string, ReviewCard>): number[] {
  const counts = Array(MASTERED_BOX + 1).fill(0) as number[]
  for (const c of cards.values()) counts[c.box]++
  return counts
}
