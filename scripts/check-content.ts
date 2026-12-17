// 콘텐츠 검사를 사람이 읽기 쉬운 한국어로 보여 준다.
// 사용: npm run check:content
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkCourse, mergeCourseIntoDict } from '../src/content/course.ts'
import { checkMockTests, mockAsLessons } from '../src/content/mock.ts'
import { loadContentFromDisk, loadDictionary } from '../src/content/load-from-disk.ts'
import { readingsFromDict, setKanjiReadings } from '../src/engine/write.ts'
import { validateCoach, validateCurriculum, validateLessons, validateWordDict } from '../src/content/validate.ts'

const root = process.cwd()
const { lessons, coach, curriculum, words: baseWords, course, mock, files } = loadContentFromDisk(root)
const mockLessons = mockAsLessons(mock.tests)
const dictionary = loadDictionary(root)
const words = mergeCourseIntoDict(baseWords, course)
// 쓰기 채점을 앱과 똑같이: 단어 사전의 한자 읽기를 넣고 검사한다 (정답을 한자로 써도 맞게 나오는지)
setKanjiReadings(readingsFromDict(words))
const problems: { where: string; message: string }[] = [
  ...validateLessons(lessons),
  ...validateLessons(mockLessons),
  ...checkMockTests(mock.tests).map((message) => ({ where: 'mock-tests.json', message })),
  ...validateCoach(coach),
  ...validateCurriculum(curriculum, lessons),
  ...validateWordDict(words, [...lessons, ...mockLessons]),
  ...checkCourse(course, words, dictionary).map((message) => ({ where: 'word-course.json', message })),
]
// 글꼴 검사: 콘텐츠에 나오는 한자가 일본어 글꼴 파일에 들어 있는지 (없으면 다른 모양 글꼴로 보임)
const fontKanji = new Set(readFileSync(join(root, 'src', 'assets', 'fonts', 'noto-jp-kanji.txt'), 'utf8').trim())
const contentText = [
  ...readdirSync(join(root, 'content')).filter((f) => f.endsWith('.json')).map((f) => join(root, 'content', f)),
  ...readdirSync(join(root, 'content', 'lessons')).filter((f) => f.endsWith('.json')).map((f) => join(root, 'content', 'lessons', f)),
].map((f) => readFileSync(f, 'utf8')).join('')
const missingKanji = [...new Set(contentText.match(/[\u4E00-\u9FFF\u3400-\u4DBF\u3005]/g) ?? [])].filter((k) => !fontKanji.has(k))
if (missingKanji.length > 0) {
  problems.push({
    where: '글꼴',
    message: `한자 ${missingKanji.join('')} 가 일본어 글꼴에 없어요 → python3 scripts/make-jp-font.py <NotoSansJP 글꼴 파일> 로 다시 만들어 주세요`,
  })
}

const count = lessons.reduce((n, l) => n + l.questions.length, 0)
const byType: Record<string, number> = {}
for (const l of lessons) for (const q of l.questions) byType[q.type] = (byType[q.type] ?? 0) + 1

console.log(`📚 레슨 파일 ${files.length}개, 문제 ${count}개를 검사했어요.`)
console.log(`   단어 사전: ${Object.keys(words).length}개${course.levels.length > 0 ? ` (단어 코스 ${course.levels.map((l) => `${l.title} ${l.words.length}`).join(', ')})` : ''}`)
console.log(`   미니 모의고사: ${mock.tests.length}회분, 문제 ${mockLessons.reduce((n, l) => n + l.questions.length, 0)}개`)
console.log(`   유형별: ${Object.entries(byType).map(([t, n]) => `${t} ${n}개`).join(', ')}`)
if (problems.length === 0) {
  console.log('✅ 문제 없음! (보기 중복·정답 하나, 가나·한자 오타, 후리가나 짝, 조각·단어 사전, 빈칸/문장 부호, 학습 지도, 글꼴 글자, 단어 코스, 모의고사 모두 통과)')
} else {
  console.log(`❌ 고칠 곳 ${problems.length}개:`)
  for (const p of problems) console.log(`   - [${p.where}] ${p.message}`)
  process.exit(1)
}
