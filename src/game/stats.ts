// 홈 화면과 "마이" 화면에 보여 줄 학습 통계. 저장된 풀이 기록(history)만으로 계산한다.
import type { Curriculum } from '../content/types.ts'
import type { AnswerRecord } from '../engine/session.ts'
import { dayKey } from './day.ts'

/** 날짜 이름표에 n일 더하기 */
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** 날짜 이름표의 요일 (월=0 … 일=6) */
export function weekdayMon0(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

/** 이번 주(월~일) 날짜 이름표 7개 */
export function thisWeek(now: Date): string[] {
  const today = dayKey(now)
  const monday = addDays(today, -weekdayMon0(today))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** 공부한 날들 */
export function studyDays(history: AnswerRecord[]): Set<string> {
  return new Set(history.map((r) => dayKey(new Date(r.at))))
}

/** 문제 사이 간격이 이보다 길면 "쉬었다가 다시 시작"으로 본다 */
const MAX_GAP_MS = 3 * 60_000
/** 쉬었다 시작한 첫 문제는 이만큼 걸렸다고 친다 */
const FIRST_ANSWER_MS = 30_000

/**
 * 공부한 시간(밀리초)을 날짜별로 어림한다.
 * 문제를 풀 때 시계를 따로 재지 않으므로, 문제와 문제 사이 시간을 더한다.
 */
export function studyMsByDay(history: AnswerRecord[]): Map<string, number> {
  const times = history.map((r) => Date.parse(r.at)).filter((t) => !Number.isNaN(t)).sort((a, b) => a - b)
  const byDay = new Map<string, number>()
  let prev: number | null = null
  for (const t of times) {
    const gap = prev === null ? Infinity : t - prev
    const spent = gap <= MAX_GAP_MS ? gap : FIRST_ANSWER_MS
    const key = dayKey(new Date(t))
    byDay.set(key, (byDay.get(key) ?? 0) + spent)
    prev = t
  }
  return byDay
}

/** 최근 몇 주의 주별 공부 시간(분). 앞이 오래된 주, 맨 끝이 이번 주 */
export function weeklyMinutes(history: AnswerRecord[], now: Date, weeks = 4): number[] {
  const byDay = studyMsByDay(history)
  const monday = thisWeek(now)[0]
  const result: number[] = []
  for (let w = weeks - 1; w >= 0; w--) {
    const start = addDays(monday, -7 * w)
    let ms = 0
    for (let i = 0; i < 7; i++) ms += byDay.get(addDays(start, i)) ?? 0
    result.push(Math.round(ms / 60_000))
  }
  return result
}

export type StageState = 'done' | 'current' | 'locked'

export type StageSummary = {
  id: string
  /** "1단계" */
  step: string
  /** "왕초보 탈출" */
  name: string
  state: StageState
  doneUnits: number
  totalUnits: number
  /** 이 단계에서 끝낸 레슨 수 (홈 진행률은 레슨으로 센다: 레슨 하나만 끝내도 막대가 움직이게) */
  doneLessons: number
  totalLessons: number
  /** 이 단계의 레슨 id (순서대로. 학습 지도의 "레슨 N" 번호와 같다) */
  lessonIds: string[]
  /** 유닛마다: 이름, 끝낸 레슨 수, 레슨 수, 첫 레슨 (홈 로드맵에서 유닛을 누르면 그 자리로 간다) */
  units: { id: string; title: string; done: number; total: number; firstLesson: string | null; lessons: string[] }[]
}

/**
 * 단계별 진행 상황. 유닛은 레슨이 있고 그 레슨을 모두 끝냈을 때 "완료"로 센다.
 * 앞 단계를 다 끝내야 다음 단계가 "지금 단계"가 된다.
 */
export function stageSummaries(curriculum: Curriculum, completed: Set<string>): StageSummary[] {
  let currentFound = false
  return curriculum.stages.map((stage) => {
    const doneUnits = stage.units.filter((u) => u.lessons.length > 0 && u.lessons.every((id) => completed.has(id))).length
    const totalUnits = stage.units.length
    const ids = stage.units.flatMap((u) => u.lessons)
    const doneLessons = ids.filter((id) => completed.has(id)).length
    const totalLessons = ids.length
    let state: StageState
    // 처음부터 열린 단계(고수 코스)는 앞 단계와 상관없이: 다 끝냈으면 done, 아니면 current
    if (stage.open) state = doneUnits === totalUnits ? 'done' : 'current'
    else if (currentFound) state = 'locked'
    else if (doneUnits === totalUnits) state = 'done'
    else {
      state = 'current'
      currentFound = true
    }
    const [step, ...rest] = stage.title.split(' ')
    return { id: stage.id, step, name: rest.join(' '), state, doneUnits, totalUnits, doneLessons, totalLessons, lessonIds: ids,
      units: stage.units.map((u) => ({
        id: u.id,
        title: u.title,
        done: u.lessons.filter((id) => completed.has(id)).length,
        total: u.lessons.length,
        firstLesson: u.lessons[0] ?? null,
        lessons: u.lessons,
      })),
    }
  })
}

export type WrongNote = {
  q: string
  /** 틀린 횟수 */
  wrong: number
  /** 틀린 뒤에 다른 판에서 다시 맞혔는지 (같은 판의 '다시 도전'은 치지 않음) */
  fixed: boolean
  /** 마지막으로 틀린 때 */
  lastWrongAt: string
}

/** 오답 노트: 한 번이라도 틀린 문제들. 최근에 틀린 문제가 위로 */
export function wrongNotes(history: AnswerRecord[]): WrongNote[] {
  const notes = new Map<string, WrongNote>()
  for (const r of history) {
    const note = notes.get(r.q)
    if (!r.ok) {
      notes.set(r.q, { q: r.q, wrong: (note?.wrong ?? 0) + 1, fixed: false, lastWrongAt: r.at })
    } else if (note && !r.retry) {
      note.fixed = true
    }
  }
  return [...notes.values()].sort((a, b) => b.lastWrongAt.localeCompare(a.lastWrongAt))
}
