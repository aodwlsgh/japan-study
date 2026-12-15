import { describe, expect, it } from 'vitest'
import { starsFor } from './stars.ts'

describe('레슨 별 개수', () => {
  it('기록 없으면 0', () => expect(starsFor(undefined)).toBe(0))
  it('12개 중 11개 이상(90%) → ★3', () => expect(starsFor({ bestCorrect: 11, total: 12 })).toBe(3))
  it('12개 중 9개(75%) → ★2', () => expect(starsFor({ bestCorrect: 9, total: 12 })).toBe(2))
  it('12개 중 5개 → ★1 (끝까지 했으니 최소 1개)', () => expect(starsFor({ bestCorrect: 5, total: 12 })).toBe(1))
})
