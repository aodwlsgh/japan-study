import { useState } from 'react'
import Icon from '../components/Icon'
import Dalkong from '../components/Dalkong'
import { currentLook, SHOP_ITEMS, shellBalance, shopState, SLOT_LABEL, XP_PER_SHELL, type ItemSlot, type ShopItem } from '../game/shop'
import type { SaveData } from '../storage/save'

type Props = {
  save: SaveData
  onBuy: (id: string) => void
  onToggle: (id: string) => void
  onClose: () => void
}

const SLOTS: ItemSlot[] = ['hat', 'glasses', 'neck', 'bg']

/** 조개 상점: 달콩이 꾸미기 */
export default function ShopScreen({ save, onBuy, onToggle, onClose }: Props) {
  const [slot, setSlot] = useState<ItemSlot>('hat')
  const [picked, setPicked] = useState<string | null>(null)
  const balance = shellBalance(save)
  const shop = shopState(save)
  const worn = currentLook(save)
  const item = picked ? SHOP_ITEMS.find((i) => i.id === picked) ?? null : null
  // 고른 물건을 미리 입혀 본 모습
  const preview = item ? { ...worn, [item.slot]: item.id } : worn

  return (
    <main className="screen shop-screen">
      <header className="shop-head">
        <button className="icon-button" onClick={onClose} aria-label="상점 닫기"><Icon name="close" /></button>
        <h1>조개 상점</h1>
        <span className="shell-chip" aria-label={`가진 조개 ${balance}개`}>
          <Icon name="shell" /> {balance}
        </span>
      </header>

      <section className="shop-stage">
        <Dalkong size={170} mood="happy" pose="shop" withBg look={preview} />
        <p className="small-note">문제를 맞혀 {XP_PER_SHELL} XP를 모을 때마다 조개 1개! 진짜 돈은 쓰지 않아요.</p>
      </section>

      {item && <ItemAction item={item} save={save} balance={balance} onBuy={onBuy} onToggle={onToggle} />}

      <div className="segment segment-4" role="tablist" aria-label="물건 종류">
        {SLOTS.map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={slot === s}
            className={slot === s ? 'is-on' : ''}
            onClick={() => {
              setSlot(s)
              setPicked(null)
            }}
          >
            {SLOT_LABEL[s]}
          </button>
        ))}
      </div>

      <ul className="shop-grid">
        {SHOP_ITEMS.filter((i) => i.slot === slot).map((i) => {
          const owned = shop.owned.includes(i.id)
          const on = worn[i.slot] === i.id
          return (
            <li key={i.id}>
              <button className={`shop-item ${picked === i.id ? 'is-picked' : ''} ${on ? 'is-on' : ''}`} onClick={() => setPicked(i.id)}>
                <Dalkong size={84} withBg={i.slot === 'bg'} look={{ [i.slot]: i.id }} className={i.slot === 'bg' ? '' : i.slot === 'hat' ? 'shop-thumb-zoom is-hat' : i.slot === 'neck' ? 'shop-thumb-zoom is-neck' : 'shop-thumb-zoom'} />
                <span className="shop-item-name">
                  {i.name}
                </span>
                <span className={`shop-item-price ${owned ? 'is-owned' : balance >= i.price ? '' : 'is-poor'}`}>
                  {on ? <><Icon name="check" /> 입는 중</> : owned ? '가지고 있어요' : <><Icon name="shell" /> {i.price}</>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

function ItemAction({ item, save, balance, onBuy, onToggle }: { item: ShopItem; save: SaveData; balance: number; onBuy: (id: string) => void; onToggle: (id: string) => void }) {
  const shop = shopState(save)
  const owned = shop.owned.includes(item.id)
  const on = currentLook(save)[item.slot] === item.id
  return (
    <div className="shop-action" role="status">
      <p>
        <b>
          {item.name}
        </b>{' '}
        {owned ? '' : <>, <Icon name="shell" /> {item.price}</>}
      </p>
      {owned ? (
        <button className={`big-button ${on ? 'soft' : ''}`} onClick={() => onToggle(item.id)}>
          {on ? '벗기' : '입기'}
        </button>
      ) : balance >= item.price ? (
        <button
          className="big-button"
          onClick={() => {
            if (window.confirm(`조개 ${item.price}개로 '${item.name}'을(를) 살까요?`)) onBuy(item.id)
          }}
        >
          <Icon name="shell" /> {item.price}개로 사기
        </button>
      ) : (
        <button className="big-button" disabled>
          조개 {item.price - balance}개 더 모으면 살 수 있어요
        </button>
      )}
    </div>
  )
}
