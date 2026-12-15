import { describe, expect, it } from 'vitest'
import {
  CORRUPT_PREFIX, MAX_HEARTS, MAX_HISTORY, STORAGE_KEY, addAnswers, completeLesson, createEmptySave, loadSave, migrate, writeSave,
  type KeyValueStore,
} from './save.ts'

const now = new Date('2026-12-09T10:00:00Z')

function fakeStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v
    },
  }
}

describe('저장과 불러오기', () => {
  it('처음 쓰는 사람: 빈 기록으로 시작', () => {
    const { data, recovered } = loadSave(fakeStore(), now)
    expect(data).toEqual(createEmptySave(now))
    expect(recovered).toBe(false)
  })

  it('저장한 것을 그대로 다시 불러옴', () => {
    const store = fakeStore()
    let data = createEmptySave(now)
    data = addAnswers(data, [{ q: 'a', ok: true, at: now.toISOString(), retry: false }])
    data = completeLesson(data, 'sample', 8, 10, now)
    expect(writeSave(store, data)).toBe(true)
    expect(loadSave(store, now).data).toEqual(data)
  })

  it('망가진 데이터는 지우지 않고 따로 보관한 뒤 새로 시작', () => {
    const store = fakeStore({ [STORAGE_KEY]: '{망가진' })
    const { data, recovered } = loadSave(store, now)
    expect(recovered).toBe(true)
    expect(data.history).toEqual([])
    expect(store.data[CORRUPT_PREFIX + now.toISOString()]).toBe('{망가진')
  })

  it('1번 양식 일기장을 2번 양식으로 이사 (기록은 그대로, 맞힌 만큼 XP)', () => {
    const v1 = {
      version: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
      history: [
        { q: 'a', ok: true, at: '2026-12-01T00:00:00.000Z', retry: false },
        { q: 'b', ok: false, at: '2026-12-01T00:00:00.000Z', retry: false },
        { q: 'b', ok: true, at: '2026-12-01T00:00:00.000Z', retry: true },
      ],
      lessons: { sample: { bestCorrect: 1, total: 2, timesCompleted: 1, lastCompletedAt: '2026-12-01T00:00:00.000Z' } },
    }
    const store = fakeStore({ [STORAGE_KEY]: JSON.stringify(v1) })
    const { data, recovered } = loadSave(store, now)
    expect(recovered).toBe(false)
    expect(data.version).toBe(2)
    expect(data.history).toEqual(v1.history)
    expect(data.lessons).toEqual(v1.lessons)
    expect(data.xp).toBe(15)
    expect(data.hearts).toBe(MAX_HEARTS)
    expect(data.streak.freezes).toBe(1)
    expect(data.settings.sound).toBe(true)
  })

  it('책갈피 칸이 없는 2번 양식(v0.3.0)도 빈 책갈피를 붙여서 불러옴', () => {
    const old = { ...createEmptySave(now) } as Record<string, unknown>
    delete old.bookmarks
    const store = fakeStore({ [STORAGE_KEY]: JSON.stringify(old) })
    const { data, recovered } = loadSave(store, now)
    expect(recovered).toBe(false)
    expect(data.bookmarks).toEqual({})
  })

  it('모르는 버전은 알아볼 수 없는 데이터로 처리', () => {
    expect(migrate({ version: 99 })).toBeNull()
    expect(migrate(null)).toBeNull()
    expect(migrate({ version: 1, createdAt: 'x', history: 'nope', lessons: {} })).toBeNull()
  })

  it('서랍이 꽉 차서 저장 실패하면 false', () => {
    const store: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    expect(writeSave(store, createEmptySave(now))).toBe(false)
  })

  it('풀이 기록은 최근 MAX_HISTORY개만 남김', () => {
    const many = Array.from({ length: MAX_HISTORY + 5 }, (_, i) => ({ q: `q${i}`, ok: true, at: '', retry: false }))
    const data = addAnswers(createEmptySave(now), many)
    expect(data.history).toHaveLength(MAX_HISTORY)
    expect(data.history[0].q).toBe('q5')
  })

  it('레슨 최고 기록은 더 높은 점수로만 바뀜', () => {
    let data = completeLesson(createEmptySave(now), 'sample', 7, 10, now)
    data = completeLesson(data, 'sample', 5, 10, now)
    expect(data.lessons.sample).toMatchObject({ bestCorrect: 7, timesCompleted: 2 })
  })
})

describe('오래 써도 저장 공간이 넘치지 않는지 (Phase 8)', () => {
  it(`기록이 ${MAX_HISTORY}개로 꽉 차도 저장 데이터는 1MB보다 작다 (폰 서랍은 약 5MB)`, () => {
    const start = Date.parse('2026-01-01T09:00:00Z')
    const records = Array.from({ length: MAX_HISTORY + 300 }, (_, i) => ({
      q: `s4-notice-${String(i % 999).padStart(3, '0')}`,
      ok: i % 3 !== 0,
      at: new Date(start + i * 60_000).toISOString(),
      retry: i % 7 === 0,
    }))
    const full = addAnswers(createEmptySave(new Date(start)), records)
    expect(full.history).toHaveLength(MAX_HISTORY)
    // 넘친 기록은 가장 오래된 것부터 빠진다
    expect(full.history[0].at).toBe(records[300].at)
    const bytes = new TextEncoder().encode(JSON.stringify(full)).length
    expect(bytes).toBeLessThan(1_000_000)
  })
})
