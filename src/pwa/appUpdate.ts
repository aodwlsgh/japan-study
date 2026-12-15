// 앱 새 버전 확인/적용 담당.
// - 앱을 열거나 다시 화면에 띄울 때(다른 앱 갔다 돌아올 때) 자동으로 새 버전을 확인한다.
// - "업데이트 확인" 버튼으로 바로 확인할 수도 있다.
// - 새 버전이 준비되면 바로 바꾸지 않고 "지금 바꾸기" 버튼을 보여 준다
//   (문제 푸는 도중에 화면이 갑자기 새로고침되는 걸 막기 위해).
import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

export type UpdateStatus = 'idle' | 'checking' | 'latest' | 'ready' | 'offline' | 'unsupported'

const AUTO_CHECK_INTERVAL_MS = 30 * 60 * 1000
const WAIT_FOR_INSTALL_MS = 20 * 1000

let status: UpdateStatus = 'idle'
let registration: ServiceWorkerRegistration | undefined
const listeners = new Set<() => void>()

function setStatus(next: UpdateStatus) {
  status = next
  listeners.forEach((l) => l())
}

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh: () => setStatus('ready'),
  onRegisteredSW: (_url, r) => {
    registration = r
    if (!r) return
    // 다른 앱에 갔다가 돌아올 때마다 확인
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && status !== 'ready') void r.update().catch(() => {})
    })
    // 앱을 오래 켜 둘 때를 대비해 30분마다 확인
    setInterval(() => {
      if (status !== 'ready') void r.update().catch(() => {})
    }, AUTO_CHECK_INTERVAL_MS)
  },
})

function waitForInstalled(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve) => {
    const done = () => resolve()
    const timer = setTimeout(done, WAIT_FOR_INSTALL_MS)
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' || worker.state === 'redundant') {
        clearTimeout(timer)
        done()
      }
    })
  })
}

/** "업데이트 확인" 버튼 */
export async function checkForUpdate(): Promise<void> {
  if (status === 'ready' || status === 'checking') return
  if (!registration) {
    setStatus('unsupported')
    return
  }
  if (!navigator.onLine) {
    setStatus('offline')
    return
  }
  setStatus('checking')
  try {
    await registration.update()
    if (registration.installing) await waitForInstalled(registration.installing)
    // 새 버전이 설치됐으면 onNeedRefresh가 이미 'ready'로 바꿔 놓았다
    if ((status as UpdateStatus) === 'ready' || registration.waiting) setStatus('ready')
    else setStatus('latest')
  } catch {
    setStatus('offline')
  }
}

/** "지금 바꾸기" 버튼: 새 버전으로 바꾸고 화면을 새로고침한다 */
export function applyUpdate(): void {
  const waiting = registration?.waiting
  if (!waiting) {
    // 새 버전이 이미 켜져 있는 상태: 새로고침만 하면 된다
    window.location.reload()
    return
  }
  // 기다리는 새 버전에게 "지금 바로 시작해"라고 알리고, 바뀌면 새로고침
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
  void updateSW(true)
  // 혹시 신호가 안 오면 3초 뒤에라도 새로고침
  setTimeout(() => window.location.reload(), 3000)
}

export function useUpdateStatus(): UpdateStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => status,
  )
}
