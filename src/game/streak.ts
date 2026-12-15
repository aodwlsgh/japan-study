// 연속 학습일(스트릭)과 보호권(프리즈) 계산.
// - 레슨이나 퀘스트를 하나라도 끝내면 그날은 "공부한 날"
// - 하루를 빼먹으면 보호권이 자동으로 쓰여서 연속 기록을 지켜 준다 (빼먹은 날 수만큼 필요)
// - 보호권은 처음에 1개, 7일 연속마다 1개씩 생긴다 (최대 2개)
import { daysBetween, previousDay } from './day.ts'

export const MAX_FREEZES = 2
export const FREEZE_EVERY_DAYS = 7

export type Streak = {
  count: number
  best: number
  /** 마지막으로 공부한 날 (없으면 null) */
  lastDay: string | null
  freezes: number
}

export type StreakEvent =
  | { kind: 'freeze-used'; used: number }
  | { kind: 'broken'; previous: number }
  | { kind: 'extended'; count: number }
  | { kind: 'freeze-earned' }

export function newStreak(): Streak {
  return { count: 0, best: 0, lastDay: null, freezes: 1 }
}

/** 앱을 열 때: 빼먹은 날이 있으면 보호권을 쓰거나 기록을 0으로 */
export function settleStreak(streak: Streak, today: string): { streak: Streak; events: StreakEvent[] } {
  if (!streak.lastDay || streak.count === 0) return { streak, events: [] }
  const gap = daysBetween(streak.lastDay, today)
  if (gap <= 1) return { streak, events: [] }
  const missed = gap - 1
  if (streak.freezes >= missed) {
    return {
      // 어제 공부한 것으로 쳐서, 오늘 공부하면 기록이 이어진다
      streak: { ...streak, freezes: streak.freezes - missed, lastDay: previousDay(today) },
      events: [{ kind: 'freeze-used', used: missed }],
    }
  }
  return { streak: { ...streak, count: 0, lastDay: null }, events: [{ kind: 'broken', previous: streak.count }] }
}

/** 레슨/퀘스트를 끝냈을 때: 오늘을 공부한 날로 기록 */
export function recordStudyDay(streak: Streak, today: string): { streak: Streak; events: StreakEvent[] } {
  if (streak.lastDay === today) return { streak, events: [] }
  const continues = streak.lastDay !== null && daysBetween(streak.lastDay, today) === 1
  const count = continues ? streak.count + 1 : 1
  const events: StreakEvent[] = [{ kind: 'extended', count }]
  let freezes = streak.freezes
  if (count % FREEZE_EVERY_DAYS === 0 && freezes < MAX_FREEZES) {
    freezes++
    events.push({ kind: 'freeze-earned' })
  }
  return { streak: { count, best: Math.max(streak.best, count), lastDay: today, freezes }, events }
}
