// 두 기기의 기록 합치기 (3방향 합치기).
// base   = 마지막으로 창고와 맞춘 기록 (둘의 공통 조상)
// local  = 이 폰의 지금 기록
// remote = 창고(다른 기기)에 있는 지금 기록
// 규칙
//  - 풀이 기록·단어·산 물건처럼 "늘어나기만 하는 것"은 합집합 (지운 단어는 지운 쪽을 따른다)
//  - 경험치·쓴 조개처럼 "쌓이는 숫자"는 base + 이쪽에서 늘어난 만큼 + 저쪽에서 늘어난 만큼
//  - 연속 학습일은 더 최근에 공부한 쪽, 같은 날이면 더 긴 쪽
//  - 설정(목소리, 소리)과 이 폰의 책갈피는 이 폰 것을 우선한다
import { MAX_HISTORY, type SaveData } from '../storage/save.ts'
import type { AnswerRecord } from '../engine/session.ts'

function addDelta(base: number, local: number, remote: number): number {
  return Math.max(0, base + (local - base) + (remote - base))
}

/** 3방향 집합 합치기: 양쪽에서 새로 생긴 것은 넣고, 한쪽에서 지운 것은 뺀다 */
function mergeKeys(base: Iterable<string>, local: Iterable<string>, remote: Iterable<string>): Set<string> {
  const b = new Set(base)
  const l = new Set(local)
  const r = new Set(remote)
  const out = new Set<string>()
  for (const k of l) if (!b.has(k) || r.has(k)) out.add(k)
  for (const k of r) if (!b.has(k) || l.has(k)) out.add(k)
  return out
}

function historyKey(a: AnswerRecord): string {
  return `${a.at}|${a.q}|${a.retry ? 1 : 0}`
}

export function mergeHistory(local: AnswerRecord[], remote: AnswerRecord[]): AnswerRecord[] {
  const seen = new Map<string, AnswerRecord>()
  for (const a of [...remote, ...local]) seen.set(historyKey(a), a)
  return [...seen.values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0)).slice(-MAX_HISTORY)
}

function laterIso(a: string | undefined, b: string | undefined): string | undefined {
  if (!a) return b
  if (!b) return a
  return a > b ? a : b
}

function mergeLessons(local: SaveData['lessons'], remote: SaveData['lessons']): SaveData['lessons'] {
  const out: SaveData['lessons'] = { ...remote }
  for (const [id, l] of Object.entries(local)) {
    const r = out[id]
    if (!r) {
      out[id] = l
      continue
    }
    out[id] = {
      bestCorrect: Math.max(l.bestCorrect, r.bestCorrect),
      total: Math.max(l.total, r.total),
      timesCompleted: Math.max(l.timesCompleted, r.timesCompleted),
      lastCompletedAt: laterIso(l.lastCompletedAt, r.lastCompletedAt) ?? l.lastCompletedAt,
    }
  }
  return out
}

function mergeStreak(local: SaveData['streak'], remote: SaveData['streak']): SaveData['streak'] {
  const ld = local.lastDay ?? ''
  const rd = remote.lastDay ?? ''
  const pick = ld > rd ? local : rd > ld ? remote : local.count >= remote.count ? local : remote
  return { ...pick, best: Math.max(local.best, remote.best, pick.count) }
}

function mergeDaily(local: SaveData['daily'], remote: SaveData['daily']): SaveData['daily'] {
  const ld = local.day ?? ''
  const rd = remote.day ?? ''
  if (ld > rd) return local
  if (rd > ld) return remote
  return {
    day: local.day,
    questDone: local.questDone || remote.questDone,
    xp: Math.max(local.xp, remote.xp),
    ...(local.speakDone || remote.speakDone ? { speakDone: true } : {}),
  }
}

/** 하트: 바뀐 쪽을 따른다. 둘 다 바뀌었으면 이 폰 것 */
function pickChanged<T>(base: T, local: T, remote: T): T {
  const same = (a: T, b: T) => JSON.stringify(a) === JSON.stringify(b)
  if (same(local, base)) return remote
  return local
}

function mergeShop(base: SaveData['shop'], local: SaveData['shop'], remote: SaveData['shop']): SaveData['shop'] {
  if (!local && !remote) return undefined
  const b = base ?? { spent: 0, owned: [], equipped: {} }
  const l = local ?? { spent: 0, owned: [], equipped: {} }
  const r = remote ?? { spent: 0, owned: [], equipped: {} }
  const owned = [...mergeKeys(b.owned, l.owned, r.owned)]
  const bonus = addDelta(b.bonus ?? 0, l.bonus ?? 0, r.bonus ?? 0)
  return {
    spent: addDelta(b.spent, l.spent, r.spent),
    owned,
    equipped: pickChanged(b.equipped, l.equipped, r.equipped),
    ...(bonus ? { bonus } : {}),
  }
}

function mergeWords(base: SaveData['words'], local: SaveData['words'], remote: SaveData['words']): SaveData['words'] {
  if (!local && !remote) return undefined
  const b = base ?? {}
  const l = local ?? {}
  const r = remote ?? {}
  const keys = mergeKeys(Object.keys(b), Object.keys(l), Object.keys(r))
  const out: NonNullable<SaveData['words']> = {}
  for (const k of keys) out[k] = l[k] ?? r[k]
  return out
}

/** 단어 코스: 두 기기에서 배운 단어를 모두 합친다 (먼저 배운 날을 남긴다) */
function mergeCourse(local: SaveData['course'], remote: SaveData['course']): SaveData['course'] {
  if (!local && !remote) return undefined
  const seen: Record<string, string> = { ...remote?.seen }
  for (const [w, day] of Object.entries(local?.seen ?? {})) {
    if (!seen[w] || day < seen[w]) seen[w] = day
  }
  return { seen }
}

/** 미니 모의고사: 두 기기의 결과를 모두 모아 시간 순서로 (같은 결과는 한 번만) */
function mergeMock(local: SaveData['mock'], remote: SaveData['mock']): SaveData['mock'] {
  if (!local && !remote) return undefined
  const all = new Map<string, NonNullable<SaveData['mock']>['results'][number]>()
  for (const r of [...(remote?.results ?? []), ...(local?.results ?? [])]) all.set(`${r.id}@${r.at}`, r)
  return { results: [...all.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(-30) }
}

/**
 * 3방향 합치기. base가 없으면(처음 연결) 합치지 않는다 — 그때는 사용자에게 고르게 한다.
 */
/** 날짜별 경험치: 날짜마다 양쪽에서 늘어난 만큼 더한다 (최근 14일만) */
function mergeXpLog(base?: Record<string, number>, local?: Record<string, number>, remote?: Record<string, number>): Record<string, number> | undefined {
  const keys = [...new Set([...Object.keys(local ?? {}), ...Object.keys(remote ?? {})])].sort().slice(-14)
  if (keys.length === 0) return undefined
  return Object.fromEntries(keys.map((k) => [k, addDelta(base?.[k] ?? 0, local?.[k] ?? 0, remote?.[k] ?? 0)]))
}

export function mergeSaves(base: SaveData, local: SaveData, remote: SaveData): SaveData {
  const stageRewards = [...new Set([...(local.stageRewards ?? []), ...(remote.stageRewards ?? [])])]
  const placement =
    (local.placement?.doneAt ?? '') >= (remote.placement?.doneAt ?? '') ? local.placement : remote.placement
  const backupAt = laterIso(local.backup?.lastAt, remote.backup?.lastAt)
  const merged: SaveData = {
    ...local,
    createdAt: local.createdAt < remote.createdAt ? local.createdAt : remote.createdAt,
    history: mergeHistory(local.history, remote.history),
    lessons: mergeLessons(local.lessons, remote.lessons),
    xp: addDelta(base.xp, local.xp, remote.xp),
    hearts: pickChanged(base.hearts, local.hearts, remote.hearts),
    streak: mergeStreak(local.streak, remote.streak),
    daily: mergeDaily(local.daily, remote.daily),
    settings: local.settings,
    bookmarks: { ...remote.bookmarks, ...local.bookmarks },
  }
  const words = mergeWords(base.words, local.words, remote.words)
  const shop = mergeShop(base.shop, local.shop, remote.shop)
  if (words) merged.words = words
  else delete merged.words
  const course = mergeCourse(local.course, remote.course)
  const mock = mergeMock(local.mock, remote.mock)
  const xpLog = mergeXpLog(base.xpLog, local.xpLog, remote.xpLog)
  if (xpLog) merged.xpLog = xpLog
  else delete merged.xpLog
  if (mock) merged.mock = mock
  else delete merged.mock
  if (course) merged.course = course
  else delete merged.course
  if (shop) merged.shop = shop
  else delete merged.shop
  if (placement) merged.placement = placement
  else delete merged.placement
  if (stageRewards.length) merged.stageRewards = stageRewards
  else delete merged.stageRewards
  if (backupAt) merged.backup = { lastAt: backupAt }
  else delete merged.backup
  return merged
}

/** 공부한 흔적이 거의 없는 새 기록인지 (처음 로그인할 때 고르기 없이 창고 기록을 받아도 되는지) */
export function isFreshSave(s: SaveData): boolean {
  return s.history.length === 0 && s.xp === 0 && Object.keys(s.lessons).length === 0
}

/** 기록 요약 (고르기 화면용) */
export function summarize(s: SaveData): { xp: number; streak: number; answered: number; lessons: number } {
  return {
    xp: s.xp,
    streak: s.streak.count,
    answered: s.history.length,
    lessons: Object.keys(s.lessons).length,
  }
}
