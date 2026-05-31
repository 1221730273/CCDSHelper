import { execSync } from 'child_process'

const BASE_URL = 'https://api.deepseek.com/anthropic'
const DISABLE_TRAFFIC = '1'

export interface EnvConfig {
  token: string
  model: string
}

/** 读取用户环境变量（从注册表） */
export function readUserEnv(name: string): string {
  try {
    const result = execSync(
      `powershell -Command "[System.Environment]::GetEnvironmentVariable('${name}', 'User')"`,
      { encoding: 'utf-8' }
    )
    return result.trim()
  } catch {
    return ''
  }
}

/** 写入用户环境变量（通过 setx，永久生效） */
export function setUserEnv(name: string, value: string): void {
  execSync(`setx "${name}" "${value}"`, { encoding: 'utf-8' })
}

/** 部署：写入四个环境变量 */
export function deployEnvVars(config: EnvConfig): void {
  setUserEnv('ANTHROPIC_AUTH_TOKEN', config.token)
  setUserEnv('ANTHROPIC_BASE_URL', BASE_URL)
  setUserEnv('ANTHROPIC_MODEL', config.model)
  setUserEnv('CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC', DISABLE_TRAFFIC)
}

/** 广播环境变量变更（安全版本，失败不报错） */
export function broadcastEnvChange(): void {
  try {
    // 通过 setx 写一个临时变量触发 WM_SETTINGCHANGE 广播，然后立即删除
    execSync('setx CCDS_HELPER_BROADCAST "1"', { encoding: 'utf-8', timeout: 3000 })
    // 删除临时变量
    try {
      const ps = `[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true).DeleteValue('CCDS_HELPER_BROADCAST')`
      execSync(`powershell -Command "${ps}"`, { encoding: 'utf-8', timeout: 3000 })
    } catch {}
  } catch {
    // 广播是优化操作，失败不影响功能，env var 已通过 setx 持久化
  }
}

/** 刷新环境变量 */
export function refreshEnv(): void {
  broadcastEnvChange()
}
