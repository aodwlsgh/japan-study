// 단어 코스 (content/word-course.json): 인사 → 물건 → 음식 → … 순서로 매일 새 단어를 배운다.
// 코스는 scripts/make-word-course.ts 가 단어 사전과 레슨 문장으로 만든다.
// 코스 단어는 단어 사전에도 합쳐서, 뜻 맞히기 문제와 단어 누르기에 그대로 쓴다.
import { checkFurigana, pieceKey, splitJaPieces } from './ja.ts'
import { isHead, lookupWord, POS_LABEL, type WordDict, type WordPos } from './words.ts'

export type CourseWord = {
  /** 일본어 단어 (단어 사전 열쇠와 같은 모양, 후리가나 표기 없이) 예: 食べます */
  w: string
  pos: WordPos
  ko: string
  /** 한자가 있으면 읽기 (후리가나) */
  kana?: string
  /** 쉬운 예문 (조각을 / 로 나누고 한자는 {한자|읽기}) 과 한국어 뜻 */
  ex: string
  exKo: string
}

export type CourseLevel = { id: string; title: string; desc: string; words: CourseWord[] }
export type WordCourse = { levels: CourseLevel[] }

/** 단어 사전 + 코스 단어 (사전에 이미 있는 단어는 사전 뜻을 그대로 둔다) */
export function mergeCourseIntoDict(dict: WordDict, course: WordCourse): WordDict {
  const merged: WordDict = { ...dict }
  for (const level of course.levels) {
    for (const cw of level.words) {
      if (!merged[cw.w]) merged[cw.w] = cw.kana ? { ko: cw.ko, pos: cw.pos, kana: cw.kana } : { ko: cw.ko, pos: cw.pos }
    }
  }
  return merged
}

/** 예문 속 조각 중 이 단어(또는 바뀐 모양)인 것 */
export function isCourseWordPiece(dict: WordDict, word: string, markup: string): boolean {
  const hit = lookupWord(dict, pieceKey(markup))
  return !!hit && hit.head === word
}

/** 코스 검사: 모양, 겹침, 사전과 같은 뜻, 예문(후리가나·조각·단어가 들어 있는지) */
export function checkCourse(course: WordCourse, dict: WordDict, _dictionary?: unknown): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  const levelIds = new Set<string>()
  for (const level of course.levels) {
    if (levelIds.has(level.id)) problems.push(`코스 단계 id "${level.id}" 가 두 번 나와요`)
    levelIds.add(level.id)
    if (!level.title?.trim() || level.words.length === 0) problems.push(`코스 단계 "${level.id}" 의 이름이나 단어가 비어 있어요`)
    for (const cw of level.words) {
      const where = `${level.id}/${cw.w}`
      if (/[{}|/\s]/.test(cw.w) || !cw.w) problems.push(`${where}: 단어는 후리가나 표기나 / 없이 보이는 글자 그대로 적어요`)
      if (seen.has(cw.w)) problems.push(`${where}: 코스 안에서 두 번 나와요`)
      seen.add(cw.w)
      if (!(cw.pos in POS_LABEL)) problems.push(`${where}: 품사 "${cw.pos}" 를 알 수 없어요`)
      if (!cw.ko?.trim() || !cw.ex?.trim() || !cw.exKo?.trim()) problems.push(`${where}: 뜻이나 예문이 비어 있어요`)
      const head = dict[cw.w]
      if (!isHead(head)) problems.push(`${where}: 단어 사전에 기본형으로 없어요`)
      else if (head.ko !== cw.ko || head.pos !== cw.pos || (head.kana ?? '') !== (cw.kana ?? '')) {
        problems.push(`${where}: 단어 사전과 뜻·품사·읽기가 달라요 (node scripts/make-word-course.ts 로 다시 만들어 주세요)`)
      }
      if (!cw.ex) continue
      if (!/[。？！]$/.test(cw.ex.trim())) problems.push(`${where}: 예문 끝에 。？！ 가 없어요`)
      if (cw.exKo && !/[.?!]$/.test(cw.exKo.trim())) problems.push(`${where}: 한국어 뜻 끝에 문장 부호가 없어요`)
      for (const f of checkFurigana(cw.ex)) problems.push(`${where}: 예문 ${f}`)
      const pieces = splitJaPieces(cw.ex).filter((p) => p.word)
      for (const p of pieces) {
        if (!lookupWord(dict, pieceKey(p.markup))) problems.push(`${where}: 예문 조각 "${pieceKey(p.markup)}" 의 뜻이 단어 사전에 없어요`)
      }
      if (!pieces.some((p) => isCourseWordPiece(dict, cw.w, p.markup))) problems.push(`${where}: 예문에 단어 "${cw.w}" 가 들어 있지 않아요`)
    }
  }
  return problems
}
