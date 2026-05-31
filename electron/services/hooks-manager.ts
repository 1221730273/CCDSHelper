import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { homedir } from 'os'

export interface HookEntry {
  eventName: string
  matcher: string
  type: 'command' | 'http' | 'mcp_tool' | 'prompt' | 'agent'
  command?: string
  args?: string
  shell?: string
  async?: boolean
  asyncRewake?: boolean
  url?: string
  headers?: string
  allowedEnvVars?: string
  server?: string
  toolName?: string
  input?: string
  prompt?: string
  model?: string
  continueOnBlock?: boolean
  timeout: number
  ifCondition: string
  statusMessage?: string
  once?: boolean
  enabled: boolean
  hookIndex: number
}

function getSettingsPath(isGlobal: boolean, projectPath?: string, local?: boolean): string {
  if (isGlobal) return join(homedir(), '.claude', 'settings.json')
  if (!projectPath) throw new Error('项目路径未指定')
  return join(projectPath, '.claude', local ? 'settings.local.json' : 'settings.json')
}

function buildHookObj(entry: Partial<HookEntry>): Record<string, any> {
  const obj: Record<string, any> = { type: entry.type, timeout: entry.timeout || 30 }
  if (entry.command) obj.command = entry.command
  if (entry.args) obj.args = entry.args.split('\n').filter(a => a.trim())
  if (entry.shell) obj.shell = entry.shell
  if (entry.async) obj.async = true
  if (entry.asyncRewake) { obj.async = true; obj.asyncRewake = true }
  if (entry.url) obj.url = entry.url
  if (entry.headers) {
    try { obj.headers = JSON.parse(entry.headers) } catch { /* ignore */ }
  }
  if (entry.allowedEnvVars) obj.allowedEnvVars = entry.allowedEnvVars.split(',').map(s => s.trim()).filter(Boolean)
  if (entry.server) obj.server = entry.server
  if (entry.toolName) obj.tool = entry.toolName
  if (entry.input) {
    try { obj.input = JSON.parse(entry.input) } catch { /* ignore */ }
  }
  if (entry.prompt) obj.prompt = entry.prompt
  if (entry.model) obj.model = entry.model
  if (entry.continueOnBlock) obj.continueOnBlock = true
  if (entry.ifCondition) obj.if = entry.ifCondition
  if (entry.statusMessage) obj.statusMessage = entry.statusMessage
  if (entry.once) obj.once = true
  return obj
}

function parseHookEntry(h: any, hookIndex: number): HookEntry {
  return {
    eventName: '',
    matcher: '',
    type: h.type || 'command',
    command: h.command || '',
    args: h.args ? h.args.join('\n') : '',
    shell: h.shell || '',
    async: h.async || false,
    asyncRewake: h.asyncRewake || false,
    url: h.url || '',
    headers: h.headers ? JSON.stringify(h.headers) : '',
    allowedEnvVars: h.allowedEnvVars ? h.allowedEnvVars.join(', ') : '',
    server: h.server || '',
    toolName: h.tool || h.toolName || '',
    input: h.input ? JSON.stringify(h.input) : '',
    prompt: h.prompt || '',
    model: h.model || '',
    continueOnBlock: h.continueOnBlock || false,
    timeout: h.timeout || 30,
    ifCondition: h.if || '',
    statusMessage: h.statusMessage || '',
    once: h.once || false,
    enabled: h.enabled !== false,
    hookIndex
  }
}

export function listHooks(isGlobal: boolean, projectPath?: string, local?: boolean): HookEntry[] {
  const sp = getSettingsPath(isGlobal, projectPath, local)
  if (!existsSync(sp)) return []
  try {
    const settings = JSON.parse(readFileSync(sp, 'utf-8'))
    const hooks = settings.hooks || {}
    const entries: HookEntry[] = []
    for (const [eventName, matcherGroups] of Object.entries(hooks)) {
      if (!Array.isArray(matcherGroups)) continue
      for (const group of matcherGroups) {
        const matcher = group.matcher || ''
        const hookList = group.hooks || []
        for (let i = 0; i < hookList.length; i++) {
          const entry = parseHookEntry(hookList[i], i)
          entry.eventName = eventName
          entry.matcher = matcher
          entries.push(entry)
        }
      }
    }
    return entries
  } catch { return [] }
}

function saveSettings(sp: string, settings: Record<string, any>): void {
  const dir = dirname(sp)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(sp, JSON.stringify(settings, null, 2), 'utf-8')
}

export function createHook(
  isGlobal: boolean, entry: Partial<HookEntry>, projectPath?: string, local?: boolean
): void {
  const sp = getSettingsPath(isGlobal, projectPath, local)
  let settings: Record<string, any> = {}
  if (existsSync(sp)) {
    try { settings = JSON.parse(readFileSync(sp, 'utf-8')) } catch { /* ignore */ }
  }
  if (!settings.hooks) settings.hooks = {}
  if (!settings.hooks[entry.eventName!]) settings.hooks[entry.eventName!] = []

  const hookObj = buildHookObj(entry)
  let matcherGroup = settings.hooks[entry.eventName!].find((g: any) => (g.matcher || '') === (entry.matcher || ''))
  if (!matcherGroup) {
    matcherGroup = { matcher: entry.matcher || '', hooks: [] }
    settings.hooks[entry.eventName!].push(matcherGroup)
  }
  matcherGroup.hooks.push(hookObj)
  saveSettings(sp, settings)
}

export function updateHook(
  isGlobal: boolean, eventName: string, matcher: string, hookIndex: number,
  entry: Partial<HookEntry>, projectPath?: string, local?: boolean
): void {
  const sp = getSettingsPath(isGlobal, projectPath, local)
  if (!existsSync(sp)) return
  const settings = JSON.parse(readFileSync(sp, 'utf-8'))
  if (!settings.hooks?.[eventName]) return
  const matcherGroup = settings.hooks[eventName].find((g: any) => (g.matcher || '') === matcher)
  if (!matcherGroup || !matcherGroup.hooks[hookIndex]) return
  const newEventName = entry.eventName || eventName
  const newMatcher = entry.matcher ?? matcher
  const hookObj = buildHookObj(entry)

  // 如果 eventName 或 matcher 没变，原地更新
  if (newEventName === eventName && newMatcher === matcher) {
    matcherGroup.hooks[hookIndex] = hookObj
    saveSettings(sp, settings)
    return
  }

  // 否则从旧位置删除，加到新位置
  matcherGroup.hooks.splice(hookIndex, 1)
  if (matcherGroup.hooks.length === 0) {
    const groups = settings.hooks[eventName]
    const idx = groups.indexOf(matcherGroup)
    if (idx >= 0) groups.splice(idx, 1)
    if (groups.length === 0) delete settings.hooks[eventName]
  }

  if (!settings.hooks[newEventName]) settings.hooks[newEventName] = []
  let newGroup = settings.hooks[newEventName].find((g: any) => (g.matcher || '') === newMatcher)
  if (!newGroup) {
    newGroup = { matcher: newMatcher || '', hooks: [] }
    settings.hooks[newEventName].push(newGroup)
  }
  newGroup.hooks.push(hookObj)
  saveSettings(sp, settings)
}

export function deleteHook(
  isGlobal: boolean, eventName: string, matcher: string, hookIndex: number,
  projectPath?: string, local?: boolean
): void {
  const sp = getSettingsPath(isGlobal, projectPath, local)
  if (!existsSync(sp)) return
  const settings = JSON.parse(readFileSync(sp, 'utf-8'))
  if (!settings.hooks?.[eventName]) return
  const matcherGroup = settings.hooks[eventName].find((g: any) => (g.matcher || '') === matcher)
  if (!matcherGroup) return
  matcherGroup.hooks.splice(hookIndex, 1)
  for (const [en, groups] of Object.entries(settings.hooks)) {
    if (!Array.isArray(groups)) continue
    for (let i = groups.length - 1; i >= 0; i--) {
      if (!groups[i].hooks || groups[i].hooks.length === 0) groups.splice(i, 1)
    }
    if (groups.length === 0) delete settings.hooks[en]
  }
  saveSettings(sp, settings)
}
