// 단어장 연결선 (React context): 화면 어디서든 "이 단어 뜻 보여 줘", "담았어?"를 물어볼 수 있게 한다.
import { createContext, useContext } from 'react'

export type WordBank = {
  /** 단어 뜻 창 열기 (문장에 나온 모양 그대로) */
  open: (surface: string) => void
  /** 단어장에 담겨 있는지 (기본형) */
  has: (head: string) => boolean
  /** 담기 ↔ 빼기 */
  toggle: (head: string) => void
}

export const WordBankContext = createContext<WordBank | null>(null)

export function useWordBank(): WordBank | null {
  return useContext(WordBankContext)
}
