import type { Curriculum, Lesson } from './types.ts'

/** 맛보기 유닛 (진단 테스트와 단계 완료 선물 계산에서 뺀다) */
export const WARMUP_UNIT = 's1-u0'

/** 단계마다 들어 있는 레슨 (단계 완료 선물 계산용).
 *  맛보기 레슨은 세지 않는다 → 진짜 레슨이 아직 없는 단계는 맛보기만 끝내도 선물을 주지 않는다 */
export function stageLessons(curriculum: Curriculum): { id: string; title: string; lessons: string[] }[] {
  return curriculum.stages.map((s) => ({
    id: s.id,
    title: s.title,
    lessons: s.units.filter((u) => u.id !== WARMUP_UNIT).flatMap((u) => u.lessons),
  }))
}

/**
 * 열려 있는 레슨: 이미 끝낸 레슨 + 아직 안 끝낸 레슨 중 맨 앞의 하나.
 * (나중에 앞쪽에 새 레슨이 끼어들어도, 이미 끝낸 레슨은 계속 열려 있게)
 */
export function openLessons(completed: Set<string>, order: Lesson[]): Set<string> {
  const open = new Set<string>()
  let nextAdded = false
  for (const lesson of order) {
    if (completed.has(lesson.id)) open.add(lesson.id)
    else if (!nextAdded) {
      open.add(lesson.id)
      nextAdded = true
    }
  }
  return open
}

/**
 * 길(track)이 여러 개일 때 열려 있는 레슨: 길마다 따로 openLessons 를 계산해서 합친다.
 * (기본 길 = 1단계부터 차례로, 고수 코스처럼 처음부터 열린 단계 = 그 단계 안에서만 차례로)
 */
export function openLessonsByTrack(completed: Set<string>, tracks: Lesson[][]): Set<string> {
  const open = new Set<string>()
  for (const track of tracks) for (const id of openLessons(completed, track)) open.add(id)
  return open
}

/**
 * 오늘의 퀘스트·복습에 쓸 레슨: 열린 레슨 중 "시작해 본" 레슨만 (설명 카드를 먼저 보게).
 * 시작해 본 레슨 = 끝냈거나, 문제를 하나라도 풀었거나, 책갈피가 있는 레슨.
 * 하나도 없으면(완전 처음) 맨 앞 열린 레슨 하나.
 */
export function questLessons(order: Lesson[], open: Set<string>, started: Set<string>): Lesson[] {
  const picked = order.filter((l) => open.has(l.id) && started.has(l.id))
  if (picked.length > 0) return picked
  const first = order.find((l) => open.has(l.id))
  return first ? [first] : []
}
