import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  coach,
  courseWords,
  curriculum,
  finishContext,
  lessonOfQuestion,
  lessons,
  lessonsInOrder,
  mockTests,
  placementUnits,
  placementSize,
  placementStageCount,
  openStageIds,
  questionPool,
  unlockedLessonIds,
  wordCourse,
  wordDict,
} from './content'
import type { CourseWord } from './content/course'
import { buildCourseQuiz, courseProgress, dueCourseWords, markSeen, newWordsToday } from './game/course'
import CourseCard from './components/CourseCard'
import CourseLearnScreen from './screens/CourseLearnScreen'
import MockCard from './components/MockCard'
import { mockResults, nextMockTest, estimateN5 } from './game/mock'
import { buildPlacementTest, placementShouldStop } from './game/placement'
import LeagueCard from './components/LeagueCard'
import { isWordId, lookupWord, wordQuestionById } from './content/words'
import { pieceKey, splitJaPieces } from './content/ja'
import type { Lesson, Question } from './content/types'
import { answerSpeech, pick } from './engine/grade'
import { resumeSession, startSession, toBookmark, type AnswerRecord, type SessionState } from './engine/session'
import {
  answerAndBookmark,
  bookmarkKey,
  createBookmark,
  applySpeakCompletion,
  finishBookmark,
  settleOnOpen,
  usesHearts,
  type Reward,
  type SessionKind,
} from './game/progress'
import { dayKey } from './game/day'
import { buildDailyQuest, buildRecoveryQuest, buildReviewQuest, buildWrongRetryQuest, difficultyFor, dueQuestions } from './game/quest'
import { reviewCards } from './game/review'
import { addWord, buildWordQuiz, dueWordCount, questionHistory, removeWord, savedWords } from './game/words'
import { buildWeakPractice, firstTries, lessonStats, REPORT_MIN_TOTAL, typeStats, weakAreas } from './game/weakness'
import WeakReport from './components/WeakReport'
import ShopScreen from './screens/ShopScreen'
import { buyItem, currentLook, shellBalance, toggleEquip } from './game/shop'
import { DalkongLookContext } from './components/dalkong-look'
import { stageSummaries } from './game/stats'
import type { StreakEvent } from './game/streak'
import HeartsOutScreen from './screens/HeartsOutScreen'
import StatusBar from './components/StatusBar'
import TabBar, { type Tab } from './components/TabBar'
import { UpdateBanner } from './components/UpdatePanel'
import HomeScreen, { type Greeting } from './screens/HomeScreen'
import ConceptCards from './components/ConceptCards'
import LearnScreen from './screens/LearnScreen'
import StoryReader from './components/StoryReader'
import MyScreen from './screens/MyScreen'
import ReviewScreen from './screens/ReviewScreen'
import SpeakScreen from './screens/SpeakScreen'
import { pickSpeakSentences } from './game/speaking'
import WrongNoteScreen from './screens/WrongNoteScreen'
import WordsScreen from './screens/WordsScreen'
import WordSheet from './components/WordSheet'
import { WordBankContext, type WordBank } from './components/word-bank'
import LessonScreen from './screens/LessonScreen'
import ResultScreen from './screens/ResultScreen'
import { playSfx } from './sound/sfx'
import { setSpeechPrefs, unlockSpeech } from './sound/speech'
import { needsBackup } from './storage/backup'
import { useSync } from './sync/useSync'
import WelcomeScreen from './screens/WelcomeScreen'
import { ChoiceBox, RecoveryCodeBox } from './components/AccountPanel'

import { BEFORE_RESTORE_KEY, createEmptySave, loadSave, MAX_HEARTS, migrate, writeSave, type SaveData } from './storage/save'
import './App.css'

/** 홈 화면 아이콘(설치한 앱)으로 열렸는지 확인: 아이폰, 안드로이드 둘 다 */
function isInstalled(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches
}

type Screen =
  | { name: 'home'; tab: Tab }
  | { name: 'play'; kind: SessionKind; key: string; session: SessionState; round: number; lessonId?: string }
  | { name: 'result'; kind: SessionKind; reward: Reward; correct: number; total: number; message: string }
  | { name: 'hearts-out' }
  | { name: 'cards'; lessonId: string; from?: Tab }
  | { name: 'shop'; from: Tab }
  | { name: 'speak'; sentences: string[]; from: Tab }
  | { name: 'course-learn'; words: CourseWord[] }

/** 모든 레슨의 문제를 id로 찾기 (책갈피 이어 풀기용) */
const questionById = new Map<string, Question>([
  ...lessons.flatMap((l) => l.questions.map((q) => [q.id, q] as const)),
  ...mockTests.flatMap((t) => t.questions.map((q) => [q.id, q as Question] as const)),
])
/** 문제 찾기: 레슨 문제 + 단어장 퀴즈 문제(word:apple) */
function findQuestion(id: string): Question | undefined {
  if (isWordId(id)) return wordQuestionById(wordDict, id) ?? undefined
  return questionById.get(id)
}

/** 판을 끝내거나 멈췄을 때 돌아갈 탭 */
function returnTab(kind: SessionKind): Tab {
  if (kind === 'words') return 'wrong'
  if (kind === 'weak' || kind === 'course') return 'review'
  if (kind === 'placement') return 'learn'
  if (kind === 'mock') return 'review'
  return 'home'
}

/** 모의고사를 끝냈을 때 달콩이 한마디 */
function mockMessage(reward: Reward): string {
  const m = reward.mock
  if (!m) return '끝까지 풀었어요! 수고했어요'
  const { listening, reading } = m.result
  const rate = (s: { correct: number; total: number }) => (s.total > 0 ? s.correct / s.total : 0)
  const weak = rate(listening) < rate(reading) ? '청해(듣기)' : rate(reading) < rate(listening) ? '문자·어휘·문법' : null
  if (m.previous && m.result.correct > m.previous.correct) return `지난번보다 ${m.result.correct - m.previous.correct}문제 더 맞혔어요! 실력이 늘고 있어요`
  if (m.estimate.passed) return '합격선을 넘었어요! 틀린 문제 설명만 읽어 두면 더 든든해요'
  if (weak) return `${weak} 쪽을 조금 더 연습하면 점수가 쑥 올라요!`
  return '끝까지 풀었어요! 틀린 문제는 설명을 다시 읽어 봐요'
}

/** 수준 진단 테스트를 끝냈을 때 달콩이 한마디 */
function placementMessage(reward: Reward): string {
  const passed = reward.placement?.units.filter((u) => u.passed).length ?? 0
  if (passed === 0) return '처음부터 차근차근 가면 돼요! 달콩이가 하나씩 알려 줄게요'
  const total = reward.placement?.units.length ?? 0
  if (passed === total) return '와! 지금 있는 단계를 모두 알고 있네요. 복습하면서 새 단계를 기다려 봐요'
  return `${passed}개 유닛은 건너뛸 수 있어요! 나머지를 같이 공부해 봐요`
}

/** 약점 인사말을 마지막으로 보여 준 날 (하루 한 번만 알려 주기) */
const WEAK_HINT_KEY = 'japan-study:weak-hint-day'
function weakHintShownToday(): boolean {
  try {
    return window.localStorage.getItem(WEAK_HINT_KEY) === dayKey(new Date())
  } catch {
    return true
  }
}
/** 지금 가장 약한 레슨 (없으면 null) */
function topWeakLesson(save: SaveData): string | null {
  const h = questionHistory(save.history)
  if (firstTries(h).length < REPORT_MIN_TOTAL) return null
  return weakAreas(lessonStats(h, (id) => lessonOfQuestion.get(id)))[0]?.title ?? null
}

/** 앱을 열 때 달콩이가 할 말 (작은 줄 + 큰 줄) */
function greeting(save: SaveData, events: StreakEvent[]): Greeting {
  const used = events.find((e) => e.kind === 'freeze-used')
  if (used && used.kind === 'freeze-used') return { small: `보호권 ${used.used}개를 썼어요`, big: '연속 기록을 지켰어요. 오늘도 이어 가요' }
  const broken = events.find((e) => e.kind === 'broken')
  if (broken && broken.kind === 'broken') return { small: '괜찮아요!', big: '오늘부터 다시 연속 기록을 쌓아 봐요' }
  if (save.hearts === 0) return { small: '하트 충전이 필요해요', big: '틀렸던 문제를 다시 풀면 하트가 돌아와요' }
  const weak = weakHintShownToday() ? null : topWeakLesson(save)
  if (weak) return { small: '약점을 찾았어요', big: `'${weak}' 다시 연습해 볼까요?`, action: 'weak' }
  if (save.daily.questDone) return { small: '오늘 목표 달성', big: '정말 대단해요. 내일도 만나요' }
  if (save.streak.count > 0) return { small: `연속 ${save.streak.count}일째`, big: '오늘도 목표 달성 도전해 볼까요?' }
  return { small: '안녕하세요!', big: '오늘도 목표 달성 도전해 볼까요?' }
}

/** 백업을 불러오기 직전에 보관해 둔 기록 (없으면 null) */
function readBeforeRestore(): SaveData | null {
  try {
    const text = window.localStorage.getItem(BEFORE_RESTORE_KEY)
    return text ? migrate(JSON.parse(text)) : null
  } catch {
    return null
  }
}

/** 앱을 열 때: 불러오기 → 이사(버전 업) → 빼먹은 날 처리 → 바로 저장 */
function loadInitial(): { save: SaveData; events: StreakEvent[]; saved: boolean; recovered: boolean } {
  const now = new Date()
  const { data: loaded, recovered } = loadSave(window.localStorage, now)
  const { save, events } = settleOnOpen(loaded, now, finishContext)
  return { save, events, saved: writeSave(window.localStorage, save), recovered }
}

export default function App() {
  const [initial] = useState(loadInitial)
  const [save, setSave] = useState<SaveData>(initial.save)
  const [coachMessage, setCoachMessage] = useState(() => greeting(initial.save, initial.events))
  const [screen, setScreen] = useState<Screen>({ name: 'home', tab: 'home' })
  // 홈 로드맵에서 고른 단계 (학습 탭을 그 단계로 연다)
  const [learnJump, setLearnJump] = useState<{ stage: string; lesson: string | null } | null>(null)
  const [saveFailed, setSaveFailed] = useState(!initial.saved)
  // 망가진 기록을 발견해서 새로 시작했다는 안내 (닫으면 이번에는 다시 안 보임)
  const [recoveredClosed, setRecoveredClosed] = useState(false)
  // 홈 화면의 "이번 주" 계산에 쓰는 지금 시각 (앱을 다시 볼 때, 홈으로 올 때 새로 잰다)
  const [now, setNow] = useState(() => new Date())
  // 이벤트(다른 앱 갔다 오기 등)에서 최신 일기장을 읽기 위한 메모
  const saveRef = useRef(initial.save)

  /** 일기장을 바꾸고 바로 폰에 저장 */
  const commit = useCallback((next: SaveData) => {
    saveRef.current = next
    setSave(next)
    setSaveFailed(!writeSave(window.localStorage, next))
  }, [])

  // 하트 최대 개수가 5개 → 10개로 늘어난 기념: 이 폰에서 한 번만 하트를 가득 채워 준다
  useEffect(() => {
    const GIFT = 'japan-study:gift-hearts10'
    try {
      if (window.localStorage.getItem(GIFT)) return
      window.localStorage.setItem(GIFT, '1')
    } catch {
      return
    }
    const cur = saveRef.current
    if (cur.hearts < MAX_HEARTS) commit({ ...cur, hearts: MAX_HEARTS })
  }, [commit])

  // 아이폰: 첫 터치 때 일본어 읽기 기능을 깨워 둔다
  useEffect(() => {
    const wake = () => unlockSpeech()
    document.addEventListener('pointerdown', wake, { once: true })
    return () => document.removeEventListener('pointerdown', wake)
  }, [])

  // 천천히 읽기 설정을 읽기 엔진에 알려 준다
  const slowSpeak = save.settings.slowSpeak ?? false
  const voicePref = save.settings.voice
  useEffect(() => setSpeechPrefs({ slow: slowSpeak, voice: voicePref }), [slowSpeak, voicePref])
  // 후리가나 끄기: <html>에 이름표를 붙이면 CSS가 한자 위 읽기 글자를 숨긴다
  const furiganaOn = save.settings.furigana !== false
  useEffect(() => {
    document.documentElement.classList.toggle('furigana-off', !furiganaOn)
  }, [furiganaOn])

  // 다른 앱에 갔다가 돌아왔을 때 날짜가 바뀌었으면 처리 (새벽 4시 기준)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setNow(new Date())
      const { save: settled, events } = settleOnOpen(saveRef.current, new Date(), finishContext)
      if (settled === saveRef.current) return
      commit(settled)
      setCoachMessage(greeting(settled, events))
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [commit])

  // 폰에게 "이 앱 기록은 함부로 지우지 말아 주세요" 하고 부탁한다 (지원하는 폰만)
  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => false)
  }, [])

  // ── 백업 ──
  const [canUndoRestore, setCanUndoRestore] = useState(() => readBeforeRestore() !== null)
  const restoreBackup = useCallback(
    (data: SaveData) => {
      try {
        window.localStorage.setItem(BEFORE_RESTORE_KEY, JSON.stringify(saveRef.current))
        setCanUndoRestore(true)
      } catch {
        // 되돌리기용 보관에 실패해도 불러오기는 한다
      }
      const { save: settled, events } = settleOnOpen(data, new Date(), finishContext)
      commit(settled)
      setCoachMessage(greeting(settled, events))
    },
    [commit],
  )

  // ── 기기 연결(동기화): 창고에서 받은 기록을 날짜 처리해서 넣는다 ──
  const applySynced = useCallback(
    (data: SaveData) => {
      const { save: settled } = settleOnOpen(data, new Date(), finishContext)
      commit(settled)
    },
    [commit],
  )
  const sync = useSync({ saveRef, save, apply: applySynced, replace: restoreBackup })

  // ── 로그인 화면: 로그인해야 앱을 쓸 수 있다 (로그아웃하거나 로그인이 끝나도 다시 나온다) ──
  const showWelcome = sync.configured && sync.loginId === null
  /** 기록 지우기: 지우기 직전 기록을 되돌리기용으로 보관하고, 설정만 남기고 새로 시작 */
  const resetAll = () => {
    try {
      window.localStorage.setItem(BEFORE_RESTORE_KEY, JSON.stringify(saveRef.current))
      setCanUndoRestore(true)
    } catch {
      // 보관에 실패해도 지우기는 한다 (사용자가 두 번 확인했으므로)
    }
    const now = new Date()
    const fresh = { ...createEmptySave(now), settings: saveRef.current.settings }
    const { save: settled, events } = settleOnOpen(fresh, now, finishContext)
    commit(settled)
    setCoachMessage(greeting(settled, events))
  }
  const undoRestore = () => {
    const before = readBeforeRestore()
    if (!before) return
    if (!window.confirm('바꾸기 전(백업 불러오기·기록 지우기 전) 기록으로 되돌릴까요?')) return
    const { save: settled, events } = settleOnOpen(before, new Date(), finishContext)
    commit(settled)
    setCoachMessage(greeting(settled, events))
    try {
      window.localStorage.removeItem(BEFORE_RESTORE_KEY)
    } catch {
      // 무시
    }
    setCanUndoRestore(false)
  }

  // 약점 인사말은 하루에 한 번만: 보여 줬으면 오늘 날짜를 적어 둔다
  useEffect(() => {
    if (coachMessage.action !== 'weak') return
    try {
      window.localStorage.setItem(WEAK_HINT_KEY, dayKey(new Date()))
    } catch {
      // 무시
    }
  }, [coachMessage])

  // ── 단어장 ──
  const [noteView, setNoteView] = useState<'wrong' | 'words'>('wrong')
  const [sheetWord, setSheetWord] = useState<string | null>(null)
  const wordBank = useMemo<WordBank>(
    () => ({
      open: (surface) => setSheetWord(surface),
      has: (head) => !!save.words?.[head],
      toggle: (head) => {
        const cur = saveRef.current
        commit(cur.words?.[head] ? removeWord(cur, head) : addWord(cur, head, new Date()))
      },
    }),
    [save.words, commit],
  )
  const look = useMemo(() => currentLook(save), [save])
  const openShop = (from: Tab) => setScreen({ name: 'shop', from })
  const openWords = () => {
    setNoteView('words')
    goHome('wrong')
  }

  // 화면이 바뀌면 맨 위부터 보여 준다
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [screen])

  const completed = useMemo(() => new Set(Object.keys(save.lessons)), [save.lessons])
  // 수준 진단 테스트로 건너뛸 수 있게 열린 레슨
  const placed = useMemo(() => new Set(save.placement?.lessons ?? []), [save.placement])
  const unlocked = useMemo(() => unlockedLessonIds(completed, placed), [completed, placed])
  // 시작해 본 레슨: 끝냈거나, 문제를 풀어 봤거나, 책갈피가 있는 레슨 (퀘스트에는 이 레슨들 문제만 나온다)
  const started = useMemo(() => {
    const ids = new Set(completed)
    for (const r of save.history) {
      const l = lessonOfQuestion.get(r.q)
      if (l) ids.add(l.id)
    }
    for (const key of Object.keys(save.bookmarks)) if (key.startsWith('lesson:')) ids.add(key.slice('lesson:'.length))
    return ids
  }, [completed, save.history, save.bookmarks])
  const pool = useMemo(() => questionPool(completed, started, placed), [completed, started, placed])
  const questSize = Math.min(pool.length, 15)
  const stages = useMemo(() => stageSummaries(curriculum, completed), [completed])
  const today = dayKey(now)
  // 일반 문제 기록 (단어장 퀴즈 기록 빼고)
  const qHistory = useMemo(() => questionHistory(save.history), [save.history])
  const cards = useMemo(() => reviewCards(qHistory), [qHistory])
  const dueCount = useMemo(() => dueQuestions(pool, qHistory, today).length, [pool, qHistory, today])
  const difficulty = useMemo(() => difficultyFor(save.history), [save.history])
  // 단어 코스: 오늘 새 단어, 다시 풀 단어, 단계별 진도
  const courseNew = useMemo(() => newWordsToday(courseWords, save, today), [save, today])
  const courseDue = useMemo(() => dueCourseWords(courseWords, save, today), [save, today])
  const courseLevels = useMemo(() => courseProgress(wordCourse.levels, save), [save])
  // 지금까지 배운 단어(시작한 레슨의 정답 문장 속 단어) 중 아직 안 담은 것
  const unsavedLearned = useMemo(() => {
    const heads = new Set<string>()
    for (const q of pool) {
      const t = answerSpeech(q)
      if (!t) continue
      for (const piece of splitJaPieces(t)) {
        const f = piece.word ? lookupWord(wordDict, pieceKey(piece.markup)) : null
        if (f && !save.words?.[f.head]) heads.add(f.head)
      }
    }
    return [...heads].sort()
  }, [pool, save.words])
  const wordDue = dueWordCount(save, today)
  // 약점 리포트
  const report = useMemo(
    () => ({
      total: firstTries(qHistory).length,
      lessons: lessonStats(qHistory, (id) => lessonOfQuestion.get(id)),
      types: typeStats(qHistory, (id) => questionById.get(id)?.type),
    }),
    [qHistory],
  )
  // 다음 레슨: 건너뛴 레슨은 빼고, 아직 안 끝낸 열린 레슨 중 맨 앞
  // 마지막으로 끝낸 레슨이 고수 코스(처음부터 열린 단계)면, 그 코스의 다음 레슨을 먼저 (고수 친구가 매번 히라가나로 돌아가지 않게)
  const proNext = useMemo(() => {
    let last: { id: string; at: number } | null = null
    for (const [id, r] of Object.entries(save.lessons)) {
      const at = new Date(r.lastCompletedAt).getTime()
      if (!last || at > last.at) last = { id, at }
    }
    const stage = last && curriculum.stages.find((s) => openStageIds.has(s.id) && s.units.some((u) => u.lessons.includes(last.id)))
    if (!stage) return null
    const ids = stage.units.flatMap((u) => u.lessons)
    return lessonsInOrder.find((l) => ids.includes(l.id) && unlocked.has(l.id) && !completed.has(l.id)) ?? null
  }, [save.lessons, unlocked, completed])
  const nextLesson =
    proNext ??
    lessonsInOrder.find((l) => unlocked.has(l.id) && !completed.has(l.id) && !placed.has(l.id)) ??
    lessonsInOrder.find((l) => unlocked.has(l.id) && !completed.has(l.id)) ??
    null
  // 홈 로드맵에서 단계·유닛을 누르면: 학습 탭을 그 단계로 열고 그 자리로 옮긴다
  const openStageMap = (stage: string, lesson: string | null = null) => {
    goHome('learn')
    setLearnJump({ stage, lesson })
  }
  // 다른 길로 화면을 옮기면 고른 단계는 잊는다 (학습 탭은 다시 '지금 할 레슨' 단계로)
  const goHome = (tab: Tab = 'home') => {
    setLearnJump(null)
    setNow(new Date())
    setScreen({ name: 'home', tab })
  }
  const DEFAULTS = { sound: true, autoSpeak: false, slowSpeak: false, furigana: true }
  const chooseVoice = (voice: string | undefined) => {
    const cur = saveRef.current
    const settings = { ...cur.settings }
    if (voice) settings.voice = voice
    else delete settings.voice
    commit({ ...cur, settings })
  }
  const toggleLeague = () => {
    const cur = saveRef.current
    commit({ ...cur, settings: { ...cur.settings, leagueOff: cur.settings.leagueOff !== true } })
  }
  const toggleSetting = (key: 'sound' | 'autoSpeak' | 'slowSpeak' | 'furigana') => {
    const cur = saveRef.current
    const now = cur.settings[key] ?? DEFAULTS[key]
    commit({ ...cur, settings: { ...cur.settings, [key]: !now } })
  }

  /**
   * 레슨/퀘스트 시작: 책갈피가 있으면 이어서, 없으면 새로.
   * build는 새로 시작할 때만 문제를 고른다.
   */
  const play = (kind: SessionKind, build: () => Question[], lessonId?: string, options: { noRetry?: boolean } = {}) => {
    const current = saveRef.current
    if (usesHearts(kind) && current.hearts === 0) {
      setScreen({ name: 'hearts-out' })
      return
    }
    const key = bookmarkKey(kind, lessonId)
    const saved = current.bookmarks[key]
    const resumed = saved ? resumeSession(saved, findQuestion) : null
    if (resumed && !resumed.finished && kind === 'placement' && placementShouldStop(placementUnits, saved?.results ?? {})) {
      finish(kind, key, { ...resumed, queue: [], finished: true })
      return
    }
    if (resumed && !resumed.finished) {
      setScreen({ name: 'play', kind, key, session: resumed, round: Date.now(), lessonId })
      return
    }
    const questions = build()
    if (questions.length === 0) return
    const session = startSession(questions, options)
    commit(createBookmark(current, kind, lessonId, toBookmark(session), new Date()))
    setScreen({ name: 'play', kind, key, session, round: Date.now(), lessonId })
  }

  const todayKey = () => dayKey(new Date())
  const startQuest = () => play('quest', () => buildDailyQuest(pool, saveRef.current.history, Math.random, todayKey()))
  const startRecovery = () => play('recovery', () => buildRecoveryQuest(pool, saveRef.current.history, todayKey()))
  const speakSentences = useMemo(() => pickSpeakSentences(pool, 999, () => 0.5), [pool])
  const startSpeak = () => {
    unlockSpeech()
    setScreen({ name: 'speak', sentences: pickSpeakSentences(pool, 5, Math.random), from: 'review' })
  }
  const startReview = () => play('review', () => buildReviewQuest(pool, saveRef.current.history, todayKey()))
  const startRetry = () => play('retry', () => buildWrongRetryQuest(pool, saveRef.current.history))
  const startWeak = (lesson: Lesson) => play('weak', () => buildWeakPractice(lesson.questions, saveRef.current.history), lesson.id)
  const startWords = () => play('words', () => buildWordQuiz(wordDict, saveRef.current, todayKey()))
  const startCourseQuiz = (fresh: string[] = []) =>
    play('course', () => buildCourseQuiz(wordDict, saveRef.current, todayKey(), fresh, courseWords))
  const startCourseLearn = () => {
    unlockSpeech()
    const words = newWordsToday(courseWords, saveRef.current, todayKey())
    if (words.length > 0) setScreen({ name: 'course-learn', words })
  }
  const addAllLearned = () => {
    let next = saveRef.current
    for (const w of unsavedLearned) next = addWord(next, w, new Date())
    commit(next)
  }
  const startLesson = (lesson: Lesson) => play('lesson', () => lesson.questions, lesson.id)
  const startPlacement = () => play('placement', () => buildPlacementTest(placementUnits), undefined, { noRetry: true })
  const startMock = () => {
    unlockSpeech()
    const test = nextMockTest(mockTests, saveRef.current)
    play('mock', () => test.questions, test.id, { noRetry: true })
  }

  /** 문제 하나 풀 때마다 바로 저장 */
  const answered = (key: string, record: AnswerRecord, session: SessionState) => {
    commit(answerAndBookmark(saveRef.current, key, record, toBookmark(session), new Date()))
  }

  const finish = (kind: SessionKind, key: string, session: SessionState) => {
    const result = finishBookmark(saveRef.current, key, new Date(), finishContext)
    if (!result) {
      goHome()
      return
    }
    const { save: next, reward } = result
    commit(next)
    playSfx(reward.levelAfter > reward.levelBefore ? 'levelup' : 'complete', next.settings.sound)
    const good = session.firstTryCorrect >= Math.ceil(session.total * 0.7)
    const message =
      kind === 'recovery'
        ? '하트가 돌아왔어요. 다시 힘내서 가 봐요'
        : kind === 'placement'
          ? placementMessage(reward)
          : kind === 'mock'
            ? mockMessage(reward)
          : pick(good ? coach.finishGood : coach.finishOkay, Math.random)
    setCoachMessage(greeting(next, []))
    // 진단 테스트는 일찍 끝날 수 있어서, 실제로 푼 문제 수로 보여 준다
    const total = kind === 'placement' ? session.answeredCount : session.total
    setScreen({ name: 'result', kind, reward, correct: session.firstTryCorrect, total, message })
  }

  /** 따라 말하기를 끝냄: 경험치 + 연속 학습일 */
  const completeSpeak = (tried: number) => {
    const result = applySpeakCompletion(saveRef.current, tried, new Date())
    if (!result) return null
    commit(result.save)
    playSfx(result.reward.levelAfter > result.reward.levelBefore ? 'levelup' : 'complete', result.save.settings.sound)
    setCoachMessage(greeting(result.save, result.reward.streakEvents))
    return result.reward
  }

  /** 중간에 멈춤: 이미 문제마다 저장했으니 화면만 바꾼다 */
  const pause = (next: Screen) => {
    setCoachMessage(greeting(saveRef.current, []))
    setScreen(next)
  }

  if (showWelcome) {
    return (
      <DalkongLookContext.Provider value={look}>
        <WelcomeScreen sync={sync} />
      </DalkongLookContext.Provider>
    )
  }

  return (
    <DalkongLookContext.Provider value={look}>
    <WordBankContext.Provider value={wordBank}>
      {sync.choice && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="어느 기록으로 이어 갈지 고르기">
          <div className="modal-card setting-card">
            <ChoiceBox sync={sync} />
          </div>
        </div>
      )}
      {!sync.choice && sync.recoveryCode && (
        <div className="modal-backdrop">
          <div className="modal-card setting-card">
            <RecoveryCodeBox sync={sync} />
          </div>
        </div>
      )}
      {saveFailed && <p className="warning">기록 저장에 실패했어요. 저장 공간을 확인해 주세요.</p>}
      {initial.recovered && !recoveredClosed && (
        <p className="warning" role="alert">
          저장된 기록을 읽지 못해서 새로 시작했어요. 백업 코드가 있으면 <b>마이 &gt; 백업 불러오기</b>로 되살릴 수 있어요. (읽지 못한 기록도 폰 안에 따로 보관해 뒀어요)
          <button className="link-button" onClick={() => setRecoveredClosed(true)}>
            알겠어요
          </button>
        </p>
      )}
      {screen.name === 'home' && (
        <>
          <main className={`screen main-screen ${screen.tab === 'learn' ? 'is-sky' : ''}`}>
            <StatusBar
              streak={save.streak.count}
              freezes={save.streak.freezes}
              hearts={save.hearts}
              xp={save.xp}
            />
            <UpdateBanner />
            {screen.tab === 'home' && (
              <HomeScreen
                save={save}
                now={now}
                stages={stages}
                nextLesson={nextLesson}
                questSize={questSize}
                dueCount={dueCount}
                difficulty={difficulty}
                greeting={coachMessage}
                installed={isInstalled()}
                onStartQuest={startQuest}
                onStartRecovery={startRecovery}
                onStartLesson={startLesson}
                onGo={goHome}
                onOpenStage={openStageMap}
                shells={shellBalance(save)}
                onOpenShop={() => openShop('home')}
                wordCount={savedWords(save).length}
                wordDue={wordDue}
                onOpenWords={openWords}
                onStartPlacement={startPlacement}
                proStage={curriculum.stages.find((s) => s.open)?.id}
                league={
                  <LeagueCard
                    save={save}
                    today={today}
                    loginId={sync.configured ? sync.loginId : null}
                    load={sync.league}
                    refreshKey={sync.lastSyncedAt}
                    onOpenSettings={() => goHome('my')}
                  />
                }
              />
            )}
            {screen.tab === 'learn' && (
              <LearnScreen
                openStage={learnJump?.stage}
                focusLesson={learnJump?.lesson}
                save={save}
                curriculum={curriculum}
                lessons={lessonsInOrder}
                unlocked={unlocked}
                placed={placed}
                currentId={nextLesson?.id ?? null}
                onStartLesson={startLesson}
                onOpenCards={(lesson) => setScreen({ name: 'cards', lessonId: lesson.id })}
                onStartPlacement={startPlacement}
                placementSize={placementSize}
                placementStageCount={placementStageCount}
              />
            )}
            {screen.tab === 'wrong' && (
              <>
                <div className="segment" role="tablist" aria-label="노트 고르기">
                  <button role="tab" aria-selected={noteView === 'wrong'} className={noteView === 'wrong' ? 'is-on' : ''} onClick={() => setNoteView('wrong')}>
                    오답노트
                  </button>
                  <button role="tab" aria-selected={noteView === 'words'} className={noteView === 'words' ? 'is-on' : ''} onClick={() => setNoteView('words')}>
                    단어장 {savedWords(save).length > 0 && <span className="segment-count">{savedWords(save).length}</span>}
                  </button>
                </div>
                {noteView === 'wrong' ? (
                  <WrongNoteScreen save={save} today={today} cards={cards} findQuestion={(id) => questionById.get(id)} onRetry={startRetry} />
                ) : (
                  <WordsScreen
                    save={save}
                    today={today}
                    unsavedLearned={unsavedLearned}
                    onAddAll={addAllLearned}
                    onRemove={(w) => commit(removeWord(saveRef.current, w))}
                    onStartQuiz={startWords}
                  />
                )}
              </>
            )}
            {screen.tab === 'review' && (
              <ReviewScreen
                save={save}
                today={today}
                dueCount={dueCount}
                cards={cards}
                onStartReview={startReview}
                speakCount={speakSentences.length}
                onStartSpeak={startSpeak}
                course={
                  courseWords.length > 0 && <CourseCard
                    newCount={courseNew.length}
                    dueCount={courseDue.length}
                    paused={save.bookmarks.course ? { answered: save.bookmarks.course.answeredCount, total: save.bookmarks.course.total } : null}
                    progress={courseLevels}
                    onLearn={startCourseLearn}
                    onQuiz={() => startCourseQuiz()}
                  />
                }
                mock={
                  mockTests.length > 0 && <MockCard
                    paused={save.bookmarks.mock ? { answered: save.bookmarks.mock.answeredCount, total: save.bookmarks.mock.total } : null}
                    results={mockResults(save)}
                    scoreOf={(r) => {
                      const e = estimateN5(r)
                      return `예상 ${e.total}점 · ${e.passed ? '합격선 넘음' : e.gap > 0 ? `합격까지 ${e.gap}점` : '한 영역이 기준 아래'}`
                    }}
                    nextTitle={nextMockTest(mockTests, save).title}
                    onStart={startMock}
                  />
                }
                report={
                  <WeakReport
                    save={save}
                    totalAnswers={report.total}
                    lessonStats={report.lessons}
                    typeStats={report.types}
                    findLesson={(id) => lessons.find((l) => l.id === id)}
                    onPractice={startWeak}
                    onOpenCards={(lesson) => setScreen({ name: 'cards', lessonId: lesson.id, from: 'review' })}
                  />
                }
              />
            )}
            {screen.tab === 'my' && <MyScreen
                save={save}
                installed={isInstalled()}
                onToggle={toggleSetting}
                onChooseVoice={chooseVoice}
                onBackedUp={commit}
                onRestore={restoreBackup}
                canUndoRestore={canUndoRestore}
                onUndoRestore={undoRestore}
                onOpenShop={() => openShop('my')}
                onReset={resetAll}
                sync={sync}
                onToggleLeague={toggleLeague}
              />}
          </main>
          <TabBar tab={screen.tab} onChange={goHome} badges={{ review: dueCount, my: needsBackup(save, now) ? 1 : 0 }} />
        </>
      )}
      {screen.name === 'play' && (
        <LessonScreen
          key={screen.round}
          kind={screen.kind}
          initialSession={screen.session}
          coach={coach}
          hearts={save.hearts}
          sound={save.settings.sound}
          autoSpeak={save.settings.autoSpeak ?? false}
          onAnswered={(record, s) => answered(screen.key, record, s)}
          onFinish={(s) => finish(screen.kind, screen.key, s)}
          shouldStop={
            screen.kind === 'placement'
              ? () => placementShouldStop(placementUnits, saveRef.current.bookmarks[screen.key]?.results ?? {})
              : undefined
          }
          onQuit={() => pause({ name: 'home', tab: returnTab(screen.kind) })}
          onHeartsOut={() => pause({ name: 'hearts-out' })}
          lesson={screen.lessonId ? lessons.find((l) => l.id === screen.lessonId) : undefined}
          lessonOf={(id) => lessonOfQuestion.get(id)}
        />
      )}
      {screen.name === 'cards' &&
        (() => {
          const lesson = lessons.find((l) => l.id === screen.lessonId)
          if (!lesson) return null
          const back = () => goHome(screen.from ?? 'learn')
          return lesson.story ? (
            <StoryReader lesson={lesson} mode="browse" onDone={back} onQuit={back} />
          ) : (
            <ConceptCards lesson={lesson} mode="browse" onDone={back} onQuit={back} />
          )
        })()}
      {screen.name === 'course-learn' && (
        <CourseLearnScreen
          words={screen.words}
          autoSpeak={!!save.settings.autoSpeak}
          onSeen={(w) => commit(markSeen(saveRef.current, [w], todayKey()))}
          onClose={() => goHome('review')}
          onDone={(words) => startCourseQuiz(words)}
        />
      )}
      {screen.name === 'speak' && <SpeakScreen sentences={screen.sentences} onClose={() => goHome(screen.from)} onComplete={completeSpeak} />}

      {screen.name === 'shop' && (
        <ShopScreen
          save={save}
          onBuy={(id) => {
            const r = buyItem(saveRef.current, id)
            if (r.ok) {
              commit(r.save)
              playSfx('levelup', saveRef.current.settings.sound)
            }
          }}
          onToggle={(id) => commit(toggleEquip(saveRef.current, id))}
          onClose={() => goHome(screen.from)}
        />
      )}
      {screen.name === 'result' && (
        <ResultScreen
          kind={screen.kind}
          reward={screen.reward}
          correct={screen.correct}
          total={screen.total}
          message={screen.message}
          onHome={() => goHome(returnTab(screen.kind))}
        />
      )}
      {screen.name === 'hearts-out' && (
        <HeartsOutScreen
          resumeCount={save.bookmarks.recovery?.answeredCount}
          onRecover={startRecovery}
          onHome={() => goHome()}
        />
      )}
      {sheetWord && <WordSheet surface={sheetWord} onClose={() => setSheetWord(null)} />}
    </WordBankContext.Provider>
    </DalkongLookContext.Provider>
  )
}
