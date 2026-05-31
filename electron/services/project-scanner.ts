import { readFileSync, readdirSync, statSync, existsSync } from 'fs'
import { join } from 'path'
import { homedir } from 'os'

export interface ProjectInfo {
  name: string
  path: string
  sessionCount: number
}

export interface SessionInfo {
  uuid: string
  title: string
  projectName: string
  fullPath: string
  modifiedTime: number
  createdTime: number
}

/** 获取所有项目列表 */
export function getProjects(): ProjectInfo[] {
  const projectsDir = join(homedir(), '.claude', 'projects')
  if (!existsSync(projectsDir)) return []

  const entries = readdirSync(projectsDir, { withFileTypes: true })
  const projects: ProjectInfo[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (entry.name === 'memory' || entry.name.startsWith('.')) continue

    const projectPath = join(projectsDir, entry.name)
    const files = readdirSync(projectPath).filter(f => f.endsWith('.jsonl'))
    projects.push({
      name: entry.name,
      path: projectPath,
      sessionCount: files.length
    })
  }

  projects.sort((a, b) => b.sessionCount - a.sessionCount)
  return projects
}

/** 获取指定项目的会话列表 */
export function getSessions(projectPath: string): SessionInfo[] {
  if (!existsSync(projectPath)) return []

  const files = readdirSync(projectPath).filter(f => f.endsWith('.jsonl'))
  const sessions: SessionInfo[] = []

  for (const file of files) {
    const fullPath = join(projectPath, file)
    const uuid = file.replace('.jsonl', '')
    const stat = statSync(fullPath)
    const title = resolveConversationTitle(fullPath)

    sessions.push({
      uuid,
      title,
      projectName: projectPath.split('\\').pop() || '',
      fullPath,
      modifiedTime: stat.mtimeMs,
      createdTime: stat.birthtimeMs
    })
  }

  sessions.sort((a, b) => b.modifiedTime - a.modifiedTime)
  return sessions
}

/** 解析会话标题
 *  优先级（从下往上扫描）：
 *  1. customTitle
 *  2. aiTitle
 *  3. lastPrompt
 *  4. 最后一条 user 消息的 content（前提是同级的 role 字段值为 "user"）
 */
export function resolveConversationTitle(jsonlPath: string): string {
  try {
    const content = readFileSync(jsonlPath, 'utf-8')
    const lines = content.split('\n').filter(l => l.trim())

    let customTitle = ''
    let aiTitle = ''
    let lastPrompt = ''
    let lastUserContent = ''

    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const obj = JSON.parse(lines[i])

        if (!customTitle && obj.customTitle && typeof obj.customTitle === 'string' && obj.customTitle.trim()) {
          customTitle = obj.customTitle.trim()
        }
        if (!aiTitle && obj.aiTitle && typeof obj.aiTitle === 'string' && obj.aiTitle.trim()) {
          aiTitle = obj.aiTitle.trim()
        }
        if (!lastPrompt && obj.lastPrompt && typeof obj.lastPrompt === 'string' && obj.lastPrompt.trim()) {
          lastPrompt = obj.lastPrompt.trim()
        }
        // 最后一条 user 消息的 content
        if (!lastUserContent && obj.message?.role === 'user' && obj.message?.content) {
          const uc = typeof obj.message.content === 'string'
            ? obj.message.content
            : Array.isArray(obj.message.content)
              ? obj.message.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join(' ')
              : ''
          if (uc.trim()) lastUserContent = uc.trim()
        }

        if (customTitle && aiTitle && lastPrompt && lastUserContent) break
      } catch { /* skip */ }
    }

    const title = customTitle || aiTitle || lastPrompt || lastUserContent.slice(0, 40)
    return title || '(无标题)'
  } catch {
    return '(无标题)'
  }
}
