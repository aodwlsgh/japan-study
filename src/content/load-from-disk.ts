// (개발자용) 디스크에서 콘텐츠와 검사용 단어 목록을 읽는다. 검사 스크립트와 테스트에서 쓴다.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { CoachLines, Curriculum, Lesson } from './types.ts'
import type { WordCourse } from './course.ts'
import type { MockTests } from './mock.ts'
import type { WordDict } from './words.ts'

export function loadContentFromDisk(root: string): {
  lessons: Lesson[]
  coach: CoachLines
  curriculum: Curriculum
  words: WordDict
  course: WordCourse
  mock: MockTests
  files: string[]
} {
  const dir = join(root, 'content', 'lessons')
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
  const lessons = files.map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Lesson)
  const coach = JSON.parse(readFileSync(join(root, 'content', 'coach.json'), 'utf8')) as CoachLines
  const curriculum = JSON.parse(readFileSync(join(root, 'content', 'curriculum.json'), 'utf8')) as Curriculum
  const words = JSON.parse(readFileSync(join(root, 'content', 'words.json'), 'utf8')) as WordDict
  const course = JSON.parse(readFileSync(join(root, 'content', 'word-course.json'), 'utf8')) as WordCourse
  const mock = JSON.parse(readFileSync(join(root, 'content', 'mock-tests.json'), 'utf8')) as MockTests
  return { lessons, coach, curriculum, words, course, mock, files }
}

export function loadDictionary(root: string): Set<string> {
  // 일본어 앱: 영어 단어 사전 패키지는 뺐다. 검사기가 모르는 말(이름 등)만 content/extra-words.txt 에 한 줄에 하나씩 적는다.
  // (일본어용 검사 규칙은 Phase 2에서 새로 만든다)
  let extra: string[] = []
  try {
    extra = readFileSync(join(root, 'content', 'extra-words.txt'), 'utf8')
      .split('\n')
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w && !w.startsWith('#'))
  } catch {
    // 파일이 없으면 넘어감
  }
  return new Set(extra)
}
