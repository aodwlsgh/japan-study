import { describe, expect, it } from 'vitest'
import { createEmptySave } from '../storage/save.ts'
import { addBonusShells, buyItem, currentLook, SHOP_ITEMS, shellBalance, shellsGained, toggleEquip } from './shop.ts'
import manifest from '../assets/sky/manifest.json' with { type: 'json' }

const NOW = new Date('2026-12-10T12:00:00Z')
const rich = (xp: number) => ({ ...createEmptySave(NOW), xp })

describe('조개', () => {
  it('10 XP = 조개 1개, 지금까지 공부한 만큼 이미 쌓여 있다', () => {
    expect(shellBalance(rich(0))).toBe(0)
    expect(shellBalance(rich(459))).toBe(45)
  })

  it('XP가 늘면 새로 받은 조개 수', () => {
    expect(shellsGained(95, 130)).toBe(4)
    expect(shellsGained(100, 109)).toBe(0)
  })
})

describe('사기 / 입기', () => {
  it('조개가 충분하면 사고 바로 입혀 주고, 조개가 줄어든다', () => {
    const r = buyItem(rich(500), 'hat-ribbon')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(shellBalance(r.save)).toBe(10)
    expect(currentLook(r.save)).toEqual({ hat: 'hat-ribbon' })
  })

  it('조개가 모자라면 못 산다', () => {
    expect(buyItem(rich(100), 'hat-crown')).toEqual({ ok: false, reason: 'poor' })
  })

  it('같은 물건을 두 번 살 수 없다', () => {
    const r = buyItem(rich(1000), 'hat-phones')
    if (!r.ok) throw new Error()
    expect(buyItem(r.save, 'hat-phones')).toEqual({ ok: false, reason: 'owned' })
  })

  it('같은 칸(머리)은 하나만 입는다, 다시 누르면 벗는다', () => {
    let s = rich(5000)
    for (const id of ['hat-phones', 'hat-crown', 'glasses-round']) {
      const r = buyItem(s, id)
      if (!r.ok) throw new Error(id)
      s = r.save
    }
    expect(currentLook(s)).toEqual({ hat: 'hat-crown', glasses: 'glasses-round' })
    s = toggleEquip(s, 'hat-phones')
    expect(currentLook(s).hat).toBe('hat-phones')
    s = toggleEquip(s, 'hat-phones')
    expect(currentLook(s).hat).toBeUndefined()
  })

  it('안 산 물건은 입을 수 없다', () => {
    const s = toggleEquip(rich(2000), 'hat-crown')
    expect(currentLook(s)).toEqual({})
  })

  it('모든 물건에 그림이 있고, id가 겹치지 않는다', () => {
    expect(new Set(SHOP_ITEMS.map((i) => i.id)).size).toBe(SHOP_ITEMS.length)
    for (const i of SHOP_ITEMS) {
      if (i.slot === 'bg') expect(`acc-${i.id}` in manifest, i.id).toBe(true)
      // 모자·안경은 달콩이 자세 4가지마다 그림이 있어야 한다
      else for (const pose of ['front', 'point', 'shop', 'cheer']) expect(`acc-${pose}-${i.id}` in manifest, `${pose} ${i.id}`).toBe(true)
    }
  })

  it('달콩이 자세마다 쓰는 표정 그림이 모두 있다', () => {
    const need = ['front-normal', 'front-happy', 'front-sad', 'point-normal', 'point-happy', 'point-sad', 'shop-happy', 'cheer-happy']
    for (const n of need) expect(`otter-${n}` in manifest, n).toBe(true)
  })
})

describe('없어진 물건', () => {
  it('파란 모자를 샀던 사람은 듣기 헤드폰을 대신 갖고, 조개는 그대로', () => {
    const s = { ...rich(1000), shop: { spent: 80, owned: ['hat-cap', 'glasses-round'], equipped: { hat: 'hat-cap', glasses: 'glasses-round' } } }
    expect(currentLook(s)).toEqual({ hat: 'hat-phones', glasses: 'glasses-round' })
    expect(shellBalance(s)).toBe(20)
    expect(buyItem(s, 'hat-phones')).toEqual({ ok: false, reason: 'owned' })
    expect(currentLook(toggleEquip(s, 'hat-phones'))).toEqual({ glasses: 'glasses-round' })
  })
})

describe('선물 조개', () => {
  it('선물 조개는 남은 조개에 더해지고, 물건을 사도 사라지지 않음', () => {
    let s = addBonusShells(rich(300), 50)
    expect(shellBalance(s)).toBe(80)
    const r = buyItem(s, 'hat-ribbon')
    expect(r.ok).toBe(true)
    if (r.ok) s = r.save
    expect(s.shop?.bonus).toBe(50)
    expect(shellBalance(s)).toBe(40)
  })
})
