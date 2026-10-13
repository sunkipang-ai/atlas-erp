const won = new Intl.NumberFormat('ko-KR')

export const fmtNumber = (v: number) => won.format(v)

/** 1,495,527,000 → 14억 9,553만 */
export function fmtKoreanUnit(v: number) {
  const sign = v < 0 ? '-' : ''
  const abs = Math.abs(v)
  const eok = Math.floor(abs / 100_000_000)
  const man = Math.round((abs % 100_000_000) / 10_000)
  if (eok === 0) return `${sign}${won.format(man)}만`
  return `${sign}${won.format(eok)}억${man ? ` ${won.format(man)}만` : ''}`
}

export function fmtDateTime(iso: string) {
  return iso.replace('T', ' ').slice(0, 19)
}

export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
