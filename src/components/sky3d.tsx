import type { CSSProperties } from 'react'
import { skyArt, type SkyName } from './sky3d-art'

/** 3D 그림 한 장. scale 로 크기를 바꿀 수 있다 */
export function SkyImg({ name, className = '', scale = 1, style }: { name: SkyName; className?: string; scale?: number; style?: CSSProperties }) {
  const a = skyArt(name, scale)
  return (
    <img
      className={`sky-img ${className}`}
      src={a.src}
      width={a.w}
      height={a.h}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      style={style}
    />
  )
}
