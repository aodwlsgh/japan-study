import Dalkong from '../components/Dalkong'
import { addDays } from '../game/stats'
import { boxCounts, MASTERED_BOX, type ReviewCard } from '../game/review'
import type { SaveData } from '../storage/save'
import type { ReactNode } from 'react'

type Props = {
  save: SaveData
  today: string
  dueCount: number
  cards: Map<string, ReviewCard>
  onStartReview: () => void
  /** 따라 말할 수 있는 문장 수 (0이면 버튼 대신 안내) */
  speakCount: number
  onStartSpeak: () => void
  /** 약점 리포트 (기억 상자 위에 보여 줌) */
  report?: ReactNode
  /** 단어 코스 카드 (맨 위) */
  course?: ReactNode
  /** 미니 모의고사 카드 (오늘의 복습 아래) */
  mock?: ReactNode
}

const BOX_LABELS = ['1일', '3일', '7일', '14일', '30일']

/** 리뷰 테스트: 복습 날이 된 문제 풀기 + 기억 상자 */
export default function ReviewScreen({ save, today, dueCount, cards, onStartReview, speakCount, onStartSpeak, report, course, mock }: Props) {
  const bm = save.bookmarks.review
  const counts = boxCounts(cards)
  const upcoming = [...cards.values()].filter((c) => c.due !== null && c.due > today).map((c) => c.due!)
  const nextDay = upcoming.length ? upcoming.reduce((a, b) => (a < b ? a : b)) : null
  const nextCount = upcoming.filter((d) => d === nextDay).length

  return (
    <>
      <div className="page-head">
        <h1>리뷰 테스트</h1>
        <p>잊어버릴 때쯤 다시 풀면 오래 기억해요</p>
      </div>

      {course}

      {dueCount > 0 || bm ? (
        <section className="mission-card review-card">
          <p className="mission-label">오늘의 복습</p>
          <h2>{bm ? `복습 ${bm.answeredCount}/${bm.total}` : `복습할 문제 ${dueCount}개`}</h2>
          <p className="mission-sub">틀려도 하트가 줄지 않아요. 맞히면 하트 +1</p>
          <button className="big-button" onClick={onStartReview}>
            {bm ? '이어서 하기' : '복습 시작'} <span aria-hidden="true">›</span>
          </button>
        </section>
      ) : (
        <div className="empty">
          <Dalkong size={110} mood="happy" pose="read" />
          <p>
            <b>오늘 복습 끝</b>
          </p>
          <p className="small-note">
            {nextDay
              ? `다음 복습: ${nextDay === addDays(today, 1) ? '내일' : nextDay.slice(5).replace('-', '월 ') + '일'} ${nextCount}개`
              : '문제를 풀면 복습 일정이 자동으로 생겨요'}
          </p>
        </div>
      )}

      {mock}

      <section className="mission-card speak-entry">
        <p className="mission-label">따라 말하기</p>
        <h2>배운 문장 5개 소리 내어 말하기</h2>
        <p className="mission-sub">마이크를 누르고 말하면 달콩이가 알아들은 단어를 초록색으로 보여 줘요. 하트는 줄지 않아요.</p>
        {speakCount > 0 ? (
          <button className="big-button" onClick={onStartSpeak}>
            말하기 시작 <span aria-hidden="true">›</span>
          </button>
        ) : (
          <p className="small-note">레슨을 하나 풀면 그 문장으로 말하기 연습을 할 수 있어요.</p>
        )}
      </section>

      {report}

      <section className="setting-card">
        <h2>기억 상자</h2>
        <p className="small-note">맞힐 때마다 오른쪽 칸으로 옮겨 가고, 틀리면 맨 왼쪽(1일) 칸으로 돌아와요.</p>
        <ol className="boxes">
          {BOX_LABELS.map((label, i) => (
            <li key={label} className="box">
              <b>{counts[i]}</b>
              <span>{label} 뒤</span>
            </li>
          ))}
          <li className="box is-master">
            <b>{counts[MASTERED_BOX]}</b>
            <span>졸업</span>
          </li>
        </ol>
      </section>
    </>
  )
}
