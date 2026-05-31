/** 解码 Claude Code 项目名 → 真实路径
 *  规则：第一个 -- 替换为 :\，之后所有 - 替换为 \
 *  例: D--User-Desktop-work2 → D:\User\Desktop\work2
 */
export function decodeProjectName(name: string): string {
  if (!name || name === 'Unknown') return ''
  const idx = name.indexOf('--')
  if (idx < 1) return name
  const drive = name.slice(0, idx)
  const rest = name.slice(idx + 2).replace(/-/g, '\\')
  return drive + ':\\' + rest
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K'
  return n.toLocaleString()
}

export function formatPercent(n: number): string {
  return (n * 100).toFixed(1) + '%'
}

export function formatDate(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
