const COLORS = ['#FFB547', '#FF8FAB', '#6FB4FF', '#2F9E5B', '#FFE066', '#B197FC']

/** 축하 종이 꽃가루 (움직임 줄이기 설정이면 안 보임) */
export default function Confetti({ pieces = 40 }: { pieces?: number }) {
  const items = Array.from({ length: pieces }, (_, i) => ({
    left: scatter(i, 1) * 100,
    delay: scatter(i, 2) * 0.6,
    duration: 1.6 + scatter(i, 3) * 1.2,
    color: COLORS[i % COLORS.length],
    rotate: scatter(i, 4) * 360,
  }))
  return (
    <div className="confetti" aria-hidden="true">
      {items.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  )
}

/** 매번 같은 결과가 나오는 '가짜 무작위' 수 (0~1) */
function scatter(i: number, k: number): number {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
