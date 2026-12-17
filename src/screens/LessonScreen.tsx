import { useEffect, useMemo, useState } from 'react'
import Icon from '../components/Icon'
import ChoiceAnswer from '../components/ChoiceAnswer'
import CoachBubble from '../components/CoachBubble'
import ConceptCards from '../components/ConceptCards'
import StoryReader from '../components/StoryReader'
import OrderAnswer from '../components/OrderAnswer'
import WriteAnswer from '../components/WriteAnswer'
import { checkEssay, hasUnknownKanji } from '../engine/write'
import SpeakButton from '../components/SpeakButton'
import Ja, { JaTappable } from '../components/Ja'
import type { CoachLines, Lesson, Question, Story } from '../content/types'
import { plainJa } from '../content/ja'
import { usesHearts as kindUsesHearts, type SessionKind } from '../game/progress'
import { playSfx } from '../sound/sfx'
import { speak, speechSupported } from '../sound/speech'
import { answerSpeech, correctAnswerText, pick, questionSpeech, shuffleOrder, shuffleWords, type UserAnswer } from '../engine/grade'
import { currentQuestion, goNext, progress, submitAnswer, type AnswerRecord, type SessionState } from '../engine/session'

type Props = {
  kind: SessionKind
  /** 처음 시작하거나 책갈피에서 이어 가는 상태 */
  initialSession: SessionState
  coach: CoachLines
  hearts: number
  sound: boolean
  /** 답을 확인하면 정답 일본어를 자동으로 읽어 줄지 */
  autoSpeak: boolean
  /** 문제 하나를 풀 때마다 (바로 저장) */
  onAnswered: (record: AnswerRecord, session: SessionState) => void
  onFinish: (session: SessionState) => void
  /** 다음 문제로 넘어가기 전에 판을 일찍 끝낼지 (수준 진단 테스트: 모르는 유닛이 많으면 끝) */
  shouldStop?: () => boolean
  onQuit: () => void
  /** 하트가 0이 됐을 때 */
  onHeartsOut: () => void
  /** 레슨일 때 그 레슨 (처음 시작하면 설명 카드부터 보여 줌) */
  lesson?: Lesson
  /** 문제가 들어 있는 레슨 찾기 (📖 설명 다시 보기용) */
  lessonOf: (questionId: string) => Lesson | undefined
}

export default function LessonScreen(props: Props) {
  const { kind, initialSession, coach, hearts, sound, autoSpeak, onAnswered, onFinish, shouldStop, onQuit, onHeartsOut, lesson, lessonOf } = props
  const [session, setSession] = useState(initialSession)
  // 설명 카드: 레슨을 처음 시작할 때(아직 한 문제도 안 풀었을 때) 자동으로 보여 준다
  const [cards, setCards] = useState<{ lesson: Lesson; mode: 'start' | 'peek' } | null>(() =>
    kind === 'lesson' && (lesson?.cards?.length || lesson?.story) && initialSession.answeredCount === 0 ? { lesson, mode: 'start' } : null,
  )
  const usesHearts = kindUsesHearts(kind)
  // 문제가 바뀔 때마다 고른 답을 초기화하기 위해 "몇 번째로 푸는 중인지"를 열쇠로 쓴다
  const turn = session.answeredCount - (session.phase === 'feedback' ? 1 : 0)
  const question = currentQuestion(session)
  const [coachLine, setCoachLine] = useState('')

  if (!question) return null
  const cardsLesson = lessonOf(question.id)
  // 수준 진단 테스트에서는 설명 카드를 열 수 없다 (실력을 재는 중이니까)
  const canPeek = kind !== 'placement' && Boolean(cardsLesson?.cards?.length || cardsLesson?.story)

  if (cards?.mode === 'start') {
    return cards.lesson.story ? (
      <StoryReader lesson={cards.lesson} mode="start" onDone={() => setCards(null)} onQuit={onQuit} />
    ) : (
      <ConceptCards lesson={cards.lesson} mode="start" onDone={() => setCards(null)} onQuit={onQuit} />
    )
  }

  const check = (answer: UserAnswer) => {
    const next = submitAnswer(session, answer, new Date())
    setCoachLine(pick(next.lastCorrect ? coach.praise : coach.encourage, Math.random))
    playSfx(next.lastCorrect ? 'correct' : 'wrong', sound)
    // 정답 일본어 읽어 주기 (효과음과 겹치지 않게 조금 뒤에)
    const said = answerSpeech(question)
    if (autoSpeak && said) window.setTimeout(() => speak(said), sound ? 450 : 0)
    onAnswered(next.records[next.records.length - 1], next)
    setSession(next)
    // 작은 화면에서도 코치의 칭찬/힌트가 보이도록 맨 위로
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const next = () => {
    const after = goNext(session)
    if (after.finished) onFinish(after)
    else if (shouldStop?.()) onFinish({ ...after, queue: [], finished: true })
    else if (usesHearts && hearts === 0) onHeartsOut()
    else setSession(after)
    window.scrollTo({ top: 0 })
  }

  const quit = () => {
    if (window.confirm('잠깐 멈출까요?\n지금까지 푼 문제는 저장돼요. 다음에 누르면 이어서 풀 수 있어요.')) onQuit()
  }

  return (
    <main className="screen lesson">
      <header className="lesson-top">
        <button className="icon-button" onClick={quit} aria-label="그만두기"><Icon name="close" /></button>
        <div className="progress" role="progressbar" aria-valuenow={Math.round(progress(session) * 100)}>
          <div className="progress-fill" style={{ width: `${progress(session) * 100}%` }} />
        </div>
        {canPeek && (
          <button
            className="icon-button peek-button"
            onClick={() => cardsLesson && setCards({ lesson: cardsLesson, mode: 'peek' })}
            aria-label={cardsLesson?.story ? '이야기 다시 읽기' : '설명 카드 다시 보기'}
          ><Icon name="book" /></button>
        )}
        {usesHearts ? (
          <span key={hearts} className={`lesson-hearts ${hearts <= 1 ? 'is-low' : ''}`} aria-label={`하트 ${hearts}개`}>
            <Icon name="heart" /> {hearts}
          </span>
        ) : kind === 'placement' ? (
          <span className="lesson-hearts recovery" aria-label="수준 진단 테스트: 하트가 줄지 않아요">
            진단
          </span>
        ) : kind === 'mock' ? (
          <span className="lesson-hearts recovery" aria-label="미니 모의고사: 하트가 줄지 않아요">
            {session.answeredCount + (session.phase === 'feedback' ? 0 : 1)}/{session.total}
          </span>
        ) : kind === 'recovery' ? (
          <span className="lesson-hearts recovery" aria-label="하트 충전 중">
            <Icon name="heart" /> +{session.records.filter((r) => r.ok).length}
          </span>
        ) : (
          <span key={hearts} className="lesson-hearts recovery" aria-label={`복습 중: 틀려도 하트가 줄지 않아요. 하트 ${hearts}개`}>
            <Icon name="heart" /> {hearts}
          </span>
        )}
      </header>

      <QuestionTurn
        key={`${turn}-${question.id}`}
        question={question}
        session={session}
        coachLine={coachLine}
        isRetry={session.queue[0].retry > 0}
        onCheck={check}
        onNext={next}
      />

      {cards?.mode === 'peek' && (
        <div className="cards-overlay" role="dialog" aria-label="설명 카드">
          {cards.lesson.story ? (
            <StoryReader lesson={cards.lesson} mode="peek" onDone={() => setCards(null)} onQuit={() => setCards(null)} />
          ) : (
            <ConceptCards lesson={cards.lesson} mode="peek" onDone={() => setCards(null)} onQuit={() => setCards(null)} />
          )}
        </div>
      )}
    </main>
  )
}

type TurnProps = {
  question: Question
  session: SessionState
  coachLine: string
  isRetry: boolean
  onCheck: (answer: UserAnswer) => void
  onNext: () => void
}

/** 문제 하나를 푸는 화면 (문제가 바뀌면 새로 만들어져서 고른 답이 초기화된다) */
function QuestionTurn({ question, session, coachLine, isRetry, onCheck, onNext }: TurnProps) {
  const [selected, setSelected] = useState<number | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [typed, setTyped] = useState('')
  const writing = question.type === 'write' || question.type === 'essay'
  const bank = useMemo(
    () => (question.type === 'order' ? shuffleWords(question.words, Math.random) : []),
    [question],
  )
  // 보기는 화면에서 순서를 섞어 보여 준다 (정답이 늘 같은 자리에 있지 않게)
  const order = useMemo(
    () => (question.type === 'order' || question.type === 'write' || question.type === 'essay' ? [] : shuffleOrder(question.choices.length, Math.random)),
    [question],
  )
  const feedback = session.phase === 'feedback'
  const correct = session.lastCorrect

  const canCheck = question.type === 'order' ? picked.length === bank.length : writing ? typed.trim() !== '' : selected !== null
  const essay = question.type === 'essay' && feedback ? checkEssay(typed, question) : null
  const check = () => {
    if (question.type === 'order') onCheck({ kind: 'order', words: picked.map((i) => bank[i]) })
    else if (writing) onCheck({ kind: 'text', text: typed })
    else if (selected !== null) onCheck({ kind: 'choice', index: selected })
  }

  return (
    <>
      <CoachBubble mood={!feedback ? 'normal' : correct ? 'happy' : 'sad'}>
        {!feedback && (
          <>
            {isRetry && <span className="retry-tag">다시 도전</span>}
            <Ja text={question.prompt} />
          </>
        )}
        {feedback && correct && coachLine}
        {feedback && !correct && (
          <>
            {coachLine}
            <span className="coach-hint">힌트: <Ja text={question.hint} /></span>
          </>
        )}
      </CoachBubble>

      <section className="question">
        {question.type === 'choice' && question.passage && (
          <PassageCard key={question.passage.title} passage={question.passage} reveal={feedback} />
        )}
        {question.type === 'choice' && (
          <p className={`question-main ${question.passage ? 'is-reading' : ''} ${[...plainJa(question.question)].length > 8 ? 'is-long' : ''}`}>
            <Ja text={question.question} />
            {questionSpeech(question) && <SpeakButton text={question.question} className="inline" />}
          </p>
        )}
        {question.type === 'listen' && <ListenBox key={question.id} audio={question.audio} reveal={feedback} />}
        {question.type === 'blank' && (
          <>
            <p className="question-sentence" lang="ja">
              {question.sentence.split('___').map((part, i) =>
                i === 0 ? (
                  <Ja key={i} text={part} />
                ) : (
                  <span key={i}>
                    <span className="blank">{selected !== null ? <Ja text={question.choices[selected]} /> : '\u3000\u3000'}</span>
                    <Ja text={part} />
                  </span>
                ),
              )}
            </p>
            <p className="question-translation"><Ja text={question.translation} /></p>
          </>
        )}
        {question.type === 'order' && <p className="question-translation big"><Ja text={question.translation} /></p>}
        {question.type === 'write' && <p className="question-translation big"><Ja text={question.translation} /></p>}
        {question.type === 'essay' && <p className="question-task"><Ja text={question.task} /></p>}
        {question.type === 'essay' && !feedback && (
          <ul className="essay-must">
            {question.must.map((m) => (
              <li key={m.label}><Ja text={m.label} /></li>
            ))}
          </ul>
        )}

        {question.type === 'write' || question.type === 'essay' ? (
          <WriteAnswer text={typed} onChange={setTyped} locked={feedback} long={question.type === 'essay'} />
        ) : question.type === 'order' ? (
          <OrderAnswer bank={bank} picked={picked} ending={question.ending} locked={feedback} onChange={setPicked} />
        ) : (
          <ChoiceAnswer
            choices={question.choices}
            selected={selected}
            reveal={feedback ? { answer: question.answer } : null}
            onSelect={setSelected}
            order={order}
          />
        )}
      </section>

      <footer className={`action-bar ${feedback ? (correct ? 'is-correct' : 'is-wrong') : ''}`}>
        {feedback && (
          <div className="feedback">
            <p className="feedback-title">
              <span className="feedback-mark" aria-hidden="true">
                <Icon name={correct ? 'check' : 'x'} size={0.8} />
              </span>
              {correct ? '정답이에요' : '아쉬워요'}
            </p>
            {essay && question.type === 'essay' && (
              <ul className="essay-result">
                {question.must.map((m, i) => (
                  <li key={m.label} className={essay.found[i] ? 'is-ok' : 'is-miss'}>
                    {essay.found[i] ? '들어 있어요' : '빠졌어요'} · <Ja text={m.label} />
                  </li>
                ))}
                <li className={essay.length >= question.minLength ? 'is-ok' : 'is-miss'}>
                  글자 수 {essay.length}자 (최소 {question.minLength}자)
                </li>
              </ul>
            )}
            {!correct && question.type === 'write' && hasUnknownKanji(typed, question.answers) && (
              <p className="feedback-tip">앱이 모르는 한자가 있어서 읽기를 못 맞췄어요. 그 부분은 히라가나로 써 보세요</p>
            )}
            {!correct && question.type !== 'essay' && <p className="feedback-answer">정답: <Ja text={correctAnswerText(question)} /></p>}
            {question.type === 'essay' && <p className="feedback-answer">모범 답안 (눌러서 듣고 뜻 보기)</p>}
            {question.type === 'listen' && (
              <p className="feedback-answer">
                <Ja text={question.audio} /> = <Ja text={question.translation} />
              </p>
            )}
            {answerSpeech(question) && (
              <p className={`feedback-listen ${question.type === 'essay' ? 'is-long' : ''}`}>
                <SpeakButton text={answerSpeech(question)!} />
                <SpeakButton text={answerSpeech(question)!} slow />
                <JaTappable text={answerSpeech(question)!} />
              </p>
            )}
            {answerSpeech(question) && !question.id.startsWith('word:') && <p className="feedback-tip">밑줄 친 단어를 누르면 뜻을 보고 단어장에 담을 수 있어요</p>}
            <p className="feedback-explain"><Ja text={question.explanation} /></p>
          </div>
        )}
        {feedback ? (
          <button className="big-button" onClick={onNext} autoFocus>
            계속
          </button>
        ) : (
          <button className="big-button" onClick={check} disabled={!canCheck}>
            확인
          </button>
        )}
      </footer>
    </>
  )
}

/**
 * 독해 지문 (이메일, 공지문). 🔊로 전체 듣기.
 * 답을 확인하기 전에는 단어 뜻을 볼 수 없고, 확인한 뒤에는 단어 누르기 + 👀 한국어 뜻 보기.
 */
function PassageCard({ passage, reveal }: { passage: Story; reveal: boolean }) {
  const [showKo, setShowKo] = useState(false)
  const whole = passage.lines.map((l) => l.ja).join('')
  return (
    <div className="passage">
      <p className="passage-head">
        <span className="passage-picture" aria-hidden>
          {passage.picture}
        </span>
        <span className="passage-title"><Ja text={passage.title} /></span>
        <SpeakButton text={whole} className="inline" />
      </p>
      {passage.lines.map((line, i) => (
        <p key={i} className="passage-line" lang="ja">
          {reveal ? <JaTappable text={line.ja} /> : <Ja text={line.ja} />}
          {reveal && showKo && (
            <span className="passage-ko" lang="ko">
              {line.ko}
            </span>
          )}
        </p>
      ))}
      {reveal && (
        <button type="button" className="text-button passage-toggle" onClick={() => setShowKo((v) => !v)}>
          {showKo ? '뜻 숨기기' : '한국어 뜻 보기'}
        </button>
      )}
    </div>
  )
}

/** 듣고 고르기: 큰 🔊 버튼 + 🐢 천천히 + 👀 글자로 보기 */
function ListenBox({ audio, reveal }: { audio: string; reveal: boolean }) {
  const supported = speechSupported()
  const [showText, setShowText] = useState(!supported)
  // 문제가 나오면 한 번 자동으로 읽어 준다
  useEffect(() => {
    if (supported) speak(audio)
  }, [audio, supported])

  return (
    <div className="listen-box">
      {supported ? (
        <div className="listen-buttons">
          <button type="button" className="listen-main" onClick={() => speak(audio)} aria-label="다시 듣기">
            <Icon name="speaker" />
          </button>
          <button type="button" className="listen-slow" onClick={() => speak(audio, { slow: true })} aria-label="천천히 듣기">
            <Icon name="slow" />
          </button>
        </div>
      ) : (
        <p className="listen-note">이 폰에서는 일본어 목소리를 찾지 못했어요. 글자를 보고 풀어 주세요. (마이 탭에서 목소리 넣는 법을 볼 수 있어요)</p>
      )}
      {showText || reveal ? (
        <p className="listen-text" lang="ja">
          <Ja text={audio} />
        </p>
      ) : (
        <button type="button" className="text-button listen-peek" onClick={() => setShowText(true)}>
          글자로 보기
        </button>
      )}
    </div>
  )
}
