import { useState } from 'react'

const WORD = '처음부터'

type Props = {
  /** 모든 기록을 지우고 처음부터 시작 */
  onReset: () => void
  /** 지우기 전(또는 백업 불러오기 전) 기록이 보관돼 있어서 되돌릴 수 있는지 */
  canUndo: boolean
  onUndo: () => void
}

/**
 * 기록 지우기 (데이터 초기화).
 * 실수로 누르지 않게: 펼치기 → "처음부터"를 직접 써야 버튼이 켜짐 → 한 번 더 확인.
 * 지우기 직전 기록은 1개 보관해 두어서 되돌릴 수 있다.
 */
export default function ResetPanel({ onReset, canUndo, onUndo }: Props) {
  const [typed, setTyped] = useState('')
  const [done, setDone] = useState(false)
  const ready = typed.trim() === WORD

  const reset = () => {
    if (!ready) return
    if (!window.confirm('정말 모든 기록을 지우고 처음부터 시작할까요?')) return
    onReset()
    setTyped('')
    setDone(true)
  }

  return (
    <section className="setting-card reset-card">
      <details>
        <summary>
          <h2>기록 지우고 처음부터</h2>
        </summary>
        <p className="small-note">
          레벨, 경험치, 연속 학습일, 오답노트, 단어장, 조개, 레슨 기록이 <b>모두</b> 지워져요. 설정(효과음, 목소리)은 그대로예요.
        </p>
        <p className="reset-tip">지우기 전에 위의 <b>기록 백업</b>에서 백업 코드를 먼저 만들어 두세요.</p>
        <label className="reset-label">
          정말 지우려면 아래 칸에 <b>{WORD}</b>라고 써 주세요.
          <input
            className="reset-input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={WORD}
            autoComplete="off"
            aria-label={`확인 글자: ${WORD}`}
          />
        </label>
        <button className="big-button danger" disabled={!ready} onClick={reset}>
          모든 기록 지우기
        </button>
        {done && (
          <p className="backup-note" role="status">
            기록을 모두 지웠어요. 처음부터 다시 시작해요!
          </p>
        )}
        {canUndo && (
          <button className="link-button" onClick={onUndo}>
            지우기 전 기록으로 되돌리기
          </button>
        )}
      </details>
    </section>
  )
}
