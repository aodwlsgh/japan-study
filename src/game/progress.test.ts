import { describe, expect, it } from 'vitest'
import type { ChoiceQuestion } from '../content/types.ts'
import { goNext, startSession, submitAnswer, toBookmark, type AnswerRecord, type SessionState } from '../engine/session.ts'
import { createEmptySave, MAX_HEARTS, type SaveData } from '../storage/save.ts'
import {
  answerAndBookmark, applyAnswer, applyCompletion, applyWholeSession, bookmarkKey, createBookmark, finishBookmark, settleOnOpen,
} from './progress.ts'
import { XP } from './level.ts'

const q = (id: string): ChoiceQuestion => ({
  id, type: 'choice', level: 1, prompt: 'p', hint: 'h', explanation: 'e', question: id, choices: ['O', 'X'], answer: 0,
})
const now = new Date(2026, 11, 9, 20, 0)
const tomorrow = new Date(2026, 11, 10, 20, 0)
const right = { kind: 'choice' as const, index: 0 }
const wrong = { kind: 'choice' as const, index: 1 }

/** answers: true=맞힘, false=틀림 순서대로 풀어서 끝낸 세션 */
function play(ids: string[], answers: boolean[]): SessionState {
  let s = startSession(ids.map(q))
  for (const ok of answers) s = goNext(submitAnswer(s, ok ? right : wrong, now))
  return s
}

describe('보상 계산', () => {
  it('레슨 완벽하게 완료: 문제당 10 + 완료 20 + 만점 10, 연속 1일', () => {
    const { save, reward } = applyWholeSession(createEmptySave(now), 'lesson', 'L', play(['a', 'b'], [true, true]), now)
    expect(reward.xp).toBe(10 + 10 + 20 + 10)
    expect(save.xp).toBe(50)
    expect(save.daily.xp).toBe(50)
    expect(save.streak.count).toBe(1)
    expect(save.lessons.L.timesCompleted).toBe(1)
    expect(save.bookmarks).toEqual({})
  })
  it('레슨을 끝내면 하트 +1 (틀려서 줄어든 만큼 일부 돌려줌), 최대 10개는 넘지 않음', () => {
    const start = { ...createEmptySave(now), hearts: 6 }
    const { save, reward } = applyWholeSession(start, 'lesson', 'L', play(['a', 'b'], [false, true, true]), now)
    expect(save.hearts).toBe(6 - 1 + 1)
    expect(reward.heartsGained).toBe(1)
    const full = applyWholeSession(createEmptySave(now), 'lesson', 'L', play(['a'], [true]), now)
    expect(full.save.hearts).toBe(MAX_HEARTS)
    expect(full.reward.heartsGained).toBe(0)
  })
  it('오늘의 퀘스트는 끝내도 하트를 돌려주지 않음 (레슨만)', () => {
    const { save, reward } = applyWholeSession({ ...createEmptySave(now), hearts: 6 }, 'quest', undefined, play(['a'], [true]), now)
    expect(save.hearts).toBe(6)
    expect(reward.heartsGained).toBe(0)
  })
  it('틀렸다가 다시 맞히면 5 XP, 만점 보너스 없음', () => {
    const { reward } = applyWholeSession(createEmptySave(now), 'lesson', 'L', play(['a', 'b'], [false, true, true]), now)
    expect(reward.xp).toBe(10 + 5 + 20)
  })
  it('오늘의 퀘스트는 하루 한 번만 보너스 30', () => {
    const first = applyWholeSession(createEmptySave(now), 'quest', undefined, play(['a'], [true]), now)
    expect(first.reward.questCompletedNow).toBe(true)
    expect(first.reward.xp).toBe(10 + 20 + 10 + 30)
    const second = applyWholeSession(first.save, 'quest', undefined, play(['a'], [true]), now)
    expect(second.reward.questCompletedNow).toBe(false)
    expect(second.reward.xp).toBe(10 + 20 + 10)
  })
  it('얻은 경험치는 날짜별 기록(xpLog)에도 쌓임 (주간 랭킹용)', () => {
    const first = applyWholeSession(createEmptySave(now), 'quest', undefined, play(['a'], [true]), now)
    expect(Object.values(first.save.xpLog ?? {})).toEqual([first.reward.xp])
    expect(first.save.xpLog?.[first.save.daily.day ?? '']).toBe(first.save.daily.xp)
  })
  it('틀리면 하트 -1, 0 아래로는 안 내려감', () => {
    let save: SaveData = { ...createEmptySave(now), hearts: 1 }
    const rec = { q: 'a', ok: false, at: '', retry: false }
    save = applyAnswer(save, rec, 'lesson', now).save
    expect(save.hearts).toBe(0)
    save = applyAnswer(save, rec, 'lesson', now).save
    expect(save.hearts).toBe(0)
  })
  it('하트 충전 퀘스트: 맞힌 만큼 하트 회복 (최대 5), 틀려도 하트 안 줄고 연속일에는 영향 없음', () => {
    const save = { ...createEmptySave(now), hearts: 0 }
    const r = applyWholeSession(save, 'recovery', undefined, play(['a', 'b', 'c'], [true, false, true, true]), now)
    expect(r.save.hearts).toBe(3)
    expect(r.reward.heartsGained).toBe(3)
    expect(r.save.streak.count).toBe(0)
  })
  it('레벨 업 감지', () => {
    const r = applyWholeSession(createEmptySave(now), 'quest', undefined, play(['a', 'b', 'c', 'd', 'e'], [true, true, true, true, true]), now)
    expect(r.reward.levelBefore).toBe(1)
    expect(r.reward.levelAfter).toBe(2)
  })
  it('날이 바뀌면 오늘 기록(퀘스트 완료, 오늘 XP)이 새로 시작', () => {
    const done = applyWholeSession(createEmptySave(now), 'quest', undefined, play(['a'], [true]), now).save
    const next = settleOnOpen(done, tomorrow).save
    expect(next.daily).toEqual({ day: '2026-12-10', questDone: false, xp: 0 })
    expect(next.streak.count).toBe(1)
  })
})

describe('책갈피와 바로 저장', () => {
  const qs = ['a', 'b', 'c', 'd'].map(q)
  const key = bookmarkKey('lesson', 'L')

  /** 레슨 시작 → n문제 맞힘 (문제마다 바로 저장) */
  function startAndAnswer(n: number) {
    let session = startSession(qs)
    let save = createBookmark(createEmptySave(now), 'lesson', 'L', toBookmark(session), now)
    for (let i = 0; i < n; i++) {
      session = submitAnswer(session, right, now)
      save = answerAndBookmark(save, key, session.records.at(-1)!, toBookmark(session), now)
      session = goNext(session)
    }
    return save
  }

  it('3문제 풀고 멈추면: 기록 3개, XP 30, 책갈피는 4번째 문제', () => {
    const save = startAndAnswer(3)
    expect(save.history).toHaveLength(3)
    expect(save.xp).toBe(30)
    expect(save.bookmarks[key].queue.map((x) => x.q)).toEqual(['d'])
    expect(save.bookmarks[key].firstTryCorrect).toBe(3)
    expect(save.lessons.L).toBeUndefined() // 아직 완료 아님
    expect(save.streak.count).toBe(0)
  })

  it('이어서 끝까지 풀면 완료 보너스와 전체 XP가 합쳐서 나옴', () => {
    let save = startAndAnswer(4)
    const result = finishBookmark(save, key, now)!
    save = result.save
    expect(result.reward.xp).toBe(40 + 20 + 10)
    expect(save.lessons.L.bestCorrect).toBe(4)
    expect(save.bookmarks[key]).toBeUndefined()
  })

  it('마지막 문제를 풀고 "계속"을 못 누른 채 앱이 꺼지면, 다음에 열 때 완료 처리', () => {
    const save = startAndAnswer(4)
    expect(save.bookmarks[key].queue).toEqual([])
    const opened = settleOnOpen(save, now).save
    expect(opened.lessons.L.timesCompleted).toBe(1)
    expect(opened.bookmarks[key]).toBeUndefined()
  })

  it('어제 시작한 오늘의 퀘스트 책갈피는 다음 날 버림, 레슨 책갈피는 유지', () => {
    let save = startAndAnswer(2)
    save = createBookmark(save, 'quest', undefined, toBookmark(startSession(qs)), now)
    const opened = settleOnOpen(save, tomorrow).save
    expect(opened.bookmarks.quest).toBeUndefined()
    expect(opened.bookmarks[key]).toBeDefined()
  })
})

describe('복습 계열 (리뷰 테스트 · 오답 다시 풀기)', () => {
  const now = new Date(2026, 11, 10, 12)
  const wrongRec: AnswerRecord = { q: 'x', ok: false, at: now.toISOString(), retry: false }
  const rightRec: AnswerRecord = { q: 'x', ok: true, at: now.toISOString(), retry: false }
  for (const kind of ['review', 'retry'] as const) {
    it(`${kind}: 틀려도 하트가 안 줄고, 맞히면 하트 +1 · XP 10`, () => {
      const base = { ...createEmptySave(now), hearts: 2 }
      expect(applyAnswer(base, wrongRec, kind, now).save.hearts).toBe(2)
      const r = applyAnswer(base, rightRec, kind, now)
      expect(r.save.hearts).toBe(3)
      expect(r.xp).toBe(XP.correct)
    })
    it(`${kind}: 끝까지 하면 완료 보너스와 연속 학습일 인정 (오늘의 퀘스트 완료는 아님)`, () => {
      const r = applyCompletion(createEmptySave(now), { kind, firstTryCorrect: 3, total: 3 }, now)
      expect(r.bonusXp).toBe(XP.lessonComplete + XP.perfectBonus)
      expect(r.save.streak.count).toBe(1)
      expect(r.save.daily.questDone).toBe(false)
    })
  }
  it('하트는 최대 개수(10개)를 넘지 않음', () => {
    expect(MAX_HEARTS).toBe(10)
    expect(applyAnswer({ ...createEmptySave(now), hearts: MAX_HEARTS }, rightRec, 'review', now).save.hearts).toBe(MAX_HEARTS)
    expect(applyAnswer({ ...createEmptySave(now), hearts: 9 }, rightRec, 'review', now).save.hearts).toBe(10)
  })
  it('책갈피 이름이 따로따로', () => {
    expect(bookmarkKey('review')).toBe('review')
    expect(bookmarkKey('retry')).toBe('retry')
  })
})

describe('단계 완료 선물', () => {
  const stages = [{ id: 'stage1', title: '1단계 왕초보 탈출', lessons: ['L1', 'L2'] }]
  const ctx = { stages }

  it('단계의 마지막 레슨을 끝내면 보호권 +1, 보너스 XP 200, 선물 조개 50 (한 번만)', () => {
    let save = applyWholeSession(createEmptySave(now), 'lesson', 'L1', play(['a'], [true]), now, ctx).save
    expect(save.stageRewards).toBeUndefined()
    const freezesBefore = save.streak.freezes
    const r = applyWholeSession(save, 'lesson', 'L2', play(['b'], [true]), now, ctx)
    save = r.save
    expect(r.reward.stagesCleared).toEqual([{ id: 'stage1', title: '1단계 왕초보 탈출', xp: 200, shells: 50, freeze: true }])
    expect(r.reward.xp).toBe(10 + 20 + 10 + 200)
    expect(save.streak.freezes).toBe(freezesBefore + 1)
    expect(save.shop?.bonus).toBe(50)
    expect(save.stageRewards).toEqual(['stage1'])
    expect(r.reward.shells).toBe(Math.floor(save.xp / 10) - Math.floor((save.xp - r.reward.xp) / 10) + 50)
    // 다시 끝내도 선물은 한 번만
    const again = applyWholeSession(save, 'lesson', 'L2', play(['b'], [true]), now, ctx)
    expect(again.reward.stagesCleared).toEqual([])
    expect(again.save.shop?.bonus).toBe(50)
  })

  it('보호권이 이미 2개면 보호권은 그대로, XP와 조개만', () => {
    let save = applyWholeSession(createEmptySave(now), 'lesson', 'L1', play(['a'], [true]), now, ctx).save
    save = { ...save, streak: { ...save.streak, freezes: 2 } }
    const r = applyWholeSession(save, 'lesson', 'L2', play(['b'], [true]), now, ctx)
    expect(r.reward.stagesCleared[0].freeze).toBe(false)
    expect(r.save.streak.freezes).toBe(2)
  })
})

describe('수준 진단 테스트', () => {
  const lesson = (id: string, qid: string) => ({ id, title: id, intro: '', questions: [q(qid)] })
  const units = [
    { id: 'u1', title: '유닛1', lessons: [lesson('A', 'a')] },
    { id: 'u2', title: '유닛2', lessons: [lesson('B', 'b')] },
  ]
  const ctx = { placement: { units, warmup: ['sample'] } }

  it('기록·XP·하트·연속일은 그대로, 맞힌 유닛 레슨만 열림 (다시 도전 없음)', () => {
    const start = { ...createEmptySave(now), hearts: 0 }
    let s = startSession([q('a'), q('b')], { noRetry: true })
    s = goNext(submitAnswer(s, right, now))
    s = goNext(submitAnswer(s, wrong, now))
    expect(s.finished).toBe(true)
    const { save, reward } = applyWholeSession(start, 'placement', undefined, s, now, ctx)
    expect(save.history).toEqual([])
    expect(save.xp).toBe(0)
    expect(save.hearts).toBe(0)
    expect(save.streak.count).toBe(0)
    expect(save.placement?.lessons).toEqual(['sample', 'A'])
    expect(reward.placement?.units.map((u) => u.passed)).toEqual([true, false])
  })

  it('다시 봐도 전에 열린 레슨은 닫히지 않음', () => {
    const first = applyWholeSession(createEmptySave(now), 'placement', undefined, play(['a', 'b'], [true, false]), now, ctx).save
    const second = applyWholeSession(first, 'placement', undefined, play(['a', 'b'], [false, true]), now, ctx).save
    expect(second.placement?.lessons.sort()).toEqual(['A', 'B', 'sample'])
  })
})

describe('따라 말하기 보상', () => {
  const at = (h: number) => new Date(2026, 11, 11, h)
  it('하루 첫 번째는 +30 XP, 그다음은 +10 XP, 연속 학습일 인정', async () => {
    const { applySpeakCompletion } = await import('./progress.ts')
    const s0 = createEmptySave(at(9))
    const a = applySpeakCompletion(s0, 5, at(10))!
    expect(a.reward.xp).toBe(30)
    expect(a.reward.first).toBe(true)
    expect(a.save.xp).toBe(s0.xp + 30)
    expect(a.save.daily.speakDone).toBe(true)
    expect(a.save.streak.lastDay).toBe('2026-12-11')
    const b = applySpeakCompletion(a.save, 3, at(12))!
    expect(b.reward.xp).toBe(10)
    expect(b.reward.first).toBe(false)
    // 다음 날은 다시 +30
    expect(applySpeakCompletion(b.save, 5, new Date(2026, 11, 12, 10))!.reward.xp).toBe(30)
  })
  it('3문장보다 적게 말하면 보상 없음', async () => {
    const { applySpeakCompletion } = await import('./progress.ts')
    expect(applySpeakCompletion(createEmptySave(at(9)), 2, at(10))).toBeNull()
  })
})
