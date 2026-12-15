import { applyUpdate, checkForUpdate, useUpdateStatus, type UpdateStatus } from '../pwa/appUpdate'

const UPDATE_MESSAGES: Partial<Record<UpdateStatus, string>> = {
  checking: '확인하는 중…',
  latest: '지금 최신 버전이에요',
  offline: '인터넷 연결을 확인해 주세요',
  unsupported: '홈 화면 앱을 껐다 켜 주세요',
}

/** 버전 번호 + 업데이트 확인 버튼 */
export default function UpdatePanel() {
  const update = useUpdateStatus()
  return (
    <div className="version">
      <span>
        v{__APP_VERSION__} · {__BUILD_ID__}
      </span>
      {update === 'ready' ? (
        <button className="update-now" onClick={applyUpdate}>
          새 버전으로 바꾸기
        </button>
      ) : (
        <button className="update-check" onClick={() => void checkForUpdate()} disabled={update === 'checking'}>
          업데이트 확인
        </button>
      )}
      {UPDATE_MESSAGES[update] && <span className="update-message">{UPDATE_MESSAGES[update]}</span>}
    </div>
  )
}

/** 새 버전이 도착했을 때 화면 위에 뜨는 알림 */
export function UpdateBanner() {
  const update = useUpdateStatus()
  if (update !== 'ready') return null
  return (
    <div className="update-banner" role="status">
      <span>새 버전이 도착했어요!</span>
      <button className="update-now" onClick={applyUpdate}>
        지금 바꾸기
      </button>
    </div>
  )
}
