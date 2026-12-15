// 녹음해서 다시 듣기: 음성 인식이 안 되는 폰에서도 "내 목소리 vs 원래 소리"를 비교할 수 있게.

export type RecordError = 'not-supported' | 'not-allowed' | 'other'
export type RecordResult = { ok: true; url: string } | { ok: false; error: RecordError }

export const RECORD_ERROR_TEXT: Record<RecordError, string> = {
  'not-supported': '이 폰(브라우저)에서는 녹음을 할 수 없어요.',
  'not-allowed': '마이크 사용이 허락되지 않았어요.',
  other: '알 수 없는 문제로 녹음하지 못했어요.',
}

export function recorderSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'
}

/** 녹음 시작 → stop()을 부르거나 maxMs가 지나면 끝나고 다시 들을 수 있는 주소(url)를 준다 */
export function recordClip(maxMs = 6000): { result: Promise<RecordResult>; stop: () => void } {
  if (!recorderSupported()) return { result: Promise.resolve({ ok: false, error: 'not-supported' }), stop: () => {} }
  let stopNow = () => {}
  let stopped = false
  const result = (async (): Promise<RecordResult> => {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (e) {
      const name = (e as { name?: string }).name
      return { ok: false, error: name === 'NotAllowedError' || name === 'SecurityError' ? 'not-allowed' : 'other' }
    }
    return new Promise<RecordResult>((resolve) => {
      const chunks: Blob[] = []
      let rec: MediaRecorder
      try {
        rec = new MediaRecorder(stream)
      } catch {
        stream.getTracks().forEach((t) => t.stop())
        resolve({ ok: false, error: 'other' })
        return
      }
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        if (!chunks.length) return resolve({ ok: false, error: 'other' })
        resolve({ ok: true, url: URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/mp4' })) })
      }
      const timer = setTimeout(() => rec.state !== 'inactive' && rec.stop(), maxMs)
      stopNow = () => {
        clearTimeout(timer)
        if (rec.state !== 'inactive') rec.stop()
      }
      rec.start()
      if (stopped) stopNow()
    })
  })()
  return {
    result,
    stop: () => {
      stopped = true
      stopNow()
    },
  }
}
