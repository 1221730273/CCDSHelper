import { execSync, exec } from 'child_process'
import { existsSync, mkdirSync, statSync, readdirSync, rmSync } from 'fs'
import { join, basename } from 'path'
import { homedir } from 'os'
import { app } from 'electron'

const CLAUDE_DIR = join(homedir(), '.claude')

/** 获取备份目录 */
function getBackupDir(): string {
  // 打包后在 exe 同目录，开发时在项目根
  const base = app.isPackaged ? join(process.resourcesPath!, '..') : join(__dirname, '..', '..')
  const dir = join(base, 'backups')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

/** 获取目录大小（MB） */
function getDirSizeMB(dir: string): number {
  if (!existsSync(dir)) return 0
  let size = 0
  const stack = [dir]
  while (stack.length) {
    const p = stack.pop()!
    try {
      const items = readdirSync(p, { withFileTypes: true })
      for (const item of items) {
        if (item.isDirectory()) stack.push(join(p, item.name))
        else {
          try { size += statSync(join(p, item.name)).size } catch { /* skip */ }
        }
      }
    } catch { /* skip */ }
  }
  return Math.round(size / 1048576 * 10) / 10
}

/** 实际扫描 .claude 目录，列出所有文件/文件夹及简要说明 */
export function getClaudeContents(): { name: string; isDir: boolean; desc: string }[] {
  if (!existsSync(CLAUDE_DIR)) return []
  const descMap: Record<string, string> = {
    'settings.json': '全局配置',
    'settings.local.json': '本地个人覆盖配置',
    'CLAUDE.md': '全局 Prompt 指令',
    '.claude.json': 'MCP 服务器配置',
    'credentials.json': 'OAuth 认证凭据',
    'memory': '记忆系统（全局）',
    'projects': '所有项目的会话对话',
    'skills': '自定义全局 Skills',
    'hooks': 'Hook 脚本',
    'themes': '自定义主题',
    'debug': '调试日志',
    'plugins': '插件缓存',
    'plans': '计划文件',
    'worktrees': 'Git worktree 缓存',
  }
  try {
    const items = readdirSync(CLAUDE_DIR, { withFileTypes: true })
    return items.map(item => ({
      name: item.name,
      isDir: item.isDirectory(),
      desc: descMap[item.name] || (item.isDirectory() ? '目录' : '配置文件')
    }))
  } catch { return [] }
}

/** 列出已有备份 */
export function listBackups(): { name: string; size: number; time: string }[] {
  const dir = getBackupDir()
  try {
    return readdirSync(dir)
      .filter(f => f.endsWith('.zip'))
      .map(f => {
        const p = join(dir, f)
        const s = statSync(p)
        return { name: f, size: Math.round(s.size / 1048576 * 10) / 10, time: s.mtime.toLocaleString('zh-CN') }
      })
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
  } catch { return [] }
}

/** 创建备份到备份目录（异步，支持自定义名称） */
export function createBackup(customName?: string): Promise<{ success: boolean; path?: string; size?: number; message?: string }> {
  return new Promise((resolve) => {
    if (!existsSync(CLAUDE_DIR)) return resolve({ success: false, message: '.claude 目录不存在' })
    const dir = getBackupDir()
    const dest = join(dir, customName
      ? `${customName.replace(/[<>:"/\\|?*]/g, '_')}.zip`
      : `claude-backup-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Date.now().toString(36)}.zip`)
    exec(`powershell -Command "Compress-Archive -Path '${CLAUDE_DIR}' -DestinationPath '${dest}' -Force"`, { timeout: 180000 }, (err: any) => {
      if (err) resolve({ success: false, message: err.stderr || err.message || '备份失败' })
      else {
        try {
          const s = statSync(dest)
          resolve({ success: true, path: dest, size: Math.round(s.size / 1048576 * 10) / 10 })
        } catch (e: any) {
          resolve({ success: false, message: e.message })
        }
      }
    })
  })
}

/** 带重试的递归删除 */
function rmSyncRetry(dir: string, retries = 5): void {
  for (let i = 0; i < retries; i++) {
    try {
      rmSync(dir, { recursive: true, force: true })
      return
    } catch {
      if (i < retries - 1) {
        // 等待 500ms 后重试
        const waitUntil = Date.now() + 500
        while (Date.now() < waitUntil) { /* spin */ }
      }
    }
  }
  throw new Error(`无法删除目录: ${dir}`)
}

/** 从指定备份文件还原（异步，不阻塞 UI） */
export function restoreBackup(filename: string): Promise<{ success: boolean; message: string }> {
  return new Promise((resolve) => {
    const zipPath = join(getBackupDir(), filename)
    if (!existsSync(zipPath)) return resolve({ success: false, message: '备份文件不存在' })
    const tmpDir = join(homedir(), '.claude-restore-tmp')

    // 清理临时目录
    if (existsSync(tmpDir)) rmSyncRetry(tmpDir)

    // 异步解压
    exec(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${tmpDir}' -Force"`, { timeout: 120000 }, (err) => {
      if (err) {
        try { rmSyncRetry(tmpDir) } catch {}
        return resolve({ success: false, message: '解压失败: ' + (err.message || '') })
      }
      const extracted = join(tmpDir, '.claude')
      if (!existsSync(extracted)) {
        try { rmSyncRetry(tmpDir) } catch {}
        return resolve({ success: false, message: '备份文件格式不正确' })
      }

      // 删除旧的 .claude
      try { rmSyncRetry(CLAUDE_DIR) } catch {}

      // 异步移动
      const moveCmd = `powershell -Command "Move-Item -Force '${extracted}' '${CLAUDE_DIR}'"`
      exec(moveCmd, { timeout: 60000 }, (moveErr) => {
        if (moveErr) {
          // robocopy 回退
          exec(`robocopy "${extracted}" "${CLAUDE_DIR}" /E /MOVE /R:3 /W:3`, { timeout: 60000 }, () => {
            try { rmSyncRetry(tmpDir) } catch {}
            // robocopy 返回非零但可能成功
            resolve({ success: existsSync(CLAUDE_DIR), message: '还原完成（robocopy）' })
          })
          return
        }
        try { rmSyncRetry(tmpDir) } catch {}
        resolve({ success: true, message: '还原完成，请重启 Claude Code' })
      })
    })
  })
}

/** 删除指定备份 */
export function deleteBackup(filename: string): { success: boolean; message: string } {
  const p = join(getBackupDir(), filename)
  if (!existsSync(p)) return { success: false, message: '文件不存在' }
  try { rmSync(p); return { success: true, message: '已删除' } }
  catch (e: any) { return { success: false, message: e.message } }
}

/** 导出备份到指定目录 */
export function exportBackup(filename: string, destDir: string, destFilename?: string): { success: boolean; message: string } {
  const src = join(getBackupDir(), filename)
  if (!existsSync(src)) return { success: false, message: '备份文件不存在' }
  const dest = join(destDir, destFilename || filename)
  try {
    const { copyFileSync } = require('fs')
    copyFileSync(src, dest)
    return { success: true, message: `已导出到 ${dest}` }
  } catch (e: any) {
    return { success: false, message: e.message || '导出失败' }
  }
}

/** 获取当前 .claude 目录大小 */
export function getClaudeDirSize(): { sizeMB: number; exists: boolean } {
  return { sizeMB: getDirSizeMB(CLAUDE_DIR), exists: existsSync(CLAUDE_DIR) }
}
