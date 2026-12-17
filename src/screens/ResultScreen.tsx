import Confetti from '../components/Confetti'
import Icon from '../components/Icon'
import Dalkong from '../components/Dalkong'
import type { Reward, SessionKind } from '../game/progress'
import { N5 } from '../game/mock'
import { PART_NAMES } from '../content/mock'

type Props = {
  kind: SessionKind
  reward: Reward
  correct: number
  total: number
  message: string
  onHome: () => void
}

const TITLES: Record<SessionKind, string> = {
  lesson: '레슨 완료',
  quest: '오늘의 퀘스트 완료',
  recovery: '하트 충전 완료',
  review: '복습 완료',
  retry: '오답 다시 풀기 완료',
  words: '단어 퀴즈 완료',
  weak: '약점 연습 완료',
  placement: '진단 테스트 결과',
  course: '오늘의 단어 완료',
  mock: '미니 모의고사 결과',
}

/** 진단 결과를 단계별로 묶기: 단계 이름, 유닛 수, 건너뛸 수 있는 유닛 수, 테스트가 일찍 끝나서 못 본 단계인지 */
function placementStages(units: NonNullable<Reward['placement']>['units']) {
  const groups: { stage: string; total: number; passed: number; blocked: boolean }[] = []
  for (const u of units) {
    const name = u.stage ?? u.title
    let g = groups.find((x) => x.stage === name)
    if (!g) groups.push((g = { stage: name, total: 0, passed: 0, blocked: true }))
    g.total += 1
    if (u.passed) g.passed += 1
    if (!u.blocked) g.blocked = false
  }
  return groups
}

export default function ResultScreen({ kind, reward, correct, total, message, onHome }: Props) {
  const levelUp = reward.levelAfter > reward.levelBefore
  const extended = reward.streakEvents.find((e) => e.kind === 'extended')
  const freezeEarned = reward.streakEvents.some((e) => e.kind === 'freeze-earned')

  if (kind === 'placement') {
    const units = reward.placement?.units ?? []
    return (
      <main className="screen result">
        <h1 className="title">{TITLES.placement}</h1>
        <p className="placement-score">
          {correct} / {total} 맞혔어요
        </p>
        <ul className="reward-list placement-list">
          {placementStages(units).map((g) => (
            <li key={g.stage} className={g.passed === g.total ? 'is-passed' : ''}>
              <span>{g.stage}</span>
              <strong>
                {g.passed === g.total ? '건너뛰기 가능' : g.passed > 0 ? `${g.total}개 중 ${g.passed}개 건너뛰기` : g.blocked ? '앞 단계부터' : '배워요'}
              </strong>
            </li>
          ))}
        </ul>
        {units.some((u) => u.blocked) && <p className="placement-note">한 단계에서 모르는 유닛이 2개 나오면 테스트를 거기서 끝내요. 그 뒤 단계는 앞 단계를 배운 다음에 차근차근 가요.</p>}
        <p className="placement-note">건너뛸 수 있는 레슨도 열려만 있어요. 직접 끝내야 별과 단계 완료 선물을 받아요.</p>
        <div className="result-coach">
          <Dalkong size={90} mood="happy" pose="point" className="mascot" />
          <div className="coach-bubble">{message}</div>
        </div>
        <button className="big-button" onClick={onHome}>
          학습 지도 보기
        </button>
      </main>
    )
  }

  if (kind === 'mock' && reward.mock) {
    const { result, estimate, parts, previous } = reward.mock
    const diff = previous ? result.correct - previous.correct : null
    const pct = (n: number, max: number) => `${Math.min(100, (n / max) * 100)}%`
    const sections = [
      { key: 'language', name: '언어지식·독해', score: estimate.language, ...N5.language },
      { key: 'listening', name: '청해', score: estimate.listening, ...N5.listening },
    ] as const
    return (
      <main className="screen result mock-result">
        {levelUp && (
          <div className="levelup" role="status">
            레벨 업 <strong>Lv.{reward.levelAfter}</strong>
          </div>
        )}
        <h1 className="title">{TITLES.mock}</h1>
        <section className="mock-band" aria-label={`예상 N5 점수 ${estimate.total}점, 180점 만점`}>
          <p className="mock-band-label">예상 N5 점수</p>
          <p className="mock-band-value">
            {estimate.total}
            <small> / {N5.total}점</small>
            <span className={`mock-pass ${estimate.passed ? 'is-pass' : ''}`}>{estimate.passed ? '합격선 넘음' : '합격선 아래'}</span>
          </p>
          <div className="mock-meter" aria-hidden="true">
            <span className={`mock-meter-fill ${estimate.passed ? 'is-pass' : ''}`} style={{ width: pct(estimate.total, N5.total) }} />
            <span className="mock-meter-line" style={{ left: pct(N5.pass, N5.total) }} />
          </div>
          <p className="mock-meter-text" aria-hidden="true">
            <span style={{ left: pct(N5.pass, N5.total) }}>합격 {N5.pass}</span>
          </p>
          <ul className="mock-sections">
            {sections.map((s) => (
              <li key={s.key} className={s.score < s.min ? 'is-low' : ''}>
                <span className="mock-section-name">{s.name}</span>
                <strong>
                  {s.score}
                  <small> / {s.max}</small>
                </strong>
                <span className="mock-section-min">최소 {s.min}점</span>
              </li>
            ))}
          </ul>
          <p className="mock-band-note">{estimate.note}</p>
        </section>
        <ul className="reward-list">
          <li>
            <span><Icon name="check" /> 맞힌 문제</span>
            <strong>
              {result.correct} / {result.total}
              {diff !== null && <small className={`mock-diff ${diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : ''}`}>{diff > 0 ? `지난번보다 +${diff}` : diff < 0 ? `지난번보다 ${diff}` : '지난번과 같아요'}</small>}
            </strong>
          </li>
          {parts.map((p) => (
            <li key={p.part}>
              <span><Icon name={p.part === 'listening' ? 'speaker' : 'book'} /> {PART_NAMES[p.part]}</span>
              <strong>{p.correct} / {p.total}</strong>
            </li>
          ))}
          <li>
            <span><Icon name="bolt" /> 얻은 경험치</span>
            <strong>+{reward.xp} XP</strong>
          </li>
          {extended && (
            <li>
              <span><Icon name="flame" /> 연속 학습</span>
              <strong>{extended.count}일째</strong>
            </li>
          )}
        </ul>
        <p className="placement-note">20문제로 잰 대략적인 눈금이에요. 진짜 JLPT N5는 문제가 훨씬 많고 점수 계산 방법도 달라서 점수가 다를 수 있어요.</p>
        <div className="result-coach">
          <Dalkong size={90} mood="happy" pose="point" className="mascot" />
          <div className="coach-bubble">{message}</div>
        </div>
        <button className="big-button" onClick={onHome}>
          계속
        </button>
      </main>
    )
  }

  const cleared = reward.stagesCleared ?? []

  return (
    <main className="screen result">
      <Confetti pieces={levelUp || (reward.stagesCleared ?? []).length > 0 ? 80 : 40} />
      {levelUp && (
        <div className="levelup" role="status">
          레벨 업 <strong>Lv.{reward.levelAfter}</strong>
        </div>
      )}
      <h1 className="title">{TITLES[kind]}</h1>
      {cleared.map((c) => (
        <div key={c.id} className="stage-clear" role="status">
          <span className="stage-clear-medal"><Icon name="trophy" /></span>
          <strong>{c.title} 완료!</strong>
          <span>
            선물: 경험치 +{c.xp}, 조개 +{c.shells}
            {c.freeze ? ', 보호권 +1' : ''}
          </span>
        </div>
      ))}

      <ul className="reward-list">
        <li>
          <span><Icon name="bolt" /> 얻은 경험치</span>
          <strong>+{reward.xp} XP</strong>
        </li>
        {kind !== 'recovery' && (
          <li>
            <span><Icon name="target" /> 한 번에 맞힘</span>
            <strong>
              {correct} / {total}
            </strong>
          </li>
        )}
        {reward.shells > 0 && (
          <li>
            <span><Icon name="shell" /> 모은 조개</span>
            <strong>+{reward.shells}</strong>
          </li>
        )}
        {reward.heartsGained > 0 && (
          <li>
            <span><Icon name="heart" /> 하트 회복</span>
            <strong>+{reward.heartsGained}</strong>
          </li>
        )}
        {extended && extended.kind === 'extended' && (
          <li>
            <span><Icon name="flame" /> 연속 학습</span>
            <strong>{extended.count}일째</strong>
          </li>
        )}
        {freezeEarned && (
          <li>
            <span><Icon name="ice" /> 보호권 선물</span>
            <strong>+1</strong>
          </li>
        )}
        {reward.questCompletedNow && (
          <li>
            <span><Icon name="gift" /> 퀘스트 보너스</span>
            <strong>포함</strong>
          </li>
        )}
      </ul>

      <div className="result-coach">
        <Dalkong size={96} mood="happy" pose="cheer" className="mascot" />
        <div className="coach-bubble">{message}</div>
      </div>

      <button className="big-button" onClick={onHome}>
        계속
      </button>
    </main>
  )
}
