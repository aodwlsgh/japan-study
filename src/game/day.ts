// "하루"를 계산한다. 하루의 시작은 새벽 4시 (밤늦게 공부해도 같은 날로 쳐 주기 위해).

export const DAY_START_HOUR = 4

/** 날짜 이름표 'YYYY-MM-DD'. 새벽 0시~3시 59분은 전날로 친다 */
export function dayKey(date: Date): string {
  const shifted = new Date(date.getTime())
  shifted.setHours(shifted.getHours() - DAY_START_HOUR)
  const y = shifted.getFullYear()
  const m = String(shifted.getMonth() + 1).padStart(2, '0')
  const d = String(shifted.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function keyToUtc(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** 두 날짜 이름표 사이가 며칠인지 (to - from) */
export function daysBetween(from: string, to: string): number {
  return Math.round((keyToUtc(to) - keyToUtc(from)) / 86_400_000)
}

/** 하루 전 날짜 이름표 */
export function previousDay(key: string): string {
  const t = new Date(keyToUtc(key) - 86_400_000)
  return t.toISOString().slice(0, 10)
}
