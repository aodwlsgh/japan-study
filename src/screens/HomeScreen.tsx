import { showPlacementHint } from '../game/placement'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import Dalkong from '../components/Dalkong'
import Icon, { type IconName } from '../components/Icon'
import type { Tab } from '../components/TabBar'
import type { Lesson } from '../content/types'
import { dayKey } from '../game/day'
import { DAILY_QUEST_SIZE, REVIEW_IN_QUEST, difficultyLabel, type Difficulty } from '../game/quest'
import { studyDays, thisWeek, weeklyMinutes, type StageSummary } from '../game/stats'
import type { SaveData } from '../storage/save'
import { installNote, phoneKind } from '../device.ts'

/** action: 'weak' 이면 약점 연습(리뷰 탭)으로 가는 버튼을 같이 보여 준다 */
export type Greeting = { small: string; big: string; action?: 'weak' }

type Props = {
  save: SaveData
  /** 지금 시각 (이번 주 계산용) */
  now: Date
  stages: StageSummary[]
  nextLesson: Lesson | null
  questSize: number
  /** 오늘 복습할 문제 수 */
  dueCount: number
  /** 지금 난이도 (최근 정답률로 자동 조절) */
  difficulty: { level: Difficulty; rate: number | null }
  greeting: Greeting
  installed: boolean
  onStartQuest: () => void
  onStartRecovery: () => void
  onStartLesson: (lesson: Lesson) => void
  onGo: (tab: Tab) => void
  /** 학습 탭을 이 단계로 열기 (lesson을 주면 그 레슨 자리로) */
  onOpenStage: (stage: string, lesson?: string | null) => void
  wordCount: number
  shells: number
  onOpenShop: () => void
  wordDue: number
  onOpenWords: () => void
  /** 이번 주 친구 랭킹 (로그인했을 때만) */
  league?: ReactNode
  /** 수준 진단 테스트 시작 (처음 온 사람에게만 홈에 안내) */
  onStartPlacement?: () => void
  /** 고수 코스 단계 id (있으면 처음 온 사람에게 "회화가 되면 고수 코스로" 안내) */
  proStage?: string
}


const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일']

/** 홈 탭: 인사 → 오늘의 퀘스트 → 로드맵 → 이번 주 기록 → 바로가기 */
export default function HomeScreen(props: Props) {
  const { save, greeting } = props
  const noHearts = save.hearts === 0
  const questDone = save.daily.questDone
  const mood = noHearts ? 'sad' : questDone ? 'happy' : 'normal'

  return (
    <>
      <section className="hero-card">
        <div className="hero-text">
          <p className="hero-small">{greeting.small}</p>
          <p className="hero-big">{greeting.big}</p>
          {greeting.action === 'weak' && (
            <button className="hero-action" onClick={() => props.onGo('review')}>
              연습하러 가기 <Icon name="chevron" size={0.9} />
            </button>
          )}
        </div>
        <button className="hero-art" onClick={props.onOpenShop} aria-label={`조개 상점 열기 (조개 ${props.shells}개)`}>
          <Dalkong size={112} mood={mood} className="mascot" withBg />
          <span className="hero-shells">
            <Icon name="shell" /> {props.shells}
          </span>
        </button>
      </section>

      {props.onStartPlacement && showPlacementHint(save) && (
        <section className="placement-card home-placement" aria-label="수준 진단 테스트 안내">
          <div className="placement-card-head">
            <span className="placement-card-icon"><Icon name="compass" /></span>
            <div>
              <strong>{save.bookmarks.placement ? '수준 진단 테스트 푸는 중' : '일본어를 조금 알아요?'}</strong>
              <span>수준 진단으로 아는 단계는 건너뛰어요. 완전 처음이면 안 해도 돼요.</span>
            </div>
          </div>
          <button className="big-button soft" onClick={props.onStartPlacement}>
            {save.bookmarks.placement ? '이어서' : '진단 테스트 보기'}
          </button>
          {props.proStage && (
            <button className="text-button home-pro-link" onClick={() => props.onOpenStage(props.proStage!)}>
              회화가 되면 고수 코스로 <Icon name="chevron" size={0.85} />
            </button>
          )}
        </section>
      )}

      <MissionCard {...props} />
      <RoadmapCard {...props} />
      {props.league}

      <div className="two-cards">
        <WeekCard save={save} now={props.now} onGo={props.onGo} />
        <TimeCard save={save} now={props.now} />
      </div>

      <div className="tiles">
        <Tile color="peach" icon="book" title="학습하기" sub="레슨 지도" onClick={() => props.onGo('learn')} />
        <Tile color="blue" icon="pencil" title="오답노트" sub="틀린 문제 복습" onClick={() => props.onGo('wrong')} />
        <Tile
          color="green"
          icon="refresh"
          title="리뷰 테스트"
          sub={props.dueCount > 0 ? `오늘 ${props.dueCount}개` : '오늘 끝!'}
          onClick={() => props.onGo('review')}
        />
        <Tile
          color="purple"
          icon="bookmark"
          title="단어장"
          sub={props.wordCount === 0 ? '단어 모으기' : props.wordDue > 0 ? `복습 ${props.wordDue}개` : `${props.wordCount}개`}
          onClick={props.onOpenWords}
        />
      </div>

      {!props.installed && installNote(phoneKind()) && <p className="status">{installNote(phoneKind())}</p>}
    </>
  )
}

function MissionCard({ save, questSize, dueCount, difficulty, onStartQuest, onStartRecovery }: Props) {
  const noHearts = save.hearts === 0
  const questDone = save.daily.questDone
  const bm = save.bookmarks.quest
  const recoveryBm = save.bookmarks.recovery
  const total = bm ? bm.total : questSize
  const done = bm ? Math.min(bm.answeredCount, bm.total) : questDone ? total : 0

  return (
    <section className={`mission-card ${questDone ? 'is-done' : ''} ${noHearts ? 'is-empty' : ''}`}>
      <p className="mission-label">오늘의 미션</p>
      {noHearts ? (
        <>
          <h2>하트가 다 떨어졌어요</h2>
          <p className="mission-sub">틀렸던 문제를 다시 풀면 하트가 돌아와요</p>
          <button className="big-button" onClick={onStartRecovery}>
            {recoveryBm ? '하트 충전 이어서 하기' : '하트 충전 퀘스트'} <span aria-hidden="true">›</span>
          </button>
        </>
      ) : (
        <>
          <div className="mission-head">
            <div>
              <h2>{questDone ? '오늘 퀘스트 완료!' : `문제 ${questSize}개 풀기`}</h2>
              <p className="mission-sub">
                {questDone ? `오늘 ${save.daily.xp} XP를 모았어요` : `약 ${Math.max(5, questSize)}분, 끝내면 보너스 XP`}
              </p>
              {!questDone && !bm && dueCount > 0 && (
                <p className="mission-sub">복습 {Math.min(dueCount, REVIEW_IN_QUEST)}개 포함</p>
              )}
              {bm && <span className="mission-bubble">
                  <Icon name="bookmark" /> {bm.answeredCount}문제 풀었어요
                </span>}
            </div>
          </div>
          <Steps total={total} done={done} />
          <DifficultyChip difficulty={difficulty} />
          {!questDone && questSize < DAILY_QUEST_SIZE && (
            <p className="quest-note">문제가 더 생기면 하루 {DAILY_QUEST_SIZE}개가 돼요</p>
          )}
          {questDone ? (
            <button className="text-button" onClick={onStartQuest}>
              한 번 더 연습하기
            </button>
          ) : (
            <button className="big-button" onClick={onStartQuest}>
              {bm ? '이어서 하기' : '퀘스트 시작'} <span aria-hidden="true">›</span>
            </button>
          )}
        </>
      )}
    </section>
  )
}

/** 지금 난이도 표시: 🌱 쉽게 / 🙂 보통 / 🔥 어렵게 */
function DifficultyChip({ difficulty }: { difficulty: Props['difficulty'] }) {
  const d = difficultyLabel(difficulty)
  return (
    <p className={`difficulty is-${difficulty.level}`}>
      <span className="difficulty-name">
        난이도 {d.name}
      </span>
      <span className="difficulty-note">{d.note}</span>
    </p>
  )
}

/** 1 → 2 → 3 … 진행 동그라미 */
function Steps({ total, done }: { total: number; done: number }) {
  const showNumbers = total <= 10
  return (
    <ol className={`steps ${showNumbers ? '' : 'is-many'}`} aria-label={`${total}문제 중 ${done}문제 풀었어요`}>
      {Array.from({ length: total }, (_, i) => {
        const state = i < done ? 'is-done' : i === done ? 'is-now' : ''
        return (
          <li key={i} className={`step ${state}`}>
            <span className="step-dot">{i < done ? <Icon name="check" size={0.8} /> : ''}</span>
            {showNumbers && <span className="step-num">{i + 1}</span>}
          </li>
        )
      })}
    </ol>
  )
}

function RoadmapCard({ stages, nextLesson, onStartLesson, onOpenStage }: Props) {
  const current = stages.find((s) => s.state === 'current') ?? stages[stages.length - 1]
  // 고른 단계 (처음에는 지금 단계). 동그라미를 누르면 그 단계의 유닛들이 아래에 나온다
  const [selId, setSelId] = useState<string | null>(null)
  const sel = stages.find((s) => s.id === selId) ?? current
  // 다음 레슨 번호: 학습 지도의 "레슨 N"과 같은 번호
  const nextStage = nextLesson ? stages.find((s) => s.lessonIds.includes(nextLesson.id)) : undefined
  const nextNo = nextStage && nextLesson ? nextStage.lessonIds.indexOf(nextLesson.id) + 1 : null
  const pct = sel && sel.totalLessons ? (sel.doneLessons / sel.totalLessons) * 100 : 0
  // 단계를 고르면 유닛 줄을 "지금 여기" 카드로 (없으면 맨 앞으로) 옮긴다. 화면 위아래는 움직이지 않게 가로로만
  const unitsRef = useRef<HTMLUListElement>(null)
  // 단계 줄이 옆으로 길면: 처음 열 때 "지금 단계"가 가운데 보이게
  const roadRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const road = roadRef.current
    const now = road?.querySelector<HTMLElement>('.road-stop.is-current')
    if (!road || !now || road.scrollWidth <= road.clientWidth) return
    const left = now.getBoundingClientRect().left - road.getBoundingClientRect().left + road.scrollLeft
    road.scrollLeft = Math.max(0, left - (road.clientWidth - now.offsetWidth) / 2)
  }, [current?.id])
  useEffect(() => {
    const list = unitsRef.current
    if (!list) return
    const now = list.querySelector<HTMLElement>('.road-unit.is-now')
    list.scrollLeft = now ? Math.max(0, (now.parentElement?.offsetLeft ?? 0) - list.offsetLeft - 14) : 0
  }, [sel?.id])
  return (
    <section className="roadmap-card">
      <div className="roadmap-head">
        <h2>JLPT N4 로드맵</h2>
        {sel && (
          <button className="roadmap-all" onClick={() => onOpenStage(sel.id)}>
            {sel.step} 지도 <Icon name="chevron" size={0.85} />
          </button>
        )}
      </div>
      <div className="roadmap-body">
        <ol ref={roadRef} className="road">
          {stages.map((s, i) => {
            const icon: IconName = s.state === 'done' ? 'check' : s.state === 'current' ? 'flag' : i === stages.length - 1 ? 'trophy' : 'lock'
            const on = s.id === sel?.id
            return (
              <li key={s.id} className={`road-stop is-${s.state} ${on ? 'is-selected' : ''}`}>
                <button className="road-stop-button" aria-pressed={on} onClick={() => setSelId(s.id)}>
                  <span className="road-dot" aria-hidden="true">
                    <Icon name={icon} size={0.95} />
                  </span>
                  <span className="road-step">{s.step}</span>
                  <span className="road-name">{s.name}</span>
                </button>
              </li>
            )
          })}
        </ol>
        <div className="road-next">
          <span className="road-next-label">
            다음 레슨
            {nextNo && <b className="road-next-no">레슨 {nextNo}</b>}
          </span>
          {nextLesson ? (
            <button className="road-next-button" onClick={() => onStartLesson(nextLesson)}>
              {nextLesson.title} <Icon name="chevron" size={0.85} />
            </button>
          ) : (
            <span className="road-next-soon">모든 레슨을 끝냈어요</span>
          )}
        </div>
      </div>
      {sel && (
        <>
          <div className="road-progress">
            <span>{sel.step} 레슨</span>
            <div className="road-bar">
              <div className="road-fill" style={{ width: `${pct}%` }} />
            </div>
            <b>
              {sel.doneLessons} / {sel.totalLessons}
            </b>
          </div>
          {sel.state === 'locked' && <p className="road-locked-note">앞 단계를 끝내면 열려요. 눌러서 미리 볼 수 있어요.</p>}
          <ul ref={unitsRef} className="road-units" aria-label={`${sel.step} 유닛`}>
            {sel.units.map((u, k) => {
              const done = u.total > 0 && u.done === u.total
              const now = nextLesson ? u.lessons.includes(nextLesson.id) : false
              const state = done ? 'is-done' : sel.state === 'locked' ? 'is-locked' : now ? 'is-now' : 'is-open'
              return (
                <li key={u.id}>
                  <button className={`road-unit ${state}`} onClick={() => onOpenStage(sel.id, now && nextLesson ? nextLesson.id : u.firstLesson)}>
                    <span className="road-unit-top">
                      <small>{now ? '지금 여기' : `유닛 ${k + 1}`}</small>
                      {done ? <Icon name="check" size={0.8} /> : sel.state === 'locked' ? <Icon name="lock" size={0.8} /> : null}
                    </span>
                    <b>{u.title}</b>
                    <span className="road-unit-bar">
                      <span style={{ width: `${u.total ? (u.done / u.total) * 100 : 0}%` }} />
                    </span>
                    <small>
                      레슨 {u.done}/{u.total}
                    </small>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}

function WeekCard({ save, now, onGo }: { save: SaveData; now: Date; onGo: (tab: Tab) => void }) {
  const today = dayKey(now)
  const studied = studyDays(save.history)
  const week = thisWeek(now)
  const count = week.filter((d) => studied.has(d)).length
  return (
    <section className="small-card week-card">
      <div className="small-head">
        <h2>이번 주</h2>
        <button className="more" onClick={() => onGo('my')} aria-label="내 기록 자세히 보기">
          <Icon name="chevron" />
        </button>
      </div>
      <ol className="week">
        {week.map((d, i) => {
          const state = studied.has(d) ? 'is-done' : d === today ? 'is-today' : d > today ? 'is-future' : ''
          return (
            <li key={d} className={`week-day ${state}`}>
              <span className="week-name">{WEEKDAYS[i]}</span>
              <span className="week-dot">{studied.has(d) ? <Icon name="check" size={0.8} /> : ''}</span>
            </li>
          )
        })}
      </ol>
      <p className="small-note">{count > 0 ? `이번 주 ${count}일 공부했어요` : '하루 10분이면 충분해요'}</p>
    </section>
  )
}

function TimeCard({ save, now: date }: { save: SaveData; now: Date }) {
  const weeks = weeklyMinutes(save.history, date, 4)
  const now = weeks[weeks.length - 1]
  const prev = weeks[weeks.length - 2]
  const diff = now - prev
  const max = Math.max(...weeks, 1)
  return (
    <section className="small-card time-card">
      <h2>학습 시간</h2>
      <div className="time-body">
        <div>
          <p className="time-big">
            {now}
            <small>분</small>
          </p>
          <p className="small-note">
            {diff > 0 ? (
              <>
                지난주보다 <b className="up">{diff}분 더</b>
              </>
            ) : (
              `지난주 ${prev}분`
            )}
          </p>
        </div>
        <div className="time-bars" aria-hidden="true">
          {weeks.map((m, i) => (
            <span key={i} className={i === weeks.length - 1 ? 'is-now' : ''} style={{ height: `${12 + (m / max) * 48}px` }} />
          ))}
        </div>
      </div>
    </section>
  )
}

function Tile(props: { color: string; icon: IconName; title: string; sub: string; onClick: () => void }) {
  return (
    <button className={`tile tile-${props.color}`} onClick={props.onClick}>
      <span className="tile-icon" aria-hidden="true">
        <Icon name={props.icon} />
      </span>
      <b>{props.title}</b>
      <span className="tile-sub">{props.sub}</span>
    </button>
  )
}
