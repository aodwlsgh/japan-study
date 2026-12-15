export type Tab = 'home' | 'learn' | 'wrong' | 'review' | 'my'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: '홈', icon: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
  { id: 'learn', label: '학습', icon: '<path d="M12 6.5C10 5 7 4.5 4 5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V20"/>' },
  { id: 'wrong', label: '노트', icon: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>' },
  { id: 'review', label: '리뷰', icon: '<path d="M5 20v-7M12 20V5M19 20v-10"/>' },
  { id: 'my', label: '마이', icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>' },
]

/** 화면 맨 아래 메뉴 */
type Props = { tab: Tab; onChange: (tab: Tab) => void; badges?: Partial<Record<Tab, number>> }

export default function TabBar({ tab, onChange, badges = {} }: Props) {
  return (
    <nav className="tabbar" aria-label="메뉴">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={t.id === tab ? 'tab is-active' : 'tab'}
          aria-current={t.id === tab ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: t.icon }}
          />
          <span>{t.label}</span>
          {(badges[t.id] ?? 0) > 0 && (
            <span className="tab-badge" aria-label={`할 일 ${badges[t.id]}개`}>
              {badges[t.id]}
            </span>
          )}
        </button>
      ))}
    </nav>
  )
}
