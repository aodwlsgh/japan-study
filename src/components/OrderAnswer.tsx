import Ja from './Ja'

type Props = {
  /** 섞인 단어들 */
  bank: string[]
  /** 고른 순서 (bank의 번호들) */
  picked: number[]
  ending: string
  locked: boolean
  onChange: (picked: number[]) => void
}

/** 단어 순서 맞추기: 아래 조각을 누르면 위 줄로 올라가고, 위 조각을 누르면 다시 내려온다 (일본어는 띄어 쓰지 않으니 조각이 붙어 보이게) */
export default function OrderAnswer({ bank, picked, ending, locked, onChange }: Props) {
  return (
    <div className="order">
      <div className="order-line" aria-label="내가 만든 문장">
        {picked.length === 0 && <span className="order-placeholder">아래 조각을 순서대로 눌러 주세요</span>}
        {picked.map((bankIndex, pos) => (
          <button
            key={bankIndex}
            className="chip chip-picked"
            disabled={locked}
            onClick={() => onChange(picked.filter((_, p) => p !== pos))}
          >
            <Ja text={bank[bankIndex]} />
          </button>
        ))}
        {picked.length === bank.length && <span className="order-ending">{ending}</span>}
      </div>
      <div className="order-bank">
        {bank.map((word, i) => {
          const used = picked.includes(i)
          return (
            <button
              key={i}
              className={`chip ${used ? 'chip-used' : ''}`}
              disabled={locked || used}
              aria-hidden={used}
              onClick={() => onChange([...picked, i])}
            >
              <Ja text={word} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
