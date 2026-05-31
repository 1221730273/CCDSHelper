import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'

interface AppConfig {
  closeToTray: boolean
  terminalPref: string
}

const defaultConfig: AppConfig = {
  closeToTray: false,
  terminalPref: ''
}

let config: AppConfig | null = null

function getConfigPath(): string {
  const dir = join(app.getPath('userData'), 'config')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return join(dir, 'app-settings.json')
}

export function loadConfig(): AppConfig {
  if (config) return config
  try {
    const p = getConfigPath()
    if (existsSync(p)) {
      const raw = readFileSync(p, 'utf-8')
      config = { ...defaultConfig, ...JSON.parse(raw) }
    } else {
      config = { ...defaultConfig }
    }
  } catch {
    config = { ...defaultConfig }
  }
  return config
}

export function saveConfig(): void {
  try {
    writeFileSync(getConfigPath(), JSON.stringify(config || defaultConfig, null, 2), 'utf-8')
  } catch {}
}

export function getCloseToTray(): boolean {
  return loadConfig().closeToTray
}

export function setCloseToTray(enable: boolean): void {
  loadConfig()
  config!.closeToTray = enable
  saveConfig()
}

export function getTerminalPref(): string {
  return loadConfig().terminalPref
}

export function setTerminalPref(pref: string): void {
  loadConfig()
  config!.terminalPref = pref
  saveConfig()
}
