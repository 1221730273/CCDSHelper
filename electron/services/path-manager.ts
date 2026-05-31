import { execSync } from 'child_process'
import { join } from 'path'
import { app } from 'electron'

/** 获取项目根目录 */
export function getAppDir(): string {
  if (app.isPackaged) {
    return process.resourcesPath || ''
  }
  return join(__dirname, '..', '..')
}

export function isInPath(dir: string): boolean {
  try {
    const result = execSync(
      `powershell -Command "[System.Environment]::GetEnvironmentVariable('PATH', 'User')"`,
      { encoding: 'utf-8' }
    )
    const paths = result.split(';').map(p => p.trim().toLowerCase())
    return paths.includes(dir.trim().toLowerCase())
  } catch {
    return false
  }
}

export function addToPath(dir: string): void {
  if (isInPath(dir)) return
  try {
    const current = execSync(
      `powershell -Command "[System.Environment]::GetEnvironmentVariable('PATH', 'User')"`,
      { encoding: 'utf-8' }
    ).trim()
    const newPath = current ? `${current};${dir}` : dir
    execSync(`setx PATH "${newPath}"`, { encoding: 'utf-8' })
  } catch {
    execSync(`setx PATH "${dir}"`, { encoding: 'utf-8' })
  }
}

export function getClaudeExePath(): string {
  return join(getAppDir(), 'claude.exe')
}
