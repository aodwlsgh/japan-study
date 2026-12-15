import type { MockResult } from '../storage/save'

type Props = {
  /** 멈춘 모의고사 (있으면 이어 풀기) */
  paused: { answered: number; total: number } | null
  /** 지금까지 본 결과 (오래된 것부터) */
  results: MockResult[]
  bandOf: (r: MockResult) => string
  /** 다음에 볼 회차 이름 */
  nextTitle: string
  onStart: () => void
}

/** 리뷰 탭: 미니 모의고사 (토익 모양 20문제 + 예상 점수대) */
export default function MockCard({ paused, results, bandOf, nextTitle, onStart }: Props) {
  const last = results.at(-1)
  const recent = results.slice(-5)

  return (
    <section className="mission-card mock-card">
      <p className="mission-label">미니 모의고사</p>
      {paused ? (
        <>
          <h2>
            모의고사 {paused.answered}/{paused.total}
          </h2>
          <p className="mission-sub">멈춘 곳부터 이어서 풀어요.</p>
        </>
      ) : last ? (
        <>
          <h2>예상 {bandOf(last)}</h2>
          <p className="mission-sub">
            지난번 {last.total}문제 중 {last.correct}개 맞혔어요. 다음 차례: {nextTitle}
          </p>
        </>
      ) : (
        <>
          <h2>지금 실력 재 보기</h2>
          <p className="mission-sub">토익 모양 20문제 · 약 10분. 듣기 10 + 읽기 10문제로 예상 점수대를 알려 줘요. 하트는 줄지 않아요.</p>
        </>
      )}

      {recent.length > 1 && (
        <ol className="mock-history" aria-label="최근 모의고사 맞힌 수">
          {recent.map((r) => (
            <li key={`${r.id}@${r.at}`}>
              <span className="mock-history-bar" style={{ height: `${Math.max(8, (r.correct / r.total) * 100)}%` }} />
              <span className="mock-history-num">{r.correct}</span>
            </li>
          ))}
        </ol>
      )}

      <button className={`big-button ${last && !paused ? 'soft' : ''}`} onClick={onStart}>
        {paused ? '이어서 하기' : last ? `${nextTitle} 보기` : '모의고사 시작'} <span aria-hidden="true">›</span>
      </button>
    </section>
  )
}
