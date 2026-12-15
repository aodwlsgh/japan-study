import { describe, expect, it } from 'vitest'
import { DEFAULT_HOUR, REMINDER_HOURS, hourLabel, loadReminder } from './push.ts'

describe('공부 알림', () => {
  it('시간 이름이 쉬운 말로 나온다', () => {
    expect(hourLabel(7)).toBe('오전 7시')
    expect(hourLabel(12)).toBe('낮 12시')
    expect(hourLabel(15)).toBe('오후 3시')
    expect(hourLabel(21)).toBe('저녁 9시')
  })
  it('고를 수 있는 시간은 7시~23시, 기본은 저녁 9시', () => {
    expect(REMINDER_HOURS[0]).toBe(7)
    expect(REMINDER_HOURS.at(-1)).toBe(23)
    expect(DEFAULT_HOUR).toBe(21)
  })
  it('저장된 알림 설정을 읽고, 망가졌으면 없는 것으로 친다', () => {
    const store = (v: string | null) => ({ getItem: () => v, setItem: () => {} })
    expect(loadReminder(store('{"endpoint":"e","hour":20}'))).toEqual({ endpoint: 'e', hour: 20 })
    expect(loadReminder(store('{망가짐'))).toBeNull()
    expect(loadReminder(store(null))).toBeNull()
  })
})
