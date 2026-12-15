// 달콩이가 지금 입고 있는 모습을 화면 어디서든 알 수 있게 하는 연결선 (React context)
import { createContext, useContext } from 'react'
import type { Look } from '../game/shop'

export const DalkongLookContext = createContext<Look>({})

export function useDalkongLook(): Look {
  return useContext(DalkongLookContext)
}
