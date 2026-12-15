import { describe, expect, it } from 'vitest'
import { dayKey, daysBetween, previousDay } from './day.ts'

describe('하루 계산 (새벽 4시 기준)', () => {
  it('새벽 3시 59분은 전날', () => {
    expect(dayKey(new Date(2026, 11, 10, 3, 59))).toBe('2026-12-09')
  })
  it('새벽 4시 정각부터는 그날', () => {
    expect(dayKey(new Date(2026, 11, 10, 4, 0))).toBe('2026-12-10')
  })
  it('밤 11시는 그날', () => {
    expect(dayKey(new Date(2026, 11, 10, 23, 0))).toBe('2026-12-10')
  })
  it('1월 1일 새벽 2시는 작년 12월 31일', () => {
    expect(dayKey(new Date(2027, 0, 1, 2, 0))).toBe('2026-12-31')
  })
  it('날짜 사이 계산', () => {
    expect(daysBetween('2026-12-09', '2026-12-10')).toBe(1)
    expect(daysBetween('2026-12-31', '2027-01-02')).toBe(2)
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1)
    expect(previousDay('2027-01-01')).toBe('2026-12-31')
  })
})
