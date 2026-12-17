import { useState } from 'react'
import Icon from '../components/Icon'
import LessonMap from '../components/LessonMap'
import Dalkong from '../components/Dalkong'
import { SkyImg } from '../components/sky3d'
import { skyArt } from '../components/sky3d-art'
import type { Curriculum, Lesson } from '../content/types'
import { studyDays, thisWeek } from '../game/stats'
import type { SaveData } from '../storage/save'

/** 작은 섬 위에 선 3D 달콩이 (입은 옷도 함께 보인다) */
const HERO_ISLE = 0.8
const HERO_OTTER = 100
const HERO_TOP = 66
function HeroOtter() {
  const isle = skyArt('hero-island', HERO_ISLE)
  const otter = skyArt('otter-point-happy')
  const feetX = isle.ax * isle.w
  const feetY = HERO_TOP + isle.ay * isle.h
  return (
    <div className="sky-hero-otter" style={{ width: isle.w, height: HERO_TOP + isle.h * 0.62 }}>
      <SkyImg name="hero-island" className="sky-hero-isle" scale={HERO_ISLE} style={{ top: HERO_TOP }} />
      <Dalkong
        size={HERO_OTTER}
        mood="happy"
        pose="point"
        className="sky-hero-dalkong"
        style={{ left: feetX - otter.ax * HERO_OTTER, top: feetY - otter.ay * HERO_OTTER }}
      />
    </div>
  )
}

type Props = {
  save: SaveData
  curriculum: Curriculum
  lessons: Lesson[]
  unlocked: Set<string>
  /** 진단 테스트로 건너뛸 수 있게 된 레슨 */
  placed: Set<string>
  /** 지금 할 차례인 레슨 */
  currentId: string | null
  onStartLesson: (lesson: Lesson) => void
  onOpenCards: (lesson: Lesson) => void
  onStartPlacement: () => void
  /** 수준 진단 테스트 문제 수 */
  placementSize: number
  /** 진단 테스트에 들어가는 단계 수 (고수 코스 빼고) */
  placementStageCount: number
  /** 처음 보여 줄 단계 (홈 로드맵에서 단계를 골랐을 때) */
  openStage?: string | null
  /** 처음 열 때 화면을 옮길 레슨 */
  focusLesson?: string | null
}

/** 수준 진단 테스트 카드: 아직 안 봤으면 크게, 봤으면 결과와 "다시 보기" */
function PlacementCard({ save, size, stageCount, onStart }: { save: SaveData; size: number; stageCount: number; onStart: () => void }) {
  const bm = save.bookmarks.placement
  const result = save.placement
  if (bm) {
    return (
      <section className="placement-card" aria-label="수준 진단 테스트">
        <div className="placement-card-head">
          <span className="placement-card-icon"><Icon name="compass" /></span>
          <div>
            <strong>수준 진단 테스트 푸는 중</strong>
            <span><Icon name="bookmark" /> {bm.answeredCount}문제 풀었어요</span>
          </div>
        </div>
        <button className="big-button" onClick={onStart}>
          이어서
        </button>
      </section>
    )
  }
  if (!result) {
    return (
      <section className="placement-card" aria-label="수준 진단 테스트">
        <div className="placement-card-head">
          <span className="placement-card-icon"><Icon name="compass" /></span>
          <div>
            <strong>수준 진단 테스트</strong>
            <span>1~{stageCount}단계, 최대 {size}문제. 모르는 문제가 많으면 일찍 끝나요. 아는 유닛은 건너뛰어요!</span>
          </div>
        </div>
        <button className="big-button" onClick={onStart}>
          보기
        </button>
      </section>
    )
  }
  const passed = result.units.filter((u) => u.passed).length
  return (
    <section className="placement-card" aria-label="수준 진단 테스트 결과">
      <div className="placement-card-head">
        <span className="placement-card-icon"><Icon name="compass" /></span>
        <div>
          <strong>진단 결과: {passed > 0 ? `${passed}개 유닛 건너뛰기 가능` : '처음부터 차근차근'}</strong>
          <span>실력이 늘면 다시 봐도 돼요</span>
        </div>
      </div>
      <button className="big-button soft" onClick={onStart}>
        테스트 다시 하기
      </button>
    </section>
  )
}

/** "1단계 왕초보 탈출" → { step: '1단계', name: '왕초보 탈출' } */
function splitTitle(title: string): { step: string; name: string } {
  const m = title.match(/^(\d+단계|고수\d*)\s*(.*)$/)
  return m ? { step: m[1], name: m[2] } : { step: '', name: title }
}

/** 학습 탭: 하늘 섬 학습 지도 (한 번에 한 단계, "전체 보기"로 다른 단계) */
export default function LearnScreen({ onStartPlacement, placementSize, placementStageCount, curriculum, openStage, ...props }: Props) {
  const { save, lessons, unlocked } = props
  // 처음에는 "지금 할 레슨"이 있는 단계를 보여 준다 (다 끝냈으면 마지막 단계)
  const homeStage =
    curriculum.stages.find((s) => s.units.some((u) => props.currentId !== null && u.lessons.includes(props.currentId))) ??
    curriculum.stages[curriculum.stages.length - 1]
  const [stageId, setStageId] = useState(openStage ?? homeStage.id)
  const [picking, setPicking] = useState(false)
  const stage = curriculum.stages.find((s) => s.id === stageId) ?? homeStage
  const { step, name } = splitTitle(stage.title)

  const ids = stage.units.flatMap((u) => u.lessons)
  // 고수 코스(처음부터 열린 단계)를 볼 때는 그 코스 안의 다음 레슨을 "지금 레슨"으로
  const currentId =
    stage.open && (props.currentId === null || !ids.includes(props.currentId))
      ? (ids.find((id) => unlocked.has(id) && !save.lessons[id]) ?? null)
      : props.currentId
  const doneCount = ids.filter((id) => save.lessons[id]).length
  const current = lessons.find((l) => l.id === currentId)
  const resuming = current && save.bookmarks[`lesson:${current.id}`]
  const bubble =
    currentId === null
      ? { big: stage.open ? '고수 코스 완료' : '모든 레슨 완료', small: '복습으로 실력을 지켜 가요!' }
      : resuming
        ? { big: '이어서 풀어 볼까요?', small: `'${current.title}' 하던 곳부터 시작해요` }
        : !ids.includes(currentId)
          ? { big: '여기는 아직 잠겨 있어요', small: '지금 단계를 끝내면 열려요!' }
          : stage.open && doneCount === 0
            ? { big: '고수 코스에 온 걸 환영해요!', small: '회화가 되는 사람을 위한 코스예요. 처음부터 열려 있어요' }
            : { big: '오늘도 화이팅이에요!', small: `이 단계 레슨 ${ids.length - doneCount}개 남았어요. 한 걸음씩!` }

  const [today] = useState(() => new Date())
  const week = thisWeek(today)
  const studied = studyDays(save.history)
  const weekDone = week.filter((d) => studied.has(d)).length

  return (
    <div className="sky-world">
      <header className="sky-hero">
        <HeroOtter />
        <div className="sky-bubble">
          <b>{bubble.big}</b>
          <span>{bubble.small}</span>
        </div>
      </header>

      <div className="wood-sign">
        <span className="wood-step">{step}</span>
        <b>{name} 로드맵</b>
        <span>
          차근차근 미션을 풀며 일본어 고수에 도전! · {doneCount}/{ids.length} 완료
        </span>
      </div>
      <button className="sky-all" onClick={() => setPicking(true)}>
        전체 보기 ›
      </button>

      {stage.id === curriculum.stages[0].id && placementSize > 0 && <PlacementCard save={save} size={placementSize} stageCount={placementStageCount} onStart={onStartPlacement} />}

      <LessonMap {...props} currentId={currentId} stage={stage} />

      <div className="sky-week">
        <span className="sky-week-title">이번 주 학습 기록</span>
        <span className="sky-week-num">
          <b>{weekDone}</b> / 7일
        </span>
        <span className="sky-week-sub">{weekDone >= 5 ? '이번 주 목표 달성' : '하루에 한 레슨씩 가 봐요'}</span>
        <SkyImg name="trophy" className="sky-week-cup" scale={0.72} />
      </div>

      {picking && (
        <div className="stage-sheet-back" onClick={() => setPicking(false)}>
          <div className="stage-sheet" role="dialog" aria-label="단계 고르기" onClick={(e) => e.stopPropagation()}>
            <h2>JLPT N4 로드맵</h2>
            {curriculum.stages.map((s) => {
              const sIds = s.units.flatMap((u) => u.lessons)
              const sDone = sIds.filter((id) => save.lessons[id]).length
              const locked = !sIds.some((id) => unlocked.has(id))
              const t = splitTitle(s.title)
              return (
                <button
                  key={s.id}
                  className={`stage-pick ${s.id === stage.id ? 'is-on' : ''} ${locked ? 'is-locked' : ''}`}
                  onClick={() => {
                    setStageId(s.id)
                    setPicking(false)
                  }}
                >
                  <span className="stage-pick-icon"><Icon name={locked ? 'lock' : sDone === sIds.length ? 'check' : 'flag'} /></span>
                  <span className="stage-pick-text">
                    <small>{t.step}</small>
                    <b>{t.name}</b>
                  </span>
                  <span className="stage-pick-count">
                    {sDone}/{sIds.length}
                  </span>
                </button>
              )
            })}
            <button className="big-button soft" onClick={() => setPicking(false)}>
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
