// 콘텐츠 자동 검사기: 사람이 실수하기 쉬운 것들을 기계가 대신 찾아낸다.
// 브라우저 기능을 쓰지 않으므로 node 스크립트와 테스트 양쪽에서 쓸 수 있다.
//
// 일본어 검사 (표기법은 src/content/ja.ts)
//  - 가나·한자 오타: 일본어 자리에 한글·반각 가나·옛 가나, 작은 글자(ゃ っ) 자리, 히라가나 뒤 ー, 띄어쓰기, 영어 문장 부호
//  - 후리가나: {한자|읽기} 짝, 읽기는 가나로만, 후리가나 없는 맨 한자 금지 (읽기 문제 bare 만 허용)
//  - 조각: 문장은 / 로 나눠야 하고, 조각마다 단어 사전에 뜻이 있어야 한다 / 순서 문제 조각에 문장 부호 금지
//  - 정답은 딱 하나: 표기를 지우면 같은 보기, 말끝만 정중체·보통체로 다른 보기(です/だ, ます/る) 금지
// 검사기가 못 잡는 것: "자연스러운 일본어인지", 순서 문제에서 다른 순서도 맞는지 → 사람이 읽어 봐야 한다.
import { answerSpeech } from '../engine/grade.ts'
import { checkEssay, isWriteCorrect } from '../engine/write.ts'
import { checkFurigana, checkJaChars, choiceKey, kanaSoundKey, HANGUL, hasJapanese, pieceKey, plainJa, politePlainClash, readingJa, splitJaPieces } from './ja.ts'
import { checkDict, missingWords, type WordDict } from './words.ts'
import type { CoachLines, ConceptCard, Curriculum, Lesson, Question, Story } from './types.ts'

export type Problem = { where: string; message: string }

/** 문장 끝 부호 (일본어) */
const JA_END = /[。？！」]$/

function checkText(where: string, field: string, value: unknown, problems: Problem[]) {
  if (typeof value !== 'string' || value.trim() === '') {
    problems.push({ where, message: `${field}: 비어 있음` })
    return
  }
  if (value !== value.trim()) problems.push({ where, message: `${field}: 앞이나 뒤에 빈칸이 있음` })
  if (/ {2,}/.test(value)) problems.push({ where, message: `${field}: 빈칸이 두 번 연속 있음` })
}

/** 한국어 설명 칸 (일본어가 섞여도 됨): 비었는지 + 섞인 한자에 후리가나가 있는지 */
function checkKo(where: string, field: string, value: unknown, problems: Problem[]) {
  checkText(where, field, value, problems)
  if (typeof value !== 'string') return
  for (const m of checkFurigana(value)) problems.push({ where, message: `${field}: ${m}` })
}

/** 일본어 칸: 비었는지 + 글자 오타 + 후리가나 */
function checkJa(where: string, field: string, value: unknown, problems: Problem[], opts: { allowBareKanji?: boolean } = {}) {
  checkText(where, field, value, problems)
  if (typeof value !== 'string') return
  if (!hasJapanese(value)) problems.push({ where, message: `${field}: 일본어 글자가 없음 ("${value}")` })
  for (const m of checkJaChars(value)) problems.push({ where, message: `${field}: ${m}` })
  for (const m of checkFurigana(value, opts)) problems.push({ where, message: `${field}: ${m}` })
}

/** 일본어 문장: 끝 부호 + 단어 경계 / (두 조각 이상이면) */
function checkJaSentence(where: string, field: string, value: unknown, problems: Problem[]) {
  checkJa(where, field, value, problems)
  if (typeof value !== 'string') return
  if (!JA_END.test(value)) problems.push({ where, message: `${field}: 문장 끝에 。？！ 가 없음` })
  const body = plainJa(value).replace(/[。、！？「」]/g, '')
  // 한 단어짜리 문장(はじめまして。)은 / 가 없어도 된다. 조각이 사전에 있는지는 단어 사전 검사가 따로 본다
  if (!value.includes('/') && [...body].length > 10) {
    problems.push({ where, message: `${field}: 단어 경계 / 가 없음 (누르면 뜻 보기를 위해 조각으로 나눠 주세요)` })
  }
}

/** 일본어 보기인지 (한글이 없고 일본어 글자가 있음) */
function isJa(text: unknown): text is string {
  return typeof text === 'string' && hasJapanese(text) && !HANGUL.test(text)
}

function checkChoices(where: string, choices: unknown, answer: unknown, problems: Problem[]) {
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > 4) {
    problems.push({ where, message: '보기: 2~4개여야 함' })
    return
  }
  const seen = new Map<string, string>()
  choices.forEach((c, i) => {
    if (isJa(c)) checkJa(where, `보기 ${i + 1}`, c, problems)
    else checkKo(where, `보기 ${i + 1}`, c, problems)
    if (typeof c !== 'string') return
    const key = choiceKey(c)
    if (seen.has(key)) problems.push({ where, message: `보기: "${c}"가 "${seen.get(key)}"와 같음 (정답이 둘이 될 수 있음)` })
    seen.set(key, c)
  })
  const ja = choices.filter(isJa)
  const sounds = new Map<string, string>()
  for (const c of ja) {
    const key = kanaSoundKey(c)
    if (key === null) continue
    if (sounds.has(key) && sounds.get(key) !== c) problems.push({ where, message: `보기: "${c}"와 "${sounds.get(key)}"는 소리가 같음 (듣고는 구별할 수 없어요)` })
    sounds.set(key, c)
  }
  for (let i = 0; i < ja.length; i++) {
    for (let j = i + 1; j < ja.length; j++) {
      if (politePlainClash(ja[i], ja[j])) {
        problems.push({ where, message: `보기: "${ja[i]}"와 "${ja[j]}"는 정중체·보통체 차이뿐이라 둘 다 맞을 수 있음` })
      }
    }
  }
  if (!Number.isInteger(answer) || (answer as number) < 0 || (answer as number) >= choices.length) {
    problems.push({ where, message: `정답 번호 ${String(answer)}: 보기 범위를 벗어남 (정답 없음)` })
  }
}

function checkQuestion(q: Question, problems: Problem[]) {
  const where = `문제 ${q.id ?? '(id 없음)'}`
  checkKo(where, 'prompt', q.prompt, problems)
  checkKo(where, 'hint', q.hint, problems)
  checkKo(where, 'explanation', q.explanation, problems)
  if (![1, 2, 3].includes(q.level)) problems.push({ where, message: `level: 1, 2, 3 중 하나여야 함` })

  switch (q.type) {
    case 'choice':
      if (isJa(q.question)) {
        checkJa(where, 'question', q.question, problems, { allowBareKanji: q.bare === true })
        if (q.bare && /[{}]/.test(q.question)) problems.push({ where, message: '읽기 문제(bare)에는 후리가나를 달지 않음 (답이 보여요)' })
        if (q.bare && isJa(q.choices[q.answer]) && q.choices.some((c) => choiceKey(c) === choiceKey(q.question))) {
          problems.push({ where, message: '읽기 문제(bare): 보기에 문제 글자가 그대로 있음' })
        }
      } else {
        checkKo(where, 'question', q.question, problems)
        if (q.bare) problems.push({ where, message: 'bare 는 일본어 문제 글자에만 씀' })
      }
      checkChoices(where, q.choices, q.answer, problems)
      if (q.passage !== undefined) checkStory(`${where} 지문`, q.passage, problems)
      break
    case 'blank': {
      checkText(where, 'sentence', q.sentence, problems)
      checkKo(where, 'translation', q.translation, problems)
      const blanks = (q.sentence.match(/___/g) ?? []).length
      if (blanks !== 1) problems.push({ where, message: `빈칸(___)이 ${blanks}개 있음. 정확히 1개여야 함` })
      if (/_{4,}/.test(q.sentence)) problems.push({ where, message: '빈칸은 밑줄 3개(___)로만 표시해야 함' })
      checkJaSentence(where, 'sentence', q.sentence.replace('___', 'ア'), problems)
      if (Array.isArray(q.choices) && !q.choices.every(isJa)) problems.push({ where, message: '빈칸 문제의 보기는 일본어여야 함' })
      checkChoices(where, q.choices, q.answer, problems)
      break
    }
    case 'order': {
      checkKo(where, 'translation', q.translation, problems)
      if (!Array.isArray(q.words) || q.words.length < 2) {
        problems.push({ where, message: '조각이 2개 이상이어야 함' })
        break
      }
      q.words.forEach((w, i) => {
        checkJa(where, `조각 ${i + 1}`, w, problems)
        if (/[。、！？.?!,]/.test(w)) problems.push({ where, message: `조각 "${w}"에 문장 부호가 들어 있음 (ending에 따로 적기)` })
        if (/[/\s]/.test(w)) problems.push({ where, message: `조각 "${w}"에 / 나 빈칸이 있음 (한 칸에 한 조각)` })
      })
      if (!['。', '？', '！'].includes(q.ending)) problems.push({ where, message: 'ending은 。 ？ ！ 중 하나여야 함' })
      break
    }
    case 'listen': {
      checkJa(where, 'audio', q.audio, problems)
      checkKo(where, 'translation', q.translation, problems)
      checkChoices(where, q.choices, q.answer, problems)
      const jaChoices = Array.isArray(q.choices) && q.choices.every(isJa)
      if (q.respond) {
        // 질문-응답: 들려주는 말은 질문, 보기는 일본어 대답
        if (typeof q.audio === 'string' && !/[？か]。?$/.test(plainJa(q.audio))) problems.push({ where, message: '질문-응답 문제인데 들려주는 말이 질문(？ 또는 か)으로 끝나지 않음' })
        if (!jaChoices) problems.push({ where, message: '질문-응답 문제의 보기는 일본어 대답이어야 함' })
      } else if (jaChoices && typeof q.audio === 'string') {
        // 일본어 보기라면: 들려주는 말 = 정답 보기, 다른 보기와는 달라야 함 (읽는 소리로 비교 → 소리가 같은 보기도 잡는다)
        const sound = (t: string) => choiceKey(t.replace(/\{[^{}|]+\|([^{}|]+)\}/g, '$1'))
        const hits = q.choices.filter((c) => sound(c) === sound(q.audio)).length
        if (sound(String(q.choices[q.answer] ?? '')) !== sound(q.audio)) problems.push({ where, message: '들려주는 말(audio)과 정답 보기의 소리가 다름' })
        else if (hits > 1) problems.push({ where, message: '들려주는 말과 소리가 같은 보기가 두 개 이상 (정답이 둘)' })
      }
      break
    }
    case 'write': {
      // 한국어 문장을 보고 일본어로 쓰기: 정답은 1개 이상, 정답을 그대로(한자로) 써도 맞게 채점되는지까지 본다
      checkKo(where, 'translation', q.translation, problems)
      if (!Array.isArray(q.answers) || q.answers.length === 0) {
        problems.push({ where, message: '쓰기 문제: 정답(answers)이 하나도 없음' })
        break
      }
      q.answers.forEach((a, i) => {
        checkJaSentence(where, `정답 ${i + 1}`, a, problems)
        if (typeof a !== 'string') return
        if (!isWriteCorrect(plainJa(a), q.answers)) problems.push({ where, message: `정답 ${i + 1}: 정답을 한자 그대로 써도 채점이 틀렸다고 함` })
        if (!isWriteCorrect(readingJa(a), q.answers)) problems.push({ where, message: `정답 ${i + 1}: 정답을 히라가나로 써도 채점이 틀렸다고 함` })
      })
      break
    }
    case 'essay': {
      // 긴 글 쓰기: 꼭 들어갈 표현 목록 + 모범 답안. 모범 답안은 스스로 검사를 통과해야 함
      checkKo(where, 'task', q.task, problems)
      checkJaSentence(where, 'model', q.model, problems)
      if (!Array.isArray(q.must) || q.must.length === 0) {
        problems.push({ where, message: '글쓰기 문제: 꼭 들어갈 표현(must)이 하나도 없음' })
        break
      }
      for (const m of q.must) {
        checkText(where, 'must 이름', m.label, problems)
        if (!Array.isArray(m.any) || m.any.length === 0) problems.push({ where, message: `must "${m.label}": 표현이 하나도 없음` })
        else m.any.forEach((a) => checkJa(where, `must "${m.label}"`, a, problems))
      }
      if (!Number.isInteger(q.minLength) || q.minLength < 5) problems.push({ where, message: 'minLength: 5 이상의 정수여야 함' })
      if (typeof q.model === 'string') {
        for (const text of [plainJa(q.model), readingJa(q.model)]) {
          const r = checkEssay(text, q)
          q.must.forEach((m, i) => {
            if (!r.found[i]) problems.push({ where, message: `모범 답안에 must "${m.label}" 표현이 없음` })
          })
          if (r.length < q.minLength) problems.push({ where, message: `모범 답안이 minLength(${q.minLength}자)보다 짧음 (${r.length}자)` })
        }
      }
      break
    }
    default:
      problems.push({ where, message: `알 수 없는 문제 유형 "${(q as { type: string }).type}"` })
  }
}

const PART_TAGS = ['noun', 'verb', 'adj', 'particle']

/** 설명 카드 검사: 빈 칸, 일본어 오타·후리가나, 예문 모양, 색깔 표시할 조각이 예문에 진짜 있는지 */
function checkCard(where: string, card: ConceptCard, problems: Problem[]) {
  checkKo(where, 'title', card.title, problems)
  checkText(where, 'picture', card.picture, problems)
  if (!Array.isArray(card.body) || card.body.length === 0) problems.push({ where, message: 'body: 설명이 한 줄도 없음' })
  else card.body.forEach((line, i) => checkKo(where, `body ${i + 1}`, line, problems))
  if (card.tip !== undefined) checkKo(where, 'tip', card.tip, problems)
  for (const [i, chip] of (card.chips ?? []).entries()) {
    checkJa(where, `칩 ${i + 1} ja`, chip.ja, problems)
    checkKo(where, `칩 ${i + 1} ko`, chip.ko, problems)
    if (chip.tag !== undefined && !PART_TAGS.includes(chip.tag)) problems.push({ where, message: `칩 ${i + 1}: 알 수 없는 품사 "${chip.tag}"` })
  }
  if (card.table) {
    const { head, rows } = card.table
    if (!Array.isArray(head) || head.length !== 2) problems.push({ where, message: '표: 제목 칸은 2개여야 함' })
    if (!Array.isArray(rows) || rows.length === 0) problems.push({ where, message: '표: 줄이 하나도 없음' })
    else rows.forEach((row, i) => {
      if (!Array.isArray(row) || row.length !== 2) problems.push({ where, message: `표 ${i + 1}번째 줄: 칸이 2개여야 함` })
      else row.forEach((cell, j) => checkKo(where, `표 ${i + 1}-${j + 1}`, cell, problems))
    })
  }
  for (const [i, ex] of (card.examples ?? []).entries()) {
    const at = `예문 ${i + 1}`
    checkJaSentence(where, `${at} ja`, ex.ja, problems)
    checkKo(where, `${at} ko`, ex.ko, problems)
    if (typeof ex.ja !== 'string') continue
    const pieces = splitJaPieces(ex.ja).filter((p) => p.word).map((p) => pieceKey(p.markup))
    for (const m of ex.marks ?? []) {
      if (!pieces.includes(m.word)) problems.push({ where, message: `${at}: 색칠할 조각 "${m.word}"가 예문의 / 조각에 없음` })
      if (!PART_TAGS.includes(m.tag)) problems.push({ where, message: `${at}: 알 수 없는 품사 "${m.tag}"` })
    }
  }
}

/** 이야기·지문 검사: 줄이 있는지, 일본어 문장 모양(끝 부호, 조각), 오타, 한국어 뜻 */
function checkStory(where: string, story: Story, problems: Problem[]) {
  checkKo(where, 'story.title', story.title, problems)
  checkText(where, 'story.picture', story.picture, problems)
  if (!Array.isArray(story.lines) || story.lines.length === 0) {
    problems.push({ where, message: 'story: 줄이 하나도 없음' })
    return
  }
  story.lines.forEach((line, i) => {
    const at = `이야기 ${i + 1}번째 줄`
    checkJaSentence(where, `${at} ja`, line.ja, problems)
    checkKo(where, `${at} ko`, line.ko, problems)
  })
}

export function validateLessons(lessons: Lesson[]): Problem[] {
  const problems: Problem[] = []
  const lessonIds = new Set<string>()
  const questionIds = new Set<string>()
  for (const lesson of lessons) {
    const where = `레슨 ${lesson.id}`
    if (lessonIds.has(lesson.id)) problems.push({ where, message: '레슨 id가 겹침' })
    lessonIds.add(lesson.id)
    checkKo(where, 'title', lesson.title, problems)
    checkKo(where, 'intro', lesson.intro, problems)
    if (lesson.cards !== undefined) {
      if (!Array.isArray(lesson.cards) || lesson.cards.length === 0) problems.push({ where, message: 'cards: 카드가 비어 있음' })
      else lesson.cards.forEach((card, i) => checkCard(`${where} 카드 ${i + 1}`, card, problems))
    }
    if (lesson.story !== undefined) checkStory(where, lesson.story, problems)
    if (!Array.isArray(lesson.questions) || lesson.questions.length === 0) {
      problems.push({ where, message: '문제가 하나도 없음' })
      continue
    }
    if (lesson.placement !== undefined) {
      const chosen = lesson.questions.find((q) => q.id === lesson.placement)
      if (!chosen) problems.push({ where, message: `placement: 진단 문제 "${lesson.placement}"가 이 레슨에 없음` })
      else if (chosen.type === 'listen') problems.push({ where, message: 'placement: 진단 문제는 듣기가 아닌 문제로 (소리를 못 켠 사람도 풀 수 있게)' })
    }
    for (const q of lesson.questions) {
      if (questionIds.has(q.id)) problems.push({ where: `문제 ${q.id}`, message: '문제 id가 다른 문제와 겹침' })
      questionIds.add(q.id)
      checkQuestion(q, problems)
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

/** 글자 하나·두 개짜리 가나(あ, きゃ)는 단어가 아니라 소리 연습이라 사전 검사에서 뺀다 */
const SYLLABLE = /^[\u3041-\u3096\u30A1-\u30FA\u30FC]{1,2}$/

/** 단어 사전 검사: 사전 모양 + 정답 문장·설명 카드 예문에 나오는 조각이 모두 사전에 있는지 */
export function validateWordDict(dict: WordDict, lessons: Lesson[]): Problem[] {
  const problems: Problem[] = checkDict(dict).map((message) => ({ where: 'words.json', message }))
  for (const lesson of lessons) {
    const texts: string[] = []
    for (const q of lesson.questions) {
      const t = answerSpeech(q)
      if (t && !SYLLABLE.test(plainJa(t))) texts.push(t)
      if (q.type === 'listen' && q.respond) texts.push(q.audio)
      if (q.type === 'write') texts.push(...q.answers.slice(1))
      if (q.type === 'choice') for (const line of q.passage?.lines ?? []) texts.push(line.ja)
    }
    for (const c of lesson.cards ?? []) {
      for (const e of c.examples ?? []) if (!e.wrong) texts.push(e.ja)
    }
    for (const line of lesson.story?.lines ?? []) texts.push(line.ja)
    for (const w of missingWords(dict, texts)) {
      problems.push({ where: lesson.id, message: `조각 "${w}" 의 뜻이 content/words.json 에 없어요 (눌렀을 때 뜻을 보여 줄 수 없어요)` })
    }
  }
  return problems
}
