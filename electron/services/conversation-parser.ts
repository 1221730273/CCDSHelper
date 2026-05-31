import { readFileSync } from 'fs'

export interface ChatMessage {
  role: 'assistant' | 'user'
  content: string
  timestamp?: string
}

export interface SessionDetail {
  uuid: string
  title: string
  messages: ChatMessage[]
  stats?: {
    inputTokens: number
    outputTokens: number
    cacheRead: number
    cacheHitRate: number
  }
}

/** 从消息对象中提取文本内容（过滤掉 thinking 类型） */
function extractTextContent(message: any): string {
  if (!message || !message.content) return ''
  if (typeof message.content === 'string') return message.content
  if (Array.isArray(message.content)) {
    return message.content
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('\n')
  }
  return ''
}

/** 解析 jsonl 文件获取完整对话 */
export function parseConversation(jsonlPath: string): SessionDetail {
  const messages: ChatMessage[] = []
  let totalInput = 0
  let totalOutput = 0
  let totalCacheRead = 0

  try {
    const content = readFileSync(jsonlPath, 'utf-8')
    const lines = content.split('\n').filter(l => l.trim())

    for (const line of lines) {
      try {
        const obj = JSON.parse(line)

        // 提取消息（文本内容）
        if (obj.message && obj.message.role) {
          const role = obj.message.role as 'assistant' | 'user'
          const textContent = extractTextContent(obj.message)
          if (textContent.trim()) {
            messages.push({ role, content: textContent, timestamp: obj.timestamp })
          }
        }

        // 提取 usage 统计（实际在 message.usage 中）
        const u = obj.message?.usage
        if (u) {
          totalInput += u.input_tokens || 0
          totalOutput += u.output_tokens || 0
          totalCacheRead += u.cache_read_input_tokens || 0
        }
      } catch { /* skip */ }
    }
  } catch { /* skip */ }

  const denom = totalCacheRead + totalInput
  const cacheHitRate = denom > 0 ? Math.round((totalCacheRead / denom) * 10000) / 100 : 0

  return {
    uuid: jsonlPath.split('\\').pop()?.replace('.jsonl', '') || '',
    title: '',
    messages,
    stats: {
      inputTokens: totalInput,
      outputTokens: totalOutput,
      cacheRead: totalCacheRead,
      cacheHitRate
    }
  }
}
