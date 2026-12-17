import { describe, expect, it } from 'vitest'
import type { AnswerRecord } from '../engine/session.ts'
import { addDays, stageSummaries, studyDays, studyMsByDay, thisWeek, weekdayMon0, weeklyMinutes, wrongNotes } from './stats.ts'

const rec = (at: string, ok = true, q = 'q1'): AnswerRecord => ({ q, ok, at: new Date(at).toISOString(), retry: false })

describe('날짜 계산', () => {
  it('n일 더하기 (달·해 넘어가기 포함)', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('요일: 월요일이 0, 일요일이 6', () => {
    expect(weekdayMon0('2026-12-07')).toBe(0) // 월
    expect(weekdayMon0('2026-12-13')).toBe(6) // 일
  })
  it('이번 주는 월요일부터 7일', () => {
    expect(thisWeek(new Date(2026, 11, 9, 12))).toEqual([
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13',
    ])
  })
  it('월요일 새벽 2시는 아직 지난주(일요일)', () => {
    expect(thisWeek(new Date(2026, 11, 7, 2))[6]).toBe('2026-12-06')
  })
})

describe('공부한 날과 시간', () => {
  it('공부한 날 모으기 (새벽 4시 기준)', () => {
    const days = studyDays([rec('2026-12-08T10:00:00'), rec('2026-12-09T02:00:00'), rec('2026-12-09T09:00:00')])
    expect([...days].sort()).toEqual(['2026-12-08', '2026-12-09'])
  })
  it('문제 사이 간격을 더하고, 오래 쉬었으면 30초로 친다', () => {
    const ms = studyMsByDay([
      rec('2026-12-09T10:00:00'), // 첫 문제: 30초
      rec('2026-12-09T10:01:00'), // +60초
      rec('2026-12-09T10:01:20'), // +20초
      rec('2026-12-09T15:00:00'), // 오래 쉼: 30초
    ])
    expect(ms.get('2026-12-09')).toBe(140_000)
  })
  it('주별 공부 시간: 앞이 오래된 주, 끝이 이번 주', () => {
    const history: AnswerRecord[] = []
    // 지난주 수요일 10분, 이번 주 화요일 20분 (20초마다 한 문제)
    for (let i = 0; i < 30; i++) history.push(rec(`2026-12-02T10:${String(Math.floor((i * 20) / 60)).padStart(2, '0')}:${String((i * 20) % 60).padStart(2, '0')}`))
    for (let i = 0; i < 60; i++) history.push(rec(`2026-12-08T10:${String(Math.floor((i * 20) / 60)).padStart(2, '0')}:${String((i * 20) % 60).padStart(2, '0')}`))
    expect(weeklyMinutes(history, new Date(2026, 11, 9, 12), 3)).toEqual([0, 10, 20])
  })
})

describe('단계 진행 상황', () => {
  const curriculum = {
    stages: [
      { id: 's1', title: '1단계 왕초보 탈출', units: [{ id: 'u1', title: 'a', lessons: ['l1'] }, { id: 'u2', title: 'b', lessons: [] }] },
      { id: 's2', title: '2단계 기초 문장 만들기', units: [{ id: 'u3', title: 'c', lessons: ['l2'] }] },
    ],
  }
  it('처음에는 1단계가 지금 단계, 나머지는 잠김', () => {
    const s = stageSummaries(curriculum, new Set())
    expect(s.map((x) => x.state)).toEqual(['current', 'locked'])
    expect(s[0]).toMatchObject({ step: '1단계', name: '왕초보 탈출', doneUnits: 0, totalUnits: 2 })
  })
  it('레슨을 끝내면 유닛 하나 완료 (준비 중 유닛은 완료가 아님)', () => {
    const s = stageSummaries(curriculum, new Set(['l1']))
    expect(s[0]).toMatchObject({ state: 'current', doneUnits: 1 })
  })
  it('처음부터 열린 단계(고수 코스)는 앞 단계와 상관없이 지금 단계, 다 끝내면 완료', () => {
    const c = { stages: [...curriculum.stages, { id: 'pro', title: '고수 반말', open: true, units: [{ id: 'u9', title: 'z', lessons: ['p1'] }] }] }
    expect(stageSummaries(c, new Set()).map((x) => x.state)).toEqual(['current', 'locked', 'current'])
    expect(stageSummaries(c, new Set(['p1'])).map((x) => x.state)).toEqual(['current', 'locked', 'done'])
  })
  it('레슨 수도 센다 (유닛을 다 끝내지 않아도 레슨 하나마다 올라감)', () => {
    const c = { stages: [{ id: 's1', title: '1단계 왕초보 탈출', units: [{ id: 'u1', title: 'a', lessons: ['l1', 'l2', 'l3'] }, { id: 'u2', title: 'b', lessons: ['l4'] }] }] }
    const s = stageSummaries(c, new Set(['l1', 'l2']))
    expect(s[0]).toMatchObject({ doneUnits: 0, totalUnits: 2, doneLessons: 2, totalLessons: 4, lessonIds: ['l1', 'l2', 'l3', 'l4'] })
  })
})

describe('오답 노트', () => {
  it('틀린 문제만, 최근에 틀린 것이 위로, 다시 맞혔는지 표시', () => {
    const notes = wrongNotes([
      rec('2026-12-08T10:00:00', false, 'a'),
      rec('2026-12-08T10:01:00', true, 'b'),
      rec('2026-12-09T10:00:00', false, 'c'),
      rec('2026-12-09T10:05:00', true, 'a'),
      rec('2026-12-09T10:06:00', false, 'c'),
    ])
    expect(notes.map((n) => n.q)).toEqual(['c', 'a'])
    expect(notes[0]).toMatchObject({ wrong: 2, fixed: false })
    expect(notes[1]).toMatchObject({ wrong: 1, fixed: true })
  })
  it('같은 판의 "다시 도전"에서 맞힌 것은 아직 다시 맞힌 걸로 치지 않음', () => {
    const notes = wrongNotes([rec('2026-12-08T10:00:00', false, 'a'), { ...rec('2026-12-08T10:03:00', true, 'a'), retry: true }])
    expect(notes[0]).toMatchObject({ wrong: 1, fixed: false })
  })
})
