// 따라 말하기: 폰의 음성 인식(SpeechRecognition)으로 내가 말한 일본어를 글자로 받아 온다.
// - 아이폰 Safari는 webkitSpeechRecognition 이름으로 들어 있다 (iOS 14.5 이후).
// - 홈 화면 앱에서도 되는지는 폰마다 확인이 필요하다 → 마이 탭 "🎤 마이크 시험".
// - 알아듣기는 보통 인터넷(애플/구글 서버)이 필요하다.

export type ListenError = 'not-supported' | 'not-allowed' | 'no-speech' | 'network' | 'audio-capture' | 'aborted' | 'other'
export type ListenResult = { ok: true; heard: string[] } | { ok: false; error: ListenError }

type RecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error?: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionCtor = new () => RecognitionLike

function ctor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

/** 이 폰(브라우저)에 음성 인식 기능이 있는지 */
export function recognitionSupported(): boolean {
  return typeof window !== 'undefined' && !!ctor()
}

/** 브라우저가 알려 준 오류 이름 → 우리 앱의 오류 종류 */
export function toListenError(name: string | undefined): ListenError {
  switch (name) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'not-allowed'
    case 'no-speech':
      return 'no-speech'
    case 'network':
      return 'network'
    case 'audio-capture':
      return 'audio-capture'
    case 'aborted':
      return 'aborted'
    default:
      return 'other'
  }
}

/** 오류를 쉬운 말로 */
export const LISTEN_ERROR_TEXT: Record<ListenError, string> = {
  'not-supported': '이 폰(브라우저)에는 일본어 알아듣기 기능이 없어요.',
  'not-allowed': '마이크나 음성 인식 사용이 허락되지 않았어요.',
  'no-speech': '목소리가 안 들렸어요. 조금 더 크게 말해 볼까요?',
  network: '음성 인식 서버에 연결하지 못했어요. 인터넷을 확인해 주세요.',
  'audio-capture': '마이크를 찾지 못했어요.',
  aborted: '중간에 멈췄어요.',
  other: '알 수 없는 문제로 알아듣지 못했어요.',
}

/**
 * 한 번 듣기: 말을 멈추면(또는 maxMs가 지나면) 끝난다.
 * stop()을 부르면 지금까지 들은 것으로 끝낸다.
 */
export function listenOnce(opts: { lang?: string; maxMs?: number } = {}): { result: Promise<ListenResult>; stop: () => void } {
  const C = ctor()
  if (!C) return { result: Promise.resolve({ ok: false, error: 'not-supported' }), stop: () => {} }
  const rec = new C()
  rec.lang = opts.lang ?? 'ja-JP'
  rec.continuous = false
  rec.interimResults = false
  rec.maxAlternatives = 3
  let heard: string[] = []
  let error: ListenError | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  const result = new Promise<ListenResult>((resolve) => {
    rec.onresult = (e) => {
      const alts: string[] = []
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]
        for (let k = 0; k < r.length; k++) alts.push(r[k].transcript)
      }
      if (alts.length) heard = alts
    }
    rec.onerror = (e) => {
      error = toListenError(e.error)
    }
    rec.onend = () => {
      clearTimeout(timer)
      if (heard.length) resolve({ ok: true, heard })
      else resolve({ ok: false, error: error ?? 'no-speech' })
    }
    try {
      rec.start()
      timer = setTimeout(() => rec.stop(), opts.maxMs ?? 8000)
    } catch {
      resolve({ ok: false, error: 'other' })
    }
  })
  return { result, stop: () => rec.stop() }
}
