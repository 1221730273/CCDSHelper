import { exec } from 'child_process'

function run(cmd: string, timeoutMs = 60000): Promise<{ success: boolean; message: string }> {
  return new Promise((resolve) => {
    const child = exec(cmd, { timeout: timeoutMs, env: { ...process.env } }, (err, stdout, stderr) => {
      if (err) {
        resolve({ success: false, message: stderr || err.message || '操作失败' })
      } else {
        resolve({ success: true, message: stdout.trim() || '操作成功' })
      }
    })
    // 超时兜底
    setTimeout(() => {
      if (child.exitCode === null) {
        child.kill()
        resolve({ success: false, message: '操作超时' })
      }
    }, timeoutMs)
  })
}

// ── 插件管理 ──

export interface PluginInfo {
  name: string
  version: string
  description: string
  scope: string
  enabled: boolean
  installed: boolean
}

export function listPlugins(): PluginInfo[] {
  try {
    // list 操作较快，保留同步
    const { execSync } = require('child_process')
    const result = execSync('claude plugin list --json', { encoding: 'utf-8', timeout: 10000, env: { ...process.env } })
    const data = JSON.parse(result)
    return (data.plugins || data || []).map((p: any) => ({
      name: p.name || p.id || '',
      version: p.version || '',
      description: p.description || '',
      scope: p.scope || 'user',
      enabled: p.enabled !== false,
      installed: true
    }))
  } catch { return [] }
}

export async function installPlugin(name: string, scope: string): Promise<{ success: boolean; message: string }> {
  return run(`claude plugin install ${name} --scope ${scope}`, 120000)
}

export async function uninstallPlugin(name: string, scope?: string): Promise<{ success: boolean; message: string }> {
  const scopePart = scope ? ` --scope ${scope}` : ''
  return run(`claude plugin uninstall ${name}${scopePart}`, 60000)
}

export async function togglePlugin(name: string, enable: boolean, scope?: string): Promise<{ success: boolean; message: string }> {
  const cmd = enable ? 'enable' : 'disable'
  const scopePart = scope ? ` --scope ${scope}` : ''
  return run(`claude plugin ${cmd} ${name}${scopePart}`, 30000)
}

export async function updatePlugin(name: string): Promise<{ success: boolean; message: string }> {
  return run(`claude plugin update ${name}`, 120000)
}

// ── 市场管理 ──

export function listMarketplaces(): any[] {
  try {
    const { execSync } = require('child_process')
    const result = execSync('claude plugin marketplace list --json', { encoding: 'utf-8', timeout: 10000, env: { ...process.env } })
    const data = JSON.parse(result)
    return (data.marketplaces || data || []).map((m: any) => ({
      name: m.name || m.id || '', url: m.url || m.repository || '', enabled: m.enabled !== false
    }))
  } catch { return [] }
}

export async function addMarketplace(repo: string): Promise<{ success: boolean; message: string }> {
  return run(`claude plugin marketplace add ${repo}`, 180000)
}

export async function removeMarketplace(name: string): Promise<{ success: boolean; message: string }> {
  return run(`claude plugin marketplace remove ${name}`, 30000)
}

export async function updateMarketplace(name: string): Promise<{ success: boolean; message: string }> {
  return run(`claude plugin marketplace update ${name}`, 180000)
}

export function isClaudeCliAvailable(): boolean {
  try {
    const { execSync } = require('child_process')
    execSync('claude --version', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } })
    return true
  } catch { return false }
}
