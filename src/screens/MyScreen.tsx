import MicTest from '../components/MicTest'
import Icon, { type IconName } from '../components/Icon'
import { useEffect, useState } from 'react'
import BackupPanel from '../components/BackupPanel'
import Dalkong from '../components/Dalkong'
import Ja from '../components/Ja'
import ResetPanel from '../components/ResetPanel'
import AccountPanel from '../components/AccountPanel'
import ReminderPanel from '../components/ReminderPanel'
import SecurityPanel from '../components/SecurityPanel'
import type { SyncApi } from '../sync/useSync'
import UpdatePanel from '../components/UpdatePanel'
import { levelInfo } from '../game/level'
import { shellBalance } from '../game/shop'
import { studyDays } from '../game/stats'
import { allVoices, currentVoice, japaneseVoiceList, onVoicesChanged, speak, speechSupported, voiceKey } from '../sound/speech'
import type { SaveData } from '../storage/save'
import { installNote, phoneKind, soundHelp, voiceHelp } from '../device.ts'

type SettingKey = 'sound' | 'autoSpeak' | 'slowSpeak' | 'furigana'
type Props = {
  save: SaveData
  installed: boolean
  onToggle: (key: SettingKey) => void
  /** 일본어 목소리 직접 고르기 (undefined = 자동) */
  onChooseVoice: (voice: string | undefined) => void
  /** 친구 랭킹 참여 켜기/끄기 */
  onToggleLeague: () => void
  onBackedUp: (next: SaveData) => void
  onRestore: (data: SaveData) => void
  canUndoRestore: boolean
  onUndoRestore: () => void
  onOpenShop: () => void
  sync: SyncApi
  onReset: () => void
}

/** 마이: 내 기록 + 설정 + 앱 정보 */
export default function MyScreen({ save, installed, onToggle, onChooseVoice, onToggleLeague, onBackedUp, onRestore, canUndoRestore, onUndoRestore, onOpenShop, onReset, sync }: Props) {
  const lv = levelInfo(save.xp)
  const firstTries = save.history.filter((r) => !r.retry)
  const rate = firstTries.length ? Math.round((firstTries.filter((r) => r.ok).length / firstTries.length) * 100) : 0
  const stats = [
    { icon: 'flame' as IconName, label: '연속', value: `${save.streak.count}일`, sub: `최고 ${save.streak.best}일` },
    { icon: 'ice' as IconName, label: '보호권', value: `${save.streak.freezes}개`, sub: '7일마다 +1' },
    { icon: 'calendar' as IconName, label: '공부일', value: `${studyDays(save.history).size}일`, sub: '전체' },
    { icon: 'pencil' as IconName, label: '푼 문제', value: `${save.history.length}개`, sub: '전체' },
    { icon: 'target' as IconName, label: '정답률', value: `${rate}%`, sub: '처음 시도' },
    { icon: 'star' as IconName, label: '레슨', value: `${Object.keys(save.lessons).length}개`, sub: '완료' },
  ]
  return (
    <>
      <section className="profile-card">
        <Dalkong size={84} mood="happy" withBg />
        <div>
          <p className="profile-level">Lv.{lv.level}</p>
          <p className="small-note">
            모은 경험치 {save.xp} XP · 다음 레벨까지 {lv.needed - lv.current} XP
          </p>
          <div className="xp-bar big">
            <div className="xp-fill" style={{ width: `${(lv.current / lv.needed) * 100}%` }} />
          </div>
        </div>
      </section>

      <button className="big-button shop-open" onClick={onOpenShop}>
        <Icon name="shell" /> 조개 상점, 달콩이 꾸미기 <span className="shop-open-count">{shellBalance(save)}개</span>
      </button>

      <section className="stat-grid" aria-label="내 기록">
        {stats.map((s) => (
          <div key={s.label} className="stat-box">
            <span className="stat-box-label">
              <Icon name={s.icon} /> {s.label}
            </span>
            <b>{s.value}</b>
            {s.sub && <span className="stat-box-sub">{s.sub}</span>}
          </div>
        ))}
      </section>

      <section className="setting-card">
        <h2>설정</h2>
        <Switch label="효과음" on={save.settings.sound} onClick={() => onToggle('sound')} />
        <Switch label="후리가나" on={save.settings.furigana !== false} onClick={() => onToggle('furigana')} />
        <p className="setting-help">
          <Ja text="{学生|がくせい}" /> 처럼 한자 위에 작은 가나로 읽는 법을 보여 줘요. 익숙해지면 꺼 보세요.
        </p>
        <Switch label="정답 자동으로 읽기" on={save.settings.autoSpeak ?? false} onClick={() => onToggle('autoSpeak')} />
        <Switch label="천천히 읽기" on={save.settings.slowSpeak ?? false} onClick={() => onToggle('slowSpeak')} />
        <VoiceCheck chosen={save.settings.voice} onChoose={onChooseVoice} />
        {sync.loginId && (
          <>
            <Switch label="친구 랭킹에 참여" on={save.settings.leagueOff !== true} onClick={onToggleLeague} />
            <p className="setting-help">홈의 주간 랭킹에 내 아이디와 이번 주 경험치가 보여요. 끄면 랭킹에서 빠져요.</p>
          </>
        )}
      </section>

      <MicTest installed={installed} />

      <AccountPanel sync={sync} />

      <ReminderPanel key={sync.loginId ?? "none"} sync={sync} installed={installed} />

      <SecurityPanel key={sync.loginId ?? 'none'} sync={sync} />

      <BackupPanel save={save} onBackedUp={onBackedUp} onRestore={onRestore} canUndo={canUndoRestore} onUndo={onUndoRestore} />

      <section className="setting-card">
        <h2>앱 정보</h2>
        {!installed && installNote(phoneKind()) && <p className="small-note">{installNote(phoneKind())}</p>}
        <UpdatePanel />
      </section>

      <ResetPanel onReset={onReset} canUndo={canUndoRestore} onUndo={onUndoRestore} />
    </>
  )
}

function Switch({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button className="setting-row" role="switch" aria-checked={on} onClick={onClick}>
      <span>{label}</span>
      <span className={on ? 'switch is-on' : 'switch'} aria-hidden="true">
        <span />
      </span>
    </button>
  )
}

const SAMPLE = 'こんにちは。いっしょににほんごをべんきょうしましょう。'

/** 일본어 목소리 시험하기 + 직접 고르기 */
function VoiceCheck({ chosen, onChoose }: { chosen?: string; onChoose: (voice: string | undefined) => void }) {
  const [, setTick] = useState(0)
  useEffect(() => onVoicesChanged(() => setTick((t) => t + 1)), [])
  if (!speechSupported()) {
    return <p className="small-note voice-note">이 브라우저는 일본어 읽어 주기를 지원하지 않아요.</p>
  }
  const voice = currentVoice()
  const list = japaneseVoiceList(allVoices())
  return (
    <div className="voice-check">
      <button className="big-button soft" onClick={() => speak(SAMPLE)}>
        <Icon name="speaker" /> 일본어 목소리 들어 보기
      </button>
      <p className="small-note voice-note">
        {voice ? `지금 목소리: ${voice.name} (${voice.lang})` : '일본어 목소리를 찾지 못했어요. 아래 안내대로 폰에 일본어 목소리를 넣어 주세요.'}
      </p>
      {!voice && (
        <p className="small-note">{voiceHelp(phoneKind())}</p>
      )}
      <p className="small-note">{soundHelp(phoneKind())}</p>
      {list.length > 0 && (
        <details className="voice-picker">
          <summary>목소리 직접 고르기 (이 폰에서 찾은 일본어 목소리 {list.length}개)</summary>
          <p className="small-note">누르면 그 목소리로 들려주고, 앞으로 그 목소리로 읽어요.</p>
          <ul>
            <li>
              <button className={`voice-option ${!chosen ? 'is-on' : ''}`} onClick={() => onChoose(undefined)}>
                <span>자동으로 고르기 (추천)</span>
                {!chosen && <Icon name="check" />}
              </button>
            </li>
            {list.map((v) => {
              const key = voiceKey(v)
              const on = chosen === key
              return (
                <li key={key}>
                  <button
                    className={`voice-option ${on ? 'is-on' : ''}`}
                    onClick={() => {
                      onChoose(key)
                      speak(SAMPLE, { voice: v })
                    }}
                  >
                    <span>
                      {v.name} <small>({v.lang})</small>
                    </span>
                    {on && <Icon name="check" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </details>
      )}
    </div>
  )
}
