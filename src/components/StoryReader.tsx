import { useState } from 'react'
import Icon from './Icon'
import type { Lesson } from '../content/types'
import { speak, speechSupported } from '../sound/speech'
import CoachBubble from './CoachBubble'
import SpeakButton from './SpeakButton'
import Ja, { JaTappable } from './Ja'

type Props = {
  lesson: Lesson
  /** start: 레슨 시작 전 / peek: 문제 풀다가 다시 읽기 / browse: 학습 탭에서 이야기만 읽기 */
  mode: 'start' | 'peek' | 'browse'
  onDone: () => void
  onQuit: () => void
}

/** 짧은 이야기 읽기: 한 줄씩 듣기, 모르는 단어 누르기, 한국어 뜻은 원할 때만 */
export default function StoryReader({ lesson, mode, onDone, onQuit }: Props) {
  const story = lesson.story
  const [showKo, setShowKo] = useState<Set<number>>(new Set())
  if (!story) return null
  const allShown = showKo.size === story.lines.length
  const toggle = (i: number) =>
    setShowKo((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  return (
    <main className={`screen story-screen is-${mode}`}>
      <header className="lesson-top">
        <button className="icon-button" onClick={mode === 'start' ? onQuit : onDone} aria-label={mode === 'start' ? '그만두기' : '이야기 닫기'}><Icon name="close" /></button>
        <span className="story-badge">짧은 이야기</span>
      </header>

      <CoachBubble mood="happy">
        {mode === 'start' ? <Ja text={lesson.intro} /> : '이야기를 다시 읽어 볼까요? 답이 숨어 있어요'}
      </CoachBubble>

      <article className="story-card">
        <p className="story-picture" aria-hidden="true">
          {story.picture}
        </p>
        <h2 className="story-title"><Ja text={story.title} /></h2>
        {speechSupported() && (
          <div className="story-play">
            <button type="button" className="big-button soft" onClick={() => speak(story.lines.map((l) => l.ja).join(''))}>
              <Icon name="speaker" /> 전체 듣기
            </button>
            <button type="button" className="big-button soft" onClick={() => speak(story.lines.map((l) => l.ja).join(''), { slow: true })}>
              <Icon name="slow" /> 천천히
            </button>
          </div>
        )}
        <ol className="story-lines">
          {story.lines.map((line, i) => (
            <li key={i} className="story-line">
              <div className="story-en">
                {/* 🔊를 먼저 두고 오른쪽에 띄워서, 두 번째 줄부터는 글자가 버튼 아래까지 넓게 쓰게 */}
                <SpeakButton text={line.ja} />
                <JaTappable text={line.ja} />
              </div>
              {showKo.has(i) ? (
                <button type="button" className="story-ko" onClick={() => toggle(i)}>
                  {line.ko}
                </button>
              ) : (
                <button type="button" className="text-button story-ko-toggle" onClick={() => toggle(i)}>
                  뜻 보기
                </button>
              )}
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="text-button story-all-ko"
          onClick={() => setShowKo(allShown ? new Set() : new Set(story.lines.map((_, i) => i)))}
        >
          {allShown ? '뜻 모두 숨기기' : '뜻 모두 보기'}
        </button>
        <p className="story-tip">모르는 단어는 눌러 보세요. 뜻이 나와요!</p>
      </article>

      <footer className="action-bar cards-actions">
        <button className="big-button" onClick={onDone} autoFocus>
          {mode === 'start' ? '문제 풀러 가기' : mode === 'peek' ? '문제로 돌아가기' : '다 읽었어요'}
        </button>
      </footer>
    </main>
  )
}
