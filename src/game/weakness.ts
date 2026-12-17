// 약점 리포트: 어느 레슨(문법)과 어떤 문제 유형에서 자주 틀리는지 찾는다.
// - 처음 푼 기록만 센다 (레슨 끝 "다시 도전"과 단어장 퀴즈는 뺀다)
// - 영역마다 "최근 20개"만 보고 정답률을 잰다 → 연습해서 나아지면 리포트도 바로 바뀐다
import type { Question } from '../content/types.ts'
import type { AnswerRecord } from '../engine/session.ts'

/** 영역마다 최근 몇 개로 잴지 */
export const RECENT_PER_AREA = 20
/** 이만큼은 풀어야 그 영역을 판단한다 */
export const MIN_ANSWERS = 5
/** 이 정답률보다 낮으면 약점 */
export const WEAK_RATE = 0.7
/** 이 정답률 이상이면 잘하는 곳 */
export const STRONG_RATE = 0.85
/** 리포트를 보여 주기 시작하는 전체 문제 수 */
export const REPORT_MIN_TOTAL = 10
/** 약점 연습 한 판 문제 수 */
export const WEAK_PRACTICE_SIZE = 10

export type AreaStat = {
  id: string
  title: string
  total: number
  correct: number
  rate: number
}

export const TYPE_LABEL: Record<Question['type'], string> = {
  choice: '뜻·문법 고르기',
  blank: '빈칸 채우기',
  order: '순서 맞추기',
  listen: '듣고 고르기',
  write: '일본어로 쓰기',
  essay: '글쓰기',
}

/** 처음 푼 일반 문제 기록만 (오래된 것 → 최근 것) */
export function firstTries(history: AnswerRecord[]): AnswerRecord[] {
  return history.filter((r) => !r.retry && !r.q.startsWith('word:'))
}

/** 기록을 영역별로 묶어서 최근 20개 정답률 계산 */
function areaStats(history: AnswerRecord[], areaOf: (q: string) => { id: string; title: string } | undefined): AreaStat[] {
  const groups = new Map<string, { title: string; oks: boolean[] }>()
  for (const r of firstTries(history)) {
    const a = areaOf(r.q)
    if (!a) continue
    const g = groups.get(a.id) ?? { title: a.title, oks: [] }
    g.oks.push(r.ok)
    groups.set(a.id, g)
  }
  return [...groups].map(([id, g]) => {
    const recent = g.oks.slice(-RECENT_PER_AREA)
    const correct = recent.filter(Boolean).length
    return { id, title: g.title, total: recent.length, correct, rate: correct / recent.length }
  })
}

/** 레슨(문법)별 정답률 */
export function lessonStats(history: AnswerRecord[], lessonOf: (q: string) => { id: string; title: string } | undefined): AreaStat[] {
  return areaStats(history, lessonOf)
}

/** 문제 유형별 정답률 (화면 순서: 고르기 → 빈칸 → 순서 → 듣기) */
export function typeStats(history: AnswerRecord[], typeOf: (q: string) => Question['type'] | undefined): AreaStat[] {
  const order: Question['type'][] = ['choice', 'blank', 'order', 'listen', 'write', 'essay']
  const stats = areaStats(history, (q) => {
    const t = typeOf(q)
    return t ? { id: t, title: TYPE_LABEL[t] } : undefined
  })
  return stats.sort((a, b) => order.indexOf(a.id as Question['type']) - order.indexOf(b.id as Question['type']))
}

/** 약점: 충분히 풀었고 정답률이 70% 미만. 낮은 것부터 */
export function weakAreas(stats: AreaStat[]): AreaStat[] {
  return stats.filter((s) => s.total >= MIN_ANSWERS && s.rate < WEAK_RATE).sort((a, b) => a.rate - b.rate || b.total - a.total)
}

/** 잘하는 곳: 충분히 풀었고 정답률 85% 이상. 높은 것부터 */
export function strongAreas(stats: AreaStat[]): AreaStat[] {
  return stats.filter((s) => s.total >= MIN_ANSWERS && s.rate >= STRONG_RATE).sort((a, b) => b.rate - a.rate || b.total - a.total)
}

/**
 * 약점 연습 문제 고르기 (그 레슨 문제 중 최대 10개):
 * ① 마지막에 틀린 문제 → ② 자주 틀린 문제 → ③ 아직 안 푼 문제 → ④ 나머지
 */
export function buildWeakPractice(questions: Question[], history: AnswerRecord[], size = WEAK_PRACTICE_SIZE): Question[] {
  const per = new Map<string, { last: boolean; wrong: number; total: number }>()
  for (const r of firstTries(history)) {
    const p = per.get(r.q) ?? { last: true, wrong: 0, total: 0 }
    per.set(r.q, { last: r.ok, wrong: p.wrong + (r.ok ? 0 : 1), total: p.total + 1 })
  }
  const rank = (q: Question): number => {
    const p = per.get(q.id)
    if (!p) return 2
    if (!p.last) return 0
    if (p.wrong > 0) return 1
    return 3
  }
  return questions
    .map((q, i) => ({ q, i }))
    .sort((a, b) => {
      const ra = rank(a.q)
      const rb = rank(b.q)
      if (ra !== rb) return ra - rb
      const pa = per.get(a.q.id)
      const pb = per.get(b.q.id)
      const wa = pa ? pa.wrong / pa.total : 0
      const wb = pb ? pb.wrong / pb.total : 0
      return wb - wa || a.i - b.i
    })
    .slice(0, size)
    .map((x) => x.q)
}
