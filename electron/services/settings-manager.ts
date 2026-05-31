import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { execSync } from 'child_process'
import { exec } from 'child_process'
import { join, dirname } from 'path'
import { homedir } from 'os'

function readUserEnv(name: string): string {
  try {
    const result = execSync(
      `powershell -Command "[System.Environment]::GetEnvironmentVariable('${name}', 'User')"`,
      { encoding: 'utf-8' }
    )
    return result.trim()
  } catch { return '' }
}

async function setUserEnv(name: string, value: string): Promise<void> {
  return new Promise((resolve) => {
    exec(`setx "${name}" "${value}"`, { timeout: 10000 }, () => resolve())
  })
}

export function readSettings(isGlobal: boolean, projectPath?: string): Record<string, any> {
  let filePath: string
  if (isGlobal) {
    filePath = join(homedir(), '.claude', 'settings.json')
  } else if (projectPath) {
    filePath = join(projectPath, '.claude', 'settings.json')
  } else { return {} }
  try {
    if (!existsSync(filePath)) return {}
    return JSON.parse(readFileSync(filePath, 'utf-8'))
  } catch { return {} }
}

export function writeSettings(isGlobal: boolean, data: Record<string, any>, projectPath?: string): void {
  let filePath: string
  if (isGlobal) {
    filePath = join(homedir(), '.claude', 'settings.json')
  } else if (projectPath) {
    filePath = join(projectPath, '.claude', 'settings.json')
  } else { throw new Error('项目路径未指定') }
  const dir = dirname(filePath)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
}

export function getCurrentModel(): string {
  const envModel = readUserEnv('ANTHROPIC_MODEL')
  if (envModel) return envModel
  const settings = readSettings(true)
  return settings.model || ''
}

export async function setModel(model: string): Promise<void> {
  await setUserEnv('ANTHROPIC_MODEL', model)
}

export function getApiKey(): string {
  return readUserEnv('ANTHROPIC_AUTH_TOKEN')
}

export async function setApiKey(key: string): Promise<void> {
  await setUserEnv('ANTHROPIC_AUTH_TOKEN', key)
}
