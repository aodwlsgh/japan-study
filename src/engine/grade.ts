import { HANGUL, hasJapanese } from '../content/ja.ts'
import type { Question } from '../content/types.ts'
import { checkEssay, isWriteCorrect } from './write.ts'

/** 사용자가 고른 답 (text: 일본어로 직접 쓴 글) */
export type UserAnswer = { kind: 'choice'; index: number } | { kind: 'order'; words: string[] } | { kind: 'text'; text: string }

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
    case 'write':
      return answer.kind === 'text' && isWriteCorrect(answer.text, question.answers)
    case 'essay':
      return answer.kind === 'text' && checkEssay(answer.text, question).ok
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
      // 조각 사이에 단어 경계 / 를 넣어 둔다 (화면에는 안 보이고 띄어쓰기도 없음, 조각마다 눌러서 뜻 보기)
      return question.words.join('/') + question.ending
    case 'listen':
      return question.choices[question.answer]
    case 'write':
      return question.answers[0]
    case 'essay':
      return question.model
  }
}

/** 일본어만 들어 있는 글 (한글이 섞이면 읽지 않는다) */
function speakable(text: string): boolean {
  return hasJapanese(text) && !HANGUL.test(text)
}

/** 답을 확인한 뒤 달콩이가 읽어 줄 일본어 (읽을 일본어가 없으면 null) */
export function answerSpeech(question: Question): string | null {
  switch (question.type) {
    case 'choice': {
      const answer = question.choices[question.answer]
      // 한자 읽기 문제(山 → やま): 정답 읽기를 후리가나로 붙여서 읽는다 (목소리가 다른 읽기(さん)로 읽지 않게)
      if (question.bare && /^[\u4E00-\u9FFF\u3400-\u4DBF\u3005]+$/.test(question.question) && speakable(answer) && !/[{]/.test(answer)) {
        return `{${question.question}|${answer}}`
      }
      if (speakable(question.question)) return question.question
      return speakable(answer) ? answer : null
    }
    case 'blank':
    case 'order':
      return correctAnswerText(question)
    case 'listen':
      // 질문-응답은 질문이 아니라 "알맞은 대답"을 읽어 준다 (질문은 위 🔊로 다시 들을 수 있음)
      return question.respond ? question.choices[question.answer] : question.audio
    case 'write':
      return question.answers[0]
    case 'essay':
      return question.model
  }
}

/** 문제 화면에 🔊 버튼으로 읽어 줄 일본어 (답을 알려 주지 않는 것만. 없으면 null) */
export function questionSpeech(question: Question): string | null {
  if (question.type === 'choice' && !question.bare && speakable(question.question)) return question.question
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
