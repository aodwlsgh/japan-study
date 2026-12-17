import type { ReactNode } from 'react'
import { useState } from 'react'
import Icon from './Icon'
import type { CardExample, ConceptCard, Lesson, PartTag } from '../content/types'
import { speak, speechSupported } from '../sound/speech'
import CoachBubble from './CoachBubble'
import SpeakButton from './SpeakButton'
import Ja from './Ja'
import { WordTap } from './WordTap'
import { LONG_WORD, longestWord, pieceKey, plainJa, splitJaPieces } from '../content/ja'

/** 칩 글자 크기: 4글자 이상인 일본어는 글자 수에 따라 작게 (두 칸 격자에서 食べます가 食べま/す로 꺾이지 않게) */
function chipSize(ja: string): string {
  const n = [...plainJa(ja)].length
  return n >= 7 ? 'is-xxlong' : n >= 5 ? 'is-xlong' : n >= 4 ? 'is-long' : ''
}

/** 품사 색깔 이름표 */
const PART_LABEL: Record<PartTag, { icon: string; name: string }> = {
  noun: { icon: '🏷️', name: '명사' },
  verb: { icon: '🏃', name: '동사' },
  adj: { icon: '🎨', name: '형용사' },
  particle: { icon: '🔗', name: '조사' },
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
          {mode === 'start' ? <Ja text={lesson.intro} /> : mode === 'peek' ? '설명을 다시 볼까요? 천천히 읽어 봐요' : `「${lesson.title}」 개념을 다시 훑어봐요!`}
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
      <h2 className="concept-title"><Ja text={card.title} /></h2>
      <div className="concept-body">
        {card.body.map((line, i) => (
          <p key={i}><Ja text={line} /></p>
        ))}
      </div>

      {card.chips && (
        <ul className="concept-chips">
          {card.chips.map((c) => (
            <li key={c.ja} className={c.tag ? `pos-box pos-${c.tag}` : 'pos-box'}>
              <button type="button" className="chip-button" onClick={() => speak(c.ja)} aria-label={`${plainJa(c.ja)} 듣기 (${plainJa(c.ko)})`}>
                <span className={`chip-en ${chipSize(c.ja)}`}>
                  <Ja text={c.ja} />
                  {speechSupported() && <span className="chip-speak" aria-hidden="true"><Icon name="speaker" size={0.85} /></span>}
                </span>
                <span className="chip-ko"><Ja text={c.ko} /></span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {card.table && (
        <table className={`concept-table${card.table.rows.some(([, b]) => b.length > 8) ? ' is-long' : ''}`}>
          <thead>
            <tr>
              <th><Ja text={card.table.head[0]} /></th>
              <th><Ja text={card.table.head[1]} /></th>
            </tr>
          </thead>
          <tbody>
            {card.table.rows.map(([a, b]) => (
              <tr key={a}>
                <td><Ja text={a} /></td>
                <td>
                  <strong><Ja text={b} /></strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {card.examples && (
        <ul className="concept-examples">
          {card.examples.map((ex) => (
            <li key={ex.ja} className={`concept-example ${ex.wrong ? 'is-wrong' : ''}`}>
              {(hasWrong || ex.wrong) && (
                <span className="example-mark" aria-label={ex.wrong ? '틀린 문장' : '맞는 문장'}>
                  <Icon name={ex.wrong ? 'x' : 'check'} />
                </span>
              )}
              <div className="example-text">
                {/* 🔊는 오른쪽에 띄워서, 둘째 줄부터는 글자가 버튼 아래까지 쓰게 한다 (좁은 폰에서 낱말 하나씩 줄이 바뀌지 않게) */}
                {!ex.wrong && <SpeakButton text={ex.ja} />}
                <p className={`example-en ${longestWord(ex.ja) >= LONG_WORD ? 'has-long-word' : ''}`} lang="ja">
                  <MarkedSentence example={ex} />
                </p>
                <p className="example-ko">{ex.ko}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {used.size > 0 && (
        <p className="pos-legend">
          {(['noun', 'verb', 'adj', 'particle'] as const)
            .filter((t) => used.has(t))
            .map((t) => (
              <span key={t} className={`pos-pill pos-${t}`}>
                {PART_LABEL[t].icon} {PART_LABEL[t].name}
              </span>
            ))}
        </p>
      )}

      {card.tip && <p className="concept-tip"><Ja text={card.tip} /></p>}
    </article>
  )
}

/** 예문 속 조각에 품사 색깔 입히기 (조각은 / 로 나뉘어 있다) */
function MarkedSentence({ example }: { example: CardExample }) {
  const marks = new Map((example.marks ?? []).map((m) => [m.word, m.tag]))
  const pieces = splitJaPieces(example.ja)
  const nodes = pieces.map((piece, i) => {
    const key = pieceKey(piece.markup)
    const tag = piece.word ? marks.get(key) : undefined
    // 틀린 문장 예시(❌)는 누를 수 없게 (틀린 모양을 외우지 않게)
    if (piece.word && !example.wrong) {
      return (
        <WordTap key={i} word={key} className={tag ? `pos-word pos-${tag}` : ''}>
          <Ja text={piece.markup} />
        </WordTap>
      )
    }
    return tag ? (
      <span key={i} className={`pos-word pos-${tag}`} title={PART_LABEL[tag].name}>
        <Ja text={piece.markup} />
      </span>
    ) : (
      <Ja key={i} text={piece.markup} />
    )
  })
  // 。、！？ 같은 부호가 혼자 다음 줄로 떨어지지 않게, 바로 앞 조각과 한 덩어리(줄바꿈 금지)로 묶는다 (JaTappable과 같은 규칙)
  const out: ReactNode[] = []
  nodes.forEach((node, i) => {
    if (i > 0 && !pieces[i].word && /^[。、！？」』…!?.,]+$/.test(pieces[i].markup)) {
      const prev = out.pop()
      out.push(
        <span key={`g${i}`} className="ja-nobreak">
          {prev}
          {node}
        </span>,
      )
    } else out.push(node)
  })
  return <>{out}</>
}
