import { useEffect } from 'react'
import Icon from './Icon'
import { wordDict } from '../content'
import { lookupWord, POS_LABEL, wordMarkup } from '../content/words'
import Ja from './Ja'
import SpeakButton from './SpeakButton'
import { useWordBank } from './word-bank'

/** 단어 뜻 창 (아래에서 올라오는 카드) */
export default function WordSheet({ surface, onClose }: { surface: string; onClose: () => void }) {
  const bank = useWordBank()
  const found = lookupWord(wordDict, surface)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  if (!found || !bank) return null
  const head = wordMarkup(wordDict, found.head)
  const saved = bank.has(found.head)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="word-sheet" role="dialog" aria-modal="true" aria-label={`${found.head} 뜻`} onClick={(e) => e.stopPropagation()}>
        <div className="word-sheet-head">
          <b className="word-sheet-word">
            <Ja text={head} />
          </b>
          <SpeakButton text={head} />
          <SpeakButton text={head} slow />
          <button className="sheet-close" onClick={onClose} aria-label="닫기"><Icon name="close" /></button>
        </div>
        <span className={`word-pos word-pos-${found.entry.pos}`}>{POS_LABEL[found.entry.pos]}</span>
        <p className="word-sheet-ko">{found.entry.ko}</p>
        {found.note && (
          <p className="word-sheet-note">
            <Ja text={found.surface} /> → <Ja text={head} />: <Ja text={found.note} />
          </p>
        )}
        <button className={`big-button ${saved ? 'soft' : ''}`} onClick={() => bank.toggle(found.head)}>
          {saved ? '단어장에 있어요 (누르면 빼기)' : '단어장에 담기'}
        </button>
      </div>
    </div>
  )
}
