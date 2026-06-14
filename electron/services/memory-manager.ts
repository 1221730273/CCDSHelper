import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'fs'
import { join, basename } from 'path'
import { homedir } from 'os'

export type MemoryType = 'user' | 'feedback' | 'project' | 'reference'

export interface MemoryEntry {
  name: string
  description: string
  type: MemoryType
  content: string
  filePath: string
}

const NAME_REGEX = /^[a-z0-9-]+$/

/** 获取记忆目录 */
function getMemoryDir(isGlobal: boolean, projectPath?: string): string {
  if (isGlobal) {
    return join(homedir(), '.claude', 'memory')
  }
  if (!projectPath) throw new Error('项目路径未指定')
  // projectPath 是完整的 .claude/projects/X--Y--Z 路径，取其 basename 即编码后的项目名
  const projectName = basename(projectPath)
  return join(homedir(), '.claude', 'projects', projectName, 'memory')
}

/** 读取 MEMORY.md 索引，返回 {name, description} 列表 */
function readMemoryIndex(memoryDir: string): { name: string; description: string }[] {
  const indexPath = join(memoryDir, 'MEMORY.md')
  if (!existsSync(indexPath)) return []
  try {
    const content = readFileSync(indexPath, 'utf-8')
    const entries: { name: string; description: string }[] = []
    // 格式: - [name](name.md) — 描述
    const regex = /\[([^\]]+)\]\(([^)]+\.md)\)\s*—\s*(.+)/g
    let match
    while ((match = regex.exec(content)) !== null) {
      entries.push({ name: match[1], description: match[3].trim() })
    }
    return entries
  } catch { return [] }
}

/** 写入 MEMORY.md 索引（覆盖写） */
function writeMemoryIndex(memoryDir: string, entries: { name: string; description: string }[]): void {
  if (!existsSync(memoryDir)) mkdirSync(memoryDir, { recursive: true })
  const lines = entries.map(e => `- [${e.name}](${e.name}.md) — ${e.description}`)
  writeFileSync(join(memoryDir, 'MEMORY.md'), lines.join('\n') + '\n', 'utf-8')
}

/** 列出指定目录下的所有记忆 */
export function listMemories(isGlobal: boolean, projectPath?: string): MemoryEntry[] {
  const memoryDir = getMemoryDir(isGlobal, projectPath)
  if (!existsSync(memoryDir)) return []
  const index = readMemoryIndex(memoryDir)
  const entries: MemoryEntry[] = []
  for (const item of index) {
    const filePath = join(memoryDir, `${item.name}.md`)
    if (!existsSync(filePath)) continue
    try {
      const raw = readFileSync(filePath, 'utf-8')
      const fm = parseFrontmatter(raw)
      entries.push({
        name: item.name,
        description: fm.description || item.description,
        type: fm.type || 'reference',
        content: fm.body || raw,
        filePath
      })
    } catch {
      entries.push({ name: item.name, description: item.description, type: 'reference', content: '', filePath })
    }
  }
  return entries
}

/** 创建记忆（查重 + name 校验 + 写文件 + 更新索引） */
export function createMemory(
  isGlobal: boolean, name: string, description: string,
  type: MemoryType, body: string, projectPath?: string
): void {
  // name 校验：仅允许小写字母、数字、短横线
  if (!name || !NAME_REGEX.test(name)) {
    throw new Error('记忆名称只能包含小写字母、数字、短横线（kebab-case）')
  }
  if (!description || description.length < 2) {
    throw new Error('描述不能为空（建议 20-200 字符）')
  }

  const memoryDir = getMemoryDir(isGlobal, projectPath)
  if (!existsSync(memoryDir)) mkdirSync(memoryDir, { recursive: true })

  // 查重
  const existing = readMemoryIndex(memoryDir)
  if (existing.some(e => e.name === name)) {
    throw new Error(`记忆 "${name}" 已存在`)
  }

  writeMemoryFile(memoryDir, name, description, type, body)
  existing.push({ name, description })
  writeMemoryIndex(memoryDir, existing)
}

/** 更新记忆（写文件 + 同步索引描述），支持改名 */
export function updateMemory(
  isGlobal: boolean, oldName: string, name: string, description: string,
  type: MemoryType, body: string, projectPath?: string
): void {
  if (!description || description.length < 2) {
    throw new Error('描述不能为空')
  }
  if (!name || !NAME_REGEX.test(name)) {
    throw new Error('记忆名称只能包含小写字母、数字、短横线（kebab-case）')
  }
  const memoryDir = getMemoryDir(isGlobal, projectPath)

  // 改名：删除旧文件
  if (oldName !== name) {
    const oldPath = join(memoryDir, `${oldName}.md`)
    if (existsSync(oldPath)) unlinkSync(oldPath)
  }

  writeMemoryFile(memoryDir, name, description, type, body)

  const existing = readMemoryIndex(memoryDir)
  // 改名或原名称都在索引中更新/新增
  const oldIdx = existing.findIndex(e => e.name === oldName)
  const newIdx = existing.findIndex(e => e.name === name)
  if (oldIdx >= 0 && oldName !== name) {
    existing.splice(oldIdx, 1)
  }
  if (newIdx >= 0 && oldName === name) {
    existing[newIdx].description = description
  } else if (newIdx < 0) {
    existing.push({ name, description })
  }
  writeMemoryIndex(memoryDir, existing)
}

/** 删除记忆（删文件 + 删索引行） */
export function deleteMemory(isGlobal: boolean, name: string, projectPath?: string): void {
  const memoryDir = getMemoryDir(isGlobal, projectPath)
  const filePath = join(memoryDir, `${name}.md`)
  if (existsSync(filePath)) unlinkSync(filePath)
  const existing = readMemoryIndex(memoryDir)
  writeMemoryIndex(memoryDir, existing.filter(e => e.name !== name))
}

/** 写入单条记忆文件（标准 frontmatter 格式） */
function writeMemoryFile(
  memoryDir: string, name: string, description: string,
  type: MemoryType, body: string
): void {
  const fm = `---
name: ${name}
description: ${description}
metadata:
  type: ${type}
---

${body}`
  writeFileSync(join(memoryDir, `${name}.md`), fm, 'utf-8')
}

/** 解析记忆文件的 frontmatter */
function parseFrontmatter(content: string): { description?: string; type?: MemoryType; body: string } {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!match) return { body: content }

  const fmText = match[1]
  const body = match[2].trim()

  let description: string | undefined
  let type: MemoryType | undefined

  // 匹配 description: xxx
  const descMatch = fmText.match(/^description:\s*(.+)$/m)
  if (descMatch) description = descMatch[1].trim()

  // 匹配 metadata 块下的 type: xxx 或顶层的 type: xxx
  // metadata 块格式: metadata:\n  type: value
  const metaTypeMatch = fmText.match(/metadata:\s*\n\s*type:\s*(.+)$/m)
  const flatTypeMatch = fmText.match(/^type:\s*(.+)$/m)
  const typeStr = metaTypeMatch?.[1]?.trim() || flatTypeMatch?.[1]?.trim() || ''

  if (['user', 'feedback', 'project', 'reference'].includes(typeStr)) {
    type = typeStr as MemoryType
  }

  return { description, type, body }
}
