import { useEffect, useState } from 'react'
import { SyncError } from '../sync/client'
import type { SyncApi } from '../sync/useSync'

type Open = 'none' | 'code' | 'password' | 'delete'

const errText = (err: unknown, fallback: string) => (err instanceof SyncError ? err.message : fallback)

/** 마이 탭: 비밀번호와 계정 (복구 코드, 비밀번호 바꾸기, 계정 지우기) */
export default function SecurityPanel({ sync }: { sync: SyncApi }) {
  const [open, setOpen] = useState<Open>('none')
  const [codeInfo, setCodeInfo] = useState<{ has: boolean; createdAt: string | null } | null>(null)
  const { recoveryStatus, recoveryCode } = sync

  // 복구 코드가 있는지 창고에 물어본다 (새로 만들면 다시 묻는다)
  useEffect(() => {
    let alive = true
    recoveryStatus()
      .then((info) => alive && setCodeInfo(info))
      .catch(() => alive && setCodeInfo(null))
    return () => {
      alive = false
    }
  }, [recoveryStatus, recoveryCode])

  if (!sync.configured || !sync.loginId) return null
  const toggle = (k: Open) => setOpen(open === k ? 'none' : k)

  return (
    <section className="setting-card security-card" aria-labelledby="security-title">
      <h2 id="security-title">비밀번호와 계정</h2>
      <div className="security-row">
        <div>
          <p className="security-label">복구 코드</p>
          <p className="small-note" role="status">
            {codeInfo === null
              ? '확인하는 중이에요…'
              : codeInfo.has
                ? codeInfo.createdAt
                  ? `${new Date(codeInfo.createdAt).toLocaleDateString('ko-KR')}에 만들었어요`
                  : '만들어 뒀어요'
                : '아직 없어요. 비밀번호를 잊었을 때를 위해 꼭 만들어 두세요.'}
          </p>
        </div>
        <button className="small-button" onClick={() => toggle('code')} aria-expanded={open === 'code'}>
          {codeInfo?.has ? '새로 만들기' : '만들기'}
        </button>
      </div>
      {open === 'code' && (
        <PasswordAction
          note={codeInfo?.has ? '새로 만들면 예전 복구 코드는 쓸 수 없어요.' : '지금 비밀번호를 쓰면 복구 코드를 만들어 보여 줘요.'}
          button="복구 코드 만들기"
          run={async (pw) => {
            await sync.makeRecovery(pw)
            setOpen('none')
          }}
        />
      )}

      <div className="security-row">
        <p className="security-label">비밀번호</p>
        <button className="small-button" onClick={() => toggle('password')} aria-expanded={open === 'password'}>
          바꾸기
        </button>
      </div>
      {open === 'password' && <ChangePassword sync={sync} onDone={() => setOpen('none')} />}

      <div className="security-row">
        <p className="security-label">계정 지우기</p>
        <button className="small-button danger" onClick={() => toggle('delete')} aria-expanded={open === 'delete'}>
          지우기
        </button>
      </div>
      {open === 'delete' && <DeleteAccount sync={sync} />}
    </section>
  )
}

/** 지금 비밀번호 하나만 받아서 무언가를 하는 작은 칸 */
function PasswordAction({ note, button, run }: { note: string; button: string; run: (pw: string) => Promise<void> }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="account-form security-form"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError(null)
        try {
          await run(pw)
        } catch (err) {
          setError(errText(err, '하지 못했어요. 잠시 뒤 다시 해 주세요.'))
          setBusy(false)
        }
      }}
    >
      <p className="small-note">{note}</p>
      <label className="field">
        <span>지금 비밀번호</span>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
      </label>
      {error && (
        <p className="backup-error" role="alert">
          {error}
        </p>
      )}
      <button className="big-button soft" type="submit" disabled={busy}>
        {busy ? '잠깐만요…' : button}
      </button>
    </form>
  )
}

function ChangePassword({ sync, onDone }: { sync: SyncApi; onDone: () => void }) {
  const [pw, setPw] = useState('')
  const [next, setNext] = useState('')
  const [next2, setNext2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  if (done) {
    return (
      <div className="security-form">
        <p className="small-note" role="status">
          비밀번호를 바꿨어요. 다른 기기에서도 다음 로그인부터 새 비밀번호를 쓰세요.
        </p>
        <button className="big-button soft" onClick={onDone}>
          닫기
        </button>
      </div>
    )
  }
  return (
    <form
      className="account-form security-form"
      onSubmit={async (e) => {
        e.preventDefault()
        setError(null)
        if (next !== next2) {
          setError('새 비밀번호 두 칸이 서로 달라요.')
          return
        }
        if (next.length < 8) {
          setError('새 비밀번호는 8자 이상으로 써 주세요.')
          return
        }
        setBusy(true)
        try {
          await sync.changePassword(pw, next)
          setDone(true)
        } catch (err) {
          setError(errText(err, '비밀번호를 바꾸지 못했어요.'))
        } finally {
          setBusy(false)
        }
      }}
    >
      <label className="field">
        <span>지금 비밀번호</span>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
      </label>
      <label className="field">
        <span>새 비밀번호 (8자 이상)</span>
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required />
      </label>
      <label className="field">
        <span>새 비밀번호 한 번 더</span>
        <input type="password" value={next2} onChange={(e) => setNext2(e.target.value)} autoComplete="new-password" required />
      </label>
      {error && (
        <p className="backup-error" role="alert">
          {error}
        </p>
      )}
      <button className="big-button soft" type="submit" disabled={busy}>
        {busy ? '잠깐만요…' : '비밀번호 바꾸기'}
      </button>
    </form>
  )
}

const DELETE_WORD = '계정 지우기'

function DeleteAccount({ sync }: { sync: SyncApi }) {
  const [pw, setPw] = useState('')
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="account-form security-form"
      onSubmit={async (e) => {
        e.preventDefault()
        setError(null)
        if (!window.confirm(`정말 "${sync.loginId}" 아이디를 지울까요? 되돌릴 수 없어요.`)) return
        setBusy(true)
        try {
          await sync.deleteAccount(pw)
        } catch (err) {
          setError(errText(err, '계정을 지우지 못했어요.'))
          setBusy(false)
        }
      }}
    >
      <p className="account-warn">
        아이디, 창고에 있는 공부 기록, 공부 알림, 그리고 이 폰의 기록까지 모두 지워져요. 지운 뒤에는 되돌릴 수 없어요.
        남겨 두고 싶으면 먼저 아래 "기록 백업"에서 백업 코드를 만들어 두세요.
      </p>
      <label className="field">
        <span>지금 비밀번호</span>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
      </label>
      <label className="field">
        <span>확인을 위해 "{DELETE_WORD}"라고 써 주세요</span>
        <input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" required />
      </label>
      {error && (
        <p className="backup-error" role="alert">
          {error}
        </p>
      )}
      <button className="big-button danger" type="submit" disabled={busy || word.trim() !== DELETE_WORD}>
        {busy ? '지우는 중…' : '계정과 기록 모두 지우기'}
      </button>
    </form>
  )
}
