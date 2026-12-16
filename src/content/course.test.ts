import { describe, expect, it } from 'vitest'
import { checkCourse, isCourseWordPiece, mergeCourseIntoDict, type WordCourse } from './course.ts'
import type { WordDict } from './words.ts'

const dict: WordDict = {
  食べます: { ko: '먹어요', pos: 'verb', kana: 'たべます' },
  食べました: { of: '食べます', note: 'ました: ~했어요' },
  パン: { ko: '빵', pos: 'noun' },
  を: { ko: '~을/를', pos: 'particle' },
}
const course = (ex: string, w = '食べます', extra: Partial<WordCourse['levels'][0]['words'][0]> = {}): WordCourse => ({
  levels: [{ id: 'l1', title: '동사', desc: '', words: [{ w, pos: 'verb', ko: '먹어요', kana: 'たべます', ex, exKo: '빵을 먹었어요.', ...extra }] }],
})

describe('단어 코스 (일본어)', () => {
  it('바른 예문은 통과 (바뀐 모양 食べました 도 그 단어로 친다)', () => {
    expect(checkCourse(course('パン/を/{食|た}べました。'), dict)).toEqual([])
  })
  it('예문에 단어가 없거나, 사전에 없는 조각, 후리가나 없는 한자, 끝 부호 없음을 잡는다', () => {
    const p = checkCourse(course('パン/を/{食|た}べます'), dict).join('\n')
    expect(p).toContain('。？！')
    expect(checkCourse(course('パン/です。'), dict).join('\n')).toContain('들어 있지 않아요')
    expect(checkCourse(course('りんご/を/{食|た}べます。'), dict).join('\n')).toContain('"りんご"')
    expect(checkCourse(course('パン/を/食べます。'), dict).join('\n')).toContain('후리가나')
  })
  it('사전과 뜻·읽기가 다르면 다시 만들라고 알려 준다', () => {
    expect(checkCourse(course('パン/を/{食|た}べます。', '食べます', { ko: '먹다' }), dict).join('\n')).toContain('다시 만들어')
  })
  it('코스에만 있는 단어는 읽기와 함께 사전에 합쳐진다', () => {
    const c = course('パン/を/{食|た}べます。', '飲みます', { ko: '마셔요', kana: 'のみます' })
    expect(mergeCourseIntoDict(dict, c)['飲みます']).toEqual({ ko: '마셔요', pos: 'verb', kana: 'のみます' })
  })
  it('예문 조각이 그 단어인지 (후리가나 표기, 바뀐 모양 포함)', () => {
    expect(isCourseWordPiece(dict, '食べます', '{食|た}べました')).toBe(true)
    expect(isCourseWordPiece(dict, '食べます', 'パン')).toBe(false)
  })
})
