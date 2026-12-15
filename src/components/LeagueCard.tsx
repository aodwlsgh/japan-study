import { useEffect, useState } from 'react'
import Icon from './Icon'
import { daysLeftInWeek, inLeague, weekStart, weekXp, withMyXp, type LeagueRow } from '../game/league'
import type { SaveData } from '../storage/save'

type Props = {
  save: SaveData
  /** 오늘 날짜 이름표 (새벽 4시 기준) */
  today: string
  /** 내 아이디 (로그인 안 했으면 null) */
  loginId: string | null
  /** 창고에서 이번 주 순위표 받아 오기 */
  load: (weekStart: string) => Promise<LeagueRow[]>
  /** 바뀌면 순위표를 다시 받아 온다 (동기화가 끝난 시각 등) */
  refreshKey?: string | null
  onOpenSettings: () => void
}

const SHOW = 5

/** 홈 탭: 이번 주 친구 랭킹 (아이디와 이번 주 경험치만) */
export default function LeagueCard({ save, today, loginId, load, refreshKey, onOpenSettings }: Props) {
  const week = weekStart(today)
  const joined = inLeague(save)
  const [rows, setRows] = useState<LeagueRow[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [all, setAll] = useState(false)

  useEffect(() => {
    if (!loginId || !joined) return
    let alive = true
    load(week)
      .then((r) => {
        if (!alive) return
        setRows(r)
        setFailed(false)
      })
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [loginId, joined, week, load, refreshKey])

  const myXp = weekXp(save, today)
  const left = daysLeftInWeek(today)
  const head = (
    <div className="league-head">
      <h2>
        <Icon name="trophy" /> 이번 주 친구 랭킹
      </h2>
      <span className="league-left">{left === 1 ? '오늘 밤 마감' : `${left}일 남음`}</span>
    </div>
  )

  if (!loginId) return null
  if (!joined) {
    return (
      <section className="league-card is-off" aria-label="이번 주 친구 랭킹">
        {head}
        <p className="league-note">랭킹에서 빠져 있어요. 이번 주 내 경험치는 {myXp} XP예요.</p>
        <button className="league-more" onClick={onOpenSettings}>
          마이 탭에서 다시 켜기 <Icon name="chevron" size={0.85} />
        </button>
      </section>
    )
  }

  const list = rows ? withMyXp(rows, loginId, myXp) : null
  const myRank = list ? list.findIndex((r) => r.me) + 1 : 0
  const shown = list ? (all ? list : list.slice(0, SHOW)) : []
  const meHidden = list !== null && !all && myRank > SHOW
  return (
    <section className="league-card" aria-label="이번 주 친구 랭킹">
      {head}
      {list === null ? (
        <p className="league-note">{failed ? `인터넷이 연결되면 순위를 볼 수 있어요. 이번 주 내 경험치는 ${myXp} XP예요.` : '순위를 받아 오는 중이에요.'}</p>
      ) : (
        <>
          <p className="league-summary">
            {list.length === 1 ? '아직 혼자예요. 친구에게 앱을 알려 주세요!' : `${list.length}명 중 ${myRank}등`}
          </p>
          <ol className="league-list">
            {shown.map((r, i) => (
              <LeagueItem key={r.loginId} row={r} rank={i + 1} />
            ))}
            {meHidden && (
              <>
                <li className="league-gap" aria-hidden="true">
                  ⋯
                </li>
                <LeagueItem row={list[myRank - 1]} rank={myRank} />
              </>
            )}
          </ol>
          {list.length > SHOW && (
            <button className="league-more" onClick={() => setAll(!all)}>
              {all ? '접기' : `전체 ${list.length}명 보기`}
            </button>
          )}
        </>
      )}
      <p className="league-foot">월요일 새벽 4시에 모두 0 XP에서 다시 시작해요.</p>
    </section>
  )
}

function LeagueItem({ row, rank }: { row: LeagueRow; rank: number }) {
  return (
    <li className={`league-row ${row.me ? 'is-me' : ''} ${rank <= 3 ? `is-top${rank}` : ''}`}>
      <span className="league-rank">{rank}</span>
      <span className="league-id">
        {row.loginId}
        {row.me && <small> (나)</small>}
      </span>
      <span className="league-xp">{row.xp} XP</span>
    </li>
  )
}
