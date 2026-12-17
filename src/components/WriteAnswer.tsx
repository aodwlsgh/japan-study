// 일본어로 직접 쓰는 답 칸 (고수 코스 쓰기 문제)
//  - 앱 자판: 50음표처럼 생긴 히라가나 버튼판. 폰 설정 없이 바로 쓴다.
//  - 폰 자판: 폰에 일본어 키보드가 있으면 그걸로 쓴다 (한자 변환까지 가능).
// 어느 쪽으로 써도 같은 기준으로 채점한다 (engine/write.ts).
import { useState } from 'react'

const MODE_KEY = 'japan-study:keyboard'
type Mode = 'pad' | 'phone'

function savedMode(): Mode {
  try {
    return window.localStorage.getItem(MODE_KEY) === 'phone' ? 'phone' : 'pad'
  } catch {
    return 'pad'
  }
}

/** 50음표: 열(あ か さ …) 마다 위에서 아래로 あ い う え お 줄. 빈 칸은 '' */
const COLUMNS = [
  'あいうえお',
  'かきくけこ',
  'さしすせそ',
  'たちつてと',
  'なにぬねの',
  'はひふへほ',
  'まみむめも',
  ['や', '', 'ゆ', '', 'よ'],
  'らりるれろ',
  ['わ', '', 'を', '', 'ん'],
].map((c) => [...c])

/** ゛゜ 버튼을 누를 때마다 바뀌는 차례: か→が→か, は→ば→ぱ→は */
const VOICED: Record<string, string> = {}
for (const chain of ['かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ', 'ただ', 'ちぢ', 'つづ', 'てで', 'とど', 'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ']) {
  const cs = [...chain]
  cs.forEach((c, i) => (VOICED[c] = cs[(i + 1) % cs.length]))
}

/** 小 버튼: 큰 글자 ↔ 작은 글자 */
const SMALL: Record<string, string> = {}
for (const [big, small] of [['あ', 'ぁ'], ['い', 'ぃ'], ['う', 'ぅ'], ['え', 'ぇ'], ['お', 'ぉ'], ['つ', 'っ'], ['や', 'ゃ'], ['ゆ', 'ゅ'], ['よ', 'ょ'], ['わ', 'ゎ']]) {
  SMALL[big] = small
  SMALL[small] = big
}

const toKata = (c: string) => (/[ぁ-ゖ]/.test(c) ? String.fromCharCode(c.charCodeAt(0) + 0x60) : c)
const toHira = (c: string) => (/[ァ-ヶ]/.test(c) ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c)

/** 마지막 글자를 표(table)에 따라 바꾼다 (가타카나는 히라가나로 바꿔서 찾고 다시 가타카나로) */
function changeLast(text: string, table: Record<string, string>): string {
  const chars = [...text]
  const last = chars.at(-1)
  if (!last) return text
  const kata = last !== toHira(last)
  const next = table[toHira(last)]
  if (!next) return text
  chars[chars.length - 1] = kata ? toKata(next) : next
  return chars.join('')
}

type Props = {
  text: string
  onChange: (text: string) => void
  locked: boolean
  /** 긴 글(자기소개 등)이면 폰 자판 칸을 크게 */
  long?: boolean
}

export default function WriteAnswer({ text, onChange, locked, long }: Props) {
  const [mode, setMode] = useState<Mode>(savedMode)
  const [kata, setKata] = useState(false)

  const switchMode = () => {
    const next: Mode = mode === 'pad' ? 'phone' : 'pad'
    setMode(next)
    try {
      window.localStorage.setItem(MODE_KEY, next)
    } catch {
      // 저장 못 해도 이번에는 바뀐 자판으로 쓴다
    }
  }
  const type = (c: string) => onChange(text + (kata ? toKata(c) : c))

  return (
    <div className="write">
      {mode === 'phone' ? (
        <textarea
          className={`write-box write-input ${long ? 'is-long' : ''}`}
          lang="ja"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          disabled={locked}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          rows={long ? 5 : 2}
          placeholder="여기를 누르고 폰의 일본어 자판으로 써요"
          aria-label="일본어 답 쓰기"
        />
      ) : (
        <p className={`write-box ${long ? 'is-long' : ''}`} lang="ja" aria-live="polite" aria-label="내가 쓴 답">
          {text || <span className="write-placeholder">아래 자판을 눌러 일본어로 써요</span>}
          {!locked && <span className="write-caret" aria-hidden="true" />}
        </p>
      )}

      {!locked && (
        <button type="button" className="write-mode" onClick={switchMode}>
          {mode === 'pad' ? '폰 자판으로 쓰기 (한자 변환)' : '앱 히라가나 자판으로 쓰기'}
        </button>
      )}

      {mode === 'pad' && !locked && (
        <div className="kana-pad" lang="ja">
          <div className="kana-grid">
            {[0, 1, 2, 3, 4].flatMap((row) =>
              COLUMNS.map((col, i) =>
                col[row] ? (
                  <button key={`${row}-${i}`} type="button" className="kana-key" onClick={() => type(col[row])}>
                    {kata ? toKata(col[row]) : col[row]}
                  </button>
                ) : (
                  <span key={`${row}-${i}`} className="kana-key is-empty" aria-hidden="true" />
                ),
              ),
            )}
          </div>
          <div className="kana-tools">
            <button type="button" className={`kana-key is-tool ${kata ? 'is-on' : ''}`} onClick={() => setKata(!kata)} aria-pressed={kata}>
              {kata ? 'カナ' : 'かな'}
            </button>
            <button type="button" className="kana-key is-tool" onClick={() => onChange(changeLast(text, VOICED))} aria-label="탁점 붙이기">
              ゛゜
            </button>
            <button type="button" className="kana-key is-tool" onClick={() => onChange(changeLast(text, SMALL))} aria-label="작은 글자로">
              小
            </button>
            <button type="button" className="kana-key is-tool" onClick={() => onChange(text + 'ー')}>
              ー
            </button>
            <button type="button" className="kana-key is-tool" onClick={() => onChange(text + '、')}>
              、
            </button>
            <button type="button" className="kana-key is-tool" onClick={() => onChange(text + '。')}>
              。
            </button>
            <button type="button" className="kana-key is-tool" onClick={() => onChange(text + '？')}>
              ？
            </button>
            <button type="button" className="kana-key is-tool is-back" onClick={() => onChange([...text].slice(0, -1).join(''))} aria-label="한 글자 지우기">
              ⌫
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
