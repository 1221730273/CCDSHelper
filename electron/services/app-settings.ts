import { execSync } from 'child_process'
import { app } from 'electron'
import { getTerminalPref as getCfgTerminalPref, setTerminalPref as setCfgTerminalPref } from './config-manager'

const REG_PATH = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
const REG_NAME = 'CCDS Helper'

export function getAutoStart(): boolean {
  try {
    const result = execSync(
      `powershell -Command "Get-ItemProperty -Path '${REG_PATH}' -Name '${REG_NAME}' -ErrorAction Stop | Select-Object -ExpandProperty '${REG_NAME}'"`,
      { encoding: 'utf-8', timeout: 5000 }
    ).trim()
    return result.length > 0
  } catch { return false }
}

export function setAutoStart(enable: boolean): void {
  if (enable) {
    const exePath = app.getPath('exe')
    execSync(
      `powershell -Command "Set-ItemProperty -Path '${REG_PATH}' -Name '${REG_NAME}' -Value '\\"${exePath}\\"' -Force"`,
      { encoding: 'utf-8', timeout: 5000 }
    )
  } else {
    execSync(
      `powershell -Command "Remove-ItemProperty -Path '${REG_PATH}' -Name '${REG_NAME}' -ErrorAction SilentlyContinue"`,
      { encoding: 'utf-8', timeout: 5000 }
    )
  }
}

// Terminal preference: 从 config-manager 读写（首次从环境变量迁移）
let terminalPrefMigrated = false

export function getTerminalPref(): string {
  let pref = getCfgTerminalPref()
  if (!pref && !terminalPrefMigrated) {
    terminalPrefMigrated = true
    // 从旧环境变量迁移
    try {
      const reg = execSync(
        'powershell -Command "[System.Environment]::GetEnvironmentVariable(\'CCDS_TERMINAL_PREF\',\'User\')"',
        { encoding: 'utf-8', timeout: 5000 }
      ).trim()
      if (reg) {
        pref = reg
        setCfgTerminalPref(reg)
        // 清理旧环境变量
        execSync('setx CCDS_TERMINAL_PREF ""', { encoding: 'utf-8', timeout: 3000 })
      }
    } catch {}
  }
  return pref
}

export function setTerminalPref(pref: string): void {
  setCfgTerminalPref(pref)
}
