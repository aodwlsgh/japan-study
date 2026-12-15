import { describe, expect, it } from 'vitest'
import { levelInfo, xpForLevel } from './level.ts'

describe('레벨', () => {
  it('필요 XP: 2레벨 100, 3레벨 300, 5레벨 1000', () => {
    expect(xpForLevel(1)).toBe(0)
    expect(xpForLevel(2)).toBe(100)
    expect(xpForLevel(3)).toBe(300)
    expect(xpForLevel(5)).toBe(1000)
  })
  it('XP로 레벨 계산', () => {
    expect(levelInfo(0)).toEqual({ level: 1, current: 0, needed: 100 })
    expect(levelInfo(99).level).toBe(1)
    expect(levelInfo(100)).toEqual({ level: 2, current: 0, needed: 200 })
    expect(levelInfo(350)).toEqual({ level: 3, current: 50, needed: 300 })
  })
})
