import Dalkong from '../components/Dalkong'
import SpeakButton from '../components/SpeakButton'
import { wordDict } from '../content'
import { isHead, POS_LABEL, wordMarkup } from '../content/words'
import Ja from '../components/Ja'
import { scheduleText } from '../game/review'
import { dueWordCount, savedWords, wordCards, WORD_QUIZ_SIZE } from '../game/words'
import type { SaveData } from '../storage/save'

type Props = {
  save: SaveData
  today: string
  /** 지금까지 배운(시작한 레슨의) 단어 중 아직 안 담은 것 */
  unsavedLearned: string[]
  onAddAll: () => void
  onRemove: (head: string) => void
  onStartQuiz: () => void
}

/** 나만의 단어장 */
export default function WordsScreen({ save, today, unsavedLearned, onAddAll, onRemove, onStartQuiz }: Props) {
  const words = savedWords(save).sort((a, b) => save.words![b].addedAt.localeCompare(save.words![a].addedAt) || a.localeCompare(b))
  const cards = wordCards(save.history)
  const due = dueWordCount(save, today)
  const bm = save.bookmarks.words
  const quizCount = Math.min(words.length, WORD_QUIZ_SIZE)
  return (
    <>
      <p className="small-note words-sub">
        {words.length === 0 ? '아직 담은 단어가 없어요' : `담은 단어 ${words.length}개 · 오늘 복습할 단어 ${due}개`}
      </p>

      {words.length > 0 && (
        <button className="big-button" onClick={onStartQuiz}>
          {bm ? `🃏 뜻 맞히기 이어서 (${bm.answeredCount}/${bm.total})` : `🃏 뜻 맞히기 퀴즈 (${quizCount}개)`}
        </button>
      )}

      {unsavedLearned.length > 0 && (
        <button className="big-button soft" onClick={onAddAll}>
          ＋ 지금까지 배운 단어 한 번에 담기 ({unsavedLearned.length}개)
        </button>
      )}

      {words.length === 0 && (
        <div className="empty">
          <Dalkong size={110} mood="happy" />
          <p>
            문제를 풀고 <b>답을 확인한 뒤</b>, 아래에 나오는 일본어 문장의 단어를 눌러 보세요. 뜻이 나오고 <b>단어장에 담기</b>를 누르면 여기에 모여요!
          </p>
        </div>
      )}

      <ul className="word-list">
        {words.map((w) => {
          const e = wordDict[w]
          if (!isHead(e)) return null
          const card = cards.get(w)
          return (
            <li key={w} className="word-row">
              <div className="word-row-main">
                <b><Ja text={wordMarkup(wordDict, w)} /></b>
                <SpeakButton text={wordMarkup(wordDict, w)} />
                <span className="word-row-ko">{e.ko}</span>
              </div>
              <div className="word-row-tags">
                <span className={`word-pos word-pos-${e.pos}`}>{POS_LABEL[e.pos]}</span>
                <span className="tag tag-plan">{card ? scheduleText(card, today) : '🆕 아직 안 풀었어요'}</span>
                <button className="link-button word-remove" onClick={() => onRemove(w)} aria-label={`${w} 빼기`}>
                  빼기
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
