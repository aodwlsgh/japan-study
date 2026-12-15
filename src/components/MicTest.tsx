import { useState } from 'react'
import { LISTEN_ERROR_TEXT, listenOnce, recognitionSupported } from '../sound/listen'
import { RECORD_ERROR_TEXT, recordClip, recorderSupported } from '../sound/recorder'
import { stopSpeaking } from '../sound/speech'
import { scoreSpeech } from '../game/speaking'

const TEST_SENTENCE = 'Hello, nice to meet you.'

type Line = { ok: boolean | null; text: string }

/** 🎤 마이크 시험: 녹음이 되는지, 영어를 알아듣는지 확인 (결과를 개발자에게 알려 주기 쉽게 글로 보여 줌) */
export default function MicTest({ installed }: { installed: boolean }) {
  const [rec, setRec] = useState<Line>({ ok: null, text: recorderSupported() ? '아직 안 해 봤어요' : '녹음 기능 없음' })
  const [url, setUrl] = useState<string | null>(null)
  const [hear, setHear] = useState<Line>({ ok: null, text: recognitionSupported() ? '아직 안 해 봤어요' : '알아듣기 기능 없음 (not-supported)' })
  const [busy, setBusy] = useState<'rec' | 'hear' | null>(null)
  const [stop, setStop] = useState<() => void>(() => () => {})

  const testRecord = async () => {
    stopSpeaking()
    setBusy('rec')
    setUrl(null)
    const h = recordClip(3500)
    setStop(() => h.stop)
    const r = await h.result
    setBusy(null)
    if (r.ok) {
      setUrl(r.url)
      setRec({ ok: true, text: '녹음 됨 – 아래 ▶로 내 목소리를 들어 보세요' })
    } else setRec({ ok: false, text: `${RECORD_ERROR_TEXT[r.error]} (${r.error})` })
  }

  const testHear = async () => {
    stopSpeaking()
    setBusy('hear')
    const h = listenOnce({ maxMs: 8000 })
    setStop(() => h.stop)
    const r = await h.result
    setBusy(null)
    if (r.ok) {
      const s = scoreSpeech(TEST_SENTENCE, r.heard)
      setHear({ ok: true, text: `들은 말: “${s.heard}” (${Math.round(s.ratio * 100)}%)` })
    } else setHear({ ok: false, text: `${LISTEN_ERROR_TEXT[r.error]} (${r.error})` })
  }

  return (
    <section className="setting-card mic-test">
      <h2>마이크 시험</h2>
      <p className="small-note">따라 말하기가 이 폰에서 되는지 확인해요. 결과 글자를 그대로 알려 주시면 돼요.</p>

      <div className="mic-row">
        <button className="big-button soft mic-button" onClick={busy === 'rec' ? () => stop() : testRecord} disabled={busy === 'hear' || !recorderSupported()}>
          {busy === 'rec' ? '녹음 중… (누르면 끝)' : '1. 3초 녹음해서 들어 보기'}
        </button>
        <p className={`mic-result ${rec.ok === false ? 'is-bad' : ''}`}>{rec.text}</p>
        {url && <audio src={url} controls className="speak-audio" />}
      </div>

      <div className="mic-row">
        <button className="big-button soft mic-button" onClick={busy === 'hear' ? () => stop() : testHear} disabled={busy === 'rec' || !recognitionSupported()}>
          {busy === 'hear' ? '듣는 중… (누르면 끝)' : '2. 영어 알아듣기 시험'}
        </button>
        <p className="small-note">
          버튼을 누르고 <b lang="en">“{TEST_SENTENCE}”</b> 라고 말해 보세요.
        </p>
        <p className={`mic-result ${hear.ok === false ? 'is-bad' : ''}`}>{hear.text}</p>
      </div>
      <p className="small-note">지금: {installed ? '홈 화면 앱' : '브라우저'}에서 열었어요</p>
    </section>
  )
}
