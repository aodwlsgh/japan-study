import type { ReactNode } from 'react'
import { wordDict } from '../content'
import { lookupWord, splitWords } from '../content/words'
import { useWordBank } from './word-bank'

/** 누르면 뜻이 나오는 단어 하나 (사전에 없으면 그냥 글자) */
export function WordTap({ word, className = '', children }: { word: string; className?: string; children?: ReactNode }) {
  const bank = useWordBank()
  const found = lookupWord(wordDict, word)
  if (!bank || !found) return className ? <span className={className}>{children ?? word}</span> : <>{children ?? word}</>
  const saved = bank.has(found.head)
  return (
    <button
      type="button"
      className={`word-tap ${saved ? 'is-saved' : ''} ${className}`}
      onClick={(e) => {
        e.stopPropagation()
        bank.open(word)
      }}
      aria-label={`${word} 뜻 보기`}
    >
      {children ?? word}
    </button>
  )
}

/** 영어 문장: 단어마다 눌러서 뜻을 볼 수 있다 */
export default function TappableText({ text }: { text: string }) {
  return (
    <span lang="en" className="tappable">
      {splitWords(text).map((s, i) => (s.word ? <WordTap key={i} word={s.text} /> : <span key={i}>{s.text}</span>))}
    </span>
  )
}
