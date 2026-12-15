// 레슨 한 판의 진행 상태를 관리한다 (어떤 문제를 풀 차례인지, 맞혔는지, 몇 개 남았는지).
import type { Question } from '../content/types.ts'
import { isCorrect, type UserAnswer } from './grade.ts'

/** 틀린 문제를 레슨 끝에 다시 내는 최대 횟수 */
export const MAX_RETRIES_PER_QUESTION = 1

export type AnswerRecord = {
  /** 문제 id */
  q: string
  /** 맞혔는지 */
  ok: boolean
  /** 푼 시각 (ISO 형식) */
  at: string
  /** 레슨 끝에 다시 나온 문제였는지 */
  retry: boolean
}

export type SessionState = {
  /** 앞으로 풀 문제들. 맨 앞(0번)이 지금 문제 */
  queue: { question: Question; retry: number }[]
  /** 지금까지 확인을 누른 횟수 */
  answeredCount: number
  /** 처음 시도에서 맞힌 문제 수 */
  firstTryCorrect: number
  /** 레슨의 원래 문제 수 */
  total: number
  /** answering: 답 고르는 중, feedback: 정답/오답 확인 화면 */
  phase: 'answering' | 'feedback'
  /** 바로 직전 답이 맞았는지 (feedback 단계에서만 의미 있음) */
  lastCorrect: boolean
  records: AnswerRecord[]
  finished: boolean
  /** true면 틀린 문제를 끝에 다시 내지 않는다 (수준 진단 테스트) */
  noRetry?: boolean
}

export function startSession(questions: Question[], options: { noRetry?: boolean } = {}): SessionState {
  return {
    ...(options.noRetry ? { noRetry: true } : {}),
    queue: questions.map((question) => ({ question, retry: 0 })),
    answeredCount: 0,
    firstTryCorrect: 0,
    total: questions.length,
    phase: 'answering',
    lastCorrect: false,
    records: [],
    finished: questions.length === 0,
  }
}

export function currentQuestion(state: SessionState): Question | undefined {
  return state.queue[0]?.question
}

/** 0~1 사이 진행률. 다시 나올 문제까지 포함해서 계산한다 */
export function progress(state: SessionState): number {
  if (state.finished) return 1
  const done = state.answeredCount
  const remaining = state.queue.length - (state.phase === 'feedback' ? 1 : 0)
  const pendingRetry =
    !state.noRetry && state.phase === 'feedback' && !state.lastCorrect && state.queue[0].retry < MAX_RETRIES_PER_QUESTION ? 1 : 0
  return done / (done + remaining + pendingRetry)
}

/** 확인 버튼: 답을 판정한다 */
export function submitAnswer(state: SessionState, answer: UserAnswer, now: Date): SessionState {
  if (state.finished || state.phase !== 'answering') return state
  const item = state.queue[0]
  const ok = isCorrect(item.question, answer)
  return {
    ...state,
    phase: 'feedback',
    lastCorrect: ok,
    answeredCount: state.answeredCount + 1,
    firstTryCorrect: state.firstTryCorrect + (ok && item.retry === 0 ? 1 : 0),
    records: [...state.records, { q: item.question.id, ok, at: now.toISOString(), retry: item.retry > 0 }],
  }
}

/** 계속 버튼: 다음 문제로 넘어간다. 틀린 문제는 맨 뒤에 한 번 더 넣는다 */
export function goNext(state: SessionState): SessionState {
  if (state.finished || state.phase !== 'feedback') return state
  const [item, ...rest] = state.queue
  const queue =
    !state.noRetry && !state.lastCorrect && item.retry < MAX_RETRIES_PER_QUESTION
      ? [...rest, { question: item.question, retry: item.retry + 1 }]
      : rest
  return { ...state, queue, phase: 'answering', lastCorrect: false, finished: queue.length === 0 }
}

/** 책갈피: 레슨을 중간에 멈췄을 때 이어 풀기 위해 저장하는 정보 */
export type Bookmark = {
  /** 남은 문제 (문제 id와 다시 도전 횟수) */
  queue: { q: string; retry: number }[]
  answeredCount: number
  firstTryCorrect: number
  total: number
  /** 틀린 문제를 다시 내지 않는 판 (수준 진단 테스트) */
  noRetry?: boolean
}

/**
 * 지금 상태를 책갈피로 만든다.
 * 답을 확인한 직후(feedback)라면 그 문제는 이미 푼 것이므로 "다음으로 넘어간 상태"로 저장한다.
 */
export function toBookmark(state: SessionState): Bookmark {
  const s = state.phase === 'feedback' ? goNext(state) : state
  return {
    queue: s.queue.map((item) => ({ q: item.question.id, retry: item.retry })),
    answeredCount: s.answeredCount,
    firstTryCorrect: s.firstTryCorrect,
    total: s.total,
    ...(s.noRetry ? { noRetry: true } : {}),
  }
}

/**
 * 책갈피에서 이어 풀기. 문제를 찾을 수 없으면(문제 파일이 바뀐 경우) null.
 * records는 비어 있다: 이전에 푼 기록은 이미 일기장에 저장돼 있기 때문.
 */
export function resumeSession(bookmark: Bookmark, findQuestion: (id: string) => Question | undefined): SessionState | null {
  const queue: SessionState['queue'] = []
  for (const item of bookmark.queue) {
    const question = findQuestion(item.q)
    if (!question) return null
    queue.push({ question, retry: item.retry })
  }
  return {
    queue,
    answeredCount: bookmark.answeredCount,
    firstTryCorrect: bookmark.firstTryCorrect,
    total: bookmark.total,
    phase: 'answering',
    lastCorrect: false,
    records: [],
    finished: queue.length === 0,
    ...(bookmark.noRetry ? { noRetry: true } : {}),
  }
}
