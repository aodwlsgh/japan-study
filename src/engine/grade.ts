import type { Question } from '../content/types.ts'

/** 사용자가 고른 답 */
export type UserAnswer = { kind: 'choice'; index: number } | { kind: 'order'; words: string[] }

/** 답이 맞았는지 판정한다 */
export function isCorrect(question: Question, answer: UserAnswer): boolean {
  switch (question.type) {
    case 'choice':
    case 'blank':
    case 'listen':
      return answer.kind === 'choice' && answer.index === question.answer
    case 'order':
      return (
        answer.kind === 'order' &&
        answer.words.length === question.words.length &&
        answer.words.every((w, i) => w === question.words[i])
      )
  }
}

/** 화면에 보여 줄 정답 글자 */
export function correctAnswerText(question: Question): string {
  switch (question.type) {
    case 'choice':
      return question.choices[question.answer]
    case 'blank':
      return question.sentence.replace('___', question.choices[question.answer])
    case 'order':
      return question.words.join(' ') + question.ending
    case 'listen':
      return question.choices[question.answer]
  }
}

const HANGUL = /[ㄱ-ㆎ가-힣]/

/** 답을 확인한 뒤 달콩이가 읽어 줄 영어 (읽을 영어가 없으면 null) */
export function answerSpeech(question: Question): string | null {
  switch (question.type) {
    case 'choice':
      if (!HANGUL.test(question.question)) return question.question
      return HANGUL.test(question.choices[question.answer]) ? null : question.choices[question.answer]
    case 'blank':
    case 'order':
      return correctAnswerText(question)
    case 'listen':
      // 질문-응답은 질문이 아니라 "알맞은 대답"을 읽어 준다 (질문은 위 🔊로 다시 들을 수 있음)
      return question.respond ? question.choices[question.answer] : question.audio
  }
}

/** 문제 화면에 🔊 버튼으로 읽어 줄 영어 (답을 알려 주지 않는 것만. 없으면 null) */
export function questionSpeech(question: Question): string | null {
  if (question.type === 'choice' && !HANGUL.test(question.question)) return question.question
  if (question.type === 'listen') return question.audio
  return null
}

/** 0 이상 1 미만의 수를 돌려주는 주사위 (테스트에서는 고정된 주사위를 넣는다) */
export type Random = () => number

/**
 * 단어 순서 문제용으로 단어를 섞는다.
 * 섞었는데 우연히 정답 순서와 같으면 다시 섞는다 (그냥 누르기만 해도 정답이 되는 걸 막기 위해).
 */
export function shuffleWords(words: string[], random: Random): string[] {
  const allSame = words.every((w) => w === words[0])
  for (let attempt = 0; attempt < 20; attempt++) {
    const copy = [...words]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    if (allSame || copy.some((w, i) => w !== words[i])) return copy
  }
  // 20번 섞어도 같으면 한 칸씩 밀어서라도 다르게 만든다
  return [...words.slice(1), words[0]]
}

/**
 * 보기 순서를 섞는다: [0,1,2,3] → 예) [2,0,3,1]
 * 문제 파일에는 정답이 첫 번째에 있는 경우가 많아서, 화면에서는 섞어서 보여 준다.
 * (정답 번호는 그대로 두고 "보여 주는 순서"만 바꾼다)
 */
export function shuffleOrder(count: number, random: Random): number[] {
  const order = Array.from({ length: count }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

export function pick<T>(items: T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}
