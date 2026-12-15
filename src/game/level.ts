// XP(경험치)와 레벨 계산.
// 레벨 n이 되려면 누적 XP가 50 × (n-1) × n 이상: 2레벨 100, 3레벨 300, 4레벨 600, 5레벨 1000 …

export const XP = {
  correct: 10,
  retryCorrect: 5,
  lessonComplete: 20,
  perfectBonus: 10,
  questComplete: 30,
  recoveryCorrect: 5,
  /** 따라 말하기: 하루 첫 번째 / 그다음부터 */
  speakFirst: 30,
  speakAgain: 10,
} as const

export function xpForLevel(level: number): number {
  return 50 * (level - 1) * level
}

export type LevelInfo = {
  level: number
  /** 이번 레벨 안에서 모은 XP */
  current: number
  /** 다음 레벨까지 이번 레벨에서 필요한 XP 전체 */
  needed: number
}

export function levelInfo(totalXp: number): LevelInfo {
  let level = 1
  while (totalXp >= xpForLevel(level + 1)) level++
  const base = xpForLevel(level)
  return { level, current: totalXp - base, needed: xpForLevel(level + 1) - base }
}
