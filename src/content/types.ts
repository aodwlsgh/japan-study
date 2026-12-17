// 학습 콘텐츠(JSON)의 모양을 정의한다. JSON 파일은 content/ 폴더에 있다.
// 일본어 글자는 표기법을 따른다 (src/content/ja.ts): 후리가나 {漢字|かんじ}, 단어 경계 /, 빈칸 ___

/** 문제 난이도: 1 = 쉬움, 2 = 보통, 3 = 어려움 (난이도 자동 조절에 씀) */
export type Level = 1 | 2 | 3

type QuestionBase = {
  /** 문제마다 하나뿐인 이름표. 한 번 정하면 바꾸지 않는다 (학습 기록이 이 이름표로 저장됨) */
  id: string
  level: Level
  /** 화면 위 코치 말풍선에 나오는 한국어 지시문 */
  prompt: string
  /** 틀렸을 때 코치가 주는 힌트 (한국어) */
  hint: string
  /** 답을 확인한 뒤 보여 주는 쉬운 설명 (한국어) */
  explanation: string
}

/** 4지선다 / 뜻 고르기: 보기 중 하나를 고른다 */
export type ChoiceQuestion = QuestionBase & {
  type: 'choice'
  /** 크게 보여 줄 단어나 문장 (일본어면 표기법대로) */
  question: string
  /**
   * 읽기 문제 (가나 보고 소리 고르기, 한자 읽기 고르기): 읽는 법이 곧 답이라서
   * 문제 글자에 후리가나를 달지 않고(맨 한자 허용), 문제 화면의 🔊 버튼도 숨긴다. 답을 확인한 뒤에는 들을 수 있다.
   */
  bare?: true
  choices: string[]
  /** 정답 보기의 순서 번호 (0부터 시작) */
  answer: number
  /** 독해 문제: 문제 위에 보여 줄 짧은 글 (이메일, 공지문 등). 이야기와 같은 모양 */
  passage?: Story
}

/** 빈칸 채우기: 문장 속 ___ 자리에 들어갈 말을 고른다 */
export type BlankQuestion = QuestionBase & {
  type: 'blank'
  /** ___ 가 정확히 한 번 들어 있는 일본어 문장 (단어 경계 / 로 나눔) */
  sentence: string
  /** 문장의 한국어 뜻 */
  translation: string
  choices: string[]
  answer: number
}

/** 단어 순서 맞추기: 섞인 단어를 눌러 문장을 완성한다 */
export type OrderQuestion = QuestionBase & {
  type: 'order'
  /** 만들 문장의 한국어 뜻 */
  translation: string
  /** 올바른 순서의 조각들 (문장 부호 제외). 일본어는 이어 붙이면(띄어쓰기 없이) 문장이 된다 */
  words: string[]
  /** 문장 끝 부호 */
  ending: '。' | '？' | '！'
}

/** 듣고 고르기: 일본어를 듣고 들린 글자/단어/문장이나 뜻을 고른다 */
export type ListenQuestion = QuestionBase & {
  type: 'listen'
  /** 읽어 줄 일본어 (글자, 단어, 문장) */
  audio: string
  /** 한국어 뜻 (답을 확인한 뒤 보여 줌) */
  translation: string
  choices: string[]
  answer: number
  /**
   * 질문-응답 듣기: audio 는 질문이고, 보기는 그 질문에 알맞은 "대답" 들이다.
   * (보통 듣기 문제는 audio = 정답 보기)
   */
  respond?: true
}

/**
 * 일본어로 쓰기 (짧은 문장): 한국어 뜻을 보고 일본어를 직접 입력한다 (앱 안 히라가나 자판 또는 폰 자판).
 * 한자로 써도, 히라가나로 써도, 섞어 써도 맞게 친다 (src/engine/write.ts).
 */
export type WriteQuestion = QuestionBase & {
  type: 'write'
  /** 쓸 문장의 한국어 뜻 */
  translation: string
  /** 정답 문장들 (표기법대로, 첫 번째가 대표 정답). 뜻이 같은 다른 말투가 있으면 모두 적는다 */
  answers: string[]
}

/** 꼭 들어가야 하는 표현 하나: any 중 하나라도 글 속에 있으면 통과 */
export type EssayCheck = { label: string; any: string[] }

/**
 * 긴 글 쓰기 (자기소개, 메시지): 정답이 하나가 아니라서
 * "꼭 들어갈 표현"이 다 있고 충분히 길면 통과로 치고, 모범 답안을 보여 준다.
 */
export type EssayQuestion = QuestionBase & {
  type: 'essay'
  /** 무엇을 쓸지 (한국어) */
  task: string
  must: EssayCheck[]
  /** 모범 답안 (표기법대로). 이 글 자체도 must 와 minLength 를 통과해야 한다 (검사기가 확인) */
  model: string
  /** 최소 글자 수 (문장 부호·빈칸 빼고, 읽기 가나로 센다) */
  minLength: number
}

export type Question = ChoiceQuestion | BlankQuestion | OrderQuestion | ListenQuestion | WriteQuestion | EssayQuestion

/** 품사 색깔 표시: 명사(이름표) / 동사(움직임) / 형용사(꾸미기) / 조사(뒤에 붙는 말) */
export type PartTag = 'noun' | 'verb' | 'adj' | 'particle'

/** 설명 카드 속 일본어 예문 */
export type CardExample = {
  /** 일본어 문장 (표기법대로, 。？！ 로 끝) */
  ja: string
  ko: string
  /** 색깔로 표시할 조각 (예문의 / 조각 중 하나와 보이는 글자가 같아야 함) */
  marks?: { word: string; tag: PartTag }[]
  /** true면 "틀린 문장" 예시 (❌ 표시) */
  wrong?: boolean
}

/** 코치 설명 카드 한 장 */
export type ConceptCard = {
  title: string
  /** 카드 위에 크게 보여 줄 그림 (이모지) */
  picture: string
  /** 쉬운 설명 (한 줄씩) */
  body: string[]
  /** 단어 칩: 일본어 (글자·단어) + 뜻/소리 (+ 품사 색깔) */
  chips?: { ja: string; ko: string; tag?: PartTag }[]
  /** 짝 맞춤 표 (예: I → am) */
  table?: { head: [string, string]; rows: [string, string][] }
  examples?: CardExample[]
  /** 💡 꿀팁 한 줄 */
  tip?: string
}

/** 짧은 이야기: 한 줄씩 일본어 + 한국어 뜻 */
export type Story = {
  title: string
  /** 이야기 위에 크게 보여 줄 그림 (이모지) */
  picture: string
  lines: { ja: string; ko: string }[]
}

export type Lesson = {
  id: string
  title: string
  /** 레슨 시작 전에 코치가 하는 한마디 */
  intro: string
  /** 문제 풀기 전에 보는 설명 카드 (없어도 됨) */
  cards?: ConceptCard[]
  /** 이야기 레슨: 문제 풀기 전에 읽는 짧은 이야기 (설명 카드 대신) */
  story?: Story
  /** 수준 진단 테스트에 낼 문제 id (없으면 가장 어려운 단계의 듣기가 아닌 첫 문제) */
  placement?: string
  questions: Question[]
}

export type CoachLines = {
  praise: string[]
  encourage: string[]
  finishGood: string[]
  finishOkay: string[]
}

/** 학습 지도: 단계 → 유닛 → 레슨 순서 */
export type Curriculum = {
  stages: {
    id: string
    title: string
    /**
     * true = 처음부터 열린 단계 (고수 코스). 앞 단계를 끝내지 않아도 들어갈 수 있고,
     * 그 안의 레슨은 따로 차례대로 열린다. 진단 테스트에는 넣지 않는다. 학습 지도의 맨 뒤에 둔다.
     */
    open?: boolean
    units: { id: string; title: string; lessons: string[] }[]
  }[]
}
