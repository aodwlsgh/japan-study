// 조개 상점: 공부해서 모은 조개(🐚)로 달콩이 꾸미기 아이템을 산다. 진짜 돈은 절대 쓰지 않는다.
// 조개는 따로 저장하지 않고 경험치(XP)에서 계산한다: 10 XP = 조개 1개.
// 그래서 지금까지 공부한 만큼 조개가 이미 쌓여 있다. 쓴 조개 수(spent)만 저장한다.
import type { SaveData } from '../storage/save.ts'

export const XP_PER_SHELL = 10

export type ItemSlot = 'hat' | 'glasses' | 'neck' | 'bg'
export type ShopItem = { id: string; slot: ItemSlot; name: string; icon: string; price: number }

export const SLOT_LABEL: Record<ItemSlot, string> = {
  hat: '머리',
  glasses: '얼굴',
  neck: '목',
  bg: '배경',
}

/** 상점 물건 (싼 것 → 비싼 것). id는 한 번 정하면 바꾸지 않는다 (산 기록이 id로 저장됨) */
export const SHOP_ITEMS: ShopItem[] = [
  { id: 'hat-flower', slot: 'hat', name: '노란 꽃핀', icon: '🌼', price: 30 },
  { id: 'hat-ribbon', slot: 'hat', name: '분홍 리본', icon: '🎀', price: 40 },
  { id: 'hat-pass', slot: 'hat', name: '합격 머리띠', icon: '💪', price: 60 },
  { id: 'hat-phones', slot: 'hat', name: '듣기 헤드폰', icon: '🎧', price: 80 },
  { id: 'hat-beanie', slot: 'hat', name: '빨간 털모자', icon: '🧶', price: 120 },
  { id: 'hat-grad', slot: 'hat', name: 'JLPT 합격 학사모', icon: '🎓', price: 150 },
  { id: 'hat-crown', slot: 'hat', name: '반짝 왕관', icon: '👑', price: 250 },
  { id: 'glasses-round', slot: 'glasses', name: '동그란 안경', icon: '👓', price: 50 },
  { id: 'glasses-heart', slot: 'glasses', name: '하트 안경', icon: '💗', price: 90 },
  { id: 'glasses-sun', slot: 'glasses', name: '멋쟁이 선글라스', icon: '🕶️', price: 120 },
  { id: 'neck-bow', slot: 'neck', name: '빨간 나비넥타이', icon: '🎀', price: 60 },
  { id: 'neck-tie', slot: 'neck', name: '면접 넥타이', icon: '👔', price: 100 },
  { id: 'neck-scarf', slot: 'neck', name: '초록 목도리', icon: '🧣', price: 130 },
  { id: 'bg-sea', slot: 'bg', name: '파란 바다', icon: '🌊', price: 40 },
  { id: 'bg-sunset', slot: 'bg', name: '노을 하늘', icon: '🌅', price: 70 },
  { id: 'bg-sakura', slot: 'bg', name: '벚꽃 길', icon: '🌸', price: 110 },
  { id: 'bg-night', slot: 'bg', name: '별빛 밤하늘', icon: '🌙', price: 160 },
]

export type Look = Partial<Record<ItemSlot, string>>
/** bonus: 단계 완료 선물로 받은 조개 */
export type ShopState = { spent: number; owned: string[]; equipped: Look; bonus?: number }

/** 없어진 물건 → 대신 주는 물건 (산 사람이 조개를 잃지 않게). 파란 모자(v0.19.2까지) → 듣기 헤드폰 */
const RETIRED: Record<string, string> = { 'hat-cap': 'hat-phones' }

export function shopState(save: SaveData): ShopState {
  const shop = save.shop ?? { spent: 0, owned: [], equipped: {} }
  if (!shop.owned.some((id) => id in RETIRED)) return shop
  const swap = (id: string) => RETIRED[id] ?? id
  const equipped: Look = {}
  for (const [slot, id] of Object.entries(shop.equipped) as [ItemSlot, string][]) equipped[slot] = swap(id)
  return { ...shop, owned: [...new Set(shop.owned.map(swap))], equipped }
}

/** 지금까지 모은 조개 (XP에서 계산) */
export function shellsEarned(xp: number): number {
  return Math.floor(xp / XP_PER_SHELL)
}

/** 쓸 수 있는 조개 */
export function shellBalance(save: SaveData): number {
  const shop = shopState(save)
  return Math.max(0, shellsEarned(save.xp) + (shop.bonus ?? 0) - shop.spent)
}

/** XP가 before → after 로 늘었을 때 새로 받은 조개 */
export function shellsGained(xpBefore: number, xpAfter: number): number {
  return shellsEarned(xpAfter) - shellsEarned(xpBefore)
}

export function findItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id)
}

export type BuyResult = { ok: true; save: SaveData } | { ok: false; reason: 'owned' | 'poor' | 'unknown' }

/** 사기: 조개가 충분하면 사고 바로 입혀 준다 */
export function buyItem(save: SaveData, id: string): BuyResult {
  const item = findItem(id)
  if (!item) return { ok: false, reason: 'unknown' }
  const shop = shopState(save)
  if (shop.owned.includes(id)) return { ok: false, reason: 'owned' }
  if (shellBalance(save) < item.price) return { ok: false, reason: 'poor' }
  return {
    ok: true,
    save: {
      ...save,
      shop: { ...shop, spent: shop.spent + item.price, owned: [...shop.owned, id], equipped: { ...shop.equipped, [item.slot]: id } },
    },
  }
}

/** 입기 / 벗기 (산 물건만 입을 수 있다) */
export function toggleEquip(save: SaveData, id: string): SaveData {
  const item = findItem(id)
  const shop = shopState(save)
  if (!item || !shop.owned.includes(id)) return save
  const equipped = { ...shop.equipped }
  if (equipped[item.slot] === id) delete equipped[item.slot]
  else equipped[item.slot] = id
  return { ...save, shop: { ...shop, equipped } }
}

/** 지금 입고 있는 모습 (산 적 없는 물건은 무시) */
export function currentLook(save: SaveData): Look {
  const shop = shopState(save)
  const look: Look = {}
  for (const [slot, id] of Object.entries(shop.equipped) as [ItemSlot, string][]) {
    if (shop.owned.includes(id) && findItem(id)?.slot === slot) look[slot] = id
  }
  return look
}

/** 선물 조개 받기 */
export function addBonusShells(save: SaveData, shells: number): SaveData {
  const shop = shopState(save)
  return { ...save, shop: { ...shop, bonus: (shop.bonus ?? 0) + shells } }
}
