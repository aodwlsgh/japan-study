// 따라 말하기 채점: 들린 말(음성 인식 결과)에 목표 문장의 단어가 순서대로 몇 개 들어 있는지 센다.
import { answerSpeech, type Random } from '../engine/grade.ts'
import type { Question } from '../content/types.ts'

const HANGUL = /[가-힣]/

const CONTRACTIONS: Record<string, string> = {
  "i'm": 'i am',
  "you're": 'you are',
  "we're": 'we are',
  "they're": 'they are',
  "he's": 'he is',
  "she's": 'she is',
  "it's": 'it is',
  "that's": 'that is',
  "there's": 'there is',
  "what's": 'what is',
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "isn't": 'is not',
  "aren't": 'are not',
  "wasn't": 'was not',
  "weren't": 'were not',
  "can't": 'cannot',
  'can not': 'cannot',
  "won't": 'will not',
  "i'll": 'i will',
  "you'll": 'you will',
  "we'll": 'we will',
  "let's": 'let us',
}
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']

/** 문장 → 비교용 단어 목록 (소문자, 문장 부호 빼기, 줄임말 풀기, 숫자 → 영어) */
export function speechWords(text: string): string[] {
  let t = text.toLowerCase().replace(/[’‘]/g, "'")
  t = t.replace(/[^a-z0-9' ]+/g, ' ')
  t = ` ${t} `
  for (const [k, v] of Object.entries(CONTRACTIONS)) t = t.split(` ${k} `).join(` ${v} `)
  return t
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/^\d+$/.test(w) && +w < NUMBERS.length ? NUMBERS[+w] : w.replace(/^'+|'+$/g, '')))
    .filter(Boolean)
}

/** 순서를 지키며 같은 단어를 가장 많이 짝짓기 (LCS) → 목표 단어마다 들렸는지 */
function matchWords(target: string[], heard: string[]): boolean[] {
  const n = target.length, m = heard.length
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) dp[i][j] = target[i] === heard[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const hits = new Array<boolean>(n).fill(false)
  let i = 0, j = 0
  while (i < n && j < m) {
    if (target[i] === heard[j]) {
      hits[i] = true
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++
    else j++
  }
  return hits
}

export type SpeechScore = {
  /** 목표 문장의 단어 (화면에 색칠할 때 씀) */
  words: string[]
  hits: boolean[]
  /** 맞게 들린 단어 비율 0~1 */
  ratio: number
  /** 가장 잘 맞은 들린 말 */
  heard: string
  verdict: 'great' | 'good' | 'retry'
}

/** 목표 문장과 들린 말 후보들(최대 3개)을 비교해서 가장 잘 맞는 것으로 채점 */
export function scoreSpeech(target: string, heardAlternatives: string[]): SpeechScore {
  const words = speechWords(target)
  let best: SpeechScore = { words, hits: words.map(() => false), ratio: 0, heard: heardAlternatives[0] ?? '', verdict: 'retry' }
  for (const h of heardAlternatives) {
    const hits = matchWords(words, speechWords(h))
    const ratio = words.length ? hits.filter(Boolean).length / words.length : 0
    if (ratio > best.ratio) best = { words, hits, ratio, heard: h, verdict: ratio >= 0.8 ? 'great' : ratio >= 0.5 ? 'good' : 'retry' }
  }
  return best
}

/** 따라 말하기에 쓸 문장인지: 영어만, 2~9 단어 */
export function isSpeakable(text: string | null): text is string {
  if (!text || HANGUL.test(text)) return false
  const n = speechWords(text).length
  return n >= 2 && n <= 9
}

/** 공부한 레슨의 정답 문장 중에서 따라 말할 문장 고르기 (겹치지 않게) */
export function pickSpeakSentences(questions: Question[], count: number, random: Random): string[] {
  const all = [...new Set(questions.map(answerSpeech).filter(isSpeakable))]
  for (let i = all.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1))
    ;[all[i], all[k]] = [all[k], all[i]]
  }
  return all.slice(0, count)
}
