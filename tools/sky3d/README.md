# 3D 그림 공방 (학습 지도 + 달콩이)

학습 지도의 섬·팻말·상자·성·구름·달콩이 그림은 여기서 **3D로 만들어 사진을 찍은 것**이다.
앱은 3D를 직접 돌리지 않고 찍어 둔 그림(webp)만 쓴다 → 폰이 가볍고 배터리를 덜 쓴다.

다시 찍는 방법 (이 폴더에서):

1. `npm init -y && npm i three@0.187.0` (3D 그리기 도구, 이 폴더에만 설치)
2. `node server.cjs &` (그림 공방 페이지를 여는 작은 서버, 주소 localhost:4180)
3. `node shoot.cjs` (전부) 또는 `node shoot.cjs island-0,chest` (일부만) → `out/` 에 webp + manifest.json
4. `out/*.webp` 를 `src/assets/sky/` 로 복사하고, manifest.json 은 w·h·anchor 만 남겨 `src/assets/sky/manifest.json` 으로.

- 모양은 scene.js 안에 있다: voxelIsland(섬), tablet(돌 팻말), chest(상자), castle(성) 등.
- 달콩이는 otter.js 안에 있다: otter(mood, pose) = 몸+표정(normal/happy/sad), ACCESSORIES = 머리(꽃핀·리본·헤드폰·학사모·왕관)·안경 8개, BACKGROUNDS = 상점 배경 4개.
  - 자세(POSES): front 정면 인사 / point 오른쪽 가리키며 설명 / shop 갸웃+손 흔들기 / cheer 만세. 고개는 목을 중심으로 돌아간다.
  - 그림 이름: otter-<자세>-<표정>, 모자·안경은 acc-<자세>-<id> (자세마다 머리 위치가 달라서 따로 찍는다), 배경은 acc-bg-….
  - 달콩이 그림은 모두 같은 카메라(portrait)로 480×480에 찍어서, 앱에서 배경 → 몸 → 안경 → 모자 순서로 그대로 겹친다(src/components/Dalkong.tsx).
  - 모자·안경은 보이지 않는 달콩이(깊이만 있는 가림막)와 함께 찍어서, 머리 뒤로 가는 부분이 알맞게 가려진다.
  - 새 아이템을 만들면 src/game/shop.ts 의 ITEMS 에 같은 id 를 넣는다(acc-<id>.webp 가 있어야 테스트 통과).
- 앱 아이콘: `node scripts/make-icons.ts` (프로젝트 폴더에서) → otter-happy.webp 로 public/ 아이콘을 다시 만든다.
- anchor = 그림 안에서 "팻말·상자를 세울 자리"(섬 윗면 가운데)의 위치 (가로·세로 비율).
- 모두 직접 만든 오리지널 모양이다.
