// 일본어 글자 그리기: 후리가나({漢字|かんじ})는 <ruby>로, 일본어 글자 묶음은 lang="ja"로 감싼다.
// lang="ja" 를 붙여야 아이폰이 한자를 중국·한국식 모양이 아닌 일본식 모양으로 그린다.
// 후리가나 끄기: <html>에 furigana-off 이름표가 붙으면 CSS가 읽기 글자(rt)를 숨긴다.
import type { ReactNode } from 'react'
import { LONG_WORD, longestWord, parseJa, pieceKey, splitJaPieces, type JaPart } from '../content/ja'
import { wordDict } from '../content'
import { lookupWord } from '../content/words'
import { WordTap } from './WordTap'

/** 일본어 글자(가나·한자·일본어 문장 부호)가 이어진 묶음 */
const JA_RUN = /([　-〿ぁ-ゖゝゞァ-ヺー-ヾ一-鿿㐀-䶿々！-～]+)/

/** 그린 조각: ja = 일본어 글자 묶음(또는 후리가나)인지 */
type Drawn = { ja: boolean; node: ReactNode }

function drawParts(parts: JaPart[], keyPrefix = ''): Drawn[] {
  const out: Drawn[] = []
  parts.forEach((p, i) => {
    if ('base' in p) {
      out.push({
        ja: true,
        node: (
          <ruby key={`${keyPrefix}r${i}`} lang="ja">
            {p.base}
            <rt>{p.reading}</rt>
          </ruby>
        ),
      })
      return
    }
    // 한국어와 일본어가 섞인 글(설명 등): 일본어 묶음만 lang="ja"
    p.text.split(JA_RUN).forEach((chunk, j) => {
      if (!chunk) return
      out.push(
        JA_RUN.test(chunk)
          ? { ja: true, node: <span key={`${keyPrefix}t${i}-${j}`} lang="ja">{chunk}</span> }
          : { ja: false, node: chunk },
      )
    })
  })
  return out
}

function renderParts(parts: JaPart[], keyPrefix = ''): ReactNode[] {
  return drawParts(parts, keyPrefix).map((d) => d.node)
}

/** 한국어 설명 속 일본어 낱말(후리가나 포함)을 한 덩어리로 묶는다: 行|きます 사이에서 줄이 꺾이지 않게 */
function renderMixed(parts: JaPart[]): ReactNode[] {
  const out: ReactNode[] = []
  let run: ReactNode[] = []
  const flush = () => {
    if (run.length === 0) return
    out.push(
      <span key={`w${out.length}`} className="ja-word">
        {run}
      </span>,
    )
    run = []
  }
  for (const d of drawParts(parts)) {
    if (d.ja) run.push(d.node)
    else {
      flush()
      out.push(d.node)
    }
  }
  flush()
  return out
}

const HANGUL = /[가-힣]/
/** 설명 줄(→, =, +, 띄어쓰기가 있는 줄)도 낱말 단위로 묶는다: "待ち/ます"처럼 꺾이지 않게 */
const EXPLAIN = /[→=+]|\s/

/** 글 한 줄: 표기법을 풀어서 그린다 (한국어 설명 속 일본어도 OK) */
export default function Ja({ text, className }: { text: string; className?: string }) {
  // 한국어가 섞인 글이면 일본어 낱말을 묶고, 일본어만 있는 글은 글자 사이 어디서나 줄을 바꾼다
  const parts = parseJa(text)
  const nodes = HANGUL.test(text) || EXPLAIN.test(text) ? renderMixed(parts) : renderParts(parts)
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
    <span lang="ja" className={`tappable ${longestWord(text) >= LONG_WORD ? 'has-long-word' : ''}`}>
      {out}
    </span>
  )
}
