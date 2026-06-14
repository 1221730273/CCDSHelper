import { execSync, exec, ChildProcess } from 'child_process'
import { existsSync, rmSync, renameSync, mkdirSync, readdirSync, copyFileSync, createWriteStream } from 'fs'
import { join } from 'path'
import { homedir } from 'os'
import { app, net } from 'electron'
import * as https from 'https'
import * as http from 'http'

const GITHUB_LATEST = 'https://github.com/anthropics/claude-code/releases/latest/download/claude-win32-x64.zip'
const NETWORK_TIMEOUT = 20_000  // 20 秒

// 取消控制
let currentReq: any = null
let currentResp: any = null
let currentProc: ChildProcess | null = null
let cancelled = false
let downloadReject: ((reason: Error) => void) | null = null

/** 取消正在进行的下载和后续操作 */
export function cancelUpdate(): void {
  cancelled = true
  // 直接 reject Promise，不依赖流事件
  if (downloadReject) {
    downloadReject(new Error('用户取消'))
    downloadReject = null
  }
  if (currentResp) {
    try { currentResp.destroy() } catch {}
    currentResp = null
  }
  if (currentReq) {
    try {
      if (typeof currentReq.abort === 'function') currentReq.abort()
      else if (typeof currentReq.destroy === 'function') currentReq.destroy()
    } catch {}
    currentReq = null
  }
  if (currentProc) {
    try { currentProc.kill() } catch {}
    currentProc = null
  }
}

/** 获取当前 claude 版本 */
export function getCurrentVersion(): string {
  try {
    const ver = execSync('claude --version', { encoding: 'utf-8', timeout: 8000, env: { ...process.env } }).trim()
    return ver.replace(/\s*\(.*\)/, '').trim()
  } catch { return '未安装' }
}

/** 获取最新版本号 — PowerShell HEAD 请求（走系统代理，读取重定向 Location 头） */
export function getLatestVersion(): Promise<{ version: string; networkError: boolean; errorDetail?: string }> {
  return new Promise((resolve) => {
    const ps = `[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
$req = [System.Net.WebRequest]::Create('https://github.com/anthropics/claude-code/releases/latest')
$req.Method = 'HEAD'
$req.AllowAutoRedirect = $false
$req.Timeout = ${NETWORK_TIMEOUT}
try {
  $resp = $req.GetResponse()
  $loc = $resp.Headers['Location']
  $resp.Close()
  [Console]::WriteLine('OK:' + $loc)
} catch [System.Net.WebException] {
  if ($_.Exception.Response -ne $null) {
    $loc = $_.Exception.Response.Headers['Location']
    $_.Exception.Response.Close()
    if ($loc) { [Console]::WriteLine('OK:' + $loc) } else { [Console]::WriteLine('ERR:NoLocationHeader') }
  } else {
    [Console]::WriteLine('ERR:' + $_.Exception.Message)
  }
} catch {
  [Console]::WriteLine('ERR:' + $_.Exception.Message)
}`

    // 写入临时 .ps1 文件避免命令行转义问题
    const { writeFileSync, unlinkSync } = require('fs')
    const { tmpdir } = require('os')
    const psFile = join(tmpdir(), 'ccds-ver-check.ps1')
    try { writeFileSync(psFile, ps, 'utf-8') } catch (e: any) {
      resolve({ version: '未知', networkError: true, errorDetail: '无法写入临时脚本: ' + e.message })
      return
    }

    exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${psFile}"`, { timeout: NETWORK_TIMEOUT + 5000, encoding: 'utf-8' }, (err, stdout, stderr) => {
      try { unlinkSync(psFile) } catch {}
      const rawOut = stdout?.trim() || ''
      const rawErr = stderr?.trim() || ''
      console.error('[getLatestVersion] stdout:', rawOut || '(empty)')
      console.error('[getLatestVersion] stderr:', rawErr || '(empty)')
      if (err) {
        resolve({ version: '未知', networkError: true, errorDetail: `PS exit err: ${err.message}` })
        return
      }
      if (rawOut.startsWith('OK:')) {
        const loc = rawOut.slice(3)
        const m = loc.match(/tag\/([^/]+)/)
        resolve({ version: m ? m[1] : '未知', networkError: false, errorDetail: m ? undefined : `Bad URL: ${loc.slice(0, 120)}` })
      } else {
        resolve({ version: '未知', networkError: true, errorDetail: rawOut.slice(0, 200) || '(empty stdout)' })
      }
    })
  })
}

/** 快速检测网络连通性 — PowerShell HEAD 请求（走系统代理） */
export function checkNetworkAccess(): Promise<boolean> {
  return new Promise((resolve) => {
    const ps = `[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
try {
  $req = [System.Net.WebRequest]::Create('https://github.com')
  $req.Method = 'HEAD'
  $req.Timeout = ${NETWORK_TIMEOUT}
  $req.GetResponse().Close()
  [Console]::WriteLine('OK')
} catch {
  [Console]::WriteLine('ERR')
}`
    const { writeFileSync, unlinkSync } = require('fs')
    const { tmpdir } = require('os')
    const psFile = join(tmpdir(), 'ccds-net-check.ps1')
    try { writeFileSync(psFile, ps, 'utf-8') } catch { resolve(false); return }
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${psFile}"`, { timeout: NETWORK_TIMEOUT + 5000 }, (err, stdout) => {
      try { unlinkSync(psFile) } catch {}
      if (err) { resolve(false); return }
      resolve(stdout.trim() === 'OK')
    })
  })
}

/** Electron net.request 下载（走系统代理 + 支持进度 + 可取消） */
function electronDownload(url: string, dest: string, onProgress?: (downloaded: number, total: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    downloadReject = reject
    function handleCancel() { downloadReject = null; reject(new Error('用户取消')) }
    function handleDone() { downloadReject = null; resolve() }
    function handleErr(e: Error) { downloadReject = null; reject(e) }
    try {
      const request = net.request({ url, redirect: 'follow' })
      currentReq = request
      request.on('response', (response: any) => {
        currentResp = response
        const total = parseInt(response.headers['content-length'] as string || '0', 10)
        let downloaded = 0
        let lastProgressTime = 0
        const file = createWriteStream(dest)
        response.on('data', (chunk: Buffer) => {
          if (cancelled) { (response as any).destroy(); file.close(); handleCancel(); return }
          downloaded += chunk.length
          file.write(chunk)
          if (onProgress) {
            const now = Date.now()
            if (now - lastProgressTime >= 250) { lastProgressTime = now; onProgress(downloaded, total) }
          }
        })
        response.on('end', () => {
          currentReq = null; currentResp = null; file.end()
          if (cancelled) { handleCancel(); return }
          if (onProgress) onProgress(downloaded, total)
          handleDone()
        })
        response.on('error', (e: Error) => {
          currentReq = null; currentResp = null; file.close()
          if (cancelled) { handleCancel(); return }
          handleErr(e)
        })
      })
      request.on('error', (e: Error & { code?: string }) => {
        currentReq = null; currentResp = null
        if (cancelled || e.code === 'ECONNRESET' || (e.message || '').includes('socket hang up') || (e.message || '').includes('cancel')) { handleCancel(); return }
        handleErr(e)
      })
      request.end()
    } catch (e) { handleErr(e as Error) }
  })
}

/** 杀掉所有正在运行的 claude.exe 进程 */
function killClaudeProcesses(): void {
  try {
    execSync('taskkill /F /IM claude.exe /T', { encoding: 'utf-8', timeout: 8000 })
  } catch {}
}

/** 通过环境变量 PATH 查找 claude.exe */
function findClaudeInPath(): string | null {
  try {
    const path = execSync('where claude', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim().split('\n')[0]
    if (path && existsSync(path)) return path
  } catch {}
  return null
}

/** Node.js https 下载（支持重定向、进度回调、取消） */
function downloadViaNode(url: string, dest: string, onProgress?: (downloaded: number, total: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const doRequest = (reqUrl: string) => {
      const proto = reqUrl.startsWith('https') ? https : http
      currentReq = proto.get(reqUrl, { headers: { 'User-Agent': 'CCDS-Helper' } }, (res) => {
        // 处理重定向
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.destroy()
          currentReq = null
          doRequest(res.headers.location)
          return
        }
        if (res.statusCode !== 200) {
          res.destroy()
          currentReq = null
          reject(new Error(`HTTP ${res.statusCode}`))
          return
        }
        const total = parseInt(res.headers['content-length'] || '0', 10)
        let downloaded = 0
        let lastProgressTime = 0
        const file = createWriteStream(dest)

        const onError = (e: Error) => {
          currentReq = null
          file.close()
          reject(e)
        }

        res.on('data', (chunk: Buffer) => {
          downloaded += chunk.length
          file.write(chunk)
          // 节流：每 250ms 才回调一次，避免 IPC 风暴拖慢下载速度
          if (onProgress) {
            const now = Date.now()
            if (now - lastProgressTime >= 250) {
              lastProgressTime = now
              onProgress(downloaded, total)
            }
          }
        })
        res.on('end', () => {
          currentReq = null
          file.end()
          if (onProgress) onProgress(downloaded, total)
          resolve()
        })
        res.on('error', onError)
      })
      currentReq.on('error', (e: Error & { code?: string }) => {
        currentReq = null
        if (e.code === 'ECONNRESET' || e.message?.includes('socket hang up')) {
          reject(new Error('用户取消'))
          return
        }
        reject(e)
      })
    }
    doRequest(url)
  })
}

/** 检测 Windows 系统代理设置 */
function getSystemProxy(): { host?: string; port?: string; url?: string } {
  try {
    const reg = execSync(
      `powershell -Command "$p=Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'; if($p.ProxyEnable){Write-Output $p.ProxyServer}"`,
      { encoding: 'utf-8', timeout: 3000 }
    ).trim()
    if (reg) {
      const parts = reg.split(':')
      const proxy = { host: parts[0], port: parts[1] || '80', url: `http://${reg}` }
      process.env.HTTP_PROXY = proxy.url
      process.env.HTTPS_PROXY = proxy.url
      return proxy
    }
  } catch {}
  // 也检查环境变量中是否已有代理
  if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) {
    const u = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || ''
    return { url: u }
  }
  return {}
}

/** 获取附加了代理 env 的子进程 env */
function getProxyEnv(): NodeJS.ProcessEnv {
  const proxy = getSystemProxy()
  return {
    ...process.env,
    ...(proxy.url ? { HTTP_PROXY: proxy.url, HTTPS_PROXY: proxy.url, http_proxy: proxy.url, https_proxy: proxy.url, ALL_PROXY: proxy.url, all_proxy: proxy.url } : {})
  }
}

/** 自动更新 claude.exe：
 *  1. 下载最新 zip
 *  2. 杀掉所有 claude.exe 进程
 *  3. 通过 where claude 找到电脑上的 claude.exe
 *  4. 解压并替换
 */
export function downloadAndUpdate(onProgress?: (downloaded: number, total: number) => void): Promise<{ success: boolean; message: string; version?: string }> {
  return new Promise((resolve) => {
    // 重置取消状态
    cancelled = false
    const tmpDir = join(homedir(), '.claude-update-tmp')
    const zipPath = join(tmpDir, 'claude.zip')
    const extractDir = join(tmpDir, 'extracted')

    // 清理旧临时目录
    try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
    try {
      if (!existsSync(tmpDir)) mkdirSync(tmpDir, { recursive: true })
      if (!existsSync(extractDir)) mkdirSync(extractDir, { recursive: true })
    } catch (e: any) {
      resolve({ success: false, message: '无法创建临时目录: ' + e.message })
      return
    }

    const doExtractAndInstall = (err: Error | null) => {
      if (err) {
        if (cancelled) {
          try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
          resolve({ success: false, message: '更新已取消' })
          return
        }
        resolve({ success: false, message: '下载失败: ' + (err.message || '') })
        return
      }
      if (cancelled) {
        try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
        resolve({ success: false, message: '更新已取消' })
        return
      }
      exec(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${extractDir}' -Force"`, { timeout: 60000 }, (err2) => {
        if (cancelled) {
          try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
          resolve({ success: false, message: '更新已取消' })
          return
        }
        if (err2) {
          resolve({ success: false, message: '解压失败: ' + (err2.message || '') })
          return
        }
        try {
          if (cancelled) {
            try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
            resolve({ success: false, message: '更新已取消' })
            return
          }
          const newExe = findExe(extractDir)
          if (!newExe) {
            resolve({ success: false, message: '压缩包中未找到 claude.exe' })
            return
          }

          if (cancelled) {
            try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
            resolve({ success: false, message: '更新已取消' })
            return
          }

          // 杀掉所有正在运行的 claude.exe
          killClaudeProcesses()

          // 通过 where claude 找到电脑上的 claude.exe
          const target = findClaudeInPath()

          if (target) {
            // 找到了 PATH 中的 claude.exe，先备份再替换
            const bak = target + '.bak'
            try { rmSync(bak, { force: true }) } catch {}
            try { renameSync(target, bak) } catch (e: any) {
              resolve({ success: false, message: `无法备份旧文件 ${target}: ` + (e.message || '') })
              return
            }
            // copyFileSync 支持跨盘符（C: → Z:）
            try { copyFileSync(newExe, target) } catch (e: any) {
              try { renameSync(bak, target) } catch {}
              resolve({ success: false, message: `替换失败，已恢复原 claude.exe: ` + (e.message || '') })
              return
            }
            try { rmSync(bak, { force: true }) } catch {}
            resolve({ success: true, message: `已更新并替换: ${target}` })
          } else {
            // 找不到 PATH 中的 claude.exe，放到 resources 作为默认位置
            const fallback = join(app.isPackaged ? join(process.resourcesPath!) : join(__dirname, '..', '..', 'resources'), 'claude.exe')
            const dir = join(fallback, '..')
            try { if (!existsSync(dir)) mkdirSync(dir, { recursive: true }) } catch {}
            if (existsSync(fallback)) {
              const bak = fallback + '.bak'
              try { rmSync(bak, { force: true }) } catch {}
              try { renameSync(fallback, bak) } catch {}
            }
            try { copyFileSync(newExe, fallback) } catch (e: any) {
              const bak = fallback + '.bak'
              if (existsSync(bak)) { try { renameSync(bak, fallback) } catch {} }
              resolve({ success: false, message: '替换失败，已恢复原文件: ' + (e.message || '') })
              return
            }
            const bak = fallback + '.bak'
            try { rmSync(bak, { force: true }) } catch {}
            resolve({ success: true, message: `已更新到: ${fallback}` })
          }
        } catch (e: any) {
          resolve({ success: false, message: e.message || '替换失败' })
        } finally {
          try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
        }
      })
    }

    // 方式1: Electron net.request（走系统代理 + 支持进度回调）
    electronDownload(GITHUB_LATEST, zipPath, onProgress)
      .then(() => doExtractAndInstall(null))
      .catch((err1: Error) => {
        if (err1.message === '用户取消') {
          try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
          resolve({ success: false, message: '更新已取消' })
          return
        }
        if (cancelled) {
          try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
          resolve({ success: false, message: '更新已取消' })
          return
        }
        // 方式2: PowerShell Invoke-WebRequest
        const proxyEnv = getProxyEnv()
        const psDownload = `[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '${GITHUB_LATEST}' -OutFile '${zipPath}' -UseBasicParsing`
        currentProc = exec(`powershell -NoProfile -Command "${psDownload}"`, { timeout: 300000, env: { ...proxyEnv } }, (psErr) => {
          if (cancelled) {
            currentProc = null
            try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
            resolve({ success: false, message: '更新已取消' })
            return
          }
          currentProc = null
          if (!psErr) return doExtractAndInstall(null)
          // 方式3: curl
          exec(`curl -L -o "${zipPath}" "${GITHUB_LATEST}"`, { timeout: 300000, env: { ...proxyEnv } }, doExtractAndInstall)
        })
      })
  })
}

function findExe(dir: string): string | null {
  const { readdirSync } = require('fs')
  const { join } = require('path')
  const stack = [dir]
  while (stack.length) {
    const d = stack.pop()!
    try {
      for (const item of readdirSync(d, { withFileTypes: true })) {
        const fp = join(d, item.name)
        if (item.isDirectory()) stack.push(fp)
        else if (item.name.toLowerCase() === 'claude.exe') return fp
      }
    } catch { /* skip */ }
  }
  return null
}

/** 清理环境变量（真正删除，而非设为空）— 异步版，不阻塞主进程 */
export async function cleanupEnvVars(): Promise<{ success: boolean; message: string }> {
  const vars = ['ANTHROPIC_MODEL', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC']
  const cleaned: string[] = []
  const failed: string[] = []
  for (const v of vars) {
    try {
      await new Promise<void>((resolve, reject) => {
        exec(`reg delete HKCU\\Environment /V ${v} /F`, { timeout: 3000 }, (err) => {
          if (err) reject(err)
          else resolve()
        })
      })
      cleaned.push(v)
    } catch { failed.push(v) }
  }
  // 广播环境变量变更
  try {
    await new Promise<void>((resolve) => {
      exec('setx CCDS_HELPER_CLEANUP "1"', { timeout: 3000 }, () => {
        exec(`reg delete HKCU\\Environment /V CCDS_HELPER_CLEANUP /F`, { timeout: 3000 }, () => resolve())
      })
    })
  } catch {}
  return {
    success: failed.length === 0,
    message: failed.length === 0
      ? `已清理环境变量: ${cleaned.join(', ')}`
      : `已清理: ${cleaned.join(', ')}；可能已不存在: ${failed.join(', ')}`
  }
}

/** 清理 PATH 中的 CCDS Helper 路径 — 异步版 */
export async function cleanupPath(): Promise<{ success: boolean; message: string }> {
  try {
    const appDir = app.isPackaged ? (process.resourcesPath || '') : join(__dirname, '..', '..')
    const currentPath = await new Promise<string>((resolve, reject) => {
      exec('powershell -Command "[System.Environment]::GetEnvironmentVariable(\'PATH\',\'User\')"', { encoding: 'utf-8', timeout: 5000 }, (err, stdout) => {
        if (err) reject(err)
        else resolve(stdout.trim())
      })
    })
    const entries = currentPath.split(';').filter(e => e.trim())
    const cleaned = entries.filter(e => {
      const norm = e.trim().toLowerCase().replace(/\\+$/, '')
      const appNorm = appDir.toLowerCase().replace(/\\+$/, '')
      return norm !== appNorm && !norm.startsWith(appNorm + '\\')
    })
    if (cleaned.length === entries.length) {
      return { success: true, message: 'PATH 中未发现 CCDS Helper 路径，无需清理' }
    }
    const newPath = cleaned.join(';')
    await new Promise<void>((resolve, reject) => {
      exec(`powershell -Command "[System.Environment]::SetEnvironmentVariable('PATH', '${newPath.replace(/'/g, "''")}', 'User')"`, { timeout: 5000 }, (err) => {
        if (err) reject(err)
        else resolve()
      })
    })
    return { success: true, message: '已从 PATH 中移除 CCDS Helper 路径' }
  } catch (e: any) {
    return { success: false, message: e.message || 'PATH 清理失败' }
  }
}

/** 清理 .claude 目录 — 异步版，多重回退策略 */
export async function cleanupClaudeDir(): Promise<{ success: boolean; message: string }> {
  const cd = join(homedir(), '.claude')
  if (!existsSync(cd)) return { success: true, message: '.claude 目录不存在，无需清理' }

  // 策略1: PowerShell Remove-Item（处理长路径和只读文件更好）
  try {
    await new Promise<void>((resolve, reject) => {
      exec(`powershell -Command "Remove-Item -LiteralPath '\\\\?\\${cd}' -Force -Recurse -ErrorAction Stop"`, { timeout: 30000 }, (err) => {
        if (err) reject(err)
        else resolve()
      })
    })
    if (!existsSync(cd)) return { success: true, message: '.claude 目录已清理' }
  } catch { /* 继续回退策略 */ }

  // 策略2: robocopy 空目录覆盖（处理顽固的文件锁定）
  try {
    const emptyDir = join(homedir(), '.claude-empty-tmp')
    try { rmSync(emptyDir, { recursive: true, force: true }) } catch {}
    if (!existsSync(emptyDir)) mkdirSync(emptyDir, { recursive: true })
    await new Promise<void>((resolve) => {
      exec(`robocopy "${emptyDir}" "${cd}" /MIR /R:2 /W:1 /NP /NFL /NDL`, { timeout: 60000 }, () => resolve())
    })
    rmSync(cd, { recursive: true, force: true, maxRetries: 3, retryDelay: 500 })
    try { rmSync(emptyDir, { recursive: true, force: true }) } catch {}
    if (!existsSync(cd)) return { success: true, message: '.claude 目录已清理' }
  } catch { /* 继续 */ }

  // 检查残留
  if (existsSync(cd)) {
    try {
      const remaining = readdirSync(cd, { recursive: true })
      const fileList = remaining.slice(0, 20).join(', ')
      return {
        success: false,
        message: `.claude 目录未完全清理，残留 ${remaining.length} 个文件/目录${remaining.length > 0 ? '，如: ' + fileList : ''}。请手动删除 ${cd}`
      }
    } catch {}
    return { success: false, message: `.claude 目录未完全清理，请手动删除: ${cd}` }
  }
  return { success: true, message: '.claude 目录已清理' }
}

/** 清理 claude.exe（扫描所有可能位置） */
export function cleanupClaudeExe(): { success: boolean; message: string } {
  const cleaned: string[] = []
  // 扫描所有可能位置
  const candidates = new Set<string>()

  // 1. CCDS Helper 内置的
  candidates.add(join(app.isPackaged ? (process.resourcesPath || '') : join(__dirname, '..', '..', 'resources'), 'claude.exe'))

  // 2. 用户 .claude 目录下
  candidates.add(join(homedir(), '.claude', 'claude.exe'))

  // 3. npm 全局安装位置
  candidates.add(join(homedir(), 'AppData', 'Roaming', 'npm', 'claude.cmd'))
  candidates.add(join(homedir(), 'AppData', 'Local', 'npm', 'claude.cmd'))

  // 4. 用 where claude 查找
  try {
    const whereResult = execSync('where claude', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim()
    whereResult.split('\n').forEach(line => {
      const p = line.trim()
      if (p && existsSync(p)) candidates.add(p)
    })
  } catch {
    // where 失败（PATH 被清），搜索所有磁盘
    try {
      const ps = `Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Used -gt 0 } | ForEach-Object { Get-ChildItem -LiteralPath $_.Root -Filter claude.exe -Recurse -ErrorAction SilentlyContinue -Depth 5 | Select-Object -ExpandProperty FullName }`
      const allResult = execSync(`powershell -NoProfile -Command "${ps}"`, { encoding: 'utf-8', timeout: 30000 }).trim()
      if (allResult) {
        allResult.split('\n').forEach(line => {
          const p = line.trim()
          if (p && existsSync(p)) candidates.add(p)
        })
      }
    } catch {}
  }

  // 5. 常见安装位置
  candidates.add('C:\\Program Files\\Claude Code\\claude.exe')
  candidates.add(join(homedir(), 'AppData', 'Local', 'Programs', 'claude', 'claude.exe'))

  for (const p of candidates) {
    try {
      if (existsSync(p)) {
        rmSync(p, { force: true })
        cleaned.push(p)
      }
    } catch {}
  }

  return {
    success: true,
    message: cleaned.length > 0 ? `已删除 ${cleaned.length} 个文件:\n${cleaned.join('\n')}` : '未找到 claude.exe'
  }
}

/** 旧卸载函数（保留兼容，调用新的分步函数） */
export async function uninstallClaude(): Promise<{ success: boolean; message: string }> {
  const results: string[] = []
  const r1 = await cleanupClaudeDir()
  results.push(r1.message)
  const r2 = await cleanupEnvVars()
  results.push(r2.message)
  const r3 = await cleanupPath()
  results.push(r3.message)
  const r4 = cleanupClaudeExe()
  results.push(r4.message)
  return { success: true, message: results.join('\n') }
}
