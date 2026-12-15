/** 레슨 별 개수: 처음 시도에서 맞힌 비율 90% 이상 ★3, 70% 이상 ★2, 그 밖 ★1 (기록 없으면 0) */
export function starsFor(record: { bestCorrect: number; total: number } | undefined): number {
  if (!record || record.total <= 0) return 0
  const r = record.bestCorrect / record.total
  return r >= 0.9 ? 3 : r >= 0.7 ? 2 : 1
}
