import { levelInfo } from '../game/level'
import Icon from './Icon'

type Props = {
  streak: number
  freezes: number
  hearts: number
  xp: number
}

/** 화면 맨 위: 연속일 · 보호권 · 하트 · 레벨 (효과음 켜고 끄기는 마이 > 설정) */
export default function StatusBar({ streak, freezes, hearts, xp }: Props) {
  const lv = levelInfo(xp)
  const pct = Math.floor((lv.current / lv.needed) * 100)
  return (
    <header className="topbar">
      <div className="tb-item" aria-label={`연속 ${streak}일째`}>
        <Icon name="flame" size={1.15} dim={streak === 0} className="tb-icon" />
        <span className="tb-long">
          연속 <b>{streak}</b>일째
        </span>
        <span className="tb-short">
          <b>{streak}</b>일
        </span>
      </div>
      <span className="tb-sep" aria-hidden="true" />
      <div className="tb-item" aria-label={`보호권 ${freezes}개`}>
        <Icon name="ice" size={1.1} dim={freezes === 0} className="tb-icon" />
        <b>{freezes}</b>
      </div>
      <div className="tb-item" aria-label={`하트 ${hearts}개`}>
        <Icon name="heart" size={1.1} className="tb-icon" />
        <b>{hearts}</b>
      </div>
      <span className="tb-sep" aria-hidden="true" />
      <div className="tb-level" aria-label={`레벨 ${lv.level}, 다음 레벨까지 ${pct}%`}>
        <b>Lv.{lv.level}</b>
        <div className="xp-bar">
          <div className="xp-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="tb-pct">{pct}%</span>
      </div>
    </header>
  )
}
