# 데이터 설계도 (쉬운 말 버전)

> 토익 앱(toeic-coach)의 설계도를 그대로 가져왔다. 저장 이름표만 `japan-study:`, 백업 코드 머리글자만 `NIHONGO1`로 바뀌었다.
> 아래 예시의 영어 문장·영어 오타 검사는 토익 앱 시절 내용이다. 일본어용 칸(후리가나, 단어 조각 등)과 검사 규칙은 Phase 2에서 이 문서에 더한다.

## 1. 학습 콘텐츠 = "문제집" (content/ 폴더, JSON 파일)

코드와 따로 있어서, 문제를 추가할 때 코드를 건드리지 않아도 된다.

```
content/
  coach.json            달콩이 대사 (칭찬, 격려, 끝인사)
  extra-words.txt       오타 검사기가 모르는 단어(이름 등) 목록
  lessons/
    sample.json         레슨 하나 = 파일 하나
```

문제 한 개의 모양 (예: 빈칸 채우기)

| 칸 이름 | 뜻 | 예 |
|---|---|---|
| id | 문제 이름표 (절대 바꾸지 않음, 기록이 이걸로 저장됨) | sample-005 |
| type | 문제 유형: choice(고르기) / blank(빈칸) / order(순서) | blank |
| level | 1 초등, 2 중학, 3 토익 | 1 |
| prompt | 달콩이가 하는 지시 | 빈칸에 들어갈 말을 골라 보세요. |
| sentence | 빈칸(___)이 하나 있는 영어 문장 | I ___ a student. |
| translation | 한국어 뜻 | 나는 학생이에요. |
| choices / answer | 보기들 / 정답 번호(0부터) | [am, is, are] / 0 |
| hint | 틀렸을 때 힌트 | I(나) 뒤에는 짝꿍처럼… |
| explanation | 답 확인 뒤 설명 | I 뒤에는 항상 am을 써요… |

`npm run check:content` 가 보기 중복, 정답 없음, 빈칸 개수, 영어 오타(27만 단어 사전), 빈칸/문장 부호 실수를 자동으로 찾는다.

## 2. 학습 기록 = "일기장" (폰 안의 LocalStorage, 이름표 `japan-study:save`)

지금은 **2번 양식** (Phase 3에서 1번 → 2번으로 이사)

```json
{
  "version": 2,
  "createdAt": "처음 시작한 시각",
  "history": [ { "q": "sample-005", "ok": true, "at": "푼 시각", "retry": false } ],
  "lessons": { "sample": { "bestCorrect": 8, "total": 10, "timesCompleted": 1, "lastCompletedAt": "…" } },
  "xp": 160,
  "hearts": 5,
  "streak": { "count": 3, "best": 5, "lastDay": "2026-12-09", "freezes": 1 },
  "daily": { "day": "2026-12-09", "questDone": true, "xp": 160 },
  "settings": { "sound": true },
  "bookmarks": {
    "lesson:sample": { "kind": "lesson", "lessonId": "sample", "queue": [{ "q": "sample-004", "retry": 0 }], "answeredCount": 3, "firstTryCorrect": 3, "total": 10, "day": "2026-12-09", "xpAtStart": 0, "xpEarned": 30, "heartsGained": 0 }
  }
}
```

- **bookmarks(책갈피)**: 멈춘 레슨/퀘스트를 이어 풀기 위한 칸. 이 칸이 없는 옛 2번 양식은 불러올 때 빈 칸을 붙여 준다
- **backup(백업 기록, 없어도 됨)**: `{ "lastAt": "2026-12-10T12:00:00.000Z" }` 마지막으로 백업 코드를 복사·공유한 때. 7일이 지나면 백업 안내를 띄운다
- **백업 코드**: 이 일기장 전체를 압축해서 `NIHONGO1.z.…` 글자로 바꾼 것. 불러올 때도 migrate(이사)를 거치므로 옛 양식 코드도 읽을 수 있다
- **words(단어장, 없어도 됨)**: `{ "apple": { "addedAt": "…" } }` 담은 단어(기본형)와 담은 때. 외운 정도는 history의 `word:apple` 기록에서 계산

- 1번 → 2번 이사: 기록은 그대로, 지금까지 맞힌 문제만큼 XP를 쳐 주고(맞힘 10, 다시 맞힘 5), 하트 5개, 보호권 1개로 시작

- **version(버전 번호)**: 일기장 양식 번호. 나중에 하트·XP·스트릭이 추가되면 2번 양식이 되고,
  `migrate()`(이사 함수)가 1번 양식 일기장을 2번 양식으로 옮겨 적는다. 기록은 사라지지 않는다.
- **history**: 문제를 풀 때마다 한 줄씩. 최근 2000줄만 보관. 나중에 "최근 정답률"(난이도 조절)과 복습에 쓴다.
- **망가진 일기장**: 읽을 수 없으면 지우지 않고 `japan-study:corrupt:시각` 이라는 이름으로 따로 보관한 뒤 새로 시작한다.

## 3. 앞으로 늘어날 칸 (예정)

| Phase | 추가될 것 |
|---|---|
| 4 | 문제별 복습 상자 번호와 다음 복습 날짜 (라이트너: 1→3→7→14→30일) |
| 8 | 백업 코드 내보내기/불러오기 (이 일기장 전체를 글자 묶음으로 바꾸기) |


## 복습 일정은 어디에 저장하나요? (Phase 4)

따로 저장하지 않아요. 앱이 **풀이 기록(history)을 처음부터 따라 읽으면서** "이 문제는 지금 몇 번 칸, 다음 복습은 언제"를 그때그때 계산해요.

- 비유: 공책에 "언제 무엇을 맞혔고 틀렸는지"만 적어 두면, 복습 달력은 공책을 보고 언제든 다시 그릴 수 있는 것과 같아요.
- 좋은 점: 저장 양식을 바꿀 필요가 없고(여전히 2번), 기록과 달력이 서로 어긋날 일이 없어요.
- 풀이 기록은 최근 5000개까지 보관해요 (하루 20문제씩 풀면 약 8개월 치).

## 설명 카드는 어디에 있나요? (Phase 5)

레슨 JSON 파일(content/lessons/*.json) 안 `cards` 칸에 있어요. 코드를 고치지 않고 JSON만 고쳐도 카드 내용이 바뀌어요.

- 카드 한 장: 제목(title), 그림(picture, 이모지), 설명 줄(body), 단어 칩(chips), 짝 맞춤 표(table), 예문(examples), 꿀팁(tip)
- 예문의 `marks`로 단어에 품사 색깔을 입혀요. `wrong: true`면 ❌ 틀린 문장 예시가 돼요.
- 자동 검사기가 카드도 검사해요: 빈칸, 영어 오타, 예문 대문자·문장 부호, 색칠할 단어가 예문에 진짜 있는지, 표 칸 수.
- 학습 기록에는 카드를 봤는지 저장하지 않아요. 저장 양식은 그대로 2번이에요.

### shop (v0.11.0, 선택 칸 — 없으면 아무것도 안 산 상태)
- `shop.spent`: 지금까지 쓴 조개 수 (남은 조개 = floor(xp/10) − spent)
- `shop.owned`: 산 아이템 id 목록 (예: "hat-ribbon")
- `shop.equipped`: 지금 입은 것 `{ hat?, glasses?, bg? }`

### placement / stageRewards / shop.bonus (v0.12.0, 선택 칸)
- `placement`: 수준 진단 테스트 결과 `{ doneAt, lessons: 건너뛰기 가능 레슨 id[], units: { id, title, passed }[] }`
- `stageRewards`: 완료 선물을 받은 단계 id 목록 (예: ["stage1"])
- `shop.bonus`: 단계 완료 선물로 받은 조개 (남은 조개 = floor(xp/10) + bonus − spent)
- 책갈피 `placement`: 진단 테스트 이어 풀기. `results`(문제 id → 처음에 맞혔는지), `noRetry: true`


## 짧은 이야기 (v0.13.0)

레슨 JSON에 `story` 칸이 있으면 카드 대신 이야기 화면을 먼저 보여 줘요.

```json
"story": { "title": "나의 가방", "picture": "🎒", "lines": [ { "en": "I have a bag.", "ko": "나는 가방이 하나 있어요." } ] }
```

저장 데이터(일기장) 모양은 바뀌지 않아요. 이야기도 보통 레슨처럼 `lessons`에 완료 기록이 남아요.
