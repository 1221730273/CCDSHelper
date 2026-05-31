import { execSync } from 'child_process'
import { existsSync } from 'fs'
import { join } from 'path'
import { homedir } from 'os'
import { getAppDir } from './path-manager'

export interface DiagResult {
  label: string
  status: 'pass' | 'fail' | 'warn'
  detail: string
}

export async function runDiagnostics(): Promise<DiagResult[]> {
  const results: DiagResult[] = []

  // 1. claude CLI
  try {
    const ver = execSync('claude --version', { encoding: 'utf-8', timeout: 8000, env: { ...process.env } }).trim()
    results.push({ label: 'Claude Code CLI', status: 'pass', detail: ver })
  } catch {
    results.push({ label: 'Claude Code CLI', status: 'fail', detail: 'claude 命令不可用，未安装或不在 PATH 中' })
  }

  // 2. claude.exe
  const exePaths = [
    join(homedir(), 'AppData', 'Roaming', 'npm', 'claude.cmd'),
    join(homedir(), 'AppData', 'Local', 'npm', 'claude.cmd'),
    'C:\\Program Files\\Claude Code\\claude.exe',
    join(homedir(), '.claude', 'claude.exe')
  ]
  let exeFound = false
  for (const p of exePaths) {
    if (existsSync(p)) {
      results.push({ label: 'claude.exe', status: 'pass', detail: p })
      exeFound = true
      break
    }
  }
  if (!exeFound) {
    try {
      const where = execSync('where claude', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim().split('\n')[0]
      results.push({ label: 'claude.exe', status: 'pass', detail: where })
    } catch {
      // where 失败时尝试 dir /s 搜索
      let foundViaDir = false
      try {
        const dirResult = execSync(`dir /s /b "${join(homedir(), 'AppData')}\\claude.exe" 2>nul`, { encoding: 'utf-8', timeout: 10000 }).trim()
        if (dirResult) {
          results.push({ label: 'claude.exe', status: 'pass', detail: dirResult.split('\n')[0].trim() })
          foundViaDir = true
        }
      } catch {}
      if (!foundViaDir) {
        results.push({ label: 'claude.exe', status: 'fail', detail: 'claude.exe 不存在' })
      }
    }
  }

  // 3. .claude 目录
  const claudeDir = join(homedir(), '.claude')
  if (existsSync(claudeDir)) {
    results.push({ label: '.claude 配置目录', status: 'pass', detail: claudeDir })
  } else {
    results.push({ label: '.claude 配置目录', status: 'fail', detail: '不存在，需要运行一次 claude 初始化' })
  }

  // 4. 环境变量（全部读注册表，不依赖 process.env）
  const envReg = (name: string): string => {
    try { return execSync(`powershell -Command "[System.Environment]::GetEnvironmentVariable('${name}','User')"`, { encoding: 'utf-8', timeout: 5000 }).trim() }
    catch { return '' }
  }
  const regModel = envReg('ANTHROPIC_MODEL')
  const regToken = envReg('ANTHROPIC_AUTH_TOKEN') || envReg('ANTHROPIC_API_KEY')
  const regBaseUrl = envReg('ANTHROPIC_BASE_URL')

  results.push({ label: 'ANTHROPIC_MODEL', status: regModel ? 'pass' : 'warn', detail: regModel || '未设置' })
  results.push({ label: 'API Key', status: regToken ? 'pass' : 'warn', detail: regToken ? regToken.slice(0,10) + '...' + regToken.slice(-4) : '未设置' })
  results.push({ label: 'ANTHROPIC_BASE_URL', status: regBaseUrl ? 'pass' : 'warn', detail: regBaseUrl || '未设置（使用默认）' })

  // 5. DeepSeek API 连通性
  const dsKey = (() => {
    try {
      return execSync('powershell -Command "[System.Environment]::GetEnvironmentVariable(\'ANTHROPIC_AUTH_TOKEN\',\'User\')"', { encoding: 'utf-8', timeout: 5000 }).trim()
    } catch { return '' }
  })()
  if (dsKey) {
    try {
      const resp = execSync(
        `powershell -Command "try { $r=Invoke-WebRequest -Uri 'https://api.deepseek.com/user/balance' -Headers @{'Authorization'='Bearer ${dsKey}'} -UseBasicParsing -TimeoutSec 10; Write-Output $r.StatusCode } catch { Write-Output $_.Exception.Response.StatusCode.value__ }"`,
        { encoding: 'utf-8', timeout: 15000 }
      ).trim()
      const code = parseInt(resp) || 0
      const codeMessages: Record<number, string> = {
        200: '连接正常',
        400: '格式错误 — 请求体格式错误，请检查',
        401: '认证失败 — API Key 无效或未设置',
        402: '余额不足 — 请前往 platform.deepseek.com/top_up 充值',
        422: '参数错误 — 请求体参数错误',
        429: '请求速率达到上限 — 请降低请求频率',
        500: '服务器故障 — DeepSeek 内部错误，请等待后重试',
        503: '服务器繁忙 — 请稍后重试'
      }
      const detail = codeMessages[code] || `HTTP ${code}`
      results.push({ label: 'DeepSeek API 连通性', status: code === 200 ? 'pass' : code > 0 ? 'fail' : 'warn', detail })
    } catch {
      results.push({ label: 'DeepSeek API 连通性', status: 'warn', detail: '无法连接，请检查网络' })
    }
  } else {
    results.push({ label: 'DeepSeek API 连通性', status: 'warn', detail: '未设置 API Key，无法测试' })
  }

  // 6. PATH
  try {
    const pathEnv = execSync('powershell -Command "[System.Environment]::GetEnvironmentVariable(\'PATH\',\'User\')"', { encoding: 'utf-8', timeout: 5000 }).trim()
    const appDir = getAppDir()
    let hasClaudeInPath = false
    let pathDetail = ''
    if (pathEnv.toLowerCase().includes(appDir.toLowerCase())) {
      hasClaudeInPath = true
      pathDetail = `包含 CCDS Helper 路径: ${appDir}`
    }
    if (!hasClaudeInPath && pathEnv.toLowerCase().includes('claude')) {
      hasClaudeInPath = true
      pathDetail = '包含 Claude 相关路径'
    }
    if (!hasClaudeInPath) {
      try {
        const where = execSync('where claude', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim()
        if (where) { hasClaudeInPath = true; pathDetail = `where claude 找到: ${where.split('\n')[0]}` }
      } catch {}
    }
    results.push({ label: 'PATH 用户环境变量', status: hasClaudeInPath ? 'pass' : 'warn', detail: hasClaudeInPath ? pathDetail : 'PATH 中未发现 Claude 路径' })
  } catch {
    results.push({ label: 'PATH', status: 'warn', detail: '无法读取用户 PATH' })
  }

  // 7. PATH 中包含 claude.exe 的目录
  try {
    let claudePathInPath = false
    let claudeDirDetail = ''
    const pathEnv = execSync('powershell -Command "[System.Environment]::GetEnvironmentVariable(\'PATH\',\'User\')"', { encoding: 'utf-8', timeout: 5000 }).trim()
    try {
      const whereResult = execSync('where claude', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim().split('\n')[0].trim()
      if (whereResult && existsSync(whereResult)) {
        const claudeDir = whereResult.substring(0, whereResult.lastIndexOf('\\'))
        const pathEntries = pathEnv.split(';')
        claudePathInPath = pathEntries.some((e: string) => e.trim().toLowerCase() === claudeDir.toLowerCase())
        claudeDirDetail = claudeDir
      }
    } catch {}
    results.push({
      label: 'claude.exe PATH 目录',
      status: claudePathInPath ? 'pass' : 'warn',
      detail: claudePathInPath ? `claude.exe 目录在 PATH 中: ${claudeDirDetail}` : claudeDirDetail ? `claude.exe 位于 ${claudeDirDetail}，但该目录不在 PATH 中` : '未找到 claude.exe'
    })
  } catch {
    results.push({ label: 'claude.exe PATH 目录', status: 'warn', detail: '无法检测' })
  }

  // 8. Node.js
  try {
    const nodeVer = execSync('node --version', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim()
    results.push({ label: 'Node.js（可选）', status: 'pass', detail: nodeVer })
  } catch {
    results.push({ label: 'Node.js（可选）', status: 'warn', detail: '未安装 — 不影响 Claude Code 基本使用，部分插件/MCP 服务器需要' })
  }

  // 8. Python
  try {
    const pyVer = execSync('python --version', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim()
    results.push({ label: 'Python（可选）', status: 'pass', detail: pyVer })
  } catch {
    results.push({ label: 'Python（可选）', status: 'warn', detail: '未安装 — 不影响 Claude Code 基本使用，部分 Hook 脚本需要' })
  }

  return results
}
