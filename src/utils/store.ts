// 简单的内存缓存，页面切换不丢数据，手动刷新才更新

const store = new Map<string, any>()

export function getStore<T>(key: string): T | undefined {
  return store.get(key) as T | undefined
}

export function setStore(key: string, data: any): void {
  store.set(key, data)
}

export function clearStore(key?: string): void {
  if (key) store.delete(key)
  else store.clear()
}
