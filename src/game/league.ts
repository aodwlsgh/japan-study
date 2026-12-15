// 주간 친구 랭킹: 이번 주(월요일 새벽 4시 ~ 다음 월요일 새벽 4시)에 얻은 경험치로 순위를 매긴다.
// 순위표는 창고(Supabase)가 각자 올린 기록의 "날짜별 경험치(xpLog)"를 더해서 만든다.
import type { SaveData } from '../storage/save.ts'
import { daysBetween } from './day.ts'

/** 이번 주가 시작한 월요일의 날짜 이름표 ('YYYY-MM-DD') */
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const back = (date.getUTCDay() + 6) % 7 // 월요일이면 0, 일요일이면 6
  date.setUTCDate(date.getUTCDate() - back)
  return date.toISOString().slice(0, 10)
}

/** 이번 주에 얻은 경험치 */
export function weekXp(save: SaveData, day: string): number {
  const start = weekStart(day)
  return Object.entries(save.xpLog ?? {})
    .filter(([k]) => k >= start && daysBetween(start, k) < 7)
    .reduce((sum, [, xp]) => sum + xp, 0)
}

/** 이번 주가 끝날 때까지 남은 날 (월요일이면 7, 일요일이면 1) */
export function daysLeftInWeek(day: string): number {
  return 7 - daysBetween(weekStart(day), day)
}

/** 랭킹에 참여하는지 (B: 기본은 참여, 마이 탭에서 끌 수 있음) */
export function inLeague(save: SaveData): boolean {
  return save.settings.leagueOff !== true
}

export type LeagueRow = { loginId: string; xp: number; me: boolean }

/** 창고 순위표 + 이 폰에서 방금 얻은 경험치를 합쳐서 다시 줄 세우기 */
export function withMyXp(rows: LeagueRow[], loginId: string, myXp: number): LeagueRow[] {
  const others = rows.filter((r) => !r.me && r.loginId !== loginId)
  const mine = rows.find((r) => r.me || r.loginId === loginId)
  const me: LeagueRow = { loginId, xp: Math.max(myXp, mine?.xp ?? 0), me: true }
  return [...others, me].sort((a, b) => b.xp - a.xp || (a.me ? -1 : b.me ? 1 : a.loginId.localeCompare(b.loginId)))
}
