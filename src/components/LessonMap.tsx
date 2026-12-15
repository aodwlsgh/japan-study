import { useEffect, useRef, type ReactNode } from 'react'
import Icon from './Icon'
import type { Curriculum, Lesson } from '../content/types'
import { starsFor } from '../game/stars'
import type { SaveData } from '../storage/save'
import { SkyImg } from './sky3d'
import { islandName, skyArt, type SkyName } from './sky3d-art'

type Stage = Curriculum['stages'][number]

type Props = {
  stage: Stage
  lessons: Lesson[]
  save: SaveData
  unlocked: Set<string>
  /** 진단 테스트로 건너뛸 수 있게 된 레슨 */
  placed: Set<string>
  /** 지금 할 차례인 레슨 (빛나는 섬) */
  currentId: string | null
  onStartLesson: (lesson: Lesson) => void
  /** 끝낸 레슨의 설명 카드만 다시 보기 */
  onOpenCards: (lesson: Lesson) => void
  /** 처음 열 때 이 레슨 자리로 화면을 옮긴다 (홈 로드맵에서 유닛을 눌렀을 때) */
  focusLesson?: string | null
}

/** 한 줄(층)의 높이. 섬은 왼쪽·오른쪽을 번갈아 가며 놓인다 */
const ROW = 206
/** 섬 가운데의 가로 위치 (%) — 지그재그 */
const XS = [29, 71, 31, 69]
/** 맨 위(선물 섬)와 맨 아래(START) 여백 */
const TOP = 330
const BOTTOM = 120
/** 선물 섬의 팻말 자리 높이 */
const GOAL_Y = 120
/** 카드가 시작하는 곳: 섬 윗면 가운데에서 섬 높이의 몇 배 아래인지 */
const CARD_BELOW = 0.26
/** 레슨 섬 크기 (그림 기본 크기의 몇 배) */
const ISLE = 1.14

function Stars({ n }: { n: number }) {
  return (
    <span className="sky-stars" aria-label={`별 ${n}개`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < n ? 'is-on' : ''}>
          ★
        </span>
      ))}
    </span>
  )
}

/** 섬 그림 + 그 윗면 가운데에 세운 것(팻말·상자). 섬 윗면 가운데가 부모의 (0, 0)에 온다 */
function IslandWithTop({ island, children, glow }: { island: SkyName; children: ReactNode; glow?: boolean }) {
  const a = skyArt(island, ISLE)
  return (
    <div className="sky-isle" style={{ width: a.w, height: a.h, marginLeft: -a.ax * a.w, marginTop: -a.ay * a.h }}>
      {glow && <span className="sky-glow" />}
      <SkyImg name={island} className="sky-isle-img" scale={ISLE} />
      <div className="sky-isle-top" style={{ left: `${a.ax * 100}%`, top: `${a.ay * 100}%` }}>
        {children}
      </div>
    </div>
  )
}

/** 배경 장식 (구름·멀리 있는 섬): 줄마다 정해진 자리에 놓아 매번 같은 모습이 되게 한다 */
function decorations(n: number) {
  const list: { name: SkyName; x: number; y: number; scale: number; cls: string }[] = []
  for (let r = 0; r <= n; r++) {
    const y = TOP + (n - r) * ROW
    const islandOnLeft = r % 2 === 0
    if (r % 2 === 0) {
      list.push({ name: `cloud-${r % 3}` as SkyName, x: islandOnLeft ? 64 : -16, y: y + 150, scale: 0.85 + (r % 3) * 0.12, cls: 'sky-cloud' })
    }
    if (r % 3 === 1) {
      list.push({ name: `far-${Math.floor(r / 3) % 3}` as SkyName, x: islandOnLeft ? 84 : -8, y: y - 10, scale: 0.8, cls: 'sky-far' })
    }
  }
  return list
}

/** 학습 지도: 한 단계를 하늘 섬 길로 보여 준다. 아래 START에서 위 선물 섬·성까지 올라간다 */
export default function LessonMap({ stage, lessons, save, unlocked, placed, currentId, onStartLesson, onOpenCards, focusLesson }: Props) {
  const ref = useRef<HTMLElement>(null)

  // 섬 목록 (아래 → 위 순서): 유닛 순서대로 레슨
  const items = stage.units.flatMap((unit, u) =>
    unit.lessons.flatMap((id, k) => {
      const lesson = lessons.find((l) => l.id === id)
      return lesson ? [{ lesson, unitIndex: u, unitTitle: unit.title, unitStart: k === 0 }] : []
    }),
  )
  const n = items.length
  const height = TOP + n * ROW + BOTTOM
  // i번째 섬(아래에서부터 0)의 팻말 자리: x는 %, y는 위에서부터 px
  const xOf = (i: number) => XS[i % XS.length]
  const yOf = (i: number) => TOP + (n - 1 - i) * ROW + 60
  const gotGift = (save.stageRewards ?? []).includes(stage.id)
  const allDone = items.every((it) => save.lessons[it.lesson.id])
  const goalIsl = skyArt('island-4', ISLE)

  // 처음 열 때: 지금 할 레슨으로 화면을 옮긴다 (없으면 다 끝낸 경우 맨 위, 잠긴 단계면 맨 아래)
  useEffect(() => {
    // 화면이 바뀌면 앱이 맨 위로 올리므로, 그다음 순간에 옮긴다
    const frame = requestAnimationFrame(() => {
      const root = ref.current
      if (!root) return
      const focus = focusLesson ? root.querySelector(`[data-lesson="${focusLesson}"]`) : null
      const target =
        focus ??
        root.querySelector('.map-node.is-current') ??
        (allDone ? root.querySelector('.sky-goal') : root.querySelector('.sky-start'))
      target?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
    // 단계가 바뀔 때만
  }, [stage.id, focusLesson]) // eslint-disable-line react-hooks/exhaustive-deps

  // 섬과 섬을 잇는 빛나는 길 (아래 섬 → 위 섬). 끝낸 레슨에서 나가는 길은 금색
  const curve = (x1: number, y1: number, x2: number, y2: number) => {
    const my = (y1 + y2) / 2
    return `M${x1 * 10} ${y1} C${x1 * 10} ${my} ${x2 * 10} ${my} ${x2 * 10} ${y2}`
  }
  const paths = items.slice(0, -1).map((it, i) => ({
    d: curve(xOf(i), yOf(i), xOf(i + 1), yOf(i + 1)),
    done: Boolean(save.lessons[it.lesson.id]),
  }))
  if (n > 0) paths.push({ d: curve(xOf(n - 1), yOf(n - 1), 50, GOAL_Y), done: allDone })

  return (
    <section ref={ref} className="sky-map" aria-label={`${stage.title} 학습 지도`} style={{ height }}>
      {/* 배경: 구름, 멀리 있는 섬과 폭포 */}
      {decorations(n).map((d, k) => (
        <SkyImg key={k} name={d.name} scale={d.scale} className={d.cls} style={{ left: `${d.x}%`, top: d.y }} />
      ))}

      <svg className="sky-paths" viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {paths.map((p, i) => (
          <g key={i} className={p.done ? 'is-done' : ''}>
            <path className="sky-path-glow" d={p.d} />
            <path className="sky-path" d={p.d} />
          </g>
        ))}
      </svg>

      {/* 맨 위: 성 + 단계 선물 상자 섬 */}
      <SkyImg name="castle-island" className="sky-castle" scale={0.85} />
      <div className={`sky-goal ${gotGift ? 'is-open' : ''}`} style={{ top: GOAL_Y }}>
        <IslandWithTop island="island-4" glow={!gotGift}>
          <span className="sky-chest-ribbon">{gotGift ? '받았어요' : '최종 목표'}</span>
          <SkyImg name="chest" className="sky-chest-img" />
        </IslandWithTop>
        <div className="sky-card sky-goal-card" style={{ marginTop: (CARD_BELOW - (1 - goalIsl.ay)) * goalIsl.h }}>
          <b>{stage.title} 완료 선물</b>
          <span>{gotGift ? '선물을 받았어요' : '경험치 200, 조개 50, 보호권 1'}</span>
        </div>
      </div>

      {items.map(({ lesson, unitIndex, unitTitle, unitStart }, i) => {
        const id = lesson.id
        const done = Boolean(save.lessons[id])
        const open = unlocked.has(id)
        const bm = save.bookmarks[`lesson:${id}`]
        const skippable = !done && placed.has(id) && id !== currentId
        const current = id === currentId
        const state = done ? 'is-done' : !open ? 'is-locked' : skippable ? 'is-open' : current ? 'is-current' : 'is-open'
        const x = xOf(i)
        const total = bm ? bm.answeredCount + bm.queue.length : 0
        const isl = skyArt(islandName(i), ISLE)
        const tab: SkyName = done ? 'tab-done' : !open ? 'tab-locked' : lesson.story ? 'tab-story' : 'tab-current'
        return (
          <div
            key={id}
            data-lesson={id}
            className={`map-node-wrap sky-node ${state} ${x < 50 ? 'on-left' : 'on-right'}`}
            style={{ left: `${x}%`, top: yOf(i) }}
          >
            <IslandWithTop island={islandName(i)} glow={current}>
              {current && <span className="sky-go">지금 바로 도전!</span>}
              <button
                className={`map-node ${state}`}
                disabled={!open}
                onClick={() => onStartLesson(lesson)}
                aria-label={`${lesson.title} ${done ? '완료' : open ? '시작하기' : '잠김'}`}
              >
                <SkyImg name={tab} />
              </button>
            </IslandWithTop>
            <div className="sky-card" style={{ marginTop: (CARD_BELOW - (1 - isl.ay)) * isl.h }}>
              {unitStart && (
                <span className="sky-unit">
                  유닛 {unitIndex + 1} · {unitTitle}
                </span>
              )}
              <span className="sky-step">레슨 {i + 1}</span>
              <span className="map-node-label">{lesson.title}</span>
              {done && <Stars n={starsFor(save.lessons[id])} />}
              {skippable && <span className="map-node-skip"><Icon name="check" /> 건너뛰기 가능</span>}
              {!open && <span className="sky-locked" title="앞 레슨을 끝내면 열려요"><Icon name="lock" /> 잠김</span>}
              {bm && (
                <span className="map-node-resume">
                  <span className="sky-bar">
                    <span style={{ width: `${total ? (bm.answeredCount / total) * 100 : 0}%` }} />
                  </span>
                  <Icon name="bookmark" /> 이어서 {bm.answeredCount}/{total}
                </span>
              )}
              {done && ((lesson.cards && lesson.cards.length > 0) || lesson.story) && (
                <button className="map-node-cards" onClick={() => onOpenCards(lesson)}>
                  <Icon name="book" /> {lesson.story ? '다시 읽기' : '카드 보기'}
                </button>
              )}
            </div>
            {i === 0 && <SkyImg name="start" className="sky-start" />}
          </div>
        )
      })}
    </section>
  )
}
