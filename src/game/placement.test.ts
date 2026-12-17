import { describe, expect, it } from 'vitest'
import type { Lesson, Question } from '../content/types.ts'
import { buildPlacementTest, placementOutcome, placementQuestionOf, placementShouldStop, showPlacementHint, type PlacementUnit } from './placement.ts'

const q = (id: string, level: 1 | 2, type: Question['type'] = 'choice'): Question =>
  ({ id, level, type, prompt: '', hint: '', explanation: '', question: 'x', choices: ['a', 'b'], answer: 0 }) as Question
const lesson = (id: string, qs: Question[]): Lesson => ({ id, title: id, intro: '', questions: qs })

const units: PlacementUnit[] = [
  { id: 'u1', title: '유닛1', lessons: [lesson('a', [q('a1', 1), q('a2', 2, 'listen'), q('a3', 2)]), lesson('b', [q('b1', 2, 'listen')])] },
  { id: 'u2', title: '유닛2', lessons: [lesson('c', [q('c1', 1), q('c2', 2)])] },
]

describe('수준 진단 테스트', () => {
  it('레슨마다 가장 어려운 단계의 듣기가 아닌 첫 문제, 없으면 듣기 문제', () => {
    expect(placementQuestionOf(units[0].lessons[0])?.id).toBe('a3')
    expect(placementQuestionOf(units[0].lessons[1])?.id).toBe('b1')
    expect(buildPlacementTest(units).map((x) => x.id)).toEqual(['a3', 'b1', 'c2'])
  })

  it('유닛의 문제를 모두 맞혀야 그 유닛 레슨을 연다 + 맛보기도 함께', () => {
    const r = placementOutcome(units, { a3: true, b1: false, c2: true }, ['sample'])
    expect(r.units.map((u) => u.passed)).toEqual([false, true])
    expect(r.lessons).toEqual(['sample', 'c'])
  })

  it('하나도 통과 못 하면 아무것도 열지 않음 (맛보기도)', () => {
    expect(placementOutcome(units, {}, ['sample']).lessons).toEqual([])
  })
})

describe('수준 진단 테스트와 이야기 레슨', () => {
  it('이야기 레슨은 진단 문제에서 빼지만, 유닛을 통과하면 함께 열림', () => {
    const storyLesson: Lesson = { ...lesson('s', [q('s1', 2)]), story: { title: 't', picture: '📖', lines: [{ ja: 'こんにちは。', ko: '안녕.' }] } }
    const u: PlacementUnit[] = [{ id: 'u', title: 'u', lessons: [lesson('a', [q('a1', 2)]), storyLesson] }]
    expect(buildPlacementTest(u).map((x) => x.id)).toEqual(['a1'])
    expect(placementOutcome(u, { a1: true }).lessons).toEqual(['a', 's'])
  })
})

describe('1~4단계 진단 테스트', () => {
  const three = (p: string): Lesson[] => [lesson(`${p}a`, [q(`${p}a1`, 2)]), lesson(`${p}b`, [q(`${p}b1`, 2)]), lesson(`${p}c`, [q(`${p}c1`, 2)])]
  const unit = (id: string, stage: string): PlacementUnit => ({ id, title: id, stage, lessons: three(id) })

  it('레슨이 3개인 유닛은 첫 레슨과 마지막 레슨에서 한 문제씩', () => {
    expect(buildPlacementTest([unit('u', 's1')]).map((x) => x.id)).toEqual(['ua1', 'uc1'])
  })

  it('한 단계에서 2개 이상 유닛을 통과 못 하면, 다음 단계는 다 맞혀도 건너뛰지 않음', () => {
    const units = [unit('a', 's1'), unit('b', 's1'), unit('c', 's1'), unit('d', 's2')]
    const all = Object.fromEntries(buildPlacementTest(units).map((x) => [x.id, true]))
    const r = placementOutcome(units, { ...all, aa1: false, ba1: false })
    expect(r.units.map((u) => u.passed)).toEqual([false, false, true, false])
    expect(r.units.map((u) => u.blocked ?? false)).toEqual([false, false, false, true])
    expect(r.lessons).toEqual(['ca', 'cb', 'cc'])
  })

  it('한 유닛만 틀리면 다음 단계도 건너뛸 수 있음', () => {
    const units = [unit('a', 's1'), unit('b', 's1'), unit('d', 's2')]
    const all = Object.fromEntries(buildPlacementTest(units).map((x) => [x.id, true]))
    const r = placementOutcome(units, { ...all, aa1: false })
    expect(r.units.map((u) => u.passed)).toEqual([false, true, true])
  })
})

describe('진단 테스트 일찍 끝내기', () => {
  const two = (p: string): Lesson[] => [lesson(`${p}a`, [q(`${p}a1`, 2)]), lesson(`${p}b`, [q(`${p}b1`, 2)])]
  const unit = (id: string, stage: string): PlacementUnit => ({ id, title: id, stage, stageTitle: `단계 ${stage}`, lessons: two(id) })
  const units = [unit('a', 's1'), unit('b', 's1'), unit('c', 's1'), unit('d', 's2')]

  it('한 단계에서 모르는 유닛이 2개가 되면 끝', () => {
    expect(placementShouldStop(units, {})).toBe(false)
    expect(placementShouldStop(units, { aa1: false })).toBe(false)
    expect(placementShouldStop(units, { aa1: false, ab1: true, ba1: true, bb1: false })).toBe(true)
  })

  it('다른 단계에서 하나씩 틀린 것은 끝내지 않음', () => {
    const all = Object.fromEntries(buildPlacementTest(units).map((x) => [x.id, true]))
    expect(placementShouldStop(units, { ...all, aa1: false, da1: false })).toBe(false)
  })

  it('일찍 끝나서 못 푼 유닛은 "앞 단계부터" + 단계 이름이 붙음', () => {
    const r = placementOutcome(units, { aa1: false, ab1: true, ba1: false, bb1: true })
    expect(r.units.map((u) => [u.passed, u.blocked ?? false])).toEqual([[false, false], [false, false], [false, true], [false, true]])
    expect(r.units[0].stage).toBe('단계 s1')
    expect(r.lessons).toEqual([])
  })
})

describe('홈의 진단 테스트 안내', () => {
  const done = { bestCorrect: 12, total: 12, timesCompleted: 1, lastCompletedAt: '' }
  it('처음 온 사람에게만 보임', () => {
    expect(showPlacementHint({ lessons: {} })).toBe(true)
    expect(showPlacementHint({ lessons: { a: done, b: done, c: done } })).toBe(false)
    expect(showPlacementHint({ lessons: {}, placement: { doneAt: '', lessons: [], units: [] } })).toBe(false)
  })
})
