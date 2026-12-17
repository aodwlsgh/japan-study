import { useState } from 'react'
import { SyncError } from '../sync/client'
import {
  DEFAULT_HOUR,
  REMINDER_HOURS,
  disableReminder,
  enableReminder,
  hourLabel,
  loadReminder,
  pushSupport,
  sendTestReminder,
  setReminderHour,
  type Reminder,
} from '../sync/push'
import type { SyncApi } from '../sync/useSync'
import { notifySettingsPath, phoneKind } from '../device.ts'

/** 마이 탭: 오늘 공부를 안 했으면 정한 시간에 알림 받기 */
export default function ReminderPanel({ sync, installed }: { sync: SyncApi; installed: boolean }) {
  const [reminder, setReminder] = useState<Reminder | null>(() => loadReminder(window.localStorage))
  const [hour, setHour] = useState(reminder?.hour ?? DEFAULT_HOUR)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!sync.configured) return null
  const support = pushSupport(installed)

  const act = async (fn: () => Promise<string | null>) => {
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      setNote(await fn())
    } catch (e) {
      setError(e instanceof SyncError ? e.message : '알림 설정을 하지 못했어요. 잠시 뒤 다시 해 주세요.')
    } finally {
      setBusy(false)
    }
  }
  const session = async () => {
    const s = await sync.freshSession()
    if (!s || !sync.client) throw new SyncError('auth', '먼저 위의 기기 연결에서 로그인해 주세요.')
    return { s, client: sync.client }
  }

  const turnOn = () =>
    act(async () => {
      const { s, client } = await session()
      setReminder(await enableReminder(client, s, hour, window.localStorage))
      return '알림을 켰어요! 아래 "테스트 알림"으로 잘 오는지 확인해 보세요.'
    })
  const changeHour = (h: number) => {
    setHour(h)
    if (!reminder) return
    void act(async () => {
      const { s, client } = await session()
      setReminder(await setReminderHour(client, s, reminder, h, window.localStorage))
      return `${hourLabel(h)}로 바꿨어요.`
    })
  }
  const test = () =>
    act(async () => {
      const { s, client } = await session()
      const sent = await sendTestReminder(client, s)
      return sent > 0 ? '테스트 알림을 보냈어요. 몇 초 안에 와요.' : '이 폰의 알림 주소를 찾지 못했어요. 알림을 껐다가 다시 켜 주세요.'
    })
  const turnOff = () =>
    act(async () => {
      const s = await sync.freshSession().catch(() => null)
      await disableReminder(sync.client, s, window.localStorage)
      setReminder(null)
      return '알림을 껐어요.'
    })

  return (
    <section className="setting-card reminder-card" aria-labelledby="reminder-title">
      <h2 id="reminder-title">공부 알림</h2>
      {!sync.loginId ? (
        <p className="small-note">위의 기기 연결에서 로그인하면 알림을 켤 수 있어요.</p>
      ) : support === 'not-installed' ? (
        <p className="small-note">아이폰은 홈 화면 아이콘으로 연 앱에서만 알림을 켤 수 있어요.</p>
      ) : support === 'unsupported' ? (
        <p className="small-note">이 폰(브라우저)은 알림을 지원하지 않아요.</p>
      ) : support === 'denied' && !reminder ? (
        <p className="small-note">알림이 막혀 있어요. {notifySettingsPath(phoneKind())}을 켜고 앱을 다시 열어 주세요.</p>
      ) : (
        <div className="reminder-body">
          <p className="small-note">
            {reminder
              ? `매일 ${hourLabel(reminder.hour)}에 알려 줄게요. 그날 공부를 했으면 보내지 않아요.`
              : '오늘 공부를 안 했으면 정한 시간에 달콩이가 알려 줘요. 하루 한 번만 와요.'}
          </p>
          <label className="field">
            <span>알림 시간</span>
            <select value={hour} onChange={(e) => changeHour(Number(e.target.value))} disabled={busy}>
              {REMINDER_HOURS.map((h) => (
                <option key={h} value={h}>
                  {hourLabel(h)}
                </option>
              ))}
            </select>
          </label>
          {reminder ? (
            <div className="backup-buttons">
              <button className="big-button soft" onClick={test} disabled={busy}>
                테스트 알림
              </button>
              <button className="big-button soft" onClick={turnOff} disabled={busy}>
                알림 끄기
              </button>
            </div>
          ) : (
            <button className="big-button" onClick={turnOn} disabled={busy}>
              {busy ? '잠깐만요…' : '알림 켜기'}
            </button>
          )}
        </div>
      )}
      {note && (
        <p className="backup-note" role="status">
          {note}
        </p>
      )}
      {error && (
        <p className="backup-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
