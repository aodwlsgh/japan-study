// 일본어 읽어 주기: 브라우저에 들어 있는 음성 합성(Web Speech API, speechSynthesis)을 쓴다.
// 인터넷이나 유료 서비스 없이 폰에 들어 있는 목소리로 읽는다.
//
// 아이폰 주의점
// - 처음 한 번은 "사용자가 화면을 누르는 순간"에 말을 시켜야 소리가 난다 → unlockSpeech()
// - 목소리 목록은 조금 늦게 준비된다 → voiceschanged 이벤트를 기다린다
import { readingJa } from '../content/ja.ts'

export type VoiceInfo = { name: string; lang: string; localService: boolean; default?: boolean; voiceURI?: string }

/** 장난스러운 효과 목소리 (공부용으로 쓰지 않음) */
const NOVELTY = /(bells|bubbles|boing|cellos|whisper|zarvox|trinoids|jester|organ|bad news|good news|wobble|superstar|albert|fred|junior|ralph|grandma|grandpa|rocko|shelley|sandy|eddy|flo|reed)/i

export function isNovelty(v: VoiceInfo): boolean {
  return NOVELTY.test(v.name)
}

/** 읽어 줄 언어 */
export const SPEECH_LANG = 'ja-JP'

export function isJapanese(v: VoiceInfo): boolean {
  return v.lang.replace('_', '-').toLowerCase().startsWith('ja')
}

/** 목소리 점수: 높을수록 좋음 (일본어가 아니면 -1) */
export function voiceScore(v: VoiceInfo): number {
  if (!isJapanese(v)) return -1
  let s = 30
  if (v.localService) s += 5
  // 고품질(프리미엄/향상된) 목소리 우선
  const id = `${v.name} ${v.voiceURI ?? ''}`
  if (/premium|프리미엄|プレミアム/i.test(id)) s += 12
  else if (/enhanced|향상|拡張/i.test(id)) s += 9
  // 아이폰 일본어 목소리 중 또박또박한 편 (확인 필요: 진짜 폰에서 들어 보기)
  if (/kyoko|o-?ren|hattori|otoya/i.test(v.name)) s += 3
  if (isNovelty(v)) s -= 25
  return s
}

/** 가장 알맞은 일본어 목소리 고르기: 고품질 > 폰 안의 목소리 > 그 밖. 일본어 목소리가 없으면 null */
export function pickVoice<V extends VoiceInfo>(voices: readonly V[], preferred?: string): V | null {
  if (preferred) {
    const chosen = voices.find((v) => (v.voiceURI ?? v.name) === preferred)
    if (chosen) return chosen
  }
  let best: V | null = null
  let bestScore = -1
  for (const v of voices) {
    const s = voiceScore(v)
    if (s > bestScore) {
      best = v
      bestScore = s
    }
  }
  return bestScore >= 0 ? best : null
}

/** 설정 화면에 보여 줄 일본어 목소리 목록 (장난 목소리 빼고, 좋은 순서로) */
export function japaneseVoiceList<V extends VoiceInfo>(voices: readonly V[]): V[] {
  return voices.filter((v) => isJapanese(v) && !isNovelty(v)).sort((a, b) => voiceScore(b) - voiceScore(a))
}

/** 목소리를 저장할 때 쓰는 이름표 */
export function voiceKey(v: VoiceInfo): string {
  return v.voiceURI ?? v.name
}

/**
 * 읽기 전에 글자 다듬기
 *  - 후리가나가 달린 한자는 읽기(가나)로 바꿔서 읽힌다 → 목소리가 한자를 다른 소리로 잘못 읽지 않게
 *  - 단어 경계 / 는 지우고, 빈칸(___)은 잠깐 쉬기(、)
 */
export function speakableText(text: string): string {
  return readingJa(text).replace(/_{2,}/g, '、').replace(/\s+/g, ' ').trim()
}

export const RATE = { normal: 0.9, slow: 0.6 } as const

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
}

export function speechSupported(): boolean {
  return synth() !== null && typeof SpeechSynthesisUtterance !== 'undefined'
}

let chosen: SpeechSynthesisVoice | null = null
const listeners = new Set<() => void>()
let prefs: { slow: boolean; voice?: string } = { slow: false }

function refreshVoice(notify = true) {
  const s = synth()
  if (!s) return
  chosen = pickVoice(s.getVoices(), prefs.voice)
  if (notify) listeners.forEach((fn) => fn())
}

/** 폰이 앱에 알려 준 목소리 전체 */
export function allVoices(): SpeechSynthesisVoice[] {
  return synth()?.getVoices() ?? []
}

if (speechSupported()) {
  refreshVoice()
  synth()!.addEventListener?.('voiceschanged', () => refreshVoice())
}

/** 지금 고른 일본어 목소리 (없으면 null) */
export function currentVoice(): SpeechSynthesisVoice | null {
  // 화면을 그리는 도중에 불리므로, 다시 찾기만 하고 화면에 "바뀌었어요" 알림은 보내지 않는다
  // (알림을 보내면 화면이 또 그려지고 → 또 알림 → 끝없이 반복되어 앱이 멈춘다)
  if (!chosen) refreshVoice(false)
  return chosen
}

/** 목소리 목록이 바뀌면 알려 주기 (설정 화면용) */
export function onVoicesChanged(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** 설정(천천히 읽기, 직접 고른 목소리)을 알려 주기 */
export function setSpeechPrefs(next: { slow: boolean; voice?: string }) {
  const voiceChanged = next.voice !== prefs.voice
  prefs = next
  if (voiceChanged) refreshVoice()
}

/** 일본어로 읽기. 소리를 낼 수 없으면 false. voice를 주면 그 목소리로 (미리 듣기용) */
export function speak(text: string, opts: { slow?: boolean; voice?: SpeechSynthesisVoice } = {}): boolean {
  const s = synth()
  if (!s || !speechSupported()) return false
  const clean = speakableText(text)
  if (!clean) return false
  s.cancel()
  const u = new SpeechSynthesisUtterance(clean)
  const voice = opts.voice ?? currentVoice()
  if (voice) u.voice = voice
  u.lang = voice?.lang ?? SPEECH_LANG
  u.rate = (opts.slow ?? prefs.slow) ? RATE.slow : RATE.normal
  u.pitch = 1
  s.speak(u)
  return true
}

export function stopSpeaking() {
  synth()?.cancel()
}

let unlocked = false
/** 아이폰용: 첫 터치 때 소리 없는 말을 한 번 시켜서 읽기 기능을 깨운다 */
export function unlockSpeech() {
  if (unlocked || !speechSupported()) return
  unlocked = true
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0
  synth()!.speak(u)
}
