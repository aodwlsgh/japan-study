// 일본어 글자 다루기 (브라우저 기능을 쓰지 않아서 검사 스크립트·테스트·앱 모두에서 쓴다)
//
// 콘텐츠 표기법 (content/ JSON 안의 일본어)
//  - 후리가나: {漢字|かんじ}  → 한자 위에 작은 읽기 글자. 보내는 글자(오쿠리가나)는 괄호 밖에: {食|た}べる
//  - 단어 경계: /  → 띄어쓰기가 없는 일본어를 "누르면 뜻이 나오는 조각"으로 나눈다. 화면에는 보이지 않는다.
//      예: わたし/は/{学生|がくせい}/です。
//  - 빈칸: ___ (밑줄 3개)

/** 히라가나 (작은 글자, ゔ 포함) */
export const HIRAGANA = /[ぁ-ゖゝゞ]/
/** 가타카나 (긴소리 ー 포함) */
export const KATAKANA = /[ァ-ヺー-ヾ]/
/** 한자 (자주 쓰는 영역 + 々) */
export const KANJI = /[一-鿿㐀-䶿々]/
/** 일본어 문장 부호 */
export const JA_PUNCT = /[。、！？「」『』・〜（）…]/
/** 일본어 글자가 하나라도 있는지 (가나 또는 한자, 오타 검사를 위해 반각 가타카나도) */
export const JAPANESE = /[ぁ-ゖゝゞァ-ヺー-ヾ一-鿿㐀-䶿々ｦ-ﾟ]/
export const HANGUL = /[ㄱ-ㆎ가-힣]/

export function hasJapanese(text: string): boolean {
  return JAPANESE.test(text)
}

/** 화면에 그릴 조각: 그냥 글자 / 후리가나가 달린 한자 */
export type JaPart = { text: string } | { base: string; reading: string }

const RUBY = /\{([^{}|]+)\|([^{}|]+)\}/g

/**
 * 단어 경계 / 지우기: 양옆 중 한쪽이라도 일본어 글자·부호·후리가나 괄호일 때만 지운다.
 * 한국어 설명 속 / (예: "~은/는", "~을/를")는 그대로 둔다.
 */
const JA_SIDE = '[ぁ-ゖゝゞァ-ヺー-ヾ一-鿿㐀-䶿々。、！？「」『』・〜（）…{}_]'
const BOUNDARY = new RegExp(`(?<=${JA_SIDE})/|/(?=${JA_SIDE})`, 'g')
function dropBoundaries(text: string): string {
  return text.replace(BOUNDARY, '')
}

/** 표기법 → 조각 목록 (단어 경계 / 는 버린다) */
export function parseJa(text: string): JaPart[] {
  // 경계 / 는 문장 전체에서 먼저 지운다 (잘라 낸 조각에서 지우면 {今|いま}/{何時|なんじ} 의 / 처럼 양옆이 안 보여서 남는다)
  const t = dropBoundaries(text)
  const out: JaPart[] = []
  let last = 0
  for (const m of t.matchAll(RUBY)) {
    if (m.index > last) out.push({ text: t.slice(last, m.index) })
    out.push({ base: m[1], reading: m[2] })
    last = m.index + m[0].length
  }
  if (last < t.length) out.push({ text: t.slice(last) })
  return out.filter((p) => !('text' in p) || p.text !== '')
}

/** 표기를 지운 보이는 글자 그대로: わたし/は/{学生|がくせい}/です。 → わたしは学生です。 */
export function plainJa(text: string): string {
  return dropBoundaries(text).replace(RUBY, '$1')
}

/** 읽는 소리(가나)로 바꾸기: → わたしはがくせいです。 (목소리로 읽을 때 한자를 잘못 읽지 않게) */
export function readingJa(text: string): string {
  return dropBoundaries(text).replace(RUBY, '$2')
}

/** 단어 조각 나누기: / 로 나눈 뒤, 각 조각의 끝에 붙은 문장 부호는 따로 뗀다 */
export type JaPiece = { markup: string; word: boolean }
export function splitJaPieces(text: string): JaPiece[] {
  const out: JaPiece[] = []
  for (const raw of text.split('/')) {
    if (raw === '') continue
    // 앞뒤 문장 부호·빈칸은 "단어 아님"으로 따로
    const m = raw.match(/^([\s。、！？「」『』・〜（）…!?.,]*)(.*?)([\s。、！？「」『』・〜（）…!?.,]*)$/s)
    const [, head, body, tail] = m ?? ['', '', raw, '']
    if (head) out.push({ markup: head, word: false })
    if (body) out.push({ markup: body, word: hasJapanese(body) })
    if (tail) out.push({ markup: tail, word: false })
  }
  return out
}

/** 이만큼 긴 낱말(보이는 글자 수)이 있으면 좁은 폰에서 한 줄에 안 들어가 낱말 가운데가 꺾인다 → 글자를 조금 줄인다 */
export const LONG_WORD = 9

/** 문장 속 가장 긴 낱말 조각의 글자 수 (후리가나 읽기는 빼고 센다): お{待|ま}ちしております → 9 */
export function longestWord(text: string): number {
  let max = 0
  for (const p of splitJaPieces(text)) if (p.word) max = Math.max(max, [...plainJa(p.markup)].length)
  return max
}

/** 한 조각의 사전 열쇠 (보이는 글자 그대로): {学生|がくせい} → 学生 */
export function pieceKey(markup: string): string {
  return plainJa(markup)
}

/**
 * 후리가나 표기 검사: 문제가 있으면 설명 목록을 돌려준다.
 *  - 괄호 짝, 한자 위에만 후리가나, 읽기는 히라가나(가타카나도 허용), 괄호 밖에 맨 한자 금지
 */
export function checkFurigana(text: string, opts: { allowBareKanji?: boolean } = {}): string[] {
  const problems: string[] = []
  const opens = (text.match(/\{/g) ?? []).length
  const closes = (text.match(/\}/g) ?? []).length
  if (opens !== closes) problems.push(`후리가나 괄호 { } 짝이 맞지 않음`)
  for (const m of text.matchAll(/\{([^{}]*)\}/g)) {
    const inner = m[1]
    const bar = inner.split('|')
    if (bar.length !== 2) {
      problems.push(`후리가나 "{${inner}}" 는 {한자|읽기} 모양이어야 함`)
      continue
    }
    const [base, reading] = bar
    if (!KANJI.test(base)) problems.push(`후리가나 "{${inner}}": 앞쪽에 한자가 없음 (가나에는 후리가나를 달지 않음)`)
    // 숫자 + 한자({7時|しちじ}, {300円|さんびゃくえん})는 한 묶음으로 쓴다: 숫자 읽기가 바뀌어서 따로 읽히면 틀림
    if ([...base].some((c) => !KANJI.test(c) && !/[0-9]/.test(c))) problems.push(`후리가나 "{${inner}}": 앞쪽에는 한자만 (숫자는 함께 써도 됨, 보내는 가나는 괄호 밖에)`)
    if (!reading || [...reading].some((c) => !HIRAGANA.test(c) && !KATAKANA.test(c))) {
      problems.push(`후리가나 "{${inner}}": 읽기는 가나로만 적어야 함`)
    }
    if (reading && [...reading].length < [...base].filter((c) => KANJI.test(c)).length) problems.push(`후리가나 "{${inner}}": 읽기가 한자 수보다 짧음 (오타 의심)`)
  }
  if (/[0-9]\{|\}[0-9]/.test(text)) {
    problems.push(`숫자와 한자가 떨어져 있음 → 숫자까지 한 후리가나로 묶기 (예: {7時|しちじ}). 따로 두면 목소리가 숫자를 다르게 읽음`)
  }
  if (!opts.allowBareKanji) {
    const outside = text.replace(/\{[^{}]*\}/g, '')
    const bare = [...outside].filter((c) => KANJI.test(c))
    if (bare.length) problems.push(`후리가나 없는 한자 "${bare.join('')}" (→ {한자|읽기} 로 적기)`)
  }
  return problems
}

/** 글자 오타 검사: 일본어 자리에 섞이면 안 되는 글자 */
export function checkJaChars(text: string): string[] {
  const problems: string[] = []
  const plain = plainJa(text)
  if (HANGUL.test(plain)) problems.push(`일본어 자리에 한글이 섞여 있음 ("${plain}")`)
  if (/[ｦ-ﾟ]/.test(plain)) problems.push(`반각 가타카나(작은 폭 글자)가 있음 → 보통 가타카나로`)
  if (/[ゐゑヰヱ]/.test(plain)) problems.push(`지금은 안 쓰는 옛 가나(ゐ ゑ)가 있음`)
  // 작은 글자(ゃゅょ)는 い단 글자 뒤에만 온다
  const ISTEP = 'きぎしじちぢにひびぴみりキギシジチヂニヒビピミリ'
  for (const m of plain.matchAll(/[ゃゅょャュョ]/g)) {
    const before = plain[m.index - 1]
    if (!before || !ISTEP.includes(before)) problems.push(`작은 "${m[0]}" 앞에 い단 글자(き, し, ち…)가 없음 (오타 의심)`)
  }
  // 작은 っ 는 맨 끝이나 문장 부호 앞, 가나가 아닌 글자 앞에 오지 않는다
  for (const m of plain.matchAll(/[っッ]/g)) {
    const after = plain[m.index + 1]
    if (after === '！') continue // あっ！ 같은 놀람 소리는 괜찮음
    if (!after || JA_PUNCT.test(after) || !(HIRAGANA.test(after) || KATAKANA.test(after))) problems.push(`작은 "${m[0]}" 뒤에 소리가 없음 (오타 의심)`)
  }
  if (/[ぁ-ゖ]ー/.test(plain)) problems.push(`히라가나 뒤에 가타카나 긴소리 "ー"가 있음 (히라가나는 모음을 하나 더 써서 길게)`)
  if (/[ 　]/.test(plain.trim())) problems.push(`일본어 문장 안에 띄어쓰기가 있음 (일본어는 띄어 쓰지 않음)`)
  if (/[.,!?]/.test(plain) && hasJapanese(plain)) problems.push(`일본어 문장에 영어 문장 부호(. , ! ?)가 있음 → 。、！？`)
  return problems
}

/**
 * 정중체·보통체 짝: 두 보기가 말끝만 정중/보통으로 다르면 둘 다 정답일 수 있다.
 * (예: 学生です / 学生だ, 食べます / 食べる)
 */
const POLITE_PAIRS: [string, string][] = [
  ['です', 'だ'],
  ['でした', 'だった'],
  ['ではありません', 'ではない'],
  ['じゃありません', 'じゃない'],
  ['ません', 'ない'],
  ['ました', 'た'],
  ['ます', 'る'],
]

function stripEnd(t: string): string {
  return plainJa(t).replace(/[。！？!?.]+$/, '')
}

export function politePlainClash(a: string, b: string): boolean {
  const x = stripEnd(a)
  const y = stripEnd(b)
  if (x === y) return false
  for (const [p, q] of POLITE_PAIRS) {
    for (const [s, t] of [[x, y], [y, x]]) {
      if (s.endsWith(p) && t.endsWith(q) && s.slice(0, -p.length) === t.slice(0, -q.length)) return true
    }
  }
  return false
}

/** 보기를 비교할 때 쓰는 모양 (표기·문장 부호·빈칸 지움) */
export function choiceKey(text: string): string {
  return plainJa(text).replace(/[\s。、！？!?.,]/g, '').toLowerCase()
}

/**
 * 가나 보기의 "소리" 열쇠: 가타카나 → 히라가나, 소리가 같은 글자(を=お, ぢ=じ, づ=ず)는 하나로.
 * 두 보기의 열쇠가 같으면 소리로는 구별할 수 없다 (듣기 문제·소리 고르기에서 정답이 둘).
 */
export function kanaSoundKey(text: string): string | null {
  const plain = choiceKey(text)
  if (!/^[\u3041-\u3096\u30A1-\u30FA\u30FC]+$/.test(plain)) return null
  return [...plain]
    .map((c) => {
      const code = c.charCodeAt(0)
      return code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : c
    })
    .join('')
    .replace(/を/g, 'お')
    .replace(/ぢ/g, 'じ')
    .replace(/づ/g, 'ず')
}
