import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'fs'
import { join, basename } from 'path'
import { homedir } from 'os'

export interface SkillFrontmatter {
  name?: string
  description?: string
  when_to_use?: string
  'argument-hint'?: string
  arguments?: string[] | string
  'disable-model-invocation'?: boolean
  'user-invocable'?: boolean
  'allowed-tools'?: string[] | string
  'disallowed-tools'?: string[] | string
  model?: string
  effort?: string
  context?: string
  agent?: string
  paths?: string[] | string
  shell?: string
}

export interface SkillInfo {
  dirName: string       // 目录名 = 命令名称
  path: string          // 完整路径
  frontmatter: SkillFrontmatter
  body: string          // frontmatter 后面的 markdown 正文
  hasSkillMd: boolean
  isGlobal: boolean
  files: string[]       // 目录下所有文件
}

function getSkillsDir(isGlobal: boolean, projectPath?: string): string {
  if (isGlobal) return join(homedir(), '.claude', 'skills')
  if (!projectPath) throw new Error('项目路径未指定')
  const projectName = basename(projectPath)
  const realDir = decodeProjectName(projectName)
  return join(realDir, '.claude', 'skills')
}

/** 解码项目名 → 真实路径：D--User-work → D:\User\work */
function decodeProjectName(name: string): string {
  const idx = name.indexOf('--')
  if (idx < 1) return name
  const drive = name.slice(0, idx)
  const rest = name.slice(idx + 2).replace(/-/g, '\\')
  return drive + ':\\' + rest
}

/** 解析 YAML frontmatter (简化版，仅处理一级键值) */
function parseFrontmatter(content: string): { fm: SkillFrontmatter; body: string } {
  const fm: SkillFrontmatter = {}
  let body = content
  const m = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/)
  if (m) {
    body = m[2] || ''
    const fmText = m[1]
    // 简单行级解析
    for (const line of fmText.split('\n')) {
      const kv = line.match(/^([a-z][\w-]*)\s*:\s*(.+)$/i)
      if (!kv) continue
      const key = kv[1]
      const val = kv[2].trim()
      // 布尔
      if (val === 'true') fm[key as keyof SkillFrontmatter] = true as any
      else if (val === 'false') fm[key as keyof SkillFrontmatter] = false as any
      // 列表
      else if (val.startsWith('[')) {
        try { fm[key as keyof SkillFrontmatter] = JSON.parse(val) } catch { fm[key as keyof SkillFrontmatter] = val.split(/\s+/).filter(Boolean) as any }
      }
      // 普通字符串（去掉可能的外引号）
      else {
        let v = val.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1')
        fm[key as keyof SkillFrontmatter] = v as any
      }
    }
  }
  return { fm, body }
}

/** 生成 frontmatter 字符串 */
function serializeFrontmatter(fm: SkillFrontmatter): string {
  const lines: string[] = ['---']
  for (const [key, val] of Object.entries(fm)) {
    if (val === undefined || val === null || val === '' || val === false) continue
    if (Array.isArray(val) && val.length === 0) continue
    if (typeof val === 'boolean') lines.push(`${key}: ${val}`)
    else if (Array.isArray(val)) lines.push(`${key}: [${val.join(', ')}]`)
    else if (typeof val === 'string') lines.push(`${key}: ${val}`)
    else lines.push(`${key}: ${val}`)
  }
  lines.push('---', '')
  return lines.join('\n')
}

export function listSkills(isGlobal: boolean, projectPath?: string): SkillInfo[] {
  const dir = getSkillsDir(isGlobal, projectPath)
  if (!existsSync(dir)) return []
  const skills: SkillInfo[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const sp = join(dir, entry.name)
    const smd = join(sp, 'SKILL.md')
    let fm: SkillFrontmatter = {}
    let body = ''
    if (existsSync(smd)) {
      const raw = readFileSync(smd, 'utf-8')
      const parsed = parseFrontmatter(raw)
      fm = parsed.fm; body = parsed.body
    }
    const files = readdirSync(sp).filter(f => f !== 'SKILL.md')
    skills.push({ dirName: entry.name, path: sp, frontmatter: fm, body, hasSkillMd: existsSync(smd), isGlobal, files })
  }
  return skills
}

export function readSkill(isGlobal: boolean, name: string, projectPath?: string): { fm: SkillFrontmatter; body: string; files: string[] } | null {
  const dir = getSkillsDir(isGlobal, projectPath)
  const smd = join(dir, name, 'SKILL.md')
  if (!existsSync(smd)) return null
  const raw = readFileSync(smd, 'utf-8')
  const parsed = parseFrontmatter(raw)
  const files = readdirSync(join(dir, name)).filter(f => f !== 'SKILL.md')
  return { fm: parsed.fm, body: parsed.body, files }
}

export function createSkill(isGlobal: boolean, name: string, fm: SkillFrontmatter, body: string, projectPath?: string): void {
  const dir = getSkillsDir(isGlobal, projectPath)
  const sp = join(dir, name)
  if (!existsSync(sp)) mkdirSync(sp, { recursive: true })
  const content = serializeFrontmatter(fm) + body
  writeFileSync(join(sp, 'SKILL.md'), content, 'utf-8')
}

export function updateSkill(isGlobal: boolean, name: string, fm: SkillFrontmatter, body: string, projectPath?: string): void {
  createSkill(isGlobal, name, fm, body, projectPath)
}

export function deleteSkill(isGlobal: boolean, name: string, projectPath?: string): void {
  const dir = getSkillsDir(isGlobal, projectPath)
  const sp = join(dir, name)
  if (existsSync(sp)) rmSync(sp, { recursive: true, force: true })
}

export function openSkillsDir(isGlobal: boolean, projectPath?: string): string {
  const dir = getSkillsDir(isGlobal, projectPath)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}
