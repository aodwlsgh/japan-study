// 콘텐츠 자동 검사기: 사람이 실수하기 쉬운 것들을 기계가 대신 찾아낸다.
// 브라우저 기능을 쓰지 않으므로 node 스크립트와 테스트 양쪽에서 쓸 수 있다.
import { answerSpeech } from '../engine/grade.ts'
import { checkDict, missingWords, type WordDict } from './words.ts'
import type { CoachLines, ConceptCard, Curriculum, Lesson, Question, Story } from './types.ts'

export type Problem = { where: string; message: string }

const HANGUL = /[ㄱ-ㆎ가-힣]/
const ENGLISH_WORD = /[A-Za-z]+(?:'[A-Za-z]+)?/g

function checkText(where: string, field: string, value: unknown, problems: Problem[]) {
  if (typeof value !== 'string' || value.trim() === '') {
    problems.push({ where, message: `${field}: 비어 있음` })
    return
  }
  if (value !== value.trim()) problems.push({ where, message: `${field}: 앞이나 뒤에 빈칸이 있음` })
  if (/ {2,}/.test(value)) problems.push({ where, message: `${field}: 빈칸이 두 번 연속 있음` })
}

/** 영어 문장/단어에 한글이 섞였거나 사전에 없는 단어(오타 의심)가 있는지 검사 */
function checkEnglish(
  where: string,
  field: string,
  value: string,
  dictionary: Set<string>,
  problems: Problem[],
) {
  if (HANGUL.test(value)) problems.push({ where, message: `${field}: 영어 자리에 한글이 섞여 있음 ("${value}")` })
  for (const word of value.match(ENGLISH_WORD) ?? []) {
    const lower = word.toLowerCase()
    if (lower === 'i' || dictionary.has(lower)) continue
    problems.push({ where, message: `${field}: 사전에 없는 단어 "${word}" (오타 의심)` })
  }
}

function checkChoices(
  where: string,
  choices: unknown,
  answer: unknown,
  english: boolean,
  dictionary: Set<string>,
  problems: Problem[],
) {
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > 4) {
    problems.push({ where, message: '보기: 2~4개여야 함' })
    return
  }
  const seen = new Set<string>()
  choices.forEach((c, i) => {
    checkText(where, `보기 ${i + 1}`, c, problems)
    if (typeof c !== 'string') return
    const key = c.trim().toLowerCase()
    if (seen.has(key)) problems.push({ where, message: `보기: "${c}"가 두 번 나옴 (정답이 둘이 될 수 있음)` })
    seen.add(key)
    if (english) checkEnglish(where, `보기 ${i + 1}`, c, dictionary, problems)
  })
  if (!Number.isInteger(answer) || (answer as number) < 0 || (answer as number) >= choices.length) {
    problems.push({ where, message: `정답 번호 ${String(answer)}: 보기 범위를 벗어남 (정답 없음)` })
  }
}

function isEnglishChoices(choices: unknown): boolean {
  return Array.isArray(choices) && choices.every((c) => typeof c === 'string' && !HANGUL.test(c))
}

function checkQuestion(q: Question, dictionary: Set<string>, problems: Problem[]) {
  const where = `문제 ${q.id ?? '(id 없음)'}`
  for (const field of ['prompt', 'hint', 'explanation'] as const) checkText(where, field, q[field], problems)
  if (![1, 2, 3].includes(q.level)) problems.push({ where, message: `level: 1, 2, 3 중 하나여야 함` })

  switch (q.type) {
    case 'choice':
      checkText(where, 'question', q.question, problems)
      checkChoices(where, q.choices, q.answer, isEnglishChoices(q.choices), dictionary, problems)
      if (!HANGUL.test(q.question)) checkEnglish(where, 'question', q.question, dictionary, problems)
      if (q.passage !== undefined) checkStory(`${where} 지문`, q.passage, dictionary, problems)
      break
    case 'blank': {
      checkText(where, 'sentence', q.sentence, problems)
      checkText(where, 'translation', q.translation, problems)
      const blanks = (q.sentence.match(/___/g) ?? []).length
      if (blanks !== 1) problems.push({ where, message: `빈칸(___)이 ${blanks}개 있음. 정확히 1개여야 함` })
      if (/_{4,}/.test(q.sentence)) problems.push({ where, message: '빈칸은 밑줄 3개(___)로만 표시해야 함' })
      if (!/^[A-Z_]/.test(q.sentence)) problems.push({ where, message: '문장이 대문자로 시작하지 않음' })
      if (!/[.?!]$/.test(q.sentence)) problems.push({ where, message: '문장 끝에 . ? ! 가 없음' })
      checkEnglish(where, 'sentence', q.sentence.replace('___', ''), dictionary, problems)
      checkChoices(where, q.choices, q.answer, true, dictionary, problems)
      break
    }
    case 'order': {
      checkText(where, 'translation', q.translation, problems)
      if (!Array.isArray(q.words) || q.words.length < 2) {
        problems.push({ where, message: '단어가 2개 이상이어야 함' })
        break
      }
      q.words.forEach((w, i) => {
        checkText(where, `단어 ${i + 1}`, w, problems)
        if (/[.?!,]/.test(w)) problems.push({ where, message: `단어 "${w}"에 문장 부호가 들어 있음 (ending에 따로 적기)` })
        if (/\s/.test(w.trim())) problems.push({ where, message: `단어 "${w}"에 빈칸이 있음 (한 칸에 한 단어)` })
        checkEnglish(where, `단어 ${i + 1}`, w, dictionary, problems)
      })
      if (!/^[A-Z]/.test(q.words[0])) problems.push({ where, message: '첫 단어가 대문자로 시작하지 않음' })
      if (!['.', '?', '!'].includes(q.ending)) problems.push({ where, message: 'ending은 . ? ! 중 하나여야 함' })
      break
    }
    case 'listen': {
      checkText(where, 'audio', q.audio, problems)
      checkText(where, 'translation', q.translation, problems)
      if (typeof q.audio === 'string') checkEnglish(where, 'audio', q.audio, dictionary, problems)
      const english = isEnglishChoices(q.choices)
      checkChoices(where, q.choices, q.answer, english, dictionary, problems)
      if (q.respond) {
        // 질문-응답: 들려주는 말은 질문(?로 끝남), 보기는 영어 대답이어야 함
        if (typeof q.audio === 'string' && !/\?$/.test(q.audio.trim())) problems.push({ where, message: '질문-응답 문제인데 들려주는 말이 ? 로 끝나지 않음' })
        if (!english) problems.push({ where, message: '질문-응답 문제의 보기는 영어 대답이어야 함' })
        for (const [i, c] of (Array.isArray(q.choices) ? q.choices : []).entries()) {
          if (typeof c === 'string' && !/^[A-Z]/.test(c)) problems.push({ where, message: `보기 ${i + 1}: 대답이 대문자로 시작하지 않음` })
          if (typeof c === 'string' && !/[.?!]$/.test(c)) problems.push({ where, message: `보기 ${i + 1}: 대답 끝에 . ? ! 가 없음` })
        }
      } else if (english && Array.isArray(q.choices) && typeof q.audio === 'string') {
        // 영어 보기라면: 들려주는 말 = 정답 보기, 다른 보기와는 달라야 함
        const norm = (t: string) => t.toLowerCase().replace(/[.?!,]/g, '').trim()
        const hits = q.choices.filter((c) => norm(c) === norm(q.audio)).length
        if (norm(String(q.choices[q.answer] ?? '')) !== norm(q.audio)) problems.push({ where, message: '들려주는 말(audio)과 정답 보기가 다름' })
        else if (hits > 1) problems.push({ where, message: '들려주는 말과 같은 보기가 두 개 이상 (정답이 둘)' })
      }
      break
    }
    default:
      problems.push({ where, message: `알 수 없는 문제 유형 "${(q as { type: string }).type}"` })
  }
}

const PART_TAGS = ['noun', 'verb', 'adj', 'be']

/** 설명 카드 검사: 빈 칸, 영어 오타, 예문 모양, 색깔 표시할 단어가 예문에 진짜 있는지 */
function checkCard(where: string, card: ConceptCard, dictionary: Set<string>, problems: Problem[]) {
  checkText(where, 'title', card.title, problems)
  checkText(where, 'picture', card.picture, problems)
  if (!Array.isArray(card.body) || card.body.length === 0) problems.push({ where, message: 'body: 설명이 한 줄도 없음' })
  else card.body.forEach((line, i) => checkText(where, `body ${i + 1}`, line, problems))
  if (card.tip !== undefined) checkText(where, 'tip', card.tip, problems)
  for (const [i, chip] of (card.chips ?? []).entries()) {
    checkText(where, `칩 ${i + 1} en`, chip.en, problems)
    checkText(where, `칩 ${i + 1} ko`, chip.ko, problems)
    if (typeof chip.en === 'string') checkEnglish(where, `칩 ${i + 1}`, chip.en, dictionary, problems)
    if (chip.tag !== undefined && !PART_TAGS.includes(chip.tag)) problems.push({ where, message: `칩 ${i + 1}: 알 수 없는 품사 "${chip.tag}"` })
  }
  if (card.table) {
    const { head, rows } = card.table
    if (!Array.isArray(head) || head.length !== 2) problems.push({ where, message: '표: 제목 칸은 2개여야 함' })
    if (!Array.isArray(rows) || rows.length === 0) problems.push({ where, message: '표: 줄이 하나도 없음' })
    else rows.forEach((row, i) => {
      if (!Array.isArray(row) || row.length !== 2) problems.push({ where, message: `표 ${i + 1}번째 줄: 칸이 2개여야 함` })
      else row.forEach((cell, j) => checkText(where, `표 ${i + 1}-${j + 1}`, cell, problems))
    })
  }
  for (const [i, ex] of (card.examples ?? []).entries()) {
    const at = `예문 ${i + 1}`
    checkText(where, `${at} en`, ex.en, problems)
    checkText(where, `${at} ko`, ex.ko, problems)
    if (typeof ex.en !== 'string') continue
    if (!/^[A-Z]/.test(ex.en)) problems.push({ where, message: `${at}: 대문자로 시작하지 않음` })
    if (!/[.?!]$/.test(ex.en)) problems.push({ where, message: `${at}: 문장 끝에 . ? ! 가 없음` })
    checkEnglish(where, at, ex.en, dictionary, problems)
    const tokens: string[] = ex.en.match(ENGLISH_WORD) ?? []
    for (const m of ex.marks ?? []) {
      if (!tokens.includes(m.word)) problems.push({ where, message: `${at}: 색칠할 단어 "${m.word}"가 예문에 없음` })
      if (!PART_TAGS.includes(m.tag)) problems.push({ where, message: `${at}: 알 수 없는 품사 "${m.tag}"` })
    }
  }
}

/** 이야기 검사: 줄이 있는지, 영어 문장 모양(대문자 시작, 끝 부호), 오타, 한국어 뜻 */
function checkStory(where: string, story: Story, dictionary: Set<string>, problems: Problem[]) {
  checkText(where, 'story.title', story.title, problems)
  checkText(where, 'story.picture', story.picture, problems)
  if (!Array.isArray(story.lines) || story.lines.length === 0) {
    problems.push({ where, message: 'story: 줄이 하나도 없음' })
    return
  }
  story.lines.forEach((line, i) => {
    const at = `이야기 ${i + 1}번째 줄`
    checkText(where, `${at} en`, line.en, problems)
    checkText(where, `${at} ko`, line.ko, problems)
    if (typeof line.en !== 'string') return
    checkEnglish(where, `${at} en`, line.en, dictionary, problems)
    if (!/^[A-Z]/.test(line.en)) problems.push({ where, message: `${at}: 대문자로 시작하지 않음` })
    if (!/[.?!]$/.test(line.en)) problems.push({ where, message: `${at}: 문장 끝에 . ? ! 가 없음` })
  })
}

export function validateLessons(lessons: Lesson[], dictionary: Set<string>): Problem[] {
  const problems: Problem[] = []
  const lessonIds = new Set<string>()
  const questionIds = new Set<string>()
  for (const lesson of lessons) {
    const where = `레슨 ${lesson.id}`
    if (lessonIds.has(lesson.id)) problems.push({ where, message: '레슨 id가 겹침' })
    lessonIds.add(lesson.id)
    checkText(where, 'title', lesson.title, problems)
    checkText(where, 'intro', lesson.intro, problems)
    if (lesson.cards !== undefined) {
      if (!Array.isArray(lesson.cards) || lesson.cards.length === 0) problems.push({ where, message: 'cards: 카드가 비어 있음' })
      else lesson.cards.forEach((card, i) => checkCard(`${where} 카드 ${i + 1}`, card, dictionary, problems))
    }
    if (lesson.story !== undefined) checkStory(where, lesson.story, dictionary, problems)
    if (!Array.isArray(lesson.questions) || lesson.questions.length === 0) {
      problems.push({ where, message: '문제가 하나도 없음' })
      continue
    }
    for (const q of lesson.questions) {
      if (questionIds.has(q.id)) problems.push({ where: `문제 ${q.id}`, message: '문제 id가 다른 문제와 겹침' })
      questionIds.add(q.id)
      checkQuestion(q, dictionary, problems)
    }
  }
  return problems
}

export function validateCoach(coach: CoachLines): Problem[] {
  const problems: Problem[] = []
  for (const key of ['praise', 'encourage', 'finishGood', 'finishOkay'] as const) {
    const lines = coach[key]
    if (!Array.isArray(lines) || lines.length === 0) {
      problems.push({ where: 'coach.json', message: `${key}: 대사가 하나도 없음` })
      continue
    }
    lines.forEach((line, i) => checkText('coach.json', `${key} ${i + 1}`, line, problems))
  }
  return problems
}

/** 학습 지도 검사: 지도에 적힌 레슨이 실제로 있는지, 모든 레슨이 지도에 있는지 */
export function validateCurriculum(curriculum: Curriculum, lessons: Lesson[]): Problem[] {
  const problems: Problem[] = []
  const lessonIds = new Set(lessons.map((l) => l.id))
  const placed = new Set<string>()
  const ids = new Set<string>()
  for (const stage of curriculum.stages) {
    checkText(`단계 ${stage.id}`, 'title', stage.title, problems)
    for (const unit of stage.units) {
      const where = `유닛 ${unit.id}`
      if (ids.has(unit.id)) problems.push({ where, message: '유닛 id가 겹침' })
      ids.add(unit.id)
      checkText(where, 'title', unit.title, problems)
      for (const id of unit.lessons) {
        if (!lessonIds.has(id)) problems.push({ where, message: `레슨 "${id}" 파일이 없음` })
        if (placed.has(id)) problems.push({ where, message: `레슨 "${id}"가 지도에 두 번 나옴` })
        placed.add(id)
      }
    }
  }
  for (const id of lessonIds) {
    if (!placed.has(id)) problems.push({ where: `레슨 ${id}`, message: '학습 지도(curriculum.json)에 없음' })
  }
  return problems
}

/** 단어 사전 검사: 사전 모양 + 정답 문장·설명 카드 예문에 나오는 단어가 모두 사전에 있는지 */
export function validateWordDict(dict: WordDict, lessons: Lesson[]): Problem[] {
  const problems: Problem[] = checkDict(dict).map((message) => ({ where: 'words.json', message }))
  for (const lesson of lessons) {
    const texts: string[] = []
    for (const q of lesson.questions) {
      const t = answerSpeech(q)
      if (t) texts.push(t)
      if (q.type === 'listen' && q.respond) texts.push(q.audio)
      if (q.type === 'choice') for (const line of q.passage?.lines ?? []) texts.push(line.en)
    }
    for (const c of lesson.cards ?? []) {
      for (const e of c.examples ?? []) if (!e.wrong) texts.push(e.en)
    }
    for (const line of lesson.story?.lines ?? []) texts.push(line.en)
    for (const w of missingWords(dict, texts)) {
      problems.push({ where: lesson.id, message: `단어 "${w}" 의 뜻이 content/words.json 에 없어요 (단어를 눌렀을 때 뜻을 보여 줄 수 없어요)` })
    }
  }
  return problems
}
