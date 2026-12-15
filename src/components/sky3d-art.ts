// 학습 지도의 3D 그림들 (tools/sky3d 에서 3D로 만들어 찍은 webp 사진).
// manifest.json: 그림 크기(w, h, 픽셀)와 anchor(팻말·상자를 세울 자리, 가로·세로 비율)
import manifest from '../assets/sky/manifest.json'

const urls = import.meta.glob<string>('../assets/sky/*.webp', { eager: true, query: '?url', import: 'default' })

/** 그림을 3배 촘촘하게 찍어 두었다 → 화면 크기 = 그림 픽셀 ÷ 3 (폰 화면에서도 선명) */
const DENSITY = 3

type Entry = { w: number; h: number; anchor?: number[] }
const table = manifest as Record<string, Entry>

export type SkyName = keyof typeof manifest

export function skyArt(name: SkyName, scale = 1) {
  const m = table[name]
  return {
    src: urls[`../assets/sky/${name}.webp`],
    w: Math.round((m.w / DENSITY) * scale),
    h: Math.round((m.h / DENSITY) * scale),
    /** 그림 안에서 무언가를 세울 자리 (0~1 비율). 없으면 가운데 아래 */
    ax: m.anchor?.[0] ?? 0.5,
    ay: m.anchor?.[1] ?? 1,
  }
}

export const ISLAND_COUNT = 6
export const islandName = (i: number) => `island-${i % ISLAND_COUNT}` as SkyName


/** 달콩이 표정 */
export type Mood = 'normal' | 'happy' | 'sad'

/**
 * 달콩이 자세 (화면마다 어울리는 몸 방향·시선)
 * - front: 정면을 보고 인사 (홈·마이·하트 충전·빈 화면)
 * - point: 몸을 오른쪽으로 돌려 가리키며 설명 (학습 탭·문제 코치·약점 리포트)
 * - shop: 고개를 갸웃하고 손을 흔들며 뽐내기 (상점 큰 그림)
 * - cheer: 만세! (결과 화면)
 * - read: 펼친 책을 들고 공부 중 (리뷰 탭)
 */
export type Pose = 'front' | 'point' | 'shop' | 'cheer' | 'read'

/** 그 자세·표정의 달콩이 그림. 그 자세에 없는 표정이면 같은 자세의 기쁜 얼굴 → 정면 순서로 찾는다 */
export function otterArt(pose: Pose, mood: Mood): SkyName {
  for (const name of [`otter-${pose}-${mood}`, `otter-${pose}-happy`, `otter-front-${mood}`]) if (name in table) return name as SkyName
  return 'otter-front-normal' as SkyName
}

/** 꾸미기 아이템의 3D 그림 이름. 모자·안경·목은 자세마다 따로, 배경은 하나. 그림이 없는 id면 undefined */
export function accessoryArt(id: string | undefined, pose: Pose = 'front'): SkyName | undefined {
  if (!id) return undefined
  for (const name of [`acc-${pose}-${id}`, `acc-${id}`]) if (name in table) return name as SkyName
  return undefined
}
