// 학습 기록을 폰 안(LocalStorage = 브라우저 속 작은 서랍)에 저장하고 불러온다.
// 저장 데이터에는 version(버전 번호)이 붙어 있어서, 나중에 모양이 바뀌어도
// migrate(이사) 함수가 옛날 모양을 새 모양으로 안전하게 옮겨 준다.
import type { AnswerRecord, Bookmark } from '../engine/session.ts'
import { newStreak, type Streak } from '../game/streak.ts'
import { XP } from '../game/level.ts'

export const STORAGE_KEY = 'japan-study:save'
/** 백업을 불러오기 직전의 일기장 (되돌리기용, 1개만 보관) */
export const BEFORE_RESTORE_KEY = 'japan-study:before-restore'
export const CORRUPT_PREFIX = 'japan-study:corrupt:'
export const CURRENT_VERSION = 2
export const MAX_HEARTS = 10
/** 문제 풀이 기록은 최근 것만 남긴다 (서랍이 넘치지 않게) */
export const MAX_HISTORY = 5000

export type LessonRecord = {
  /** 처음 시도에서 가장 많이 맞힌 개수 */
  bestCorrect: number
  total: number
  timesCompleted: number
  lastCompletedAt: string
}

export type SaveDataV1 = {
  version: 1
  createdAt: string
  /** 문제 풀이 기록 (오래된 것 → 최근 것) */
  history: AnswerRecord[]
  /** 레슨별 완료 기록 */
  lessons: Record<string, LessonRecord>
}

export type SaveDataV2 = Omit<SaveDataV1, 'version'> & {
  version: 2
  /** 누적 경험치 */
  xp: number
  /** 하트 (0~5) */
  hearts: number
  streak: Streak
  /** 오늘 하루 기록 (날이 바뀌면 새로 시작) */
  daily: { day: string | null; questDone: boolean; xp: number; /** 오늘 따라 말하기를 끝냈는지 */ speakDone?: boolean }
  /** autoSpeak: 답을 확인하면 일본어 자동으로 읽기(없으면 꺼짐) / slowSpeak: 천천히 읽기(없으면 꺼짐) / voice: 직접 고른 일본어 목소리(없으면 자동) */
  settings: { sound: boolean; autoSpeak?: boolean; slowSpeak?: boolean; voice?: string; /** 한자 위 작은 읽기 글자 (없으면 켜짐) */ furigana?: boolean; /** true면 친구 랭킹에서 빠짐 (없으면 참여) */ leagueOff?: boolean }
  /** 책갈피: 중간에 멈춘 레슨/퀘스트를 이어 풀기 위한 정보 (이름표 → 책갈피) */
  bookmarks: Record<string, SavedBookmark>
  /** 백업 기록 (없으면 아직 백업 안 함) */
  backup?: { lastAt: string }
  /** 나만의 단어장 (기본형 단어 → 담은 때). 없으면 빈 단어장 */
  words?: Record<string, { addedAt: string }>
  /** 조개 상점: 쓴 조개 수, 산 물건, 입은 물건 (없으면 아무것도 안 삼) */
  shop?: { spent: number; owned: string[]; equipped: { hat?: string; glasses?: string; neck?: string; bg?: string }; bonus?: number }
  /** 수준 진단 테스트 결과: 건너뛸 수 있게 열린 레슨, 유닛별 통과 여부 (없으면 아직 안 봄) */
  placement?: { doneAt: string; lessons: string[]; units: { id: string; title: string; passed: boolean; blocked?: boolean; stage?: string }[] }
  /** 완료 선물을 이미 받은 단계 id (같은 선물을 두 번 받지 않게) */
  stageRewards?: string[]
  /** 단어 코스: 배운 단어 → 처음 배운 날 (없으면 아직 시작 안 함) */
  course?: { seen: Record<string, string> }
  /** 미니 모의고사 결과 (오래된 것부터, 최근 30번까지) */
  mock?: { results: MockResult[] }
  /** 날짜별로 얻은 경험치 (주간 친구 랭킹용, 최근 14일) */
  xpLog?: Record<string, number>
}

/** 미니 모의고사 한 번의 결과 */
export type MockResult = {
  /** 회차 id (mock1 …) */
  id: string
  /** 끝낸 때 */
  at: string
  correct: number
  total: number
  listening: { correct: number; total: number }
  reading: { correct: number; total: number }
}

export type SavedBookmark = Bookmark & {
  kind: 'lesson' | 'quest' | 'recovery' | 'review' | 'retry' | 'words' | 'weak' | 'placement' | 'course' | 'mock'
  lessonId?: string
  /** 수준 진단 테스트: 문제 id → 처음 시도에 맞혔는지 */
  results?: Record<string, boolean>
  /** 시작한 날 */
  day: string
  /** 시작할 때 XP (레벨 업 확인용) */
  xpAtStart: number
  /** 이번 판에서 지금까지 얻은 XP */
  xpEarned: number
  /** 이번 판에서 지금까지 회복한 하트 */
  heartsGained: number
}

export type SaveData = SaveDataV2

/** 저장 공간 흉내 (테스트에서 가짜 서랍을 넣기 위해) */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

export function createEmptySave(now: Date): SaveData {
  return {
    version: 2,
    createdAt: now.toISOString(),
    history: [],
    lessons: {},
    xp: 0,
    hearts: MAX_HEARTS,
    streak: newStreak(),
    daily: { day: null, questDone: false, xp: 0 },
    settings: { sound: true },
    bookmarks: {},
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/**
 * 어떤 모양의 데이터든 받아서 최신 모양으로 바꾼다.
 * 알아볼 수 없는 데이터면 null을 돌려준다.
 * (나중에 version 2가 생기면 여기에 "1 → 2 이사" 단계를 추가한다)
 */
export function migrate(raw: unknown): SaveData | null {
  if (!isObject(raw) || typeof raw.version !== 'number') return null
  let data: unknown = raw
  if (raw.version === 1) {
    if (!isValidV1(raw)) return null
    data = migrateV1toV2(raw as SaveDataV1)
  }
  if (isObject(data) && data.version === 2 && !isObject(data.bookmarks)) {
    // 책갈피가 생기기 전(v0.3.0)에 저장된 일기장: 빈 책갈피를 붙여 준다
    data = { ...data, bookmarks: {} }
  }
  return isValidV2(data) ? data : null
}

function isValidV1(raw: Record<string, unknown>): boolean {
  return typeof raw.createdAt === 'string' && Array.isArray(raw.history) && isObject(raw.lessons)
}

function isValidV2(data: unknown): data is SaveDataV2 {
  if (!isObject(data) || data.version !== 2 || !isValidV1(data)) return false
  return (
    typeof data.xp === 'number' &&
    typeof data.hearts === 'number' &&
    isObject(data.streak) &&
    isObject(data.daily) &&
    isObject(data.settings) &&
    isObject(data.bookmarks)
  )
}

/** 1번 양식 → 2번 양식: 지금까지 맞힌 문제만큼 XP를 쳐 주고, 하트는 가득, 보호권 1개로 시작 */
export function migrateV1toV2(v1: SaveDataV1): SaveDataV2 {
  const earned = v1.history.reduce((sum, r) => sum + (r.ok ? (r.retry ? XP.retryCorrect : XP.correct) : 0), 0)
  return {
    ...v1,
    version: 2,
    xp: earned,
    hearts: MAX_HEARTS,
    streak: newStreak(),
    daily: { day: null, questDone: false, xp: 0 },
    settings: { sound: true },
    bookmarks: {},
  }
}

export type LoadResult = {
  data: SaveData
  /** 망가진 데이터를 발견해서 따로 보관하고 새로 시작했는지 */
  recovered: boolean
}

export function loadSave(store: KeyValueStore, now: Date): LoadResult {
  let text: string | null = null
  try {
    text = store.getItem(STORAGE_KEY)
  } catch {
    return { data: createEmptySave(now), recovered: false }
  }
  if (text === null) return { data: createEmptySave(now), recovered: false }

  let parsed: unknown = undefined
  try {
    parsed = JSON.parse(text)
  } catch {
    // 아래에서 망가진 데이터로 처리
  }
  const data = migrate(parsed)
  if (data) return { data, recovered: false }

  // 망가졌거나 알아볼 수 없는 데이터: 지우지 않고 다른 이름으로 보관해 둔 뒤 새로 시작
  try {
    store.setItem(CORRUPT_PREFIX + now.toISOString(), text)
  } catch {
    // 보관도 실패하면 어쩔 수 없음
  }
  return { data: createEmptySave(now), recovered: true }
}

/** 저장한다. 실패하면(서랍이 꽉 찼거나 막혀 있으면) false */
export function writeSave(store: KeyValueStore, data: SaveData): boolean {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

export function addAnswers(data: SaveData, records: AnswerRecord[]): SaveData {
  const history = [...data.history, ...records].slice(-MAX_HISTORY)
  return { ...data, history }
}

export function completeLesson(
  data: SaveData,
  lessonId: string,
  firstTryCorrect: number,
  total: number,
  now: Date,
): SaveData {
  const prev = data.lessons[lessonId]
  const record: LessonRecord = {
    bestCorrect: Math.max(prev?.bestCorrect ?? 0, firstTryCorrect),
    total,
    timesCompleted: (prev?.timesCompleted ?? 0) + 1,
    lastCompletedAt: now.toISOString(),
  }
  return { ...data, lessons: { ...data.lessons, [lessonId]: record } }
}
