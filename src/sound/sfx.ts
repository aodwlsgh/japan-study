// 효과음: 파일 없이 브라우저가 직접 "삐뽀" 소리를 만든다 (Web Audio API).
// 아이폰은 무음 모드(옆 스위치)일 때 이 소리가 나지 않을 수 있다.

export type Sfx = 'correct' | 'wrong' | 'complete' | 'levelup'

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  ctx ??= new AudioContext()
  // 아이폰은 버튼을 누른 순간에만 소리를 켤 수 있어서, 누를 때마다 깨운다
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function note(a: AudioContext, freq: number, startAfter: number, length: number, type: OscillatorType = 'sine') {
  const osc = a.createOscillator()
  const gain = a.createGain()
  const t = a.currentTime + startAfter
  osc.type = type
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(a.destination)
  osc.start(t)
  osc.stop(t + length + 0.05)
}

const MELODIES: Record<Sfx, [number, number, number, OscillatorType?][]> = {
  // [음 높이(Hz), 시작(초), 길이(초), 음색]
  correct: [[784, 0, 0.12], [1047, 0.1, 0.22]],
  wrong: [[330, 0, 0.18, 'triangle'], [262, 0.15, 0.28, 'triangle']],
  complete: [[523, 0, 0.15], [659, 0.12, 0.15], [784, 0.24, 0.15], [1047, 0.36, 0.35]],
  levelup: [[523, 0, 0.12], [784, 0.1, 0.12], [1047, 0.2, 0.12], [1319, 0.3, 0.12], [1568, 0.4, 0.45]],
}

export function playSfx(kind: Sfx, enabled: boolean): void {
  if (!enabled) return
  try {
    const a = audio()
    if (!a) return
    for (const [freq, start, length, type] of MELODIES[kind]) note(a, freq, start, length, type)
  } catch {
    // 소리가 안 나도 공부에는 지장 없음
  }
}
