const cache = new Map<string, { data: any; time: number }>()
const TTL = 60000 // 1 分钟内直接用缓存

export function getCached<T>(key: string): T | null {
  const entry = cache.get(key)
  if (entry && Date.now() - entry.time < TTL) return entry.data as T
  return null
}

export function setCache(key: string, data: any): void {
  cache.set(key, { data, time: Date.now() })
}

export function clearCache(): void {
  cache.clear()
}
