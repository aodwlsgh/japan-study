import { describe, expect, it } from 'vitest'
import { mergeCourseIntoDict } from './course.ts'
import { loadContentFromDisk } from './load-from-disk.ts'
import { displayWord, isHead, makeWordQuestion, meaningsOverlap } from './words.ts'

const disk = loadContentFromDisk(process.cwd())
const wordDict = mergeCourseIntoDict(disk.words, disk.course)

describe('단어 모양과 보기', () => {
  it('요일·언어·줄임말은 대문자로 보여 준다', () => {
    expect(displayWord('i')).toBe('I')
    expect(displayWord('monday')).toBe('Monday')
    expect(displayWord('tv')).toBe('TV')
    expect(displayWord('toeic')).toBe('TOEIC')
    expect(displayWord('apple')).toBe('apple')
  })

  it('비슷한 뜻을 알아본다', () => {
    expect(meaningsOverlap('할인', '할인 판매')).toBe(true)
    expect(meaningsOverlap('집', '집 (건물)')).toBe(true)
    expect(meaningsOverlap('직원, 종업원', '종업원')).toBe(true)
    expect(meaningsOverlap('사과', '바나나')).toBe(false)
  })

  it('모든 단어로 문제를 만들 수 있고, 틀린 보기는 정답과 뜻이 겹치지 않는다', () => {
    let count = 0
    for (const [head, e] of Object.entries(wordDict)) {
      if (!isHead(e)) continue
      for (const reverse of [false, true]) {
        const q = makeWordQuestion(wordDict, head, reverse)
        expect(q, head).not.toBeNull()
        if (!reverse) {
          const wrong = q!.choices.filter((_, i) => i !== q!.answer)
          for (const w of wrong) expect(meaningsOverlap(w, e.ko), `${head}: ${w}`).toBe(false)
        }
        count++
      }
    }
    // 일본어 단어 사전은 아직 비어 있다 (Phase 2부터 채운다). 단어가 있으면 하나도 빠짐없이 문제가 만들어져야 한다.
    expect(count).toBe(2 * Object.values(wordDict).filter(isHead).length)
  })
})
