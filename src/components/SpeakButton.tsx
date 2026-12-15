import { speak, speechSupported } from '../sound/speech'
import Icon from './Icon'

type Props = {
  text: string
  /** 천천히 읽기 버튼 (🐢) */
  slow?: boolean
  className?: string
}

/** 🔊 누르면 영어를 읽어 주는 작은 버튼. 폰에 음성 기능이 없으면 안 보인다 */
export default function SpeakButton({ text, slow, className = '' }: Props) {
  if (!speechSupported()) return null
  return (
    <button
      type="button"
      className={`speak-button ${slow ? 'is-slow' : ''} ${className}`}
      onClick={(e) => {
        e.stopPropagation()
        speak(text, slow ? { slow: true } : {})
      }}
      aria-label={slow ? `천천히 듣기: ${text}` : `듣기: ${text}`}
    >
      <Icon name={slow ? 'slow' : 'speaker'} />
    </button>
  )
}
