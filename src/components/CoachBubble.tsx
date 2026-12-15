import type { ReactNode } from 'react'
import Dalkong from './Dalkong'
import type { Mood } from './sky3d-art'

type Props = { mood: Mood; children: ReactNode }

/** 화면 위쪽: 작은 달콩이 + 말풍선 */
export default function CoachBubble({ mood, children }: Props) {
  return (
    <div className="coach">
      <Dalkong size={84} mood={mood} pose="point" className={`coach-face mood-${mood}`} />
      <div className="coach-bubble" aria-live="polite">
        {children}
      </div>
    </div>
  )
}
