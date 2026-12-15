import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon'
import CoachBubble from '../components/CoachBubble'
import Dalkong from '../components/Dalkong'
import { scoreSpeech, type SpeechScore } from '../game/speaking'
import { LISTEN_ERROR_TEXT, listenOnce, recognitionSupported, type ListenError } from '../sound/listen'
import { RECORD_ERROR_TEXT, recordClip, recorderSupported, type RecordError } from '../sound/recorder'
import { speak, speechSupported, stopSpeaking } from '../sound/speech'
import type { SpeakReward } from '../game/progress.ts'

type Props = {
  sentences: string[]
  onClose: () => void
  /** 다 끝났을 때: 말해 본 문장 수를 알려 주면 받은 보상을 돌려준다 (보상 없으면 null) */
  onComplete: (tried: number) => SpeakReward | null
}

type Phase =
  | { k: 'ready' }
  | { k: 'listening' }
  | { k: 'scored'; score: SpeechScore }
  | { k: 'heard-error'; error: ListenError }
  | { k: 'recording' }
  | { k: 'recorded'; url: string }
  | { k: 'record-error'; error: RecordError }

const VERDICT = {
  great: { mood: 'happy' as const, text: '완벽해요! 원어민 같아요' },
  good: { mood: 'normal' as const, text: '좋아요! 회색 단어만 한 번 더 또박또박 말해 볼까요?' },
  retry: { mood: 'normal' as const, text: '괜찮아요. 소리를 한 번 더 듣고 천천히 따라 해 봐요' },
}

/**
 * 🗣️ 따라 말하기: 문장을 듣고 → 🎤 말하면 → 들린 단어를 초록색으로 보여 준다.
 * 음성 인식이 없는 폰에서는 "녹음해서 내 목소리 듣기"로 스스로 비교한다.
 */
/** 채점한 단어를 원래 문장 모양(대문자, 마침표)으로 보여 준다. 줄임말 등으로 개수가 다르면 채점용 단어 그대로 */
function displayWords(sentence: string, words: string[]): string[] {
  const shown = sentence.trim().split(/\s+/)
  return shown.length === words.length ? shown : words
}

export default function SpeakScreen({ sentences, onClose, onComplete }: Props) {
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>({ k: 'ready' })
  const [best, setBest] = useState<number[]>([])
  const [reward, setReward] = useState<SpeakReward | null>(null)
  const stopRef = useRef<() => void>(() => {})
  const mode = recognitionSupported() ? 'listen' : recorderSupported() ? 'record' : 'none'
  const done = index >= sentences.length
  const sentence = sentences[index] ?? ''

  useEffect(() => () => stopRef.current(), [])

  const startListening = async () => {
    stopSpeaking()
    setPhase({ k: 'listening' })
    const h = listenOnce({ maxMs: 9000 })
    stopRef.current = h.stop
    const r = await h.result
    if (!r.ok) return setPhase({ k: 'heard-error', error: r.error })
    const score = scoreSpeech(sentence, r.heard)
    setBest((b) => {
      const n = [...b]
      n[index] = Math.max(n[index] ?? 0, score.ratio)
      return n
    })
    setPhase({ k: 'scored', score })
  }

  const startRecording = async () => {
    stopSpeaking()
    setPhase({ k: 'recording' })
    const h = recordClip(7000)
    stopRef.current = h.stop
    const r = await h.result
    if (!r.ok) return setPhase({ k: 'record-error', error: r.error })
    setBest((b) => {
      const n = [...b]
      n[index] = 1
      return n
    })
    setPhase({ k: 'recorded', url: r.url })
  }

  const next = () => {
    stopRef.current()
    if (index + 1 >= sentences.length) {
      // 마이크를 못 쓰는 폰은 확인할 방법이 없으니 모두 말해 본 것으로 친다
      const tried = mode === 'none' ? sentences.length : best.filter((r) => r !== undefined).length
      setReward(onComplete(tried))
    }
    setPhase({ k: 'ready' })
    setIndex((i) => i + 1)
  }

  if (done) {
    const great = best.filter((r) => r >= 0.8).length
    return (
      <main className="screen speak-screen speak-done">
        <Dalkong size={150} mood="happy" pose="cheer" className="mascot" />
        <h1>따라 말하기 완료!</h1>
        <p className="speak-summary">
          {mode === 'listen' ? `${sentences.length}문장 중 ${great}문장을 또박또박 말했어요!` : `${sentences.length}문장을 따라 말해 봤어요!`}
        </p>
        {reward ? (
          <p className="speak-reward">
            +{reward.xp} XP{reward.first ? ' (오늘 첫 말하기 보너스!)' : ''}
            {reward.levelAfter > reward.levelBefore && <><br />레벨 업! Lv.{reward.levelAfter}</>}
            {reward.shells > 0 && <><br />모은 조개 +{reward.shells}</>}
            <br />오늘 공부한 날로 인정!
          </p>
        ) : (
          <p className="small-note">3문장 이상 말해 보면 경험치와 연속 학습일을 받아요.</p>
        )}
        <p className="small-note">소리 내어 말할수록 듣기도 쉬워져요. 내일 또 해 봐요!</p>
        <button className="big-button" onClick={onClose}>
          돌아가기
        </button>
      </main>
    )
  }

  const busy = phase.k === 'listening' || phase.k === 'recording'
  const coach =
    phase.k === 'scored'
      ? VERDICT[phase.score.verdict]
      : phase.k === 'heard-error'
        ? { mood: 'sad' as const, text: LISTEN_ERROR_TEXT[phase.error] }
        : phase.k === 'record-error'
          ? { mood: 'sad' as const, text: RECORD_ERROR_TEXT[phase.error] }
          : phase.k === 'recorded'
            ? { mood: 'happy' as const, text: '내 목소리와 원래 소리를 번갈아 들어 보세요!' }
            : busy
              ? { mood: 'normal' as const, text: '듣고 있어요… 다 말했으면 버튼을 한 번 더 눌러요' }
              : { mood: 'normal' as const, text: '먼저 소리를 듣고, 말하기를 눌러 따라 해 보세요' }

  return (
    <main className="screen lesson speak-screen">
      <header className="lesson-top">
        <button className="icon-button" onClick={onClose} aria-label="따라 말하기 그만하기"><Icon name="close" /></button>
        <div className="progress" role="progressbar" aria-valuenow={Math.round((index / sentences.length) * 100)}>
          <div className="progress-fill" style={{ width: `${(index / sentences.length) * 100}%` }} />
        </div>
        <span className="speak-count">
          {index + 1}/{sentences.length}
        </span>
      </header>

      <CoachBubble mood={coach.mood}>{coach.text}</CoachBubble>

      <section className="speak-card">
        <p className="speak-sentence" lang="en">
          {phase.k === 'scored'
            ? displayWords(sentence, phase.score.words).map((w, i) => (
                <span key={i} className={phase.score.hits[i] ? 'speak-hit' : 'speak-miss'}>
                  {w}{' '}
                </span>
              ))
            : sentence}
        </p>
        {speechSupported() && (
          <div className="listen-buttons">
            <button type="button" className="listen-main" onClick={() => speak(sentence)} aria-label="듣기">
              <Icon name="speaker" />
            </button>
            <button type="button" className="listen-slow" onClick={() => speak(sentence, { slow: true })} aria-label="천천히 듣기">
              <Icon name="slow" />
            </button>
          </div>
        )}
        {phase.k === 'scored' && (
          <p className="speak-heard">
            달콩이가 들은 말: <b lang="en">“{phase.score.heard}”</b> · {Math.round(phase.score.ratio * 100)}%
          </p>
        )}
        {phase.k === 'recorded' && <audio className="speak-audio" src={phase.url} controls />}
      </section>

      <div className="speak-actions">
        {mode === 'none' ? (
          <p className="small-note">이 폰에서는 마이크를 쓸 수 없어요. 소리를 듣고 소리 내어 따라 말해 보세요.</p>
        ) : (
          <button
            className={`speak-mic ${busy ? 'is-on' : ''}`}
            onClick={busy ? () => stopRef.current() : mode === 'listen' ? startListening : startRecording}
            aria-label={busy ? '말하기 끝' : '말하기 시작'}
          >
            <span aria-hidden="true"><Icon name={busy ? 'stop' : 'mic'} /></span>
            {busy ? (mode === 'listen' ? '듣는 중… 누르면 끝' : '녹음 중… 누르면 끝') : phase.k === 'ready' ? '말하기' : '다시 말하기'}
          </button>
        )}
        <button className={`big-button ${phase.k === 'ready' ? 'soft' : ''}`} onClick={next} disabled={busy}>
          {index + 1 === sentences.length ? '끝내기' : phase.k === 'ready' ? '건너뛰기 ›' : '다음 ›'}
        </button>
      </div>
    </main>
  )
}
