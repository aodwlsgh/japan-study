import { describe, expect, it } from 'vitest'
import { createEmptySave, type SaveData } from '../storage/save.ts'
import { isFreshSave, mergeSaves } from './merge.ts'

const T0 = new Date('2026-12-10T10:00:00Z')
function base(): SaveData {
  const s = createEmptySave(T0)
  return {
    ...s,
    xp: 100,
    history: [{ q: 'a', ok: true, at: '2026-12-10T10:00:00Z', retry: false }],
    lessons: { l1: { bestCorrect: 8, total: 10, timesCompleted: 1, lastCompletedAt: '2026-12-10T10:00:00Z' } },
    streak: { count: 3, best: 3, lastDay: '2026-12-10', freezes: 1 },
    daily: { day: '2026-12-10', questDone: false, xp: 30 },
    words: { cat: { addedAt: 'x' }, dog: { addedAt: 'x' } },
    shop: { spent: 40, owned: ['hat-flower'], equipped: { hat: 'hat-flower' } },
  }
}

describe('두 기기 기록 합치기', () => {
  it('양쪽에서 늘어난 경험치와 풀이 기록을 모두 더한다', () => {
    const b = base()
    const l: SaveData = { ...b, xp: 130, history: [...b.history, { q: 'b', ok: true, at: '2026-12-11T09:00:00Z', retry: false }] }
    const r: SaveData = { ...b, xp: 150, history: [...b.history, { q: 'c', ok: false, at: '2026-12-11T08:00:00Z', retry: false }] }
    const m = mergeSaves(b, l, r)
    expect(m.xp).toBe(180)
    expect(m.history.map((h) => h.q)).toEqual(['a', 'c', 'b'])
  })

  it('같은 기록은 두 번 세지 않는다', () => {
    const b = base()
    const m = mergeSaves(b, b, b)
    expect(m.xp).toBe(100)
    expect(m.history).toHaveLength(1)
  })

  it('레슨 기록은 더 잘한 쪽, 연속 학습일은 더 최근 쪽', () => {
    const b = base()
    const l: SaveData = { ...b, lessons: { l1: { ...b.lessons.l1, bestCorrect: 10, timesCompleted: 2 } } }
    const r: SaveData = {
      ...b,
      lessons: { ...b.lessons, l2: { bestCorrect: 5, total: 12, timesCompleted: 1, lastCompletedAt: '2026-12-11T00:00:00Z' } },
      streak: { count: 4, best: 4, lastDay: '2026-12-11', freezes: 1 },
    }
    const m = mergeSaves(b, l, r)
    expect(m.lessons.l1.bestCorrect).toBe(10)
    expect(m.lessons.l2.total).toBe(12)
    expect(m.streak).toEqual({ count: 4, best: 4, lastDay: '2026-12-11', freezes: 1 })
  })

  it('단어장: 새로 담은 건 넣고, 한쪽에서 뺀 건 뺀다', () => {
    const b = base()
    const l: SaveData = { ...b, words: { cat: { addedAt: 'x' }, dog: { addedAt: 'x' }, run: { addedAt: 'y' } } }
    const r: SaveData = { ...b, words: { cat: { addedAt: 'x' } } }
    expect(Object.keys(mergeSaves(b, l, r).words ?? {}).sort()).toEqual(['cat', 'run'])
  })

  it('조개: 양쪽에서 쓴 만큼 모두 빼고, 산 물건은 합친다', () => {
    const b = base()
    const l: SaveData = { ...b, shop: { spent: 80, owned: ['hat-flower', 'glasses-round'], equipped: { hat: 'hat-flower' } } }
    const r: SaveData = { ...b, shop: { spent: 100, owned: ['hat-flower', 'bg-sea'], equipped: { hat: 'hat-flower', bg: 'bg-sea' } } }
    const m = mergeSaves(b, l, r)
    expect(m.shop?.spent).toBe(140)
    expect(m.shop?.owned.sort()).toEqual(['bg-sea', 'glasses-round', 'hat-flower'])
    expect(m.shop?.equipped).toEqual({ hat: 'hat-flower', bg: 'bg-sea' })
  })

  it('설정(목소리)은 이 폰 것을 지킨다', () => {
    const b = base()
    const l: SaveData = { ...b, settings: { sound: true, voice: 'Ava' } }
    const r: SaveData = { ...b, settings: { sound: false, voice: 'Daniel' } }
    expect(mergeSaves(b, l, r).settings).toEqual({ sound: true, voice: 'Ava' })
  })

  it('새 기록인지 알아본다', () => {
    expect(isFreshSave(createEmptySave(T0))).toBe(true)
    expect(isFreshSave(base())).toBe(false)
  })
})

describe('날짜별 경험치 합치기 (주간 랭킹)', () => {
  it('같은 날 두 기기에서 얻은 경험치를 모두 더함', () => {
    const b = { ...base(), xpLog: { '2026-12-10': 30 } }
    const local = { ...b, xpLog: { '2026-12-10': 50 } }
    const remote = { ...b, xpLog: { '2026-12-10': 40, '2026-12-11': 10 } }
    expect(mergeSaves(b, local, remote).xpLog).toEqual({ '2026-12-10': 60, '2026-12-11': 10 })
  })
  it('둘 다 없으면 칸을 만들지 않음', () => {
    expect('xpLog' in mergeSaves(base(), base(), base())).toBe(false)
  })
})

