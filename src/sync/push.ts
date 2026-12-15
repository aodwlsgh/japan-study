// 공부 알림 켜기/끄기 (웹 푸시)
// - 이 폰의 "알림 주소"를 만들어 창고의 push_subs 표에 넣는다
// - 창고 시계가 매시 정각에 그 시간에 맞는 폰 중 오늘 공부 안 한 사람에게 보낸다
import type { KeyValueStore } from '../storage/save.ts'
import { SyncError, type Session, type SyncClient } from './client.ts'

/** 알림 보내는 쪽 공개 열쇠 (비밀 열쇠는 창고 비밀 칸에만 있다) */
export const VAPID_PUBLIC = 'BJPvray7EAeRHPaWHreGMSLNgdi1vXqu0YB-RM5hBUeCbBKRb8BrPPeUJq3K2T-hbqpdQoWqNU5nxXU5SzhEB3o'
export const REMINDER_KEY = 'japan-study:reminder'
export const REMINDER_HOURS = Array.from({ length: 17 }, (_, i) => i + 7) // 7시 ~ 23시
export const DEFAULT_HOUR = 21

export type Reminder = { endpoint: string; hour: number }
export type PushSupport = 'ok' | 'not-installed' | 'unsupported' | 'denied'

export function hourLabel(h: number): string {
  if (h < 12) return `오전 ${h}시`
  if (h === 12) return '낮 12시'
  return `${h >= 18 ? '저녁' : '오후'} ${h - 12}시`
}

export function pushSupport(installed: boolean): PushSupport {
  const hasApi = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  if (!hasApi) {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    return ios && !installed ? 'not-installed' : 'unsupported'
  }
  if (Notification.permission === 'denied') return 'denied'
  return 'ok'
}

export function loadReminder(store: KeyValueStore): Reminder | null {
  try {
    const t = store.getItem(REMINDER_KEY)
    return t ? (JSON.parse(t) as Reminder) : null
  } catch {
    return null
  }
}

function keepReminder(store: KeyValueStore & Pick<Storage, 'removeItem'>, r: Reminder | null) {
  try {
    if (r) store.setItem(REMINDER_KEY, JSON.stringify(r))
    else store.removeItem(REMINDER_KEY)
  } catch {
    // 저장 못 해도 알림은 창고에 있다
  }
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new SyncError('server', '앱 준비가 아직 안 됐어요. 앱을 껐다 켜고 다시 해 주세요.')), 10000),
  )
  return Promise.race([navigator.serviceWorker.ready, timeout])
}

const subPath = (endpoint: string) => `push_subs?endpoint=eq.${encodeURIComponent(endpoint)}`

/** 알림 켜기: 허락 묻기 → 알림 주소 만들기 → 창고에 넣기 */
export async function enableReminder(client: SyncClient, session: Session, hour: number, store: Storage): Promise<Reminder> {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new SyncError('auth', '알림을 허용하지 않았어요. 아이폰 설정 → 알림 → 달콩이일본어에서 켤 수 있어요.')
  const reg = await registration()
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) }))
  const j = sub.toJSON()
  if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) throw new SyncError('server', '알림 주소를 만들지 못했어요.')
  const res = await client.rest(
    session,
    'POST',
    'push_subs?on_conflict=endpoint',
    { endpoint: j.endpoint, user_id: session.userId, p256dh: j.keys.p256dh, auth: j.keys.auth, notify_hour: hour },
    'resolution=merge-duplicates,return=minimal',
  )
  if (!res.ok) throw new SyncError('server', `알림을 켜지 못했어요. (${res.status})`)
  const r = { endpoint: j.endpoint, hour }
  keepReminder(store, r)
  return r
}

export async function setReminderHour(client: SyncClient, session: Session, r: Reminder, hour: number, store: Storage): Promise<Reminder> {
  const res = await client.rest(session, 'PATCH', subPath(r.endpoint), { notify_hour: hour }, 'return=minimal')
  if (!res.ok) throw new SyncError('server', `알림 시간을 바꾸지 못했어요. (${res.status})`)
  const next = { ...r, hour }
  keepReminder(store, next)
  return next
}

/** 알림 끄기: 창고에서 주소 지우기 → 폰의 알림 주소도 없애기 */
export async function disableReminder(client: SyncClient | null, session: Session | null, store: Storage): Promise<void> {
  const r = loadReminder(store)
  if (client && session && r) {
    await client.rest(session, 'DELETE', subPath(r.endpoint), undefined, 'return=minimal').catch(() => undefined)
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    const sub = await reg?.pushManager?.getSubscription()
    await sub?.unsubscribe()
  } catch {
    // 폰에서 못 지워도 창고 주소가 없으면 알림은 안 온다
  }
  keepReminder(store, null)
}

export async function sendTestReminder(client: SyncClient, session: Session): Promise<number> {
  const out = await client.invoke(session, 'send-reminders', { test: true })
  return Number(out.sent ?? 0)
}
