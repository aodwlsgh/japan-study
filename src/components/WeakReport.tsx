import type { Lesson } from '../content/types'
import { REPORT_MIN_TOTAL, strongAreas, weakAreas, WEAK_PRACTICE_SIZE, type AreaStat } from '../game/weakness'
import type { SaveData } from '../storage/save'
import Dalkong from './Dalkong'

type Props = {
  save: SaveData
  /** 처음 푼 일반 문제 수 */
  totalAnswers: number
  lessonStats: AreaStat[]
  typeStats: AreaStat[]
  findLesson: (id: string) => Lesson | undefined
  onPractice: (lesson: Lesson) => void
  onOpenCards: (lesson: Lesson) => void
}

const pct = (r: number) => `${Math.round(r * 100)}%`

/** 리뷰 탭: 약점 리포트 */
export default function WeakReport({ save, totalAnswers, lessonStats, typeStats, findLesson, onPractice, onOpenCards }: Props) {
  if (totalAnswers < REPORT_MIN_TOTAL) {
    return (
      <section className="setting-card weak-card">
        <h2>약점 리포트</h2>
        <p className="small-note weak-wait">
          문제를 {REPORT_MIN_TOTAL}개 이상 풀면 달콩이가 약한 곳을 찾아 줘요. (지금 {totalAnswers}개)
        </p>
        <div className="xp-bar">
          <div className="xp-fill" style={{ width: `${(totalAnswers / REPORT_MIN_TOTAL) * 100}%` }} />
        </div>
      </section>
    )
  }
  const weak = weakAreas(lessonStats).slice(0, 3)
  const strong = strongAreas(lessonStats)[0]
  const weakType = weakAreas(typeStats)[0]
  return (
    <section className="setting-card weak-card">
      <h2>약점 리포트</h2>
      <div className="weak-coach">
        <Dalkong size={56} mood={weak.length ? 'normal' : 'happy'} pose="point" />
        <p>
          {weak.length
            ? `'${weak[0].title}'에서 자주 틀려요. 카드를 다시 보고 같이 연습해 봐요!`
            : '눈에 띄는 약점이 없어요! 지금처럼만 하면 돼요'}
        </p>
      </div>

      {weak.length > 0 && (
        <ul className="weak-list">
          {weak.map((a) => {
            const lesson = findLesson(a.id)
            if (!lesson) return null
            const bm = save.bookmarks[`weak:${a.id}`]
            return (
              <li key={a.id} className="weak-item">
                <div className="weak-item-head">
                  <b>{a.title}</b>
                  <span className="weak-rate">
                    정답률 {pct(a.rate)} <small>(최근 {a.total}개 중 {a.correct}개)</small>
                  </span>
                </div>
                <Meter rate={a.rate} />
                <div className="weak-buttons">
                  {lesson.cards?.length ? (
                    <button className="big-button soft" onClick={() => onOpenCards(lesson)}>
                      카드 다시 보기
                    </button>
                  ) : null}
                  <button className="big-button" onClick={() => onPractice(lesson)}>
                    {bm ? `이어서 (${bm.answeredCount}/${bm.total})` : `약점 연습 (${Math.min(WEAK_PRACTICE_SIZE, lesson.questions.length)}문제)`}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {strong && <p className="weak-strong">잘하는 곳: {strong.title} ({pct(strong.rate)})</p>}

      {typeStats.length > 0 && (
        <div className="type-stats">
          <h3>문제 유형별 정답률</h3>
          {typeStats.map((t) => (
            <div key={t.id} className={`type-row ${weakType?.id === t.id ? 'is-weak' : ''}`}>
              <span className="type-name">{t.title}</span>
              {t.total >= 5 ? <Meter rate={t.rate} /> : <div className="meter" aria-label="아직 문제가 적어요" role="img" />}
              <span className="type-pct">{t.total >= 5 ? pct(t.rate) : '–'}</span>
            </div>
          ))}
          {weakType && <p className="small-note">{weakType.title} 문제가 조금 약해요. 리뷰 테스트와 오답노트로 자주 만나 봐요.</p>}
          <p className="small-note">유형마다 최근 20문제로 계산해요. 5문제 미만은 '–'로 보여요.</p>
        </div>
      )}
    </section>
  )
}

function Meter({ rate }: { rate: number }) {
  const level = rate < 0.7 ? 'low' : rate < 0.85 ? 'mid' : 'high'
  return (
    <div className="meter" role="img" aria-label={`정답률 ${pct(rate)}`}>
      <div className={`meter-fill meter-${level}`} style={{ width: `${Math.max(4, rate * 100)}%` }} />
    </div>
  )
}
