// 일본어 글자 그리기: 후리가나({漢字|かんじ})는 <ruby>로, 일본어 글자 묶음은 lang="ja"로 감싼다.
// lang="ja" 를 붙여야 아이폰이 한자를 중국·한국식 모양이 아닌 일본식 모양으로 그린다.
// 후리가나 끄기: <html>에 furigana-off 이름표가 붙으면 CSS가 읽기 글자(rt)를 숨긴다.
import type { ReactNode } from 'react'
import { parseJa, pieceKey, splitJaPieces, type JaPart } from '../content/ja'
import { wordDict } from '../content'
import { lookupWord } from '../content/words'
import { WordTap } from './WordTap'

/** 일본어 글자(가나·한자·일본어 문장 부호)가 이어진 묶음 */
const JA_RUN = /([　-〿ぁ-ゖゝゞァ-ヺー-ヾ一-鿿㐀-䶿々！-～]+)/

function renderParts(parts: JaPart[], keyPrefix = ''): ReactNode[] {
  const out: ReactNode[] = []
  parts.forEach((p, i) => {
    if ('base' in p) {
      out.push(
        <ruby key={`${keyPrefix}r${i}`} lang="ja">
          {p.base}
          <rt>{p.reading}</rt>
        </ruby>,
      )
      return
    }
    // 한국어와 일본어가 섞인 글(설명 등): 일본어 묶음만 lang="ja"
    p.text.split(JA_RUN).forEach((chunk, j) => {
      if (!chunk) return
      out.push(
        JA_RUN.test(chunk) ? (
          <span key={`${keyPrefix}t${i}-${j}`} lang="ja">
            {chunk}
          </span>
        ) : (
          chunk
        ),
      )
    })
  })
  return out
}

/** 글 한 줄: 표기법을 풀어서 그린다 (한국어 설명 속 일본어도 OK) */
export default function Ja({ text, className }: { text: string; className?: string }) {
  const nodes = renderParts(parseJa(text))
  return className ? <span className={className}>{nodes}</span> : <>{nodes}</>
}

/** 일본어 문장: / 로 나눈 조각마다 눌러서 뜻을 볼 수 있다 (사전에 있는 조각만) */
export function JaTappable({ text }: { text: string }) {
  const items = splitJaPieces(text).map((piece, i) => {
    const nodes = renderParts(parseJa(piece.markup), `${i}-`)
    if (piece.word && lookupWord(wordDict, pieceKey(piece.markup))) {
      return (
        <WordTap key={i} word={pieceKey(piece.markup)}>
          {nodes}
        </WordTap>
      )
    }
    return <span key={i}>{nodes}</span>
  })
  // 。、！？ 같은 부호가 혼자 다음 줄로 떨어지지 않게, 바로 앞 조각과 한 덩어리(줄바꿈 금지)로 묶는다.
  const pieces = splitJaPieces(text)
  const out: ReactNode[] = []
  items.forEach((node, i) => {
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
  return (
    <span lang="ja" className="tappable">
      {out}
    </span>
  )
}
