import { execSync, exec } from 'child_process'

export interface McpServer {
  name: string
  type: string        // http / stdio / sse
  url?: string
  command?: string
  scope: string
  status: string      // connected / disconnected / failed
  toolCount?: number
}

export function listMcpServers(): McpServer[] {
  try {
    const result = execSync('claude mcp list', {
      encoding: 'utf-8', timeout: 15000, env: { ...process.env }
    })
    const data = JSON.parse(result)
    return (data.servers || data || []).map((s: any) => ({
      name: s.name || s.id || '',
      type: s.type || s.transport || 'stdio',
      url: s.url || '',
      command: s.command || '',
      scope: s.scope || 'local',
      status: s.status || s.state || 'unknown',
      toolCount: s.toolCount || s.tools?.length || 0
    }))
  } catch { return [] }
}

export async function addMcpServer(opts: {
  name: string; type: string; url?: string; command?: string; args?: string; scope?: string; env?: string
}): Promise<{ success: boolean; message: string }> {
  return new Promise(resolve => {
    let cmd = 'claude mcp add'
    if (opts.type === 'http' || opts.type === 'sse') {
      cmd += ` --transport ${opts.type}`
    } else {
      cmd += ` --transport stdio`
    }
    if (opts.scope) cmd += ` --scope ${opts.scope}`
    if (opts.env) cmd += ` --env ${opts.env}`
    cmd += ` ${opts.name}`
    if (opts.type === 'http' || opts.type === 'sse') {
      cmd += ` ${opts.url || ''}`
    } else {
      cmd += ` -- ${opts.command || ''}`
      if (opts.args) cmd += ` ${opts.args}`
    }
    exec(cmd, { timeout: 120000, env: { ...process.env } }, (err, stdout, stderr) => {
      if (err) resolve({ success: false, message: stderr || err.message || '添加失败' })
      else resolve({ success: true, message: stdout.trim() || '添加成功' })
    })
  })
}

export async function removeMcpServer(name: string): Promise<{ success: boolean; message: string }> {
  return new Promise(resolve => {
    exec(`claude mcp remove ${name}`, { timeout: 30000, env: { ...process.env } }, (err, stdout, stderr) => {
      if (err) resolve({ success: false, message: stderr || err.message || '移除失败' })
      else resolve({ success: true, message: stdout.trim() || '已移除' })
    })
  })
}

/** 获取 MCP 服务器详情 */
export function getMcpServer(name: string): McpServer | null {
  try {
    const result = execSync(`claude mcp get ${name}`, {
      encoding: 'utf-8', timeout: 10000, env: { ...process.env }
    })
    const s = JSON.parse(result)
    return {
      name: s.name || name,
      type: s.type || s.transport || '',
      url: s.url || '',
      command: s.command || '',
      scope: s.scope || '',
      status: s.status || 'unknown',
      toolCount: s.toolCount || s.tools?.length || 0
    }
  } catch { return null }
}
