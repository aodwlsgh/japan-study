// 앱 전체에서 쓰는 아이콘 한 벌 (그림 문자 이모지 대신 직접 그린 선 그림).
// 모두 24×24 칸에 그렸고, 글자 크기(1em)에 맞춰 커지고 작아진다.
// 채운 아이콘(flame, heart, ice, bolt, star, shell)은 고유 색이 있고, 나머지는 글자 색을 따른다.

export type IconName =
  | 'flame'
  | 'heart'
  | 'ice'
  | 'bolt'
  | 'star'
  | 'shell'
  | 'speaker'
  | 'slow'
  | 'mic'
  | 'stop'
  | 'check'
  | 'x'
  | 'close'
  | 'book'
  | 'lock'
  | 'gift'
  | 'trophy'
  | 'chevron'
  | 'refresh'
  | 'target'
  | 'bookmark'
  | 'pencil'
  | 'eye'
  | 'flag'
  | 'chat'
  | 'chart'
  | 'calendar'
  | 'compass'
  | 'download'
  | 'upload'

const FILLED: Partial<Record<IconName, { color: string; d: string }>> = {
  flame: {
    color: '#ff6a13',
    d: 'M12 2.5c.6 3.2 4.8 5.6 4.8 10.4A4.8 4.8 0 0 1 12 21.7a4.8 4.8 0 0 1-4.8-4.8c0-2.2 1.2-3.6 2.4-4.6-.2 1.6.4 2.9 1.6 3.4-.4-3.9.2-7.6.8-13.2z',
  },
  heart: {
    color: '#f0384d',
    d: 'M12 20.5s-8-4.7-8-10.6A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8 2.6c0 5.9-8 10.6-8 10.6z',
  },
  ice: {
    color: '#3b9cf2',
    // 보호권: 방패 + 가운데 체크 (뚫린 모양)
    d: 'M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6zm-1.2 13.1 5.6-5.6-1.5-1.5-4.1 4.1-2-2-1.5 1.5z',
  },
  bolt: { color: '#ffb400', d: 'M13.5 2 5 13.5h6L10 22l9-12h-6.2z' },
  star: { color: '#ffb400', d: 'M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z' },
  shell: {
    color: '#f07f9c',
    // 가리비: 아래가 좁은 부채 + 위쪽 물결 (줄무늬는 아래에서 따로 그린다)
    d: 'M12 21 4.2 11.6C3.3 10.5 3.6 8.8 4.8 8c.3-1.6 1.8-2.6 3.3-2.3.8-1.3 2.4-1.9 3.9-1.4 1.5-.5 3.1.1 3.9 1.4 1.5-.3 3 .7 3.3 2.3 1.2.8 1.5 2.5.6 3.6z',
  },
}

const STROKE: Partial<Record<IconName, string>> = {
  speaker: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  slow: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.5M9.5 3h5"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
  check: '<path d="M5 12.5 10 17.5 19 7"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 4 5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V20"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3 9h18M12 9v11M12 9c-1.5-4-6-4-5-1.5.6 1.4 5 1.5 5 1.5zm0 0c1.5-4 6-4 5-1.5-.6 1.4-5 1.5-5 1.5z"/>',
  trophy: '<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0zM7.5 6H4.5a3 3 0 0 0 3 4M16.5 6h3a3 3 0 0 1-3 4M12 13.5V17M8.5 20.5h7l-.8-3.5h-5.4z"/>',
  chevron: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  refresh: '<path d="M19.5 12A7.5 7.5 0 1 1 17 6.4M19.5 4v4h-4"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  bookmark: '<path d="M6.5 3.5h11v17L12 16.5l-5.5 4z"/>',
  pencil: '<path d="M15 4.5 19.5 9 9 19.5H4.5V15zM13 6.5l4.5 4.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  flag: '<path d="M5.5 21V4M5.5 4.5h12l-2.5 4 2.5 4h-12"/>',
  chat: '<path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z"/>',
  chart: '<path d="M5 20v-7M12 20V5M19 20v-10"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14"/>',
}

type Props = {
  name: IconName
  /** 글자 크기 기준 배율 (기본 1 = 글자와 같은 크기) */
  size?: number
  /** 채운 아이콘을 회색으로 (예: 연속일 0일) */
  dim?: boolean
  className?: string
}

export default function Icon({ name, size = 1, dim, className = '' }: Props) {
  const filled = FILLED[name]
  const style = { width: `${size}em`, height: `${size}em` }
  if (filled) {
    return (
      <svg className={`icon ${className}`} style={style} viewBox="0 0 24 24" aria-hidden="true">
        <path d={filled.d} fill={dim ? '#c3cad5' : filled.color} fillRule="evenodd" />
        {name === 'shell' && <path d="M12 20V7M12 20 7.5 9M12 20l4.5-11M12 20 5.2 11.5M12 20l6.8-8.5" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity="0.75" fill="none" />}
      </svg>
    )
  }
  return (
    <svg
      className={`icon ${className}`}
      style={style}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: STROKE[name] ?? '' }}
    />
  )
}
