import { readFileSync, readdirSync, statSync, existsSync } from 'fs'
import { join } from 'path'
import { homedir } from 'os'

interface TokenDay {
  date: string
  inputTokens: number
  outputTokens: number
  cacheRead: number
  cacheHitRate: number
  requestCount: number
}

export interface TokenOverview {
  totalInput: number
  totalOutput: number
  totalCacheRead: number
  totalCacheHitRate: number  // 已 x100，范围 0-100
  totalSessions: number
}

export interface TokenTrend {
  days: TokenDay[]
  totalInput: number
  totalOutput: number
  totalCacheRead: number
  avgCacheHitRate: number  // 已 x100
}

/** 从 message.usage 提取单条 token 数据 */
function extractUsage(obj: any): { input: number; output: number; cacheRead: number } | null {
  const u = obj.message?.usage
  if (!u || !(u.input_tokens > 0)) return null
  return {
    input: u.input_tokens || 0,
    output: u.output_tokens || 0,
    cacheRead: u.cache_read_input_tokens || 0
  }
}

/** 缓存命中率: cacheRead / (cacheRead + inputTokens) x100，clamp [0,100] */
function safeHitRate(cacheRead: number, input: number): number {
  const denom = cacheRead + input
  if (denom === 0) return 0
  const rate = Math.round((cacheRead / denom) * 10000) / 100
  return Math.min(rate, 100)
}

/** 扫描所有 jsonl 获取 token 总览 */
export function getTokenOverview(): TokenOverview {
  const projectsDir = join(homedir(), '.claude', 'projects')
  if (!existsSync(projectsDir)) {
    return { totalInput: 0, totalOutput: 0, totalCacheRead: 0, totalCacheHitRate: 0, totalSessions: 0 }
  }

  let totalInput = 0, totalOutput = 0, totalCacheRead = 0, sessionCount = 0

  const projectDirs = readdirSync(projectsDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'memory')

  for (const dir of projectDirs) {
    const projectPath = join(projectsDir, dir.name)
    const jsonlFiles = readdirSync(projectPath).filter(f => f.endsWith('.jsonl'))
    for (const file of jsonlFiles) {
      sessionCount++
      try {
        const text = readFileSync(join(projectPath, file), 'utf-8')
        for (const line of text.split('\n')) {
          if (!line.trim()) continue
          try {
            const u = extractUsage(JSON.parse(line))
            if (u) { totalInput += u.input; totalOutput += u.output; totalCacheRead += u.cacheRead }
          } catch { /* skip */ }
        }
      } catch { /* skip */ }
    }
  }

  return {
    totalInput, totalOutput, totalCacheRead,
    totalCacheHitRate: safeHitRate(totalCacheRead, totalInput),
    totalSessions: sessionCount
  }
}

/** 获取最近 N 天的 token 趋势 */
export function getTokenTrends(days: number): TokenTrend {
  const projectsDir = join(homedir(), '.claude', 'projects')
  const now = Date.now()
  const cutoff = now - days * 24 * 60 * 60 * 1000

  const dayMap = new Map<string, TokenDay>()
  for (let i = 0; i < days; i++) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000)
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    dayMap.set(ds, { date: ds, inputTokens: 0, outputTokens: 0, cacheRead: 0, cacheHitRate: 0, requestCount: 0 })
  }

  if (!existsSync(projectsDir)) {
    return { days: Array.from(dayMap.values()).reverse(), totalInput: 0, totalOutput: 0, totalCacheRead: 0, avgCacheHitRate: 0 }
  }

  let totalInput = 0, totalOutput = 0, totalCacheRead = 0

  const projectDirs = readdirSync(projectsDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'memory')

  for (const dir of projectDirs) {
    const projectPath = join(projectsDir, dir.name)
    for (const file of readdirSync(projectPath).filter(f => f.endsWith('.jsonl'))) {
      const filePath = join(projectPath, file)
      try {
        for (const line of readFileSync(filePath, 'utf-8').split('\n')) {
          if (!line.trim()) continue
          try {
            const obj = JSON.parse(line)
            const u = extractUsage(obj)
            if (!u) continue
            // 使用 jsonl 条目中的实际时间戳，而非文件修改时间
            const ts = obj.timestamp ? new Date(obj.timestamp).getTime() : statSync(filePath).mtimeMs
            if (ts < cutoff) continue
            const dateStr = new Date(ts).toISOString().slice(0, 10)
            const day = dayMap.get(dateStr)
            if (!day) continue
            day.inputTokens += u.input; day.outputTokens += u.output; day.cacheRead += u.cacheRead; day.requestCount++
            totalInput += u.input; totalOutput += u.output; totalCacheRead += u.cacheRead
          } catch { /* skip */ }
        }
      } catch { /* skip */ }
    }
  }

  for (const [, day] of dayMap) {
    day.cacheHitRate = safeHitRate(day.cacheRead, day.inputTokens)
  }

  return {
    days: Array.from(dayMap.values()).reverse(),
    totalInput, totalOutput, totalCacheRead,
    avgCacheHitRate: safeHitRate(totalCacheRead, totalInput)
  }
}

/** 获取项目维度的 token 统计 */
export function getProjectTokenStats(projectPath: string): TokenOverview {
  if (!existsSync(projectPath)) {
    return { totalInput: 0, totalOutput: 0, totalCacheRead: 0, totalCacheHitRate: 0, totalSessions: 0 }
  }

  let totalInput = 0, totalOutput = 0, totalCacheRead = 0, sessionCount = 0
  for (const file of readdirSync(projectPath).filter(f => f.endsWith('.jsonl'))) {
    sessionCount++
    try {
      for (const line of readFileSync(join(projectPath, file), 'utf-8').split('\n')) {
        if (!line.trim()) continue
        try {
          const u = extractUsage(JSON.parse(line))
          if (u) { totalInput += u.input; totalOutput += u.output; totalCacheRead += u.cacheRead }
        } catch { /* skip */ }
      }
    } catch { /* skip */ }
  }

  return {
    totalInput, totalOutput, totalCacheRead,
    totalCacheHitRate: safeHitRate(totalCacheRead, totalInput),
    totalSessions: sessionCount
  }
}
