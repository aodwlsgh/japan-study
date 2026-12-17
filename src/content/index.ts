// content/ 폴더의 JSON 파일을 앱으로 불러온다.
// 새 레슨 파일을 content/lessons/ 에 넣으면 자동으로 포함된다.
import coachJson from '../../content/coach.json'
import curriculumJson from '../../content/curriculum.json'
import wordsJson from '../../content/words.json'
import courseJson from '../../content/word-course.json'
import mockJson from '../../content/mock-tests.json'
import { mockParts, type MockTest, type MockTests } from './mock.ts'
import { mergeCourseIntoDict, type CourseWord, type WordCourse } from './course.ts'
import type { FinishContext, StageInfo } from '../game/progress.ts'
import { buildPlacementTest, type PlacementUnit } from '../game/placement.ts'
import type { CoachLines, Curriculum, Lesson, Question } from './types.ts'
import { openLessonsByTrack, questLessons, stageLessons, WARMUP_UNIT } from './unlock.ts'
import type { WordDict } from './words.ts'
import { readingsFromDict, setKanjiReadings } from '../engine/write.ts'

const lessonFiles = import.meta.glob<Lesson>('../../content/lessons/*.json', { eager: true, import: 'default' })

export const lessons: Lesson[] = Object.values(lessonFiles)
export const coach: CoachLines = coachJson
export const curriculum: Curriculum = curriculumJson

/** 학습 지도 순서대로 늘어놓은 레슨 목록 */
export const lessonsInOrder: Lesson[] = curriculum.stages.flatMap((s) =>
  s.units.flatMap((u) => u.lessons.map((id) => lessons.find((l) => l.id === id)!)),
)

const stageLessonList = (s: Curriculum['stages'][number]) => s.units.flatMap((u) => u.lessons.map((id) => lessons.find((l) => l.id === id)!))
/** 처음부터 열린 단계(고수 코스)의 id */
export const openStageIds = new Set(curriculum.stages.filter((s) => s.open).map((s) => s.id))
/** 레슨이 열리는 길: 기본 길(1단계부터 차례로) + 처음부터 열린 단계마다 하나씩 */
const tracks: Lesson[][] = [
  curriculum.stages.filter((s) => !s.open).flatMap(stageLessonList),
  ...curriculum.stages.filter((s) => s.open).map(stageLessonList),
]

/**
 * 열려 있는 레슨: 이미 끝낸 레슨 + 진단 테스트로 건너뛸 수 있게 된 레슨 + 길마다 그 밖의 레슨 중 맨 앞의 하나
 */
export function unlockedLessonIds(completed: Set<string>, placed: Set<string> = new Set()): Set<string> {
  return openLessonsByTrack(new Set([...completed, ...placed]), tracks)
}

/** 단계마다 들어 있는 레슨 (단계 완료 선물 계산용, 맛보기 레슨은 빼고) */
export const stageInfos: StageInfo[] = stageLessons(curriculum)

/** 수준 진단 테스트로 볼 유닛: 모든 단계의 유닛 (맛보기 유닛은 빼고, 유닛을 하나라도 통과하면 맛보기도 연다).
 *  모르는 유닛이 한 단계에서 2개 나오면 테스트가 일찍 끝나서, 왕초보는 몇 문제만 푼다 */
export const placementUnits: PlacementUnit[] = curriculum.stages.filter((s) => !s.open).flatMap((s) =>
  s.units
    .filter((u) => u.id !== WARMUP_UNIT && u.lessons.length > 0)
    .map((u) => ({ id: u.id, title: u.title, stage: s.id, stageTitle: s.title, lessons: u.lessons.map((id) => lessons.find((l) => l.id === id)!) })),
)
/** 진단 테스트에 들어가는 단계 수 (고수 코스는 빼고) */
export const placementStageCount = curriculum.stages.filter((s) => !s.open).length
/** 진단 테스트 문제 수 */
export const placementSize = buildPlacementTest(placementUnits).length
const warmupLessons = curriculum.stages[0].units.find((u) => u.id === WARMUP_UNIT)?.lessons ?? []

/** 미니 모의고사 회차들 */
export const mockTests: MockTest[] = (mockJson as MockTests).tests

/** 끝낼 때 넘겨줄 학습 지도 정보 */
export const finishContext: FinishContext = {
  stages: stageInfos,
  placement: { units: placementUnits, warmup: warmupLessons },
  mock: { parts: mockParts(mockTests) },
}

/** 레슨 id로 그 레슨 찾기 + 문제 id로 그 문제가 들어 있는 레슨 찾기 */
export const lessonOfQuestion = new Map(lessons.flatMap((l) => l.questions.map((q) => [q.id, l] as const)))

/**
 * 퀘스트·복습에 쓸 문제: 열린 레슨 중 시작해 본 레슨의 문제들.
 * started = 끝냈거나, 문제를 풀어 봤거나, 책갈피가 있는 레슨 id
 */
export function questionPool(completed: Set<string>, started: Set<string>, placed: Set<string> = new Set()): Question[] {
  return questLessons(lessonsInOrder, unlockedLessonIds(completed, placed), started).flatMap((l) => l.questions)
}

export function findLesson(id: string): Lesson | undefined {
  return lessons.find((l) => l.id === id)
}

/** 단어 사전 (단어를 누르면 뜻 보여 주기, 단어장 퀴즈) */
export const wordCourse: WordCourse = courseJson as WordCourse

/** 단어 코스 순서대로 늘어놓은 단어 */
export const courseWords: CourseWord[] = wordCourse.levels.flatMap((l) => l.words)

/** 단어 사전 + 코스 단어 */
export const wordDict: WordDict = mergeCourseIntoDict(wordsJson as WordDict, wordCourse)
// 쓰기 채점이 한자로 쓴 답을 읽기로 바꿀 수 있게 사전의 한자 읽기를 넘겨준다
setKanjiReadings(readingsFromDict(wordDict))
