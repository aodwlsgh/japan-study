import { useState } from 'react'
import Icon from './Icon'
import type { CardExample, ConceptCard, Lesson, PartTag } from '../content/types'
import { speak, speechSupported } from '../sound/speech'
import CoachBubble from './CoachBubble'
import SpeakButton from './SpeakButton'
import { WordTap } from './WordTap'

/** 품사 색깔 이름표 */
const PART_LABEL: Record<PartTag, { icon: string; name: string }> = {
  noun: { icon: '🏷️', name: '명사' },
  verb: { icon: '🏃', name: '동사' },
  adj: { icon: '🎨', name: '형용사' },
  be: { icon: '🌉', name: 'be동사' },
}

type Props = {
  lesson: Lesson
  /** start: 레슨 시작 전 / peek: 문제 풀다가 다시 보기 / browse: 학습 탭에서 카드만 보기 */
  mode: 'start' | 'peek' | 'browse'
  onDone: () => void
  onQuit: () => void
}

/** 달콩이 설명 카드: 한 장씩 넘겨 보고, 마지막에 문제 풀러 가기 */
export default function ConceptCards({ lesson, mode, onDone, onQuit }: Props) {
  const cards = lesson.cards ?? []
  const [index, setIndex] = useState(0)
  const card = cards[index]
  if (!card) return null
  const last = index === cards.length - 1

  const go = (to: number) => {
    setIndex(to)
    window.scrollTo({ top: 0 })
  }

  return (
    <main className={`screen cards-screen is-${mode}`}>
      <header className="lesson-top">
        <button className="icon-button" onClick={mode === 'start' ? onQuit : onDone} aria-label={mode === 'start' ? '그만두기' : '설명 닫기'}><Icon name="close" /></button>
        <ol className="card-dots" aria-label={`설명 카드 ${cards.length}장 중 ${index + 1}번째`}>
          {cards.map((_, i) => (
            <li key={i} className={i === index ? 'is-now' : i < index ? 'is-done' : ''} />
          ))}
        </ol>
        <span className="card-count">
          {index + 1}/{cards.length}
        </span>
      </header>

      {index === 0 && (
        <CoachBubble mood="happy">
          {mode === 'start' ? lesson.intro : mode === 'peek' ? '설명을 다시 볼까요? 천천히 읽어 봐요' : `「${lesson.title}」 개념을 다시 훑어봐요!`}
        </CoachBubble>
      )}

      <CardView key={index} card={card} />

      <footer className="action-bar cards-actions">
        {index > 0 && (
          <button className="text-button" onClick={() => go(index - 1)}>
            ‹ 이전
          </button>
        )}
        <button className="big-button" onClick={() => (last ? onDone() : go(index + 1))} autoFocus>
          {!last ? '다음' : mode === 'start' ? '문제 풀러 가기' : mode === 'peek' ? '문제로 돌아가기' : '다 봤어요'}
        </button>
      </footer>
    </main>
  )
}

function CardView({ card }: { card: ConceptCard }) {
  const used = new Set<PartTag>([
    ...(card.chips ?? []).flatMap((c) => (c.tag ? [c.tag] : [])),
    ...(card.examples ?? []).flatMap((e) => (e.marks ?? []).map((m) => m.tag)),
  ])
  const hasWrong = (card.examples ?? []).some((e) => e.wrong)

  return (
    <article className="concept-card">
      <p className="concept-picture" aria-hidden="true">
        {card.picture}
      </p>
      <h2 className="concept-title">{card.title}</h2>
      <div className="concept-body">
        {card.body.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>

      {card.chips && (
        <ul className="concept-chips">
          {card.chips.map((c) => (
            <li key={c.en} className={c.tag ? `pos-box pos-${c.tag}` : 'pos-box'}>
              <button type="button" className="chip-button" onClick={() => speak(c.en)} aria-label={`${c.en} 듣기 (${c.ko})`}>
                <span className="chip-en" lang="en">
                  {c.en}
                  {speechSupported() && <span className="chip-speak" aria-hidden="true"><Icon name="speaker" size={0.85} /></span>}
                </span>
                <span className="chip-ko">{c.ko}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {card.table && (
        <table className={`concept-table${card.table.rows.some(([, b]) => b.length > 8) ? ' is-long' : ''}`}>
          <thead>
            <tr>
              <th>{card.table.head[0]}</th>
              <th>{card.table.head[1]}</th>
            </tr>
          </thead>
          <tbody>
            {card.table.rows.map(([a, b]) => (
              <tr key={a}>
                <td>{a}</td>
                <td lang="en">
                  <strong>{b}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {card.examples && (
        <ul className="concept-examples">
          {card.examples.map((ex) => (
            <li key={ex.en} className={`concept-example ${ex.wrong ? 'is-wrong' : ''}`}>
              {(hasWrong || ex.wrong) && (
                <span className="example-mark" aria-label={ex.wrong ? '틀린 문장' : '맞는 문장'}>
                  <Icon name={ex.wrong ? 'x' : 'check'} />
                </span>
              )}
              <div className="example-text">
                <p className="example-en" lang="en">
                  <MarkedSentence example={ex} />
                </p>
                <p className="example-ko">{ex.ko}</p>
              </div>
              {!ex.wrong && <SpeakButton text={ex.en} />}
            </li>
          ))}
        </ul>
      )}

      {used.size > 0 && (
        <p className="pos-legend">
          {(['noun', 'verb', 'adj', 'be'] as const)
            .filter((t) => used.has(t))
            .map((t) => (
              <span key={t} className={`pos-pill pos-${t}`}>
                {PART_LABEL[t].icon} {PART_LABEL[t].name}
              </span>
            ))}
        </p>
      )}

      {card.tip && <p className="concept-tip">{card.tip}</p>}
    </article>
  )
}

/** 예문 속 단어에 품사 색깔 입히기 */
function MarkedSentence({ example }: { example: CardExample }) {
  const marks = new Map((example.marks ?? []).map((m) => [m.word, m.tag]))
  const parts = example.en.split(/([A-Za-z]+(?:'[A-Za-z]+)?)/)
  return (
    <>
      {parts.map((part, i) => {
        const tag = marks.get(part)
        const isWord = i % 2 === 1
        // 틀린 문장 예시(❌)는 누를 수 없게 (틀린 모양을 외우지 않게)
        if (isWord && !example.wrong) {
          return <WordTap key={i} word={part} className={tag ? `pos-word pos-${tag}` : ''} />
        }
        return tag ? (
          <span key={i} className={`pos-word pos-${tag}`} title={PART_LABEL[tag].name}>
            {part}
          </span>
        ) : (
          part
        )
      })}
    </>
  )
}
