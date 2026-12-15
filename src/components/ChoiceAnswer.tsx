import Ja from './Ja'

type Props = {
  choices: string[]
  selected: number | null
  /** 확인을 누른 뒤에는 정답/오답 색을 보여 준다 */
  reveal: { answer: number } | null
  onSelect: (index: number) => void
  /** 보여 줄 순서 (원래 번호들). 없으면 파일 순서 그대로 */
  order?: number[]
}

/** 보기 버튼 목록 (4지선다, 뜻 고르기, 빈칸 채우기에서 공용) */
export default function ChoiceAnswer({ choices, selected, reveal, onSelect, order }: Props) {
  const shown = order && order.length === choices.length ? order : choices.map((_, i) => i)
  return (
    <div className="choices">
      {shown.map((i) => {
        const choice = choices[i]
        let state = ''
        if (reveal) {
          if (i === reveal.answer) state = 'is-correct'
          else if (i === selected) state = 'is-wrong'
        } else if (i === selected) state = 'is-selected'
        return (
          <button
            key={i}
            data-index={i}
            className={`choice ${state}`}
            disabled={reveal !== null}
            aria-pressed={i === selected}
            onClick={() => onSelect(i)}
          >
            <Ja text={choice} />
          </button>
        )
      })}
    </div>
  )
}
