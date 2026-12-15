// 단어 코스 (content/word-course.json): 초등 → 중학 → 토익 순서로 매일 새 단어를 배운다.
// 코스 단어는 단어 사전에도 합쳐서, 뜻 맞히기 문제와 단어 누르기에 그대로 쓴다.
import { isHead, POS_LABEL, type WordDict, type WordPos } from './words.ts'

export type CourseWord = {
  /** 영어 단어 (소문자 기본형) */
  w: string
  pos: WordPos
  ko: string
  /** 쉬운 예문과 한국어 뜻 */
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
      if (!merged[cw.w]) merged[cw.w] = { ko: cw.ko, pos: cw.pos }
    }
  }
  return merged
}

/** 코스 검사: 모양, 겹침, 예문에 단어가 들어 있는지, 철자 */
export function checkCourse(course: WordCourse, dict: WordDict, dictionary: Set<string>): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  const levelIds = new Set<string>()
  for (const level of course.levels) {
    if (levelIds.has(level.id)) problems.push(`코스 단계 id "${level.id}" 가 두 번 나와요`)
    levelIds.add(level.id)
    if (!level.title?.trim() || level.words.length === 0) problems.push(`코스 단계 "${level.id}" 의 이름이나 단어가 비어 있어요`)
    for (const cw of level.words) {
      const where = `${level.id}/${cw.w}`
      if (!/^[a-z]+(?:[-'][a-z]+)*$/.test(cw.w)) problems.push(`${where}: 단어는 소문자 영어로 적어야 해요`)
      if (seen.has(cw.w)) problems.push(`${where}: 코스 안에서 두 번 나와요`)
      seen.add(cw.w)
      if (!(cw.pos in POS_LABEL)) problems.push(`${where}: 품사 "${cw.pos}" 를 알 수 없어요`)
      if (!cw.ko?.trim() || !cw.ex?.trim() || !cw.exKo?.trim()) problems.push(`${where}: 뜻이나 예문이 비어 있어요`)
      if (cw.ex && !/[.!?]$/.test(cw.ex.trim())) problems.push(`${where}: 예문 끝에 문장 부호가 없어요`)
      const re = new RegExp(`\\b${cw.w}\\b`, 'i')
      if (cw.ex && !re.test(cw.ex)) problems.push(`${where}: 예문에 단어 "${cw.w}" 가 그대로 들어 있지 않아요`)
      for (const t of (cw.ex ?? '').match(/[A-Za-z]+/g) ?? []) {
        const low = t.toLowerCase()
        if (!dictionary.has(low) && !dictionary.has(t) && !dict[low]) problems.push(`${where}: 예문의 "${t}" 철자를 확인해 주세요`)
      }
      const head = dict[cw.w]
      if (!isHead(head)) problems.push(`${where}: 단어 사전에 합쳐지지 않았어요`)
    }
  }
  return problems
}
