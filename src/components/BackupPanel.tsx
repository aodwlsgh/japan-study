import { useState } from 'react'
import { levelInfo } from '../game/level'
import { lastBackupText, makeBackupCode, needsBackup, readBackupCode, readErrorText } from '../storage/backup'
import type { SaveData } from '../storage/save'

type Props = {
  save: SaveData
  /** 복사·공유에 성공했을 때: 백업 날짜가 적힌 일기장을 저장한다 */
  onBackedUp: (next: SaveData) => void
  /** 백업 코드로 지금 기록을 바꾼다 */
  onRestore: (data: SaveData) => void
  /** "불러오기 전으로 되돌리기"가 가능한지 */
  canUndo: boolean
  onUndo: () => void
}

type Made = { code: string; next: SaveData }
type Preview = { data: SaveData }

/** 마이 탭: 기록 백업(코드 만들기) + 불러오기 */
export default function BackupPanel({ save, onBackedUp, onRestore, canUndo, onUndo }: Props) {
  const [now] = useState(() => new Date())
  const [made, setMade] = useState<Made | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [pasted, setPasted] = useState('')
  const [readError, setReadError] = useState<string | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [doneNote, setDoneNote] = useState<string | null>(null)
  const remind = needsBackup(save, now)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const make = async () => {
    setBusy(true)
    setNote(null)
    const next: SaveData = { ...save, backup: { lastAt: new Date().toISOString() } }
    setMade({ code: await makeBackupCode(next), next })
    setBusy(false)
  }

  const copy = async () => {
    if (!made) return
    try {
      await navigator.clipboard.writeText(made.code)
      onBackedUp(made.next)
      setNote('복사했어요! 메모 앱이나 카톡 "나와의 채팅"에 붙여 넣어 두세요.')
    } catch {
      setNote('복사가 안 됐어요. 위 글자 칸을 꾹 눌러 "전체 선택" → "복사"를 해 주세요.')
    }
  }

  const share = async () => {
    if (!made) return
    try {
      await navigator.share({ title: '달콩이 일본어 백업 코드', text: made.code })
      onBackedUp(made.next)
      setNote('보냈어요! 보낸 곳(메모, 카톡 등)에 잘 저장됐는지 한 번 확인해 주세요.')
    } catch (e) {
      // 공유 창을 그냥 닫은 경우는 조용히 넘어간다
      if (e instanceof DOMException && e.name === 'AbortError') return
      setNote('공유가 안 됐어요. "복사하기"를 대신 써 주세요.')
    }
  }

  const check = async () => {
    setReadError(null)
    setPreview(null)
    const r = await readBackupCode(pasted)
    if (r.ok) setPreview({ data: r.data })
    else setReadError(readErrorText(r.reason))
  }

  const restore = () => {
    if (!preview) return
    onRestore(preview.data)
    setPreview(null)
    setPasted('')
    setDoneNote('기록을 불러왔어요! 위의 내 기록 숫자가 바뀌었는지 확인해 보세요.')
  }

  return (
    <section className={`setting-card backup-card ${remind ? 'is-remind' : ''}`} aria-labelledby="backup-title">
      <h2 id="backup-title">기록 백업</h2>
      {remind && (
        <p className="backup-remind" role="status">
          백업할 때가 됐어요! 폰을 바꾸거나 앱을 지우면 기록이 사라질 수 있어요. 1분이면 끝나요.
        </p>
      )}
      <p className="small-note">{lastBackupText(save, now)}</p>

      {!made ? (
        <button className="big-button soft" onClick={make} disabled={busy}>
          {busy ? '만드는 중…' : '백업 코드 만들기'}
        </button>
      ) : (
        <div className="backup-made">
          <p className="small-note">아래 글자 전체가 내 기록이에요 (글자 {made.code.length.toLocaleString()}개).</p>
          <textarea className="backup-text" readOnly value={made.code} rows={4} aria-label="백업 코드" onFocus={(e) => e.currentTarget.select()} />
          <div className="backup-buttons">
            <button className="big-button soft" onClick={copy}>
              복사하기
            </button>
            {canShare && (
              <button className="big-button soft" onClick={share}>
                공유하기
              </button>
            )}
          </div>
          {note && (
            <p className="backup-note" role="status">
              {note}
            </p>
          )}
        </div>
      )}

      <details className="backup-restore">
        <summary>백업 불러오기 (새 폰으로 옮길 때)</summary>
        <p className="small-note">저장해 둔 백업 코드(NIHONGO1로 시작)를 통째로 붙여 넣어 주세요.</p>
        <textarea
          className="backup-text"
          rows={4}
          value={pasted}
          placeholder="여기에 붙여 넣기"
          aria-label="불러올 백업 코드"
          onChange={(e) => {
            setPasted(e.target.value)
            setReadError(null)
            setPreview(null)
          }}
        />
        <button className="big-button soft" onClick={check} disabled={!pasted.trim()}>
          코드 확인하기
        </button>
        {readError && (
          <p className="backup-error" role="alert">
            {readError}
          </p>
        )}
        {preview && <RestorePreview data={preview.data} onYes={restore} onNo={() => setPreview(null)} />}
        {doneNote && (
          <p className="backup-note" role="status">
            {doneNote}
          </p>
        )}
        {canUndo && (
          <button className="link-button" onClick={onUndo}>
            바꾸기 전 기록으로 되돌리기
          </button>
        )}
      </details>
    </section>
  )
}

function RestorePreview({ data, onYes, onNo }: { data: SaveData; onYes: () => void; onNo: () => void }) {
  const made = data.backup?.lastAt ?? data.createdAt
  const date = new Date(made).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })
  return (
    <div className="backup-preview">
      <p>
        <b>이 코드 안의 기록</b> ({date}에 만듦)
      </p>
      <ul>
        <li>Lv.{levelInfo(data.xp).level} · {data.xp} XP</li>
        <li>연속 {data.streak.count}일 (최고 {data.streak.best}일)</li>
        <li>완료한 레슨 {Object.keys(data.lessons).length}개 · 푼 문제 {data.history.length}개</li>
      </ul>
      <p className="backup-warn">지금 이 폰의 기록은 이 기록으로 바뀌어요. (불러온 뒤에도 "되돌리기" 버튼으로 돌아올 수 있어요)</p>
      <div className="backup-buttons">
        <button className="big-button" onClick={onYes}>
          이 기록으로 바꾸기
        </button>
        <button className="big-button soft" onClick={onNo}>
          취소
        </button>
      </div>
    </div>
  )
}
