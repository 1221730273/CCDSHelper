import { existsSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'

export function getClaudeDir(): string {
  return join(homedir(), '.claude')
}

export function getProjectsDir(): string {
  return join(homedir(), '.claude', 'projects')
}

export function isClaudeInstalled(): boolean {
  return existsSync(getClaudeDir())
}

export function getDefaultUserName(): string {
  const home = homedir()
  const parts = home.split('\\')
  return parts[parts.length - 1] || 'User'
}
