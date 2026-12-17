import Dalkong from '../components/Dalkong'
import Ja, { JaTappable } from '../components/Ja'
import { answerSpeech } from '../engine/grade'
import type { Question } from '../content/types'
import { scheduleText, type ReviewCard } from '../game/review'
import { wrongNotes } from '../game/stats'
import type { SaveData } from '../storage/save'

type Props = {
  save: SaveData
  today: string
  cards: Map<string, ReviewCard>
  findQuestion: (id: string) => Question | undefined
  onRetry: () => void
}

/** 오답 노트: 틀렸던 문제와 정답, 설명 */
export default function WrongNoteScreen({ save, today, cards, findQuestion, onRetry }: Props) {
  const notes = wrongNotes(save.history).filter((n) => findQuestion(n.q))
  const left = notes.filter((n) => !n.fixed).length
  const bm = save.bookmarks.retry
  return (
    <>
      <div className="page-head">
        <h1>오답노트</h1>
        <p>{notes.length === 0 ? '아직 틀린 문제가 없어요' : `틀렸던 문제 ${notes.length}개 · 아직 못 맞힌 문제 ${left}개`}</p>
      </div>
      {(left > 0 || bm) && (
        <button className="big-button" onClick={onRetry}>
          {bm ? `다시 풀기 이어서 (${bm.answeredCount}/${bm.total})` : `틀린 문제 다시 풀기 (${Math.min(left, 15)}개)`}
        </button>
      )}
      {notes.length === 0 && (
        <div className="empty">
          <Dalkong size={110} mood="happy" />
          <p>틀린 문제가 생기면 여기에 모아 둘게요. 틀려도 괜찮아요, 여기서 다시 보면 돼요!</p>
        </div>
      )}
      <ul className="note-list">
        {notes.map((n) => {
          const q = findQuestion(n.q)!
          return (
            <li key={n.q} className="note">
              <div className="note-tags">
                <span className={n.fixed ? 'tag tag-ok' : 'tag tag-bad'}>{n.fixed ? '다시 맞혔어요' : '다시 도전!'}</span>
                <span className="tag">틀린 횟수 {n.wrong}번</span>
                <span className="tag tag-plan">{scheduleText(cards.get(n.q), today)}</span>
              </div>
              <NoteBody q={q} />
              {answerSpeech(q) && (
                <p className="note-tap">
                  <JaTappable text={answerSpeech(q)!} />
                </p>
              )}
              <p className="note-explain"><Ja text={q.explanation} /></p>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function NoteBody({ q }: { q: Question }) {
  switch (q.type) {
    case 'choice':
      return (
        <p className="note-main">
          <b><Ja text={q.question} /></b> → <span className="note-answer"><Ja text={q.choices[q.answer]} /></span>
        </p>
      )
    case 'blank': {
      const [before, after] = q.sentence.split('___')
      return (
        <>
          <p className="note-main">
            <Ja text={before} />
            <span className="note-answer"><Ja text={q.choices[q.answer]} /></span>
            <Ja text={after} />
          </p>
          <p className="note-trans"><Ja text={q.translation} /></p>
        </>
      )
    }
    case 'order':
      return (
        <>
          <p className="note-main">
            <span className="note-answer">
              <Ja text={q.words.join('') + q.ending} />
            </span>
          </p>
          <p className="note-trans"><Ja text={q.translation} /></p>
        </>
      )
    case 'listen':
      return (
        <>
          <p className="note-main">
            <b><Ja text={q.audio} /></b> → <span className="note-answer"><Ja text={q.choices[q.answer]} /></span>
          </p>
          <p className="note-trans"><Ja text={q.translation} /></p>
        </>
      )
    case 'write':
      return (
        <>
          <p className="note-main">
            <span className="note-answer"><Ja text={q.answers[0]} /></span>
          </p>
          <p className="note-trans"><Ja text={q.translation} /></p>
        </>
      )
    case 'essay':
      return (
        <>
          <p className="note-trans"><Ja text={q.task} /></p>
          <p className="note-main">
            <span className="note-answer"><Ja text={q.model} /></span>
          </p>
        </>
      )
  }
}
