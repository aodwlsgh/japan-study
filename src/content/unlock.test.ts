import { describe, expect, it } from 'vitest'
import { openLessons as unlockedLessonIds, openLessonsByTrack, questLessons } from './unlock.ts'
import type { Lesson } from './types.ts'

const L = (id: string) => ({ id, title: id, intro: 'i', questions: [] }) as Lesson

describe('레슨 열림 규칙', () => {
  const order = [L('a'), L('b'), L('c')]
  it('처음에는 첫 레슨만', () => expect([...unlockedLessonIds(new Set(), order)]).toEqual(['a']))
  it('끝낸 레슨 + 다음 하나', () => expect([...unlockedLessonIds(new Set(['a']), order)]).toEqual(['a', 'b']))
  it('앞에 새 레슨이 끼어들어도 끝낸 레슨은 계속 열림', () => {
    const withNew = [L('new'), ...order]
    expect([...unlockedLessonIds(new Set(['a', 'b']), withNew)].sort()).toEqual(['a', 'b', 'new'])
  })
})

describe('퀘스트에 쓸 레슨 (시작해 본 레슨만)', () => {
  const order = [L('a'), L('b'), L('c')]
  it('완전 처음이면 첫 레슨', () => expect(questLessons(order, new Set(['a']), new Set()).map((l) => l.id)).toEqual(['a']))
  it('열렸지만 시작 안 한 다음 레슨은 빠짐', () =>
    expect(questLessons(order, new Set(['a', 'b']), new Set(['a'])).map((l) => l.id)).toEqual(['a']))
  it('다음 레슨을 시작하면 들어감', () =>
    expect(questLessons(order, new Set(['a', 'b']), new Set(['a', 'b'])).map((l) => l.id)).toEqual(['a', 'b']))
})

describe('길이 여러 개일 때 (고수 코스)', () => {
  const main = [L('a'), L('b'), L('c')]
  const pro = [L('p1'), L('p2')]
  it('기본 길과 고수 코스가 따로 열린다: 처음에는 길마다 맨 앞 하나씩', () => {
    expect([...openLessonsByTrack(new Set(), [main, pro])].sort()).toEqual(['a', 'p1'])
  })
  it('고수 코스를 끝내도 기본 길은 그대로, 고수 코스는 다음 레슨이 열린다', () => {
    expect([...openLessonsByTrack(new Set(['p1']), [main, pro])].sort()).toEqual(['a', 'p1', 'p2'])
  })
})
