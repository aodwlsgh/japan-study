import { useEffect, useState } from 'react'
import CoachBubble from '../components/CoachBubble'
import Icon from '../components/Icon'
import Ja from '../components/Ja'
import { wordDict } from '../content'
import { isCourseWordPiece, type CourseWord } from '../content/course'
import { plainJa, splitJaPieces } from '../content/ja'
import { POS_LABEL, wordMarkup } from '../content/words'
import { speak, speechSupported } from '../sound/speech'

type Props = {
  words: CourseWord[]
  /** 소리 자동으로 읽기 설정 */
  autoSpeak: boolean
  /** 카드 한 장을 넘길 때마다 (배운 단어로 적기) */
  onSeen: (word: string) => void
  onClose: () => void
  /** 마지막 카드까지 보고 퀴즈로 */
  onDone: (words: string[]) => void
}

/** 예문 속 그 단어(바뀐 모양 포함)를 굵게 */
function Highlight({ text, word }: { text: string; word: string }) {
  return (
    <>
      {splitJaPieces(text).map((p, i) =>
        // 조각 하나는 한 덩어리로 (낱말 중간에서 줄이 꺾이지 않게)
        <span key={i} className="ja-word">
          {p.word && isCourseWordPiece(wordDict, word, p.markup) ? (
            <b>
              <Ja text={p.markup} />
            </b>
          ) : (
            <Ja text={p.markup} />
          )}
        </span>,
      )}
    </>
  )
}

/** 긴 단어(おはようございます 등)는 작은 글씨로, 듣기 버튼은 아래 줄로: 단어가 중간에서 꺾이지 않게 */
function wordSize(word: string): string {
  const n = plainJa(word).length
  return n >= 9 ? 'is-xxlong' : n >= 7 ? 'is-xlong' : n >= 5 ? 'is-long' : n === 4 ? 'is-mid' : ''
}

/** 단어 코스: 새 단어 카드 넘겨 보기 */
export default function CourseLearnScreen({ words, autoSpeak, onSeen, onClose, onDone }: Props) {
  const [index, setIndex] = useState(0)
  const w = words[index]
  const last = index === words.length - 1

  useEffect(() => {
    if (autoSpeak && w) speak(wordMarkup(wordDict, w.w))
  }, [autoSpeak, w])

  if (!w) return null

  const next = () => {
    onSeen(w.w)
    if (last) onDone(words.map((x) => x.w))
    else setIndex(index + 1)
  }

  return (
    <main className="screen lesson course-learn">
      <header className="lesson-top">
        <button className="icon-button" onClick={onClose} aria-label="단어 배우기 그만하기">
          <Icon name="close" />
        </button>
        <div className="progress" role="progressbar" aria-valuenow={Math.round((index / words.length) * 100)}>
          <div className="progress-fill" style={{ width: `${(index / words.length) * 100}%` }} />
        </div>
        <span className="speak-count">
          {index + 1}/{words.length}
        </span>
      </header>

      <CoachBubble mood="normal">
        {index === 0 ? '소리를 듣고 따라 읽어 봐요. 다 보면 바로 퀴즈가 나와요!' : last ? '마지막 단어예요. 다음은 퀴즈!' : '예문도 소리 내어 읽어 봐요.'}
      </CoachBubble>

      <section className="course-word-card" key={w.w}>
        <p className="course-pos">{POS_LABEL[w.pos]}</p>
        <div className={`course-word-row ${wordSize(w.w)}`}>
          <h1 className="course-word" lang="ja">
            <Ja text={wordMarkup(wordDict, w.w)} />
          </h1>
          {speechSupported() && (
            <button type="button" className="speak-button" onClick={() => speak(wordMarkup(wordDict, w.w))} aria-label={`듣기: ${w.w}`}>
              <Icon name="speaker" />
            </button>
          )}
        </div>
        <p className="course-meaning">{w.ko}</p>

        <div className="course-example">
          <p className="course-example-en" lang="ja">
            <Highlight text={w.ex} word={w.w} />
          </p>
          <p className="course-example-ko">{w.exKo}</p>
          {speechSupported() && (
            <div className="listen-buttons">
              <button type="button" className="listen-main" onClick={() => speak(w.ex)} aria-label="예문 듣기">
                <Icon name="speaker" />
              </button>
              <button type="button" className="listen-slow" onClick={() => speak(w.ex, { slow: true })} aria-label="예문 천천히 듣기">
                <Icon name="slow" />
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="action-bar course-actions">
        <button className="big-button" onClick={next}>
          {last ? '퀴즈 풀기' : '다음 단어'} <span aria-hidden="true">›</span>
        </button>
      </div>
    </main>
  )
}
