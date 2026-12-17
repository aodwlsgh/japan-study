// 게임 진행을 일기장(SaveData)에 반영하는 계산들. 화면과 분리해서 테스트할 수 있게 한다.
// 원칙: 문제를 하나 풀 때마다 바로 저장한다 (중간에 앱이 꺼져도 잃어버리지 않게).
import type { AnswerRecord, Bookmark, SessionState } from '../engine/session.ts'
import { addAnswers, completeLesson, MAX_HEARTS, type SaveData, type SavedBookmark } from '../storage/save.ts'
import { dayKey } from './day.ts'
import { levelInfo, XP } from './level.ts'
import { placementOutcome, type PlacementOutcome, type PlacementUnit } from './placement.ts'
import type { MockPart } from '../content/mock.ts'
import type { MockResult } from '../storage/save.ts'
import { addMockResult, estimateN5, mockResults, partScores, scoreMock, type MockEstimate, type PartScore } from './mock.ts'
import { MAX_FREEZES, recordStudyDay, settleStreak, type StreakEvent } from './streak.ts'
import { addBonusShells, shellsGained } from './shop.ts'

/**
 * lesson: 학습 지도의 레슨 / quest: 오늘의 퀘스트 / recovery: 하트 충전 퀘스트
 * review: 리뷰 테스트(복습 날이 된 문제) / retry: 오답노트 다시 풀기 / words: 단어장 뜻 맞히기
 * weak: 약점 리포트의 레슨별 약점 연습 / placement: 수준 진단 테스트 / course: 단어 코스 확인 퀴즈
 * mock: 미니 모의고사
 */
export type SessionKind = 'lesson' | 'quest' | 'recovery' | 'review' | 'retry' | 'words' | 'weak' | 'placement' | 'course' | 'mock'

/** 복습 계열: 틀려도 하트가 줄지 않고, 맞히면 하트 +1 (최대 5개) */
export function isReviewKind(kind: SessionKind): boolean {
  return kind === 'recovery' || kind === 'review' || kind === 'retry' || kind === 'words' || kind === 'weak' || kind === 'course'
}

/** 시험 계열: 수준 진단 테스트와 미니 모의고사. 하트·풀이 기록·문제 XP 없이 결과만 모은다 */
export function isTestKind(kind: SessionKind): boolean {
  return kind === 'placement' || kind === 'mock'
}

/** 하트를 쓰는 판인지: 복습 계열과 시험 계열은 하트가 줄지 않는다 (0개여도 시작 가능) */
export function usesHearts(kind: SessionKind): boolean {
  return !isReviewKind(kind) && !isTestKind(kind)
}

/** 레슨을 끝까지 풀면 돌려주는 하트 (최대 개수는 넘지 않음) */
export const LESSON_HEART_BONUS = 1

/** 단계를 처음 다 끝냈을 때 선물 */
export const STAGE_CLEAR_XP = 200
export const STAGE_CLEAR_SHELLS = 50

export type StageInfo = { id: string; title: string; lessons: string[] }
export type StageClear = { id: string; title: string; xp: number; shells: number; freeze: boolean }

/** 끝낼 때 필요한 학습 지도 정보 (단계 완료 선물, 수준 진단 결과 계산용) */
export type FinishContext = {
  stages?: StageInfo[]
  placement?: { units: PlacementUnit[]; warmup: string[] }
  /** 미니 모의고사: 문제 id → 파트 */
  mock?: { parts: Record<string, MockPart> }
}

/** 미니 모의고사 결과 (결과 화면용) */
export type MockOutcome = { result: MockResult; estimate: MockEstimate; parts: PartScore[]; previous?: MockResult }

export type Reward = {
  xp: number
  levelBefore: number
  levelAfter: number
  heartsGained: number
  streakEvents: StreakEvent[]
  /** 오늘의 퀘스트를 이번에 처음 완료했는지 */
  questCompletedNow: boolean
  /** 이번 판에서 새로 모은 조개 (10 XP = 1개, 단계 완료 선물 조개 포함) */
  shells: number
  /** 이번에 처음 다 끝낸 단계 (선물 내용) */
  stagesCleared: StageClear[]
  /** 수준 진단 테스트 결과 */
  placement?: PlacementOutcome
  /** 미니 모의고사 결과 */
  mock?: MockOutcome
}

/**
 * 레슨을 모두 끝낸 단계의 선물을 아직 안 받았으면 준다: 보호권 +1(최대 2개), 보너스 XP, 선물 조개.
 * (준비 중이라 레슨이 없는 단계는 끝낼 수 없다)
 */
export function grantStageRewards(save: SaveData, stages: StageInfo[] = []): { save: SaveData; cleared: StageClear[] } {
  const got = new Set(save.stageRewards ?? [])
  let next = save
  const cleared: StageClear[] = []
  for (const st of stages) {
    if (got.has(st.id) || st.lessons.length === 0 || !st.lessons.every((id) => next.lessons[id])) continue
    const freeze = next.streak.freezes < MAX_FREEZES
    next = {
      ...next,
      xp: next.xp + STAGE_CLEAR_XP,
      streak: freeze ? { ...next.streak, freezes: next.streak.freezes + 1 } : next.streak,
      stageRewards: [...(next.stageRewards ?? []), st.id],
    }
    next = addBonusShells(next, STAGE_CLEAR_SHELLS)
    cleared.push({ id: st.id, title: st.title, xp: STAGE_CLEAR_XP, shells: STAGE_CLEAR_SHELLS, freeze })
  }
  return { save: next, cleared }
}

/** 책갈피 이름: 퀘스트·하트 충전·리뷰·오답 다시 풀기·단어 퀴즈 각 1칸, 레슨마다 1칸, 약점 연습은 레슨마다 1칸 */
export function bookmarkKey(kind: SessionKind, lessonId?: string): string {
  if (kind === 'lesson') return `lesson:${lessonId}`
  if (kind === 'weak') return `weak:${lessonId}`
  return kind
}

/** 날짜별 경험치 기록을 남기는 날 수 (주간 랭킹은 최근 7일까지만 본다) */
export const XP_LOG_DAYS = 14

/** 날짜별 경험치 기록에 더하기 (주간 친구 랭킹용). 오래된 날은 지운다 */
export function logXp(save: SaveData, day: string, amount: number): SaveData['xpLog'] {
  if (amount <= 0) return save.xpLog
  const log: Record<string, number> = { ...(save.xpLog ?? {}), [day]: (save.xpLog?.[day] ?? 0) + amount }
  return Object.fromEntries(Object.keys(log).sort().slice(-XP_LOG_DAYS).map((k) => [k, log[k]]))
}

/** 오늘 날짜가 아니면 오늘 기록을 새로 시작 */
function freshDaily(save: SaveData, today: string): SaveData['daily'] {
  return save.daily.day === today ? save.daily : { day: today, questDone: false, xp: 0 }
}

/** 문제 하나를 풀었을 때: 기록 저장, XP, 하트 */
export function applyAnswer(
  save: SaveData,
  record: AnswerRecord,
  kind: SessionKind,
  now: Date,
): { save: SaveData; xp: number; heartsChange: number } {
  // 시험(수준 진단, 모의고사): 기록·XP·하트 모두 그대로 (결과는 책갈피에만 모은다)
  if (isTestKind(kind)) return { save, xp: 0, heartsChange: 0 }
  const xp = !record.ok ? 0 : kind === 'recovery' ? XP.recoveryCorrect : record.retry ? XP.retryCorrect : XP.correct
  let hearts = save.hearts
  if (isReviewKind(kind) && record.ok) hearts = Math.min(MAX_HEARTS, hearts + 1)
  if (!isReviewKind(kind) && !record.ok) hearts = Math.max(0, hearts - 1)
  const daily = freshDaily(save, dayKey(now))
  return {
    save: { ...addAnswers(save, [record]), xp: save.xp + xp, hearts, daily: { ...daily, xp: daily.xp + xp }, xpLog: logXp(save, daily.day ?? dayKey(now), xp) },
    xp,
    heartsChange: hearts - save.hearts,
  }
}

/**
 * 끝까지 했을 때: 완료 보너스, 레슨 완료 기록, 오늘의 퀘스트, 연속일.
 * 하트 충전은 보너스·연속일 없음. 리뷰·오답 다시 풀기는 "퀘스트"라서 완료 보너스와 연속일을 준다.
 */
type Completion = {
  save: SaveData
  bonusXp: number
  streakEvents: StreakEvent[]
  questCompletedNow: boolean
  stagesCleared: StageClear[]
  /** 끝낸 보상으로 돌려준 하트 (레슨) */
  heartsBonus?: number
  placement?: PlacementOutcome
  mock?: MockOutcome
}

export function applyCompletion(
  save: SaveData,
  params: { kind: SessionKind; lessonId?: string; firstTryCorrect: number; total: number; results?: Record<string, boolean> },
  now: Date,
  ctx: FinishContext = {},
): Completion {
  const { kind, lessonId, firstTryCorrect, total } = params
  const none = { bonusXp: 0, streakEvents: [], questCompletedNow: false, stagesCleared: [] }
  if (kind === 'recovery') return { save, ...none }
  if (kind === 'placement') {
    const outcome = placementOutcome(ctx.placement?.units ?? [], params.results ?? {}, ctx.placement?.warmup ?? [])
    const lessons = [...new Set([...(save.placement?.lessons ?? []), ...outcome.lessons])]
    return { save: { ...save, placement: { doneAt: now.toISOString(), lessons, units: outcome.units } }, ...none, placement: outcome }
  }
  if (kind === 'mock') {
    // 모의고사: 맞힌 문제마다 XP + 완료 보너스, 연속 학습일 인정, 결과를 모아 둔다
    const result = scoreMock(lessonId ?? '', ctx.mock?.parts ?? {}, params.results ?? {}, now)
    const previous = mockResults(save).at(-1)
    const today = dayKey(now)
    const daily = freshDaily(save, today)
    const bonusXp = XP.lessonComplete + result.correct * XP.correct
    const { streak, events } = recordStudyDay(save.streak, today)
    const next = addMockResult({ ...save, streak, xp: save.xp + bonusXp, daily: { ...daily, xp: daily.xp + bonusXp }, xpLog: logXp(save, today, bonusXp) }, result)
    return {
      save: next,
      ...none,
      bonusXp,
      streakEvents: events,
      mock: {
        result,
        estimate: estimateN5(result),
        parts: partScores(lessonId ?? '', ctx.mock?.parts ?? {}, params.results ?? {}),
        ...(previous ? { previous } : {}),
      },
    }
  }

  const today = dayKey(now)
  let next = save
  let daily = freshDaily(save, today)
  let bonusXp = XP.lessonComplete + (firstTryCorrect === total ? XP.perfectBonus : 0)
  let questCompletedNow = false

  let stagesCleared: StageClear[] = []
  if (kind === 'lesson' && lessonId) {
    next = completeLesson(next, lessonId, firstTryCorrect, total, now)
    const granted = grantStageRewards(next, ctx.stages)
    next = granted.save
    stagesCleared = granted.cleared
  }
  if (kind === 'quest' && !daily.questDone) {
    bonusXp += XP.questComplete
    daily = { ...daily, questDone: true }
    questCompletedNow = true
  }
  // 레슨을 끝까지 풀면 하트 +1 (끝까지 버틴 노력 보상)
  let heartsBonus = 0
  if (kind === 'lesson') {
    const hearts = Math.min(MAX_HEARTS, next.hearts + LESSON_HEART_BONUS)
    heartsBonus = hearts - next.hearts
    next = { ...next, hearts }
  }
  const { streak, events } = recordStudyDay(next.streak, today)
  // 단계 선물 XP는 grantStageRewards가 이미 xp에 더했다. 오늘 기록과 결과 화면에는 함께 보여 준다
  const stageXp = stagesCleared.reduce((sum, c) => sum + c.xp, 0)
  next = { ...next, streak, xp: next.xp + bonusXp, daily: { ...daily, xp: daily.xp + bonusXp + stageXp }, xpLog: logXp(next, today, bonusXp + stageXp) }
  return { save: next, bonusXp: bonusXp + stageXp, streakEvents: events, questCompletedNow, stagesCleared, heartsBonus }
}

/** 새로 시작할 때 책갈피 만들기 */
export function createBookmark(
  save: SaveData,
  kind: SessionKind,
  lessonId: string | undefined,
  bookmark: Bookmark,
  now: Date,
): SaveData {
  const saved: SavedBookmark = { ...bookmark, kind, lessonId, day: dayKey(now), xpAtStart: save.xp, xpEarned: 0, heartsGained: 0 }
  return { ...save, bookmarks: { ...save.bookmarks, [bookmarkKey(kind, lessonId)]: saved } }
}

/** 문제를 풀 때마다: 기록 저장 + 책갈피 갱신 */
export function answerAndBookmark(
  save: SaveData,
  key: string,
  record: AnswerRecord,
  sessionBookmark: Bookmark,
  now: Date,
): SaveData {
  const current = save.bookmarks[key]
  if (!current) return save
  const { save: next, xp, heartsChange } = applyAnswer(save, record, current.kind, now)
  const results = isTestKind(current.kind) && !record.retry ? { ...current.results, [record.q]: record.ok } : current.results
  const updated: SavedBookmark = {
    ...current,
    ...(results ? { results } : {}),
    ...sessionBookmark,
    xpEarned: current.xpEarned + xp,
    heartsGained: current.heartsGained + Math.max(0, heartsChange),
  }
  return { ...next, bookmarks: { ...next.bookmarks, [key]: updated } }
}

/** 끝까지 풀었을 때: 완료 처리 + 책갈피 지우기 + 보상 정리 */
export function finishBookmark(save: SaveData, key: string, now: Date, ctx: FinishContext = {}): { save: SaveData; reward: Reward } | null {
  const bm = save.bookmarks[key]
  if (!bm) return null
  const done = applyCompletion(
    save,
    { kind: bm.kind, lessonId: bm.lessonId, firstTryCorrect: bm.firstTryCorrect, total: bm.total, results: bm.results },
    now,
    ctx,
  )
  const bookmarks = { ...done.save.bookmarks }
  delete bookmarks[key]
  const next = { ...done.save, bookmarks }
  return {
    save: next,
    reward: {
      xp: bm.xpEarned + done.bonusXp,
      levelBefore: levelInfo(bm.xpAtStart).level,
      levelAfter: levelInfo(next.xp).level,
      heartsGained: bm.heartsGained + (done.heartsBonus ?? 0),
      streakEvents: done.streakEvents,
      questCompletedNow: done.questCompletedNow,
      shells: shellsGained(bm.xpAtStart, next.xp) + done.stagesCleared.reduce((sum, c) => sum + c.shells, 0),
      stagesCleared: done.stagesCleared,
      ...(done.placement ? { placement: done.placement } : {}),
      ...(done.mock ? { mock: done.mock } : {}),
    },
  }
}

/**
 * 앱을 열 때/다시 볼 때:
 * - 빼먹은 날 처리(보호권), 오늘 기록 준비
 * - 마지막 문제까지 풀고 '계속'을 못 누른 채 꺼진 책갈피는 완료 처리
 * - 어제 만든 오늘의 퀘스트 책갈피는 버림 (퀘스트는 매일 새로)
 */
export function settleOnOpen(save: SaveData, now: Date, ctx: FinishContext = {}): { save: SaveData; events: StreakEvent[] } {
  const today = dayKey(now)
  let next = save
  for (const [key, bm] of Object.entries(save.bookmarks)) {
    if (bm.queue.length === 0) {
      next = finishBookmark(next, key, now, ctx)?.save ?? next
    } else if (bm.kind === 'quest' && bm.day !== today) {
      const bookmarks = { ...next.bookmarks }
      delete bookmarks[key]
      next = { ...next, bookmarks }
    }
  }
  const { streak, events } = settleStreak(next.streak, today)
  const daily = freshDaily(next, today)
  if (streak === next.streak && daily === next.daily) return { save: next, events }
  return { save: { ...next, streak, daily }, events }
}

/** (테스트용) 세션 하나를 처음부터 끝까지 반영 */
export function applyWholeSession(
  save: SaveData,
  kind: SessionKind,
  lessonId: string | undefined,
  session: SessionState,
  now: Date,
  ctx: FinishContext = {},
): { save: SaveData; reward: Reward } {
  const key = bookmarkKey(kind, lessonId)
  let next = createBookmark(save, kind, lessonId, { queue: [], answeredCount: 0, firstTryCorrect: 0, total: session.total }, now)
  for (const record of session.records) {
    next = answerAndBookmark(next, key, record, { queue: [], answeredCount: 0, firstTryCorrect: session.firstTryCorrect, total: session.total }, now)
  }
  return finishBookmark(next, key, now, ctx)!
}

/** 따라 말하기 보상을 받으려면 최소 몇 문장을 말해(녹음해) 봐야 하는지 */
export const SPEAK_MIN_TRIED = 3

export type SpeakReward = {
  xp: number
  /** 오늘 첫 따라 말하기인지 */
  first: boolean
  streakEvents: StreakEvent[]
  levelBefore: number
  levelAfter: number
  shells: number
}

/**
 * 따라 말하기를 끝냈을 때: 하루 첫 번째는 +30 XP, 그다음은 +10 XP. 연속 학습일로 인정.
 * 말해 본 문장이 SPEAK_MIN_TRIED개보다 적으면(건너뛰기만 했으면) 보상 없음.
 */
export function applySpeakCompletion(save: SaveData, tried: number, now: Date): { save: SaveData; reward: SpeakReward } | null {
  if (tried < SPEAK_MIN_TRIED) return null
  const today = dayKey(now)
  const daily = freshDaily(save, today)
  const first = !daily.speakDone
  const xp = first ? XP.speakFirst : XP.speakAgain
  const { streak, events } = recordStudyDay(save.streak, today)
  const next: SaveData = { ...save, streak, xp: save.xp + xp, daily: { ...daily, xp: daily.xp + xp, speakDone: true }, xpLog: logXp(save, today, xp) }
  return {
    save: next,
    reward: {
      xp,
      first,
      streakEvents: events,
      levelBefore: levelInfo(save.xp).level,
      levelAfter: levelInfo(next.xp).level,
      shells: shellsGained(save.xp, next.xp),
    },
  }
}
