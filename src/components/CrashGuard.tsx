import { Component, useState, type ErrorInfo, type ReactNode } from 'react'
import { makeBackupCode } from '../storage/backup'
import Dalkong from './Dalkong'
import { migrate, STORAGE_KEY } from '../storage/save'

type State = { error: Error | null }

/**
 * 안전망: 앱 어딘가에서 문제가 생겨 멈추면, 하얀 화면 대신 "다시 열기" 화면을 보여 준다.
 * 기록(폰 서랍)은 건드리지 않는다. 혹시 모르니 이 화면에서도 백업 코드를 만들 수 있다.
 */
export default class CrashGuard extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('앱 멈춤:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return <CrashScreen message={this.state.error.message} />
  }
}

function CrashScreen({ message }: { message: string }) {
  const [code, setCode] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const makeCode = async () => {
    try {
      const data = migrate(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null'))
      if (!data) {
        setNote('저장된 기록을 찾지 못했어요.')
        return
      }
      setCode(await makeBackupCode(data))
      setNote('')
    } catch {
      setNote('백업 코드를 만들지 못했어요. 다시 열기를 먼저 눌러 보세요.')
    }
  }
  const copy = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setNote('복사했어요! 메모 앱이나 카톡 "나와의 채팅"에 붙여 넣어 두세요.')
    } catch {
      setNote('복사가 안 돼요. 글자 칸을 길게 눌러 직접 복사해 주세요.')
    }
  }

  return (
    <div className="app crash-screen" role="alert">
      <p className="crash-otter" aria-hidden>
        <Dalkong size={120} mood="sad" />
      </p>
      <h1>앗! 앱에 문제가 생겼어요</h1>
      <p>공부 기록은 폰에 그대로 있어요. 아래 버튼으로 다시 열어 보세요.</p>
      <button className="big-button" onClick={() => window.location.reload()}>
        다시 열기
      </button>
      <p className="small-note">계속 이 화면이 나오면, 기록을 지키기 위해 백업 코드를 먼저 만들어 두세요.</p>
      {!code ? (
        <button className="big-button soft" onClick={makeCode}>
          백업 코드 만들기
        </button>
      ) : (
        <>
          <textarea className="backup-text" readOnly value={code} rows={4} aria-label="백업 코드" onFocus={(e) => e.currentTarget.select()} />
          <button className="big-button soft" onClick={copy}>
            복사하기
          </button>
        </>
      )}
      {note && <p className="backup-note">{note}</p>}
      <details className="crash-detail">
        <summary>개발 파트너에게 보여 줄 내용</summary>
        <code>{message}</code>
      </details>
    </div>
  )
}
