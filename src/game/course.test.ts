import { describe, expect, it } from 'vitest'
import type { CourseLevel, CourseWord } from '../content/course.ts'
import type { WordDict } from '../content/words.ts'
import { createEmptySave, type SaveData } from '../storage/save.ts'
import { mergeSaves } from '../sync/merge.ts'
import { buildCourseQuiz, COURSE_NEW_PER_DAY, courseProgress, dueCourseWords, learnedToday, markSeen, newWordsToday } from './course.ts'

const names = ['apple', 'banana', 'cherry', 'grape', 'lemon', 'mango', 'melon', 'peach', 'pear', 'plum', 'kiwi', 'lime', 'fig', 'date']
const kos = ['사과', '바나나', '체리', '포도', '레몬', '망고', '멜론', '복숭아', '배 (과일)', '자두', '키위', '라임', '무화과', '대추']
const words: CourseWord[] = names.map((w, i) => ({ w, pos: 'noun', ko: kos[i], ex: `I like the ${w}.`, exKo: '좋아요.' }))
const dict: WordDict = Object.fromEntries(words.map((w) => [w.w, { ko: w.ko, pos: w.pos }]))
const levels: CourseLevel[] = [
  { id: 'a', title: 'A', desc: '', words: words.slice(0, 7) },
  { id: 'b', title: 'B', desc: '', words: words.slice(7) },
]

function answered(save: SaveData, w: string, ok: boolean, at: string): SaveData {
  return { ...save, history: [...save.history, { q: `word:${w}`, ok, at, retry: false }] }
}

describe('단어 코스', () => {
  const now = new Date('2026-12-14T10:00:00')

  it('하루에 새 단어 10개를 코스 순서대로 준다', () => {
    const save = createEmptySave(now)
    const fresh = newWordsToday(words, save, '2026-12-14')
    expect(fresh.map((w) => w.w)).toEqual(names.slice(0, COURSE_NEW_PER_DAY))
  })

  it('오늘 이미 배운 만큼은 빼고, 다 배우면 내일 다시 열린다', () => {
    let save = markSeen(createEmptySave(now), names.slice(0, 4), '2026-12-14')
    expect(learnedToday(save, '2026-12-14')).toBe(4)
    expect(newWordsToday(words, save, '2026-12-14').map((w) => w.w)).toEqual(names.slice(4, 10))
    save = markSeen(save, names.slice(4, 10), '2026-12-14')
    expect(newWordsToday(words, save, '2026-12-14')).toEqual([])
    expect(newWordsToday(words, save, '2026-12-15').map((w) => w.w)).toEqual(names.slice(10))
  })

  it('처음 배운 날은 바뀌지 않는다', () => {
    const save = markSeen(markSeen(createEmptySave(now), ['apple'], '2026-12-14'), ['apple'], '2026-12-15')
    expect(save.course?.seen.apple).toBe('2026-12-14')
  })

  it('배우고 아직 안 푼 단어와 복습 날이 된 단어를 다시 풀게 한다', () => {
    let save = markSeen(createEmptySave(now), ['apple', 'banana', 'cherry'], '2026-12-14')
    expect(dueCourseWords(words, save, '2026-12-14')).toEqual(['apple', 'banana', 'cherry'])
    save = answered(save, 'apple', true, '2026-12-14T10:00:00')
    save = answered(save, 'banana', false, '2026-12-14T10:01:00')
    // 그날은 둘 다 끝, cherry만 남음
    expect(dueCourseWords(words, save, '2026-12-14')).toEqual(['cherry'])
    // 틀린 banana는 다음 날, 맞힌 apple은 3일 뒤
    expect(dueCourseWords(words, save, '2026-12-15')).toEqual(['cherry', 'banana'])
    expect(dueCourseWords(words, save, '2026-12-17')).toContain('apple')
  })

  it('확인 퀴즈는 방금 배운 단어 먼저, 그다음 복습 단어', () => {
    let save = markSeen(createEmptySave(now), ['kiwi'], '2026-12-13')
    save = markSeen(save, ['apple', 'banana'], '2026-12-14')
    const quiz = buildCourseQuiz(dict, save, '2026-12-14', ['apple', 'banana'], words)
    expect(quiz.map((q) => q.id)).toEqual(['word:apple', 'word:banana', 'word:kiwi'])
  })

  it('단계별 진도를 센다', () => {
    const save = markSeen(createEmptySave(now), ['apple', 'peach'], '2026-12-14')
    expect(courseProgress(levels, save).map((p) => [p.id, p.seen, p.total])).toEqual([
      ['a', 1, 7],
      ['b', 1, 7],
    ])
  })

  it('두 기기에서 배운 단어를 모두 합친다', () => {
    const base = createEmptySave(now)
    const local = markSeen(base, ['apple', 'banana'], '2026-12-15')
    const remote = markSeen(base, ['banana', 'cherry'], '2026-12-14')
    const merged = mergeSaves(base, local, remote)
    expect(merged.course?.seen).toEqual({ apple: '2026-12-15', banana: '2026-12-14', cherry: '2026-12-14' })
  })
})
