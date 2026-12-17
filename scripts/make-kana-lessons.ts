// 히라가나·가타카나 레슨 만들기 (개발자용 도구)
//
// 글자 표와 단어 목록(사람이 직접 고르고 확인한 것)으로 레슨 JSON을 만든다.
// 손으로 300문제를 적으면 오타가 나기 쉬워서, 같은 틀로 찍어 내고 검사기로 확인한다.
//  - 문제 id는 레슨 id + 번호라서 다시 돌려도 바뀌지 않는다 (섞는 순서도 레슨 id로 정해짐)
//  - 만든 파일: content/lessons/h-*.json, k-*.json, content/curriculum.json(1·2단계), content/words.json(가나 단어 추가)
//  - 이 레슨들을 고치고 싶으면 JSON 대신 이 파일을 고친 뒤 다시 돌린다
//
// 사용: node scripts/make-kana-lessons.ts  (그다음 npm run check:content)
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')

// ───────────── 글자 표 (소리는 한글로 적는다: Phase 2 결정 A) ─────────────
type Kana = { k: string; s: string }
const row = (pairs: string): Kana[] =>
  pairs.split(' ').map((p) => ({ k: p.slice(0, -1), s: p.slice(-1) }))

const H = {
  a: row('あ아 い이 う우 え에 お오'),
  ka: row('か카 き키 く쿠 け케 こ코'),
  sa: row('さ사 し시 す스 せ세 そ소'),
  ta: row('た타 ち치 つ츠 て테 と토'),
  na: row('な나 に니 ぬ누 ね네 の노'),
  ha: row('は하 ひ히 ふ후 へ헤 ほ호'),
  ma: row('ま마 み미 む무 め메 も모'),
  ya: row('や야 ゆ유 よ요'),
  ra: row('ら라 り리 る루 れ레 ろ로'),
  wa: row('わ와 を오 ん응'),
  ga: row('が가 ぎ기 ぐ구 げ게 ご고'),
  za: row('ざ자 じ지 ず즈 ぜ제 ぞ조'),
  da: row('だ다 で데 ど도'),
  ba: row('ば바 び비 ぶ부 べ베 ぼ보'),
  pa: row('ぱ파 ぴ피 ぷ푸 ぺ페 ぽ포'),
}
const K = {
  a: row('ア아 イ이 ウ우 エ에 オ오'),
  ka: row('カ카 キ키 ク쿠 ケ케 コ코'),
  sa: row('サ사 シ시 ス스 セ세 ソ소'),
  ta: row('タ타 チ치 ツ츠 テ테 ト토'),
  na: row('ナ나 ニ니 ヌ누 ネ네 ノ노'),
  ha: row('ハ하 ヒ히 フ후 ヘ헤 ホ호'),
  ma: row('マ마 ミ미 ム무 メ메 モ모'),
  ya: row('ヤ야 ユ유 ヨ요'),
  ra: row('ラ라 リ리 ル루 レ레 ロ로'),
  wa: row('ワ와 ン응'),
  ga: row('ガ가 ギ기 グ구 ゲ게 ゴ고'),
  za: row('ザ자 ジ지 ズ즈 ゼ제 ゾ조'),
  da: row('ダ다 デ데 ド도'),
  ba: row('バ바 ビ비 ブ부 ベ베 ボ보'),
  pa: row('パ파 ピ피 プ푸 ペ페 ポ포'),
}
/** 2글자 소리 (작은 ゃゅょ) */
const YOUON: Kana[] = row('きゃ캬 きゅ큐 きょ쿄 しゃ샤 しゅ슈 しょ쇼 ちゃ차 ちゅ추 ちょ초 にゃ냐 にゅ뉴 にょ뇨 ひゃ햐 ひゅ휴 ひょ효 みゃ먀 みゅ뮤 みょ묘 りゃ랴 りゅ류 りょ료 ぎゃ갸 ぎゅ규 ぎょ교')

/** 글자마다 덧붙이는 설명 (소리가 한글과 조금 다른 것, 특별한 쓰임) */
const NOTE: Record<string, string> = {
  か: '단어 맨 앞에서는 "가"처럼 부드럽게 들리기도 해요.',
  カ: '단어 맨 앞에서는 "가"처럼 부드럽게 들리기도 해요.',
  す: '입술을 거의 움직이지 않고 가볍게 "스" 해요.',
  ス: '입술을 거의 움직이지 않고 가볍게 "스" 해요.',
  つ: '"츠"와 "쯔" 사이 소리예요. 진짜 소리를 꼭 들어 보세요.',
  ツ: '"츠"와 "쯔" 사이 소리예요. 진짜 소리를 꼭 들어 보세요.',
  ふ: '입술을 살짝 모으고 바람을 불듯이 "후" 해요.',
  フ: '입술을 살짝 모으고 바람을 불듯이 "후" 해요.',
  は: '"~은/는"이라는 조사로 쓸 때만 "와"로 읽어요.',
  へ: '"~에/로"라는 조사로 쓸 때만 "에"로 읽어요.',
  ら: '혀끝으로 입천장을 가볍게 튕기는 소리예요. 라행이 다 그래요.',
  を: 'お와 소리가 같아요. "~을/를"이라는 조사로만 써요.',
  ん: '혼자서는 콧소리 "응"이에요. 단어 안에서는 뒤 글자에 따라 ㄴ·ㅁ·ㅇ 받침처럼 들려요.',
  ン: '혼자서는 콧소리 "응"이에요. 단어 안에서는 뒤 글자에 따라 ㄴ·ㅁ·ㅇ 받침처럼 들려요.',
}

// ───────────── 단어 (그때까지 배운 글자만으로 읽을 수 있는 것) ─────────────
// ko: 뜻, r: 한글로 적은 소리 (ー 는 앞 소리를 길게)
type Word = { w: string; ko: string; r: string; pos?: 'noun' | 'adj' | 'greet' | 'pron' | 'other' }
const W = (w: string, ko: string, r: string, pos: Word['pos'] = 'noun'): Word => ({ w, ko, r, pos })

const HW = {
  a: [W('あい', '사랑', '아이'), W('いえ', '집', '이에'), W('うえ', '위', '우에'), W('あお', '파란색', '아오')],
  ka: [W('かお', '얼굴', '카오'), W('あか', '빨간색', '아카'), W('えき', '역', '에키'), W('いけ', '연못', '이케'), W('こえ', '목소리', '코에')],
  sa: [W('すし', '초밥', '스시'), W('あさ', '아침', '아사'), W('いす', '의자', '이스'), W('かさ', '우산', '카사'), W('しお', '소금', '시오'), W('すいか', '수박', '스이카')],
  ta: [W('くつ', '신발', '쿠츠'), W('うた', '노래', '우타'), W('した', '아래', '시타'), W('そと', '밖', '소토'), W('つくえ', '책상', '츠쿠에'), W('ちかてつ', '지하철', '치카테츠')],
  na: [W('ねこ', '고양이', '네코'), W('いぬ', '개', '이누'), W('なつ', '여름', '나츠'), W('にく', '고기', '니쿠'), W('さかな', '생선', '사카나'), W('あなた', '당신', '아나타', 'pron')],
  ha: [W('ひと', '사람', '히토'), W('ほし', '별', '호시'), W('さいふ', '지갑', '사이후'), W('はこ', '상자', '하코'), W('へそ', '배꼽', '헤소'), W('ふね', '배 (타는 배)', '후네')],
  ma: [W('うみ', '바다', '우미'), W('みみ', '귀', '미미'), W('むし', '벌레', '무시'), W('もも', '복숭아', '모모'), W('くま', '곰', '쿠마'), W('なまえ', '이름', '나마에')],
  ya: [W('やま', '산', '야마'), W('ゆめ', '꿈', '유메'), W('へや', '방', '헤야'), W('やさい', '채소', '야사이'), W('ゆき', '눈 (하늘에서 내리는 눈)', '유키'), W('よこ', '옆', '요코')],
  ra: [W('さくら', '벚꽃', '사쿠라'), W('くるま', '자동차', '쿠루마'), W('よる', '밤', '요루'), W('そら', '하늘', '소라'), W('とり', '새', '토리'), W('はる', '봄', '하루')],
  wa: [W('わたし', '나, 저', '와타시', 'pron'), W('ほん', '책', '홍'), W('みかん', '귤', '미캉'), W('にほん', '일본', '니홍'), W('てんき', '날씨', '텡키')],
  dak1: [W('めがね', '안경', '메가네'), W('かぎ', '열쇠', '카기'), W('ごはん', '밥', '고항'), W('かぞく', '가족', '카조쿠'), W('みず', '물', '미즈'), W('ひざ', '무릎', '히자')],
  dak2: [W('まど', '창문', '마도'), W('ともだち', '친구', '토모다치'), W('でんわ', '전화', '뎅와'), W('かばん', '가방', '카방'), W('ぶた', '돼지', '부타'), W('えんぴつ', '연필', '엠피츠'), W('てんぷら', '튀김', '템푸라')],
}
/** 작은 ゃゅょ 단어 (+ 틀린 읽기 보기) */
const YW: (Word & { fake: string[] })[] = [
  { ...W('おちゃ', '차 (마시는 차)', '오차'), fake: ['오치야', '오초'] },
  { ...W('いしゃ', '의사', '이샤'), fake: ['이시야', '이쇼'] },
  { ...W('でんしゃ', '전철', '덴샤'), fake: ['덴시야', '덴슈'] },
  { ...W('しゃしん', '사진', '샤싱'), fake: ['시야싱', '쇼싱'] },
  { ...W('かいしゃ', '회사', '카이샤'), fake: ['카이시야', '카이쇼'] },
  { ...W('ひゃく', '백 (숫자 100)', '햐쿠'), fake: ['히야쿠', '효쿠'] },
  { ...W('きんぎょ', '금붕어', '킹교'), fake: ['킹기요', '킹갸'] },
  { ...W('おもちゃ', '장난감', '오모차'), fake: ['오모치야', '오모추'] },
]
/** 작은 っ 단어 */
const SW: (Word & { fake: string[]; plain: string })[] = [
  { ...W('きって', '우표', '킷테'), fake: ['키테', '킷데'], plain: 'きて' },
  { ...W('ざっし', '잡지', '잣시'), fake: ['자시', '자츠시'], plain: 'ざし' },
  { ...W('きっぷ', '표 (기차표)', '킷푸'), fake: ['키푸', '키츠푸'], plain: 'きぷ' },
  { ...W('にっき', '일기', '닉키'), fake: ['니키', '니츠키'], plain: 'にき' },
  { ...W('いっしょ', '함께', '잇쇼', 'other'), fake: ['이쇼', '이츠쇼'], plain: 'いしょ' },
  { ...W('せっけん', '비누', '섹켕'), fake: ['세켕', '세츠켕'], plain: 'せけん' },
]
/** 긴 소리 단어 (짧게 읽으면 다른 말이 되는 짝 포함) */
const LW: (Word & { fake: string[] })[] = [
  { ...W('おばあさん', '할머니', '오바-상'), fake: ['오바상', '오바사'] },
  { ...W('おばさん', '아주머니', '오바상'), fake: ['오바-상', '오비상'] },
  { ...W('おじいさん', '할아버지', '오지-상'), fake: ['오지상', '오자상'] },
  { ...W('おじさん', '아저씨', '오지상'), fake: ['오지-상', '오주상'] },
  { ...W('おかあさん', '어머니', '오카-상'), fake: ['오카상', '오코상'] },
  { ...W('おとうさん', '아버지', '오토-상'), fake: ['오토상', '오토우상'] },
  { ...W('ひこうき', '비행기', '히코-키'), fake: ['히코키', '히쿠키'] },
  { ...W('がっこう', '학교', '각코-'), fake: ['가코-', '각코'] },
]
const KW = {
  ak: [W('ココア', '코코아', '코코아'), W('カカオ', '카카오', '카카오')],
  sata: [W('アイス', '아이스크림', '아이스'), W('テスト', '시험, 테스트', '테스토'), W('タコス', '타코', '타코스')],
  naha: [W('テニス', '테니스', '테니스'), W('ナイフ', '칼 (나이프)', '나이후'), W('ネクタイ', '넥타이', '네쿠타이')],
  maya: [W('トマト', '토마토', '토마토'), W('ハム', '햄', '하무'), W('マスク', '마스크', '마스쿠')],
  rawa: [W('カメラ', '카메라', '카메라'), W('メロン', '멜론', '메롱'), W('ワイン', '와인', '와잉'), W('レモン', '레몬', '레몽'), W('ミルク', '우유', '미루쿠')],
  dak: [W('テレビ', '텔레비전', '테레비'), W('バス', '버스', '바스'), W('パン', '빵', '팡'), W('ペン', '펜', '펭'), W('ピアノ', '피아노', '피아노'), W('ドア', '문', '도아')],
}
const KL: (Word & { fake: string[] })[] = [
  { ...W('コーヒー', '커피', '코-히-'), fake: ['코히', '코-히'] },
  { ...W('ケーキ', '케이크', '케-키'), fake: ['케키', '케이키'] },
  { ...W('ジュース', '주스', '주-스'), fake: ['주스', '지유스'] },
  { ...W('ノート', '공책', '노-토'), fake: ['노토', '노우토'] },
  { ...W('ラーメン', '라멘', '라-멩'), fake: ['라멩', '라-메'] },
  { ...W('スーパー', '슈퍼마켓', '스-파-'), fake: ['스파', '스-파'] },
]
const KS: (Word & { fake: string[] })[] = [
  { ...W('サッカー', '축구', '삭카-'), fake: ['사카-', '사츠카-'] },
  { ...W('ベッド', '침대', '벳도'), fake: ['베도', '베츠도'] },
  { ...W('シャツ', '셔츠', '샤츠'), fake: ['시야츠', '쇼츠'] },
  { ...W('チョコ', '초콜릿', '초코'), fake: ['치요코', '차코'] },
  { ...W('ニュース', '뉴스', '뉴-스'), fake: ['니유-스', '뇨-스'] },
  { ...W('メニュー', '메뉴', '메뉴-'), fake: ['메니유-', '메뇨-'] },
]

// ───────────── 한국어 조사 (받침 있으면 은/이에요/이라고) ─────────────
function hasBatchim(text: string): boolean {
  const syllables = [...text].filter((c) => c >= '가' && c <= '힣')
  const last = syllables[syllables.length - 1]
  return last !== undefined && (last.charCodeAt(0) - 0xac00) % 28 !== 0
}
const josa = (word: string, yes: string, no: string) => (hasBatchim(word) ? yes : no)
const eunNeun = (w: string) => josa(w, '은', '는')
const ieyo = (w: string) => josa(w, '이에요', '예요')
const irago = (w: string) => josa(w, '이라고', '라고')
const gwaWa = (w: string) => josa(w, '과', '와')

// ───────────── 문제 찍어 내기 ─────────────
type Q = Record<string, unknown>
type Card = Record<string, unknown>
type LessonOut = { id: string; title: string; intro: string; cards?: Card[]; questions: Q[] }

function rng(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

class Maker {
  qs: Q[] = []
  rand: () => number
  id: string
  constructor(id: string) {
    this.id = id
    this.rand = rng(id)
  }
  shuffle<T>(xs: T[]): T[] {
    const a = [...xs]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  /** 정답 + 오답 n개 (key가 서로 다른 것만) */
  pick<T>(answer: T, pool: T[], key: (x: T) => string, n = 2, prefer: T[] = []): { choices: T[]; answer: number } {
    const used = new Set([key(answer)])
    const out: T[] = [answer]
    for (const x of [...this.shuffle(prefer), ...this.shuffle(pool)]) {
      if (out.length > n) break
      if (used.has(key(x))) continue
      used.add(key(x))
      out.push(x)
    }
    if (out.length < 2) throw new Error(`${this.id}: 보기가 모자라요 (${key(answer)})`)
    const choices = this.shuffle(out)
    return { choices, answer: choices.indexOf(answer) }
  }
  used = new Set<string>()
  /** 같은 유형·같은 글자 문제를 두 번 내지 않게 */
  fresh(tag: string, k: string): boolean {
    const key = `${tag}:${k}`
    if (this.used.has(key)) return false
    this.used.add(key)
    return true
  }
  add(q: Q) {
    this.qs.push({ id: `${this.id}-${String(this.qs.length + 1).padStart(3, '0')}`, ...q })
  }

  /** 글자 보고 소리 고르기 (읽기 문제: 후리가나·🔊 없음) */
  kanaToSound(x: Kana, pool: Kana[], kind: string, prefer: Kana[] = []) {
    if (!this.fresh('ks', x.k)) return
    const { choices, answer } = this.pick(x, pool, (k) => k.s, 2, prefer)
    this.add({
      type: 'choice', level: 1, bare: true,
      prompt: `이 ${kind}는 어떤 소리일까요?`,
      question: x.k,
      choices: choices.map((c) => c.s), answer,
      hint: `카드에서 본 글자예요. 🔊 표를 다시 떠올려 봐요. (${prefer.map((p) => `${p.k} ${p.s}`).join(', ') || '앞에서 배운 글자'})`,
      explanation: `${x.k}${eunNeun(x.s)} "${x.s}" 소리예요.${NOTE[x.k] ? ' ' + NOTE[x.k] : ''}`,
    })
  }
  /** 소리 듣고 글자 고르기 */
  listenKana(x: Kana, pool: Kana[], kind: string, prefer: Kana[] = []) {
    if (!this.fresh('lk', x.k)) return
    const { choices, answer } = this.pick(x, pool, (k) => k.s, 2, prefer)
    this.add({
      type: 'listen', level: 1,
      prompt: `소리를 듣고 알맞은 ${kind}를 골라 주세요.`,
      audio: x.k,
      translation: `"${x.s}" 소리`,
      choices: choices.map((c) => c.k), answer,
      hint: `"${x.s}" 소리가 났어요.`,
      explanation: `"${x.s}" 소리는 ${x.k}${ieyo(x.s)}.${NOTE[x.k] ? ' ' + NOTE[x.k] : ''}`,
    })
  }
  /** 한글 소리 보고 글자 고르기 */
  soundToKana(x: Kana, pool: Kana[], kind: string, prefer: Kana[] = []) {
    if (!this.fresh('sk', x.k)) return
    const { choices, answer } = this.pick(x, pool, (k) => k.s, 2, prefer)
    this.add({
      type: 'choice', level: 1,
      prompt: `"${x.s}" 소리가 나는 ${kind}를 골라 주세요.`,
      question: x.s,
      choices: choices.map((c) => c.k), answer,
      hint: `카드의 글자 표에서 "${x.s}"를 찾아봐요.`,
      explanation: `"${x.s}" 소리는 ${x.k}${ieyo(x.s)}.`,
    })
  }
  /** 가타카나 보고 같은 소리 히라가나 고르기 */
  kataToHira(x: Kana, hira: Kana, pool: Kana[]) {
    if (!this.fresh('kh', x.k)) return
    const { choices, answer } = this.pick(hira, pool, (k) => k.s)
    this.add({
      type: 'choice', level: 1, bare: true,
      prompt: '이 가타카나와 소리가 같은 히라가나는 무엇일까요?',
      question: x.k,
      choices: choices.map((c) => c.k), answer,
      hint: `${x.k}${eunNeun(x.s)} "${x.s}" 소리예요.`,
      explanation: `${x.k}${gwaWa(x.s)} ${hira.k}${eunNeun(x.s)} 둘 다 "${x.s}" 소리예요. 모양만 달라요.`,
    })
  }
  /** 단어 뜻 고르기 */
  wordMeaning(x: Word, pool: Word[]) {
    if (!this.fresh('wm', x.w)) return
    const { choices, answer } = this.pick(x, pool, (w) => w.ko)
    this.add({
      type: 'choice', level: 2,
      prompt: '이 단어는 무슨 뜻일까요?',
      question: x.w,
      choices: choices.map((c) => c.ko), answer,
      hint: `소리 내서 읽어 봐요: ${x.w} (${x.r})`,
      explanation: `${x.w}(${x.r})${eunNeun(x.r)} "${x.ko}"${ieyo(x.ko)}.`,
    })
  }
  /** 단어 듣고 고르기 */
  listenWord(x: Word, pool: Word[]) {
    if (!this.fresh('lw', x.w)) return
    const { choices, answer } = this.pick(x, pool, (w) => w.w)
    this.add({
      type: 'listen', level: 2,
      prompt: '잘 듣고 들린 단어를 골라 주세요.',
      audio: x.w,
      translation: x.ko,
      choices: choices.map((c) => c.w), answer,
      hint: `"${x.r}"${irago(x.r)} 들렸어요. 글자 하나하나 소리를 맞춰 봐요.`,
      explanation: `${x.w}(${x.r})${eunNeun(x.r)} "${x.ko}"${ieyo(x.ko)}.`,
    })
  }
  /** 단어 보고 읽는 소리 고르기 (작은 글자·긴 소리) */
  wordReading(x: Word & { fake: string[] }, tip: string) {
    if (!this.fresh('wr', x.w)) return
    const all = this.shuffle([x.r, ...x.fake])
    this.add({
      type: 'choice', level: 2, bare: true,
      prompt: '이 단어는 어떻게 읽을까요?',
      question: x.w,
      choices: all, answer: all.indexOf(x.r),
      hint: tip,
      explanation: `${x.w}${eunNeun(x.r)} "${x.r}"${irago(x.r)} 읽어요. 뜻은 "${x.ko}"${ieyo(x.ko)}.`,
    })
  }
}

const chartCard = (title: string, picture: string, kana: Kana[], body: string[], tip?: string): Card => ({
  title, picture, body,
  chips: kana.map((x) => ({ ja: x.k, ko: x.s })),
  ...(tip ? { tip } : {}),
})
const wordCard = (words: Word[], body = '지금까지 배운 글자만으로 읽을 수 있어요! 눌러서 소리를 들어 봐요.'): Card => ({
  title: '이 글자로 읽는 단어',
  picture: '📖',
  body: [body],
  chips: words.map((w) => ({ ja: w.w, ko: `${w.ko} · ${w.r}` })),
})
const lookCard = (title: string, kana: Kana[], body: string[]): Card => ({
  title, picture: '🔍', body,
  chips: kana.map((x) => ({ ja: x.k, ko: x.s })),
})

const lessons: LessonOut[] = []
const notes = (row: Kana[]) => row.filter((x) => NOTE[x.k]).map((x) => `${x.k}: ${NOTE[x.k]}`)

/** 새 행 레슨 (12문제): 글자→소리, 듣고 글자, 소리→글자, 단어 뜻, 단어 듣기 */
/** wordsSoFar: 지금까지 배운 글자로 읽을 수 있는 단어 (듣기 보기는 읽을 수 있는 단어만) */
function rowLesson(id: string, title: string, intro: string, newRows: Kana[][], before: Kana[], words: Word[], wordsSoFar: Word[], allWords: Word[], kind: string, cards: Card[]) {
  const m = new Maker(id)
  const fresh = newRows.flat()
  const pool = [...fresh, ...before]
  const sel = fresh.length > 6 ? m.shuffle(fresh).slice(0, 6) : fresh
  for (const x of sel) m.kanaToSound(x, pool, kind, fresh)
  const nListen = 12 - sel.length - 4 - (fresh.length <= 3 ? 1 : 0)
  for (const x of m.shuffle(fresh).slice(0, Math.max(2, nListen))) m.listenKana(x, pool, kind, fresh)
  for (const x of m.shuffle(fresh).slice(0, fresh.length <= 3 ? 2 : 1)) m.soundToKana(x, pool, kind, fresh)
  const ws = m.shuffle(words)
  m.wordMeaning(ws[0], allWords)
  m.wordMeaning(ws[1], allWords)
  m.listenWord(ws[2] ?? ws[0], wordsSoFar)
  // 글자가 적은 행(や·わ)은 앞에서 배운 글자 복습으로 12문제를 채운다
  for (const x of m.shuffle(before)) {
    if (m.qs.length >= 12) break
    m.kanaToSound(x, pool, kind, [])
  }
  for (const x of m.shuffle(fresh)) {
    if (m.qs.length >= 12) break
    m.soundToKana(x, pool, kind, fresh)
  }
  lessons.push({ id, title, intro, cards, questions: m.qs.slice(0, 12) })
}

/** 복습 레슨 (12문제): 유닛에서 배운 글자·단어를 섞어서 */
function reviewLesson(id: string, title: string, intro: string, unit: Kana[], before: Kana[], words: Word[], allWords: Word[], kind: string, wordsSoFar: Word[] = words) {
  const m = new Maker(id)
  const pool = [...unit, ...before]
  const sel = m.shuffle(unit)
  for (const x of sel.slice(0, 4)) m.kanaToSound(x, pool, kind, unit)
  for (const x of sel.slice(4, 7)) m.listenKana(x, pool, kind, unit)
  for (const x of sel.slice(7, 10)) m.soundToKana(x, pool, kind, unit)
  const ws = m.shuffle(words)
  m.wordMeaning(ws[0], allWords)
  m.listenWord(ws[1], wordsSoFar)
  lessons.push({ id, title, intro, questions: m.qs })
}

const kindH = '히라가나'
const kindK = '가타카나'
const allHW = Object.values(HW).flat()

// ───────────── 1단계 히라가나 ─────────────
const hPrev: Kana[] = []
const hWords: Word[] = []
const hRow = (id: string, rows: (keyof typeof H)[], wordsKey: keyof typeof HW, title: string, intro: string, picture: string, extra: Card[] = [], tip?: string) => {
  const fresh = rows.flatMap((r) => H[r])
  const names = fresh.map((x) => x.k).join(' ')
  const cards = [
    chartCard(`${title}: ${names}`, picture, fresh, ['칩을 누르면 소리를 들을 수 있어요. 한 줄씩 소리 내서 따라 해 봐요.', ...notes(fresh)], tip),
    ...extra,
    wordCard(HW[wordsKey]),
  ]
  hWords.push(...HW[wordsKey])
  rowLesson(id, title, intro, rows.map((r) => H[r]), [...hPrev], HW[wordsKey], [...hWords], allHW, kindH, cards)
  hPrev.push(...fresh)
}

hRow('h-a', ['a'], 'a', 'あ행', '드디어 히라가나 시작! 첫 줄 あいうえお는 한국어 "아이우에오"와 소리가 같아요.', '🌱', [], '모든 히라가나는 이 다섯 소리(아·이·우·에·오)에 자음을 붙인 거예요.')
hRow('h-ka', ['ka'], 'ka', 'か행', 'あ행에 "ㅋ"를 붙이면 か행이에요. 카·키·쿠·케·코!', '🔑')
hRow('h-sa', ['sa'], 'sa', 'さ행', '이번엔 "ㅅ" 줄이에요. すし(스시)를 읽을 수 있게 돼요!', '🍣')
reviewLesson('h-r1', 'あ~さ행 복습', '지금까지 15글자를 배웠어요. 섞어서 풀어 볼까요?', [...H.a, ...H.ka, ...H.sa], [], [...HW.a, ...HW.ka, ...HW.sa], allHW, kindH, [...hWords])
hRow('h-ta', ['ta'], 'ta', 'た행', '"ㅌ" 줄이에요. ち(치)와 つ(츠)는 소리가 조금 특별해요.', '🎵', [
  lookCard('헷갈리는 글자: さ와 ち', [H.sa[0], H.ta[1]], ['さ(사)와 ち(치)는 거울에 비친 것처럼 반대 모양이에요.', 'さ는 아래 획이 왼쪽으로, ち는 오른쪽으로 둥글게 돌아요.']),
])
hRow('h-na', ['na'], 'na', 'な행', '"ㄴ" 줄이에요. ねこ(고양이)와 いぬ(개)를 읽어 봐요!', '🐱')
hRow('h-ha', ['ha'], 'ha', 'は행', '"ㅎ" 줄이에요. は는 조사로 쓸 때 "와"로 읽는 것도 기억해요.', '🌸', [
  lookCard('헷갈리는 글자: は와 ほ', [H.ha[0], H.ha[4]], ['は(하)는 오른쪽에 가로줄이 하나, ほ(호)는 두 개예요.']),
])
reviewLesson('h-r2', 'た~は행 복습', '벌써 30글자! 헷갈리는 글자를 다시 확인해 봐요.', [...H.ta, ...H.na, ...H.ha], hPrev.slice(0, 15), [...HW.ta, ...HW.na, ...HW.ha], allHW, kindH, [...hWords])
hRow('h-ma', ['ma'], 'ma', 'ま행', '"ㅁ" 줄이에요. うみ(바다), みみ(귀)처럼 귀여운 단어가 많아요.', '🌊', [
  lookCard('헷갈리는 글자: ぬ와 め', [H.na[2], H.ma[3]], ['ぬ(누)는 끝에 작은 동그라미 꼬리가 있고, め(메)는 꼬리가 없어요.']),
])
hRow('h-ya', ['ya'], 'ya', 'や행', 'や행은 や·ゆ·よ 세 글자뿐이에요. 금방 끝나요!', '⛰️', [], 'や행에는 "이"와 "에" 자리가 비어 있어요. 옛날에 없어졌어요.')
hRow('h-ra', ['ra'], 'ra', 'ら행', '"ㄹ" 줄이에요. さくら(벚꽃)를 이제 혼자 읽을 수 있어요!', '🌸', [
  lookCard('헷갈리는 글자: る와 ろ', [H.ra[2], H.ra[4]], ['る(루)는 끝에 작은 동그라미가 있고, ろ(로)는 동그라미 없이 끝나요.']),
])
hRow('h-wa', ['wa'], 'wa', 'わ·を·ん', '히라가나 기본 글자의 마지막! わ·を·ん을 배우면 46글자를 다 아는 거예요.', '🏁', [
  lookCard('헷갈리는 글자: ね·れ·わ', [H.na[3], H.ra[3], H.wa[0]], ['ね(네)는 끝이 동그랗게 말리고, れ(레)는 끝이 바깥으로 뻗고, わ(와)는 둥글게 닫혀요.']),
])
reviewLesson('h-r3', 'ま~ん 복습', '기본 히라가나 46글자 완성! 마지막 줄들을 섞어서 풀어 봐요.', [...H.ma, ...H.ya, ...H.ra, ...H.wa], hPrev.slice(0, 30), [...HW.ma, ...HW.ya, ...HW.ra, ...HW.wa], allHW, kindH, [...hWords])

// 탁음·반탁음
const dakCard = chartCard('점 두 개 ゛ = 탁한 소리', '✨', [H.ka[0], H.ga[0], H.sa[0], H.za[0], H.ta[0], H.da[0], H.ha[0], H.ba[0]], [
  '글자 오른쪽 위에 점 두 개(゛)를 찍으면 소리가 탁해져요.',
  'か(카) → が(가), さ(사) → ざ(자), た(타) → だ(다), は(하) → ば(바)',
])
hRow('h-g', ['ga', 'za'], 'dak1', 'が·ざ행', '이미 아는 글자에 점 두 개만 찍으면 새 소리가 돼요. 새로 외울 게 거의 없어요!', '✨', [dakCard], 'じ(지)와 ず(즈)는 だ행의 ぢ·づ와 소리가 같아요. ぢ·づ는 거의 안 써서 이 앱에서는 나중에 볼게요.')
hRow('h-d', ['da', 'ba', 'pa'], 'dak2', 'だ·ば·ぱ행', 'は행에는 동그라미(゜)를 붙이는 반탁음도 있어요. ぱ(파)!', '🎈', [
  chartCard('동그라미 ゜ = 반탁음', '🎈', [H.ha[0], H.ba[0], H.pa[0]], ['は행에만 동그라미(゜)를 붙여요. は(하) → ぱ(파)', '점 두 개면 ば(바), 동그라미면 ぱ(파)예요.']),
])
const hDak = [...H.ga, ...H.za, ...H.da, ...H.ba, ...H.pa]
reviewLesson('h-r4', '탁음·반탁음 복습', '점과 동그라미, 이제 구별할 수 있죠? 섞어서 풀어 봐요.', hDak, hPrev.slice(0, 46), [...HW.dak1, ...HW.dak2], allHW, kindH, [...hWords])

// 작은 글자와 긴 소리
{
  const m = new Maker('h-y')
  const pool = YOUON
  for (const x of m.shuffle(YOUON).slice(0, 5)) m.kanaToSound(x, pool, '글자', [])
  const pairs: [string, string, string][] = [['きゃ', 'きや', '캬'], ['しょ', 'しよ', '쇼'], ['ちゅ', 'ちゆ', '추']]
  for (const [small, big, s] of pairs) {
    const choices = m.shuffle([small, big])
    m.add({
      type: 'listen', level: 2,
      prompt: '잘 듣고 들린 소리를 골라 주세요. 작은 글자에 주의!',
      audio: small, translation: `"${s}" 소리`,
      choices, answer: choices.indexOf(small),
      hint: `한 박자로 짧게 "${s}"${irago(s)} 들렸어요.`,
      explanation: `${small}${eunNeun(s)} 작은 글자라서 한 박자 "${s}"${ieyo(s)}. ${big}는 큰 글자라서 두 박자로 읽어요.`,
    })
  }
  for (const w of m.shuffle(YW).slice(0, 2)) m.wordReading(w, '작은 ゃゅょ는 앞 글자와 붙여서 한 소리로 읽어요.')
  const ws = m.shuffle(YW)
  m.wordMeaning(ws[0], YW)
  m.listenWord(ws[1], YW)
  lessons.push({
    id: 'h-y', title: '작은 ゃ·ゅ·ょ', intro: '글자 옆에 작게 쓴 ゃ·ゅ·ょ는 앞 글자와 붙어서 한 소리가 돼요.',
    cards: [
      {
        title: '작은 글자는 붙여서 한 소리',
        picture: '🧲',
        body: ['き(키) + 작은 ゃ(야) = きゃ(캬). 두 글자지만 한 박자예요.', 'い단 글자(き し ち に ひ み り ぎ…) 뒤에만 붙어요.', '큰 や로 쓰면 きや(키야), 두 박자가 돼요.'],
        chips: YOUON.filter((x) => /[きしち]/.test(x.k)).map((x) => ({ ja: x.k, ko: x.s })),
      },
      {
        title: '작은 글자 소리표',
        picture: '🗂️',
        body: ['규칙은 하나예요: い단 글자의 자음 + 야·유·요.', 'に(니) + ゃ = にゃ(냐), み(미) + ょ = みょ(묘)'],
        table: {
          head: ['글자', '소리'],
          rows: ['き', 'し', 'ち', 'に', 'ひ', 'み', 'り', 'ぎ'].map((k): [string, string] => {
            const three = YOUON.filter((x) => x.k.startsWith(k))
            return [three.map((x) => x.k).join(' · '), three.map((x) => x.s).join(' · ')]
          }),
        },
      },
      wordCard(YW, '작은 글자가 들어간 단어예요. 눌러서 소리를 들어 봐요.'),
    ],
    questions: m.qs,
  })
}
{
  const m = new Maker('h-tt')
  for (const w of SW) {
    if (m.qs.length >= 4) break
    const choices = m.shuffle([w.w, w.plain])
    m.add({
      type: 'listen', level: 2,
      prompt: '잘 듣고 들린 말을 골라 주세요. 잠깐 멈추는 소리가 있나요?',
      audio: w.w, translation: w.ko,
      choices, answer: choices.indexOf(w.w),
      hint: `"${w.r}" 하고 중간에 한 박자 쉬었어요.`,
      explanation: `${w.w}(${w.r})${eunNeun(w.r)} 작은 っ에서 한 박자 쉬어요. 뜻은 "${w.ko}"${ieyo(w.ko)}.`,
    })
  }
  for (const w of m.shuffle(SW).slice(0, 4)) m.wordReading(w, '작은 っ는 소리를 내지 않고 한 박자 쉬어요. 한글로는 받침(ㅅ·ㄱ)처럼 적어요.')
  const ws = m.shuffle(SW)
  m.wordMeaning(ws[0], SW)
  m.wordMeaning(ws[1], SW)
  // 듣기는 위의 "짝 듣기"에 안 나온 단어로
  m.listenWord(SW[4], SW)
  m.listenWord(SW[5], SW)
  lessons.push({
    id: 'h-tt', title: '작은 っ (쉬는 소리)', intro: '작은 っ는 소리가 없어요. 대신 한 박자 꾹 참고 쉬어요!',
    cards: [
      {
        title: '작은 っ = 한 박자 쉬기',
        picture: '⏸️',
        body: ['작은 っ는 읽지 않고, 그 자리에서 한 박자 멈춰요.', 'きって(킷테)는 "키 · (쉬고) · 테", 세 박자예요.', '큰 つ(츠)로 쓰면 소리가 나니까 크기를 잘 봐요.'],
        chips: SW.slice(0, 4).map((w) => ({ ja: w.w, ko: `${w.ko} · ${w.r}` })),
      },
    ],
    questions: m.qs,
  })
}
{
  const m = new Maker('h-long')
  for (const w of m.shuffle(LW).slice(0, 5)) m.wordReading(w, '같은 소리가 이어지면 앞 소리를 한 박자 더 길게 읽어요. (- 표시)')
  const pairs: [Word, Word][] = [[LW[0], LW[1]], [LW[2], LW[3]], [LW[1], LW[0]], [LW[3], LW[2]]]
  for (const [a, b] of pairs) {
    const choices = m.shuffle([a.w, b.w])
    m.add({
      type: 'listen', level: 2,
      prompt: '잘 듣고 들린 말을 골라 주세요. 길게 들렸나요?',
      audio: a.w, translation: a.ko,
      choices, answer: choices.indexOf(a.w),
      hint: `"${a.r}"${irago(a.r)} 들렸어요.`,
      explanation: `${a.w}(${a.r})${eunNeun(a.r)} "${a.ko}", ${b.w}(${b.r})${eunNeun(b.r)} "${b.ko}"${ieyo(b.ko)}. 길이 하나로 뜻이 바뀌어요!`,
    })
  }
  const ws = m.shuffle(LW.slice(4))
  m.wordMeaning(ws[0], LW)
  m.wordMeaning(ws[1], LW)
  m.listenWord(ws[2], LW)
  lessons.push({
    id: 'h-long', title: '긴 소리', intro: '일본어는 소리의 길이로 뜻이 바뀌어요. おばさん(아주머니)과 おばあさん(할머니)처럼요!',
    cards: [
      {
        title: '소리를 길게 늘이기',
        picture: '📏',
        body: ['あ단 뒤 あ, い단 뒤 い, う단 뒤 う가 오면 앞 소리를 한 박자 길게 읽어요.', 'え단 뒤 い, お단 뒤 う도 대부분 길게 읽어요. せんせい(센세-), がっこう(각코-)', '한글로는 - 표시로 적을게요.'],
        chips: LW.slice(0, 4).map((w) => ({ ja: w.w, ko: `${w.ko} · ${w.r}` })),
      },
    ],
    questions: m.qs,
  })
}

// ───────────── 2단계 가타카나 ─────────────
const hiraOf = (x: Kana): Kana => {
  const code = x.k.charCodeAt(0) - 0x60
  return { k: String.fromCharCode(code), s: x.s }
}
const kPrev: Kana[] = []
const kWords: Word[] = []
const allKW = Object.values(KW).flat()
const kRow = (id: string, rows: (keyof typeof K)[], wordsKey: keyof typeof KW, title: string, intro: string, picture: string, extra: Card[] = []) => {
  const fresh = rows.flatMap((r) => K[r])
  const m = new Maker(id)
  const pool = [...fresh, ...kPrev]
  const sel = m.shuffle(fresh)
  for (const x of sel.slice(0, 5)) m.kanaToSound(x, pool, kindK, fresh)
  for (const x of sel.slice(5, 8)) m.listenKana(x, pool, kindK, fresh)
  for (const x of sel.slice(8, 10)) m.kataToHira(x, hiraOf(x), [...fresh, ...kPrev].map(hiraOf))
  kWords.push(...KW[wordsKey])
  const ws = m.shuffle(KW[wordsKey])
  m.wordMeaning(ws[0], allKW)
  m.listenWord(ws[1], [...kWords])
  // 글자가 적은 레슨은 히라가나 짝 찾기 → 한글 소리 보고 고르기로 12문제를 채운다 (같은 문제는 다시 안 냄)
  for (const x of m.shuffle(fresh)) {
    if (m.qs.length >= 12) break
    m.kataToHira(x, hiraOf(x), [...fresh, ...kPrev].map(hiraOf))
  }
  for (const x of m.shuffle(fresh)) {
    if (m.qs.length >= 12) break
    m.soundToKana(x, pool, kindK, fresh)
  }
  lessons.push({
    id, title, intro,
    cards: [
      {
        title: `${title}: ${fresh.map((x) => x.k).join(' ')}`,
        picture,
        body: ['히라가나와 소리는 같고 모양만 달라요. 외래어(다른 나라에서 온 말)에 써요.', '칩 아래에 같은 소리의 히라가나를 적어 뒀어요.', ...notes(fresh)],
        chips: fresh.map((x) => ({ ja: x.k, ko: `${x.s} · ${hiraOf(x).k}` })),
      },
      ...extra,
      wordCard(KW[wordsKey], '가타카나 단어는 한국어 외래어와 소리가 비슷해서 뜻을 맞히기 쉬워요!'),
    ],
    questions: m.qs.slice(0, 12),
  })
  kPrev.push(...fresh)
}
kRow('k-ak', ['a', 'ka'], 'ak', 'ア·カ행', '이제 가타카나! 소리는 히라가나와 똑같아서 모양만 익히면 돼요.', '🔷')
kRow('k-sata', ['sa', 'ta'], 'sata', 'サ·タ행', 'シ(시)와 ツ(츠)는 가타카나에서 제일 헷갈리는 짝이에요. 천천히 봐요.', '🧩', [
  lookCard('헷갈리는 글자: シ와 ツ', [K.sa[1], K.ta[2]], ['シ(시)는 점이 왼쪽에 세로로, 긴 획이 아래에서 위로 올라가요.', 'ツ(츠)는 점이 위에 가로로, 긴 획이 위에서 아래로 내려가요.']),
])
reviewLesson('k-r1', 'ア~タ행 복습', '가타카나 20글자! 섞어서 풀어 봐요.', [...K.a, ...K.ka, ...K.sa, ...K.ta], [], [...KW.ak, ...KW.sata], allKW, kindK, [...kWords])
kRow('k-naha', ['na', 'ha'], 'naha', 'ナ·ハ행', 'ナ·ハ행이에요. ヘ(헤)는 히라가나 へ와 모양이 거의 같아요!', '🎾')
kRow('k-maya', ['ma', 'ya'], 'maya', 'マ·ヤ행', 'マ·ヤ행이에요. トマト(토마토)를 읽어 봐요!', '🍅')
kRow('k-rawa', ['ra', 'wa'], 'rawa', 'ラ·ワ·ン', '기본 가타카나의 마지막! ソ(소)와 ン(응)도 헷갈리는 짝이에요.', '🍈', [
  lookCard('헷갈리는 글자: ソ와 ン', [K.sa[4], K.wa[1]], ['ソ(소)는 긴 획이 위에서 아래로 내려가요.', 'ン(응)은 긴 획이 아래에서 위로 올라가요. シ·ツ와 같은 규칙이에요.']),
])
reviewLesson('k-r2', 'ナ~ン 복습', '기본 가타카나 완성! 마지막 줄들을 섞어서 풀어 봐요.', [...K.na, ...K.ha, ...K.ma, ...K.ya, ...K.ra, ...K.wa], kPrev.slice(0, 20), [...KW.naha, ...KW.maya, ...KW.rawa], allKW, kindK, [...kWords])
{
  const fresh = [...K.ga, ...K.za, ...K.da, ...K.ba, ...K.pa]
  const m = new Maker('k-dak')
  for (const x of m.shuffle(fresh).slice(0, 6)) m.kanaToSound(x, fresh, kindK, [])
  for (const x of m.shuffle(fresh).slice(0, 3)) m.listenKana(x, fresh, kindK, [])
  const ws = m.shuffle(KW.dak)
  m.wordMeaning(ws[0], KW.dak)
  m.wordMeaning(ws[1], KW.dak)
  m.listenWord(ws[2], KW.dak)
  lessons.push({
    id: 'k-dak', title: '가타카나 탁음·반탁음', intro: '규칙은 히라가나와 똑같아요. 점 두 개(゛)는 탁한 소리, 동그라미(゜)는 パ행!',
    cards: [
      chartCard('가타카나에도 ゛ 와 ゜', '✨', [K.ka[0], K.ga[0], K.ha[0], K.ba[0], K.pa[0]], ['カ(카) → ガ(가), ハ(하) → バ(바) → パ(파)', '히라가나에서 배운 규칙 그대로예요.']),
      wordCard(KW.dak, '점과 동그라미가 들어간 단어예요.'),
    ],
    questions: m.qs,
  })
}
{
  const m = new Maker('k-long')
  for (const w of m.shuffle(KL).slice(0, 4)) m.wordReading(w, 'ー(긴 막대)는 앞 소리를 한 박자 길게 늘여요.')
  for (const w of m.shuffle(KS).slice(0, 4)) m.wordReading(w, '작은 ッ는 한 박자 쉬고, 작은 ャュョ는 앞 글자와 붙여 읽어요. 히라가나와 같아요.')
  const all = [...KL, ...KS]
  const ws = m.shuffle(all)
  m.wordMeaning(ws[0], all)
  m.wordMeaning(ws[1], all)
  m.listenWord(ws[2], all)
  m.listenWord(ws[3], all)
  lessons.push({
    id: 'k-long', title: 'ー와 작은 글자', intro: '가타카나 마지막! ー(긴 막대)만 알면 コーヒー(커피)도 읽을 수 있어요.',
    cards: [
      {
        title: 'ー = 길게 늘이기',
        picture: '☕',
        body: ['가타카나는 긴 소리를 ー(막대)로 적어요.', 'コーヒー는 "코-히-", 막대마다 한 박자씩 길게!', '작은 ッ(쉬기)와 작은 ャュョ(붙여 읽기)는 히라가나와 똑같아요.'],
        chips: [...KL.slice(0, 3), ...KS.slice(0, 3)].map((w) => ({ ja: w.w, ko: `${w.ko} · ${w.r}` })),
      },
      wordCard(KL.slice(3), '이제 웬만한 외래어는 다 읽을 수 있어요!'),
    ],
    questions: m.qs,
  })
}

// ───────────── 파일 쓰기 ─────────────
/**
 * 수준 진단 테스트에 낼 문제: 단어 읽기 문제가 있으면 그 마지막 것, 없으면 글자 소리 문제의 마지막 것.
 * (뜻 문제는 레슨에서 외운 단어를 묻는 것이라, 가나를 읽을 줄 아는지 재기에 맞지 않아요)
 */
function placementOf(l: LessonOut): string | undefined {
  const prompt = (q: Q) => (typeof q.prompt === 'string' ? q.prompt : '')
  const read = l.questions.filter((q) => prompt(q) === '이 단어는 어떻게 읽을까요?')
  const sound = l.questions.filter((q) => q.type === 'choice' && prompt(q).endsWith('어떤 소리일까요?'))
  return (read.at(-1) ?? sound.at(-1))?.id as string | undefined
}
for (const l of lessons) {
  const { questions, ...head } = l
  const placement = placementOf(l)
  const out = placement ? { ...head, placement, questions } : l
  writeFileSync(join(ROOT, 'content', 'lessons', `${l.id}.json`), JSON.stringify(out, null, 2) + '\n')
}
const ids = (p: string) => lessons.filter((l) => l.id.startsWith(p)).map((l) => l.id)
const curriculumPath = join(ROOT, 'content', 'curriculum.json')
const curriculum = JSON.parse(readFileSync(curriculumPath, 'utf8'))
const warmup = curriculum.stages[0].units.find((u: { id: string }) => u.id === 's1-u0')
const pickIds = (...xs: string[]) => xs
curriculum.stages = [
  {
    id: 'stage1',
    title: '1단계 히라가나',
    units: [
      warmup,
      { id: 's1-u1', title: 'あ행~さ행', lessons: pickIds('h-a', 'h-ka', 'h-sa', 'h-r1') },
      { id: 's1-u2', title: 'た행~は행', lessons: pickIds('h-ta', 'h-na', 'h-ha', 'h-r2') },
      { id: 's1-u3', title: 'ま행~ん', lessons: pickIds('h-ma', 'h-ya', 'h-ra', 'h-wa', 'h-r3') },
      { id: 's1-u4', title: '점과 동그라미', lessons: pickIds('h-g', 'h-d', 'h-r4') },
      { id: 's1-u5', title: '작은 글자와 긴 소리', lessons: pickIds('h-y', 'h-tt', 'h-long') },
    ],
  },
  {
    id: 'stage2',
    title: '2단계 가타카나',
    units: [
      { id: 's2-u1', title: 'ア행~タ행', lessons: pickIds('k-ak', 'k-sata', 'k-r1') },
      { id: 's2-u2', title: 'ナ행~ン', lessons: pickIds('k-naha', 'k-maya', 'k-rawa', 'k-r2') },
      { id: 's2-u3', title: '외래어 읽기', lessons: pickIds('k-dak', 'k-long') },
    ],
  },
  ...curriculum.stages.filter((s: { id: string }) => s.id !== 'stage1' && s.id !== 'stage2'),
]
const placed = curriculum.stages.flatMap((s: { units: { lessons: string[] }[] }) => s.units.flatMap((u) => u.lessons))
for (const id of [...ids('h-'), ...ids('k-')]) if (!placed.includes(id)) throw new Error(`지도에 없는 레슨: ${id}`)
writeFileSync(curriculumPath, JSON.stringify(curriculum, null, 2) + '\n')

const wordsPath = join(ROOT, 'content', 'words.json')
const words = JSON.parse(readFileSync(wordsPath, 'utf8'))
const kanaWords: Word[] = [...allHW, ...YW, ...SW, ...LW, ...allKW, ...KL, ...KS]
for (const w of kanaWords) {
  const prev = words[w.w]
  if (prev) continue
  // 같은 말이 한자 열쇠로 이미 있으면 (山 = やま) 가나 모양을 그 한자 단어의 "다른 모양"으로 적는다
  const kanji = Object.entries(words).find(([, e]) => (e as { kana?: string }).kana === w.w)
  if (kanji) words[w.w] = { of: kanji[0], note: `한자로 쓰면 ${kanji[0]}` }
  else words[w.w] = { ko: w.ko, pos: w.pos ?? 'noun' }
}
writeFileSync(wordsPath, JSON.stringify(words, null, 2) + '\n')
console.log(`레슨 ${lessons.length}개, 문제 ${lessons.reduce((n, l) => n + l.questions.length, 0)}개, 단어 ${kanaWords.length}개`)
