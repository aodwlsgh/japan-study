import type { CourseLevelProgress } from '../game/course'

type Props = {
  /** 오늘 새로 배울 단어 수 (0이면 오늘 몫은 끝) */
  newCount: number
  /** 다시 풀 단어 수 */
  dueCount: number
  /** 멈춘 확인 퀴즈 (있으면 이어 풀기만 보여 준다) */
  paused: { answered: number; total: number } | null
  progress: CourseLevelProgress[]
  onLearn: () => void
  onQuiz: () => void
}

/** 리뷰 탭 맨 위: 단어 코스 (매일 새 단어 10개 + 복습) */
export default function CourseCard({ newCount, dueCount, paused, progress, onLearn, onQuiz }: Props) {
  const seen = progress.reduce((n, p) => n + p.seen, 0)
  const total = progress.reduce((n, p) => n + p.total, 0)
  const done = !paused && newCount === 0 && dueCount === 0

  return (
    <section className={`mission-card course-card ${done ? 'is-done' : ''}`}>
      <p className="mission-label">단어 코스</p>
      {paused ? (
        <>
          <h2>단어 퀴즈 {paused.answered}/{paused.total}</h2>
          <p className="mission-sub">멈춘 곳부터 이어서 풀어요.</p>
          <button className="big-button" onClick={onQuiz}>
            이어서 하기 <span aria-hidden="true">›</span>
          </button>
        </>
      ) : newCount > 0 ? (
        <>
          <h2>오늘의 새 단어 {newCount}개</h2>
          <p className="mission-sub">
            뜻과 예문을 보고, 바로 퀴즈로 확인해요.{dueCount > 0 && ` 복습할 단어 ${dueCount}개도 함께 나와요.`}
          </p>
          <button className="big-button" onClick={onLearn}>
            단어 배우기 <span aria-hidden="true">›</span>
          </button>
        </>
      ) : dueCount > 0 ? (
        <>
          <h2>복습할 단어 {dueCount}개</h2>
          <p className="mission-sub">잊을 때쯤 다시 풀면 오래 기억해요. 틀려도 하트가 줄지 않아요.</p>
          <button className="big-button" onClick={onQuiz}>
            단어 복습 <span aria-hidden="true">›</span>
          </button>
        </>
      ) : (
        <>
          <h2>오늘 단어 공부 끝</h2>
          <p className="mission-sub">{seen < total ? '내일 새 단어 10개가 열려요.' : '코스의 단어를 모두 배웠어요!'}</p>
        </>
      )}

      <div className="course-progress" aria-label={`배운 단어 ${seen}개, 전체 ${total}개`}>
        <p className="course-total">
          배운 단어 <b>{seen}</b> / {total}
        </p>
        <ul className="course-levels">
          {progress.map((p) => (
            <li key={p.id}>
              <span className="course-level-name">{p.title}</span>
              <span className="course-bar" aria-hidden="true">
                <span className="course-bar-seen" style={{ width: `${(p.seen / p.total) * 100}%` }} />
                <span className="course-bar-mastered" style={{ width: `${(p.mastered / p.total) * 100}%` }} />
              </span>
              <span className="course-level-count">
                {p.seen}/{p.total}
              </span>
            </li>
          ))}
        </ul>
        <p className="small-note course-legend">
          <span className="legend-dot is-seen" aria-hidden="true" /> 배움 <span className="legend-dot is-mastered" aria-hidden="true" /> 다 외움(30일 복습까지 통과)
        </p>
      </div>
    </section>
  )
}
