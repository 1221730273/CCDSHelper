import { app, BrowserWindow, ipcMain, shell, dialog, Menu, Tray, protocol } from 'electron'
import { join, basename } from 'path'
import { execSync, exec } from 'child_process'
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, readFileSync, writeFileSync, unlinkSync, copyFileSync } from 'fs'

// Services
import { isClaudeInstalled, getClaudeDir, getProjectsDir, getDefaultUserName } from './services/claude-detector'
import { readUserEnv } from './services/env-manager'
import { getAppDir, getClaudeExePath } from './services/path-manager'
import { createShortcut } from './services/shortcut-manager'
import { fetchModels, fetchBalance } from './services/deepseek-api'
import { getProjects, getSessions, resolveConversationTitle } from './services/project-scanner'
import { getTokenOverview, getTokenTrends, getProjectTokenStats } from './services/token-stats'
import { parseConversation } from './services/conversation-parser'
import { listMemories, createMemory, updateMemory, deleteMemory } from './services/memory-manager'
import { listHooks, createHook, updateHook, deleteHook } from './services/hooks-manager'
import { listSkills, createSkill, readSkill, updateSkill, deleteSkill, openSkillsDir } from './services/skills-manager'
import { listPlugins, installPlugin, uninstallPlugin, togglePlugin, updatePlugin, listMarketplaces, addMarketplace, removeMarketplace, updateMarketplace } from './services/plugins-manager'
import { listMcpServers, addMcpServer, removeMcpServer } from './services/mcp-manager'
import { runDiagnostics } from './services/diagnostics'
import { createBackup, exportBackup, restoreBackup, listBackups, deleteBackup, getClaudeDirSize, getClaudeContents } from './services/backup'
import { getTerminalPref, setTerminalPref } from './services/app-settings'
import { getCurrentVersion, getLatestVersion, downloadAndUpdate, uninstallClaude, cleanupEnvVars, cleanupPath, cleanupClaudeDir, cleanupClaudeExe, checkNetworkAccess, cancelUpdate } from './services/updater'
import { getCloseToTray, setCloseToTray as setCfgCloseToTray, loadConfig } from './services/config-manager'
import { createTerminal, writeToTerminal, resizeTerminal, restartInDir, getTerminalState, setPendingResume, killTerminal } from './services/terminal'
import { getCurrentModel, setModel, getApiKey, setApiKey, readSettings, writeSettings } from './services/settings-manager'
import { homedir } from 'os'
import { dirname } from 'path'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let closeToTray = getCloseToTray()
let pendingTerminalDir: string | null = null  // 内置终端目标目录

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    title: 'CCDS Helper',
    icon: app.isPackaged ? join(process.resourcesPath || '', 'CCDS helper.ico') : join(__dirname, '../../resources/CCDS helper.ico'),
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    show: false
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  // 开发环境加载 dev server
  if (process.env.NODE_ENV === 'development' || process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else if (app.isPackaged) {
    mainWindow.loadFile(join(__dirname, '../../dist/renderer/index.html'))
  } else {
    mainWindow.loadFile(join(__dirname, '../../dist/renderer/index.html'))
  }

  // 关闭时最小化到托盘
  mainWindow.on('close', (event) => {
    if (closeToTray && mainWindow) {
      event.preventDefault()
      mainWindow.hide()
      if (!tray) {
        tray = new Tray(app.isPackaged ? join(process.resourcesPath || '', 'CCDS helper.ico') : join(__dirname, '../../resources/CCDS helper.ico'))
        const contextMenu = Menu.buildFromTemplate([
          { label: '显示 CCDS Helper', click: () => { mainWindow?.show(); mainWindow?.focus() } },
          { type: 'separator' },
          { label: '退出', click: () => { if (mainWindow) { closeToTray = false; mainWindow.close() } app.quit() } }
        ])
        tray.setToolTip('CCDS Helper')
        tray.setContextMenu(contextMenu)
        tray.on('double-click', () => { mainWindow?.show(); mainWindow?.focus() })
      }
    }
  })
}

// ════════════════════════════════════════════════
//  IPC Handlers — 部署相关
// ════════════════════════════════════════════════

ipcMain.handle('detect-claude', () => {
  return {
    installed: isClaudeInstalled(),
    claudeDir: getClaudeDir(),
    projectsDir: getProjectsDir(),
    userName: getDefaultUserName()
  }
})

ipcMain.handle('deploy-claude', async (_event, config: { apiKey: string; model: string }) => {
  try {
    const appDir = getAppDir()

    // ── 异步：批量设置环境变量 + PATH ──
    const psEnv = [
      `setx ANTHROPIC_AUTH_TOKEN "${config.apiKey}"`,
      `setx ANTHROPIC_BASE_URL "https://api.deepseek.com/anthropic"`,
      `setx ANTHROPIC_MODEL "${config.model}"`,
      `setx CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC "1"`,
      `powershell -Command "$p=[System.Environment]::GetEnvironmentVariable('PATH','User');[System.Environment]::SetEnvironmentVariable('PATH',$p+';${appDir}','User')"`,
      `setx CCDS_HELPER_BROADCAST "1"`,
      `powershell -Command "[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment',$true).DeleteValue('CCDS_HELPER_BROADCAST')"`
    ].join(' & ')

    await new Promise<void>((resolve, reject) => {
      exec(psEnv, { timeout: 30000 }, (err) => {
        if (err) reject(err)
        else resolve()
      })
    })

    // ── 创建桌面快捷方式 ──
    // claude.exe 快捷方式（使用与软件设置按钮完全相同的逻辑）
    await createClaudeShortcutOnDesktop()
    // CCDS Helper 快捷方式
    let ccdsShortcutSuccess = false
    try {
      const helperExe = app.getPath('exe')
      const helperIcon = join(appDir, 'CCDS helper.ico')
      if (existsSync(helperExe)) {
        ccdsShortcutSuccess = createShortcut(helperExe, 'CCDS Helper', helperIcon, homedir()).success
      }
    } catch {}

    // ── 确保 .claude 目录存在 ──
    const mkdirClaude = join(homedir(), '.claude')
    if (!existsSync(mkdirClaude)) mkdirSync(mkdirClaude, { recursive: true })
    const projectsDir = join(mkdirClaude, 'projects')
    if (!existsSync(projectsDir)) mkdirSync(projectsDir, { recursive: true })

    // ── 异步：读取 4 个环境变量到 process.env ──
    const envVars = await new Promise<string>((resolve, reject) => {
      exec(
        `powershell -Command "[System.Environment]::GetEnvironmentVariable('ANTHROPIC_MODEL','User');[System.Environment]::GetEnvironmentVariable('ANTHROPIC_AUTH_TOKEN','User');[System.Environment]::GetEnvironmentVariable('ANTHROPIC_BASE_URL','User');[System.Environment]::GetEnvironmentVariable('CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC','User')"`,
        { timeout: 10000 },
        (err, stdout) => { if (err) reject(err); else resolve(stdout.trim()) }
      )
    })
    const lines = envVars.split('\n')
    process.env.ANTHROPIC_MODEL = lines[0]?.trim() || ''
    process.env.ANTHROPIC_AUTH_TOKEN = lines[1]?.trim() || ''
    process.env.ANTHROPIC_BASE_URL = lines[2]?.trim() || ''
    process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = lines[3]?.trim() || ''

    // ── 异步：读取 PATH ──
    try {
      const userPath = await new Promise<string>((resolve, reject) => {
        exec(
          `powershell -Command "[System.Environment]::GetEnvironmentVariable('PATH','User')"`,
          { timeout: 5000 },
          (err, stdout) => { if (err) reject(err); else resolve(stdout.trim()) }
        )
      })
      process.env.PATH = userPath + ';' + (process.env.PATH || '')
    } catch {}

    return { success: true, desktopShortcut: true, ccdsShortcut: ccdsShortcutSuccess }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-deepseek-models', async (_event, apiKey?: string) => {
  try {
    const key = apiKey || getApiKey()
    if (!key) return { success: false, error: '未设置 API Key' }
    const models = await fetchModels(key)
    return { success: true, models }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-deepseek-balance', async (_event, apiKey?: string) => {
  try {
    const key = apiKey || getApiKey()
    if (!key) return { success: false, error: '未设置 API Key' }
    const balance = await fetchBalance(key)
    return { success: true, balance }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// ════════════════════════════════════════════════
//  IPC Handlers — 仪表盘
// ════════════════════════════════════════════════

ipcMain.handle('get-overview', () => {
  try {
    const projects = getProjects()
    const tokenOverview = getTokenOverview()
    return {
      success: true,
      projectCount: projects.length,
      sessionCount: tokenOverview.totalSessions,
      tokenOverview
    }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-token-trends', (_event, days: number) => {
  try {
    const trends = getTokenTrends(days)
    return { success: true, ...trends }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-recent-sessions', (_event, count: number) => {
  try {
    const projects = getProjects()
    const allSessions: any[] = []

    for (const project of projects) {
      const sessions = getSessions(project.path)
      for (const session of sessions) {
        allSessions.push({ ...session, projectName: project.name })
      }
    }

    allSessions.sort((a, b) => b.modifiedTime - a.modifiedTime)
    return { success: true, sessions: allSessions.slice(0, count) }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// ════════════════════════════════════════════════
//  IPC Handlers — 项目会话管理
// ════════════════════════════════════════════════

ipcMain.handle('get-project-list', () => {
  try {
    const projects = getProjects()
    return { success: true, projects }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-session-list', (_event, projectPath: string) => {
  try {
    const sessions = getSessions(projectPath)
    return { success: true, sessions }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-session-detail', (_event, jsonlPath: string) => {
  try {
    const detail = parseConversation(jsonlPath)
    detail.title = resolveConversationTitle(jsonlPath)
    return { success: true, detail }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('rename-session', (_event, projectPath: string, uuid: string, newTitle: string) => {
  try {
    const jsonlPath = join(projectPath, `${uuid}.jsonl`)
    if (!existsSync(jsonlPath)) return { success: false, error: '会话文件不存在' }
    const content = readFileSync(jsonlPath, 'utf-8')
    const lines = content.split('\n')
    let found = false
    const newLine = JSON.stringify({ type: 'custom-title', customTitle: newTitle, sessionId: uuid })
    const out = lines.map(line => {
      const trimmed = line.trim()
      if (!trimmed) return line
      try {
        const obj = JSON.parse(trimmed)
        if (obj.type === 'custom-title' && obj.sessionId === uuid) {
          found = true
          return newLine
        }
      } catch {}
      return line
    })
    if (!found) {
      // 在最后一个非空行后追加
      const lastNonEmpty = out.map((l, i) => l.trim() ? i : -1).filter(i => i >= 0).pop() ?? 0
      out.splice(lastNonEmpty + 1, 0, newLine)
    }
    writeFileSync(jsonlPath, out.join('\n') + '\n', 'utf-8')
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-project-token-stats', (_event, projectPath: string) => {
  try {
    const stats = getProjectTokenStats(projectPath)
    return { success: true, stats }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// Archive / Restore / Delete / Export / Import
const ARCHIVE_DIR = 'archived'

ipcMain.handle('archive-sessions', (_event, projectPath: string, uuids: string[]) => {
  try {
    const archivePath = join(projectPath, ARCHIVE_DIR)
    if (!existsSync(archivePath)) mkdirSync(archivePath, { recursive: true })
    let successCount = 0, failCount = 0
    for (const uid of uuids) {
      const jsonlSrc = join(projectPath, `${uid}.jsonl`)
      const folderSrc = join(projectPath, uid)
      const jsonlDst = join(archivePath, `${uid}.jsonl`)
      const folderDst = join(archivePath, uid)
      try {
        if (existsSync(jsonlSrc)) renameSync(jsonlSrc, jsonlDst)
        if (existsSync(folderSrc)) renameSync(folderSrc, folderDst)
        successCount++
      } catch { failCount++ }
    }
    return { success: true, successCount, failCount }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('restore-sessions', (_event, projectPath: string, uuids: string[]) => {
  try {
    const archivePath = join(projectPath, ARCHIVE_DIR)
    let successCount = 0, failCount = 0
    for (const uid of uuids) {
      const jsonlSrc = join(archivePath, `${uid}.jsonl`)
      const folderSrc = join(archivePath, uid)
      const jsonlDst = join(projectPath, `${uid}.jsonl`)
      const folderDst = join(projectPath, uid)
      try {
        if (existsSync(jsonlSrc)) renameSync(jsonlSrc, jsonlDst)
        if (existsSync(folderSrc)) renameSync(folderSrc, folderDst)
        successCount++
      } catch { failCount++ }
    }
    return { success: true, successCount, failCount }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('delete-sessions', (_event, projectPath: string, uuids: string[]) => {
  try {
    // 判断当前是活跃还是归档
    let dir = projectPath
    const archivePath = join(projectPath, ARCHIVE_DIR)
    let successCount = 0, failCount = 0
    for (const uid of uuids) {
      // 尝试活跃目录
      let jsonlPath = join(dir, `${uid}.jsonl`)
      let folderPath = join(dir, uid)
      // 如果不在活跃目录，尝试归档目录
      if (!existsSync(jsonlPath) && existsSync(archivePath)) {
        jsonlPath = join(archivePath, `${uid}.jsonl`)
        folderPath = join(archivePath, uid)
        dir = archivePath
      }
      try {
        if (existsSync(jsonlPath)) {
          rmSync(jsonlPath, { recursive: true, force: true })
        }
        if (existsSync(folderPath)) {
          rmSync(folderPath, { recursive: true, force: true })
        }
        successCount++
      } catch { failCount++ }
    }
    return { success: true, successCount, failCount }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('delete-project', (_event, projectPath: string) => {
  try {
    rmSync(projectPath, { recursive: true, force: true })
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-archived-sessions', (_event, projectPath: string) => {
  try {
    const archivePath = join(projectPath, ARCHIVE_DIR)
    if (!existsSync(archivePath)) return { success: true, sessions: [] }
    const sessions: any[] = []
    const files = readdirSync(archivePath).filter(f => f.endsWith('.jsonl'))
    for (const file of files) {
      const fullPath = join(archivePath, file)
      const uuid = file.replace('.jsonl', '')
      const stat = statSync(fullPath)
      const title = resolveConversationTitle(fullPath)
      sessions.push({
        uuid,
        title,
        fullPath,
        modifiedTime: stat.mtimeMs,
        createdTime: stat.birthtimeMs
      })
    }
    sessions.sort((a, b) => b.modifiedTime - a.modifiedTime)
    return { success: true, sessions }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('export-sessions', async (_event, projectPath: string, uuids: string[]) => {
  try {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openDirectory'],
      title: '选择导出目录'
    })
    if (result.canceled || !result.filePaths[0]) return { success: false, error: '已取消' }
    const destDir = result.filePaths[0]
    // 导出为 zip：用 PowerShell
    let count = 0
    for (const uid of uuids) {
      const jsonlPath = join(projectPath, `${uid}.jsonl`)
      const folderPath = join(projectPath, uid)
      if (!existsSync(jsonlPath)) continue
      const zipPath = join(destDir, `${uid}.zip`)
      try {
        const ps = `Compress-Archive -Path "${jsonlPath}"${existsSync(folderPath) ? ',"' + folderPath + '"' : ''} -DestinationPath "${zipPath}" -Force`
        require('child_process').execSync(`powershell -Command "${ps}"`, { encoding: 'utf-8' })
        count++
      } catch { /* skip */ }
    }
    return { success: true, count, destDir }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('import-sessions', async (_event, projectPath: string) => {
  try {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'ZIP 文件', extensions: ['zip'] }],
      title: '选择要导入的对话压缩包'
    })
    if (result.canceled || !result.filePaths.length) return { success: false, error: '已取消' }
    let count = 0
    for (const zipPath of result.filePaths) {
      const uid = basename(zipPath, '.zip')
      const jsonlDst = join(projectPath, `${uid}.jsonl`)
      // 跳过已存在的
      if (existsSync(jsonlDst)) continue
      try {
        const ps = `Expand-Archive -Path "${zipPath}" -DestinationPath "${projectPath}" -Force`
        require('child_process').execSync(`powershell -Command "${ps}"`, { encoding: 'utf-8' })
        count++
      } catch { /* skip */ }
    }
    return { success: true, count }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// ════════════════════════════════════════════════
//  IPC Handlers — 高级设置
// ════════════════════════════════════════════════

// Prompt (CLAUDE.md)

/** 解码 Claude Code 项目名 → 真实路径：D--User-work → D:\User\work */
function decodeProjectName(name: string): string {
  const idx = name.indexOf('--')
  if (idx < 1) return name
  const drive = name.slice(0, idx)
  const rest = name.slice(idx + 2).replace(/-/g, '\\')
  return `${drive}:\\${rest}`
}

ipcMain.handle('read-claude-md', (_event, isGlobal: boolean, projectPath?: string) => {
  try {
    let filePath: string
    if (isGlobal) {
      filePath = join(homedir(), '.claude', 'CLAUDE.md')
    } else if (projectPath) {
      const realPath = decodeProjectName(basename(projectPath))
      filePath = join(realPath, 'CLAUDE.md')
    } else {
      return { success: false, error: '项目路径未指定' }
    }

    if (!existsSync(filePath)) {
      return { success: true, content: '', filePath }
    }
    const content = readFileSync(filePath, 'utf-8')
    return { success: true, content, filePath }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('write-claude-md', (_event, isGlobal: boolean, content: string, projectPath?: string) => {
  try {
    let filePath: string
    if (isGlobal) {
      const dir = join(homedir(), '.claude')
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
      filePath = join(dir, 'CLAUDE.md')
    } else if (projectPath) {
      const realPath = decodeProjectName(basename(projectPath))
      const dir = realPath
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
      filePath = join(realPath, 'CLAUDE.md')
    } else {
      return { success: false, error: '项目路径未指定' }
    }

    const dir = dirname(filePath)
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    writeFileSync(filePath, content, 'utf-8')
    return { success: true, filePath }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('delete-claude-md', (_event, isGlobal: boolean, projectPath?: string) => {
  try {
    let filePath: string
    if (isGlobal) {
      filePath = join(homedir(), '.claude', 'CLAUDE.md')
    } else if (projectPath) {
      const realPath = decodeProjectName(basename(projectPath))
      filePath = join(realPath, 'CLAUDE.md')
    } else {
      return { success: false, error: '项目路径未指定' }
    }
    if (existsSync(filePath)) unlinkSync(filePath)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// Memory
ipcMain.handle('list-memories', (_event, isGlobal: boolean, projectPath?: string) => {
  try {
    const memories = listMemories(isGlobal, projectPath)
    return { success: true, memories }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('create-memory', (_event, isGlobal: boolean, name: string, description: string, type: string, body: string, projectPath?: string) => {
  try {
    createMemory(isGlobal, name, description, type as any, body, projectPath)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('update-memory', (_event, isGlobal: boolean, oldName: string, name: string, description: string, type: string, body: string, projectPath?: string) => {
  try {
    updateMemory(isGlobal, oldName, name, description, type as any, body, projectPath)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('delete-memory', (_event, isGlobal: boolean, name: string, projectPath?: string) => {
  try {
    deleteMemory(isGlobal, name, projectPath)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// Hooks
ipcMain.handle('setup-permission-hooks', () => {
  try {
    const hooksDir = join(homedir(), '.claude', 'hooks')
    if (!existsSync(hooksDir)) mkdirSync(hooksDir, { recursive: true })

    // 从 resources 复制脚本到 hooks 目录
    const scripts = ['permission_dialog.py', 'idle_notify.py']
    const resourcesDir = getAppDir()
    for (const s of scripts) {
      const src = join(resourcesDir, s)
      const dst = join(hooksDir, s)
      if (existsSync(src)) {
        try { copyFileSync(src, dst) } catch {}
      }
    }

    // 读取或初始化 settings.json
    const settingsPath = join(homedir(), '.claude', 'settings.json')
    let settings: any = {}
    if (existsSync(settingsPath)) {
      try { settings = JSON.parse(readFileSync(settingsPath, 'utf-8')) } catch { settings = {} }
    }
    if (!settings.hooks) settings.hooks = {}

    // ── 追加 PreToolUse hook（检查是否已存在相同的） ──
    const preToolUseHook = {
      type: 'command',
      command: `python "${join(hooksDir, 'permission_dialog.py')}"`,
      timeout: 30
    }
    if (!settings.hooks['PreToolUse']) settings.hooks['PreToolUse'] = []
    let preGroup = settings.hooks['PreToolUse'].find((g: any) =>
      (g.matcher || '') === '' || (g.matcher || '').includes('Bash'))
    if (!preGroup) {
      preGroup = { matcher: 'Bash|Edit|Write|PowerShell|WebSearch|NotebookEdit|WebFetch', hooks: [] }
      settings.hooks['PreToolUse'].push(preGroup)
    } else {
      // 确保 matcher 包含可能缺失的工具
      let m = preGroup.matcher || ''
      if (!m.includes('PowerShell')) m += '|PowerShell'
      if (!m.includes('WebSearch')) m += '|WebSearch'
      if (!m.includes('NotebookEdit')) m += '|NotebookEdit'
      if (!m.includes('WebFetch')) m += '|WebFetch'
      preGroup.matcher = m
    }
    const preExists = preGroup.hooks.some((h: any) =>
      h.type === 'command' && h.command && h.command.includes('permission_dialog.py'))
    if (!preExists) {
      preGroup.hooks.push(preToolUseHook)
    }

    // ── 追加 Notification hook ──
    const notificationHook = {
      type: 'command',
      command: `python "${join(hooksDir, 'idle_notify.py')}"`,
      timeout: 35
    }
    if (!settings.hooks['Notification']) settings.hooks['Notification'] = []
    let notiGroup = settings.hooks['Notification'].find((g: any) =>
      (g.matcher || '') === 'idle_prompt')
    if (!notiGroup) {
      notiGroup = { matcher: 'idle_prompt', hooks: [] }
      settings.hooks['Notification'].push(notiGroup)
    }
    const notiExists = notiGroup.hooks.some((h: any) =>
      h.type === 'command' && h.command && h.command.includes('idle_notify.py'))
    if (!notiExists) {
      notiGroup.hooks.push(notificationHook)
    }

    writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf-8')
    return { success: true, hooksDir }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('list-hooks', (_event, isGlobal: boolean, projectPath?: string, local?: boolean) => {
  try {
    const hooks = listHooks(isGlobal, projectPath, local)
    return { success: true, hooks }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('create-hook', (_event, isGlobal: boolean, entry: any, projectPath?: string, local?: boolean) => {
  try {
    createHook(isGlobal, entry, projectPath, local)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('update-hook', (_event, isGlobal: boolean, eventName: string, matcher: string, hookIndex: number, entry: any, projectPath?: string, local?: boolean) => {
  try {
    updateHook(isGlobal, eventName, matcher, hookIndex, entry, projectPath, local)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('delete-hook', (_event, isGlobal: boolean, eventName: string, matcher: string, hookIndex: number, projectPath?: string, local?: boolean) => {
  try {
    deleteHook(isGlobal, eventName, matcher, hookIndex, projectPath, local)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// Hook Scripts
ipcMain.handle('list-hook-scripts', (_event, isGlobal: boolean, projectPath?: string) => {
  try {
    const hookDir = isGlobal
      ? join(homedir(), '.claude', 'hooks')
      : join(projectPath || '', '.claude', 'hooks')
    if (!existsSync(hookDir)) return { success: true, scripts: [] }
    const files = readdirSync(hookDir).filter(f => f.endsWith('.py') || f.endsWith('.sh') || f.endsWith('.ps1'))
    const scripts = files.map(f => {
      const fp = join(hookDir, f)
      const stat = statSync(fp)
      return { name: f, path: fp, size: stat.size, modifiedTime: stat.mtimeMs }
    })
    return { success: true, scripts }
  } catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('read-hook-script', (_event, isGlobal: boolean, name: string, projectPath?: string) => {
  try {
    const hookDir = isGlobal
      ? join(homedir(), '.claude', 'hooks')
      : join(projectPath || '', '.claude', 'hooks')
    const fp = join(hookDir, name)
    if (!existsSync(fp)) return { success: true, content: '' }
    return { success: true, content: readFileSync(fp, 'utf-8') }
  } catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('write-hook-script', (_event, isGlobal: boolean, name: string, content: string, projectPath?: string) => {
  try {
    const hookDir = isGlobal
      ? join(homedir(), '.claude', 'hooks')
      : join(projectPath || '', '.claude', 'hooks')
    if (!existsSync(hookDir)) mkdirSync(hookDir, { recursive: true })
    writeFileSync(join(hookDir, name), content, 'utf-8')
    return { success: true }
  } catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('import-hook-script', async (_event, isGlobal: boolean, projectPath?: string) => {
  try {
    const hookDir = isGlobal
      ? join(homedir(), '.claude', 'hooks')
      : join(projectPath || '', '.claude', 'hooks')
    if (!existsSync(hookDir)) mkdirSync(hookDir, { recursive: true })

    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: '脚本文件', extensions: ['py', 'sh', 'ps1', 'js', 'rb', 'bat'] }],
      title: '选择要导入的脚本'
    })
    if (result.canceled || !result.filePaths.length) return { success: false, error: '已取消' }
    let count = 0
    for (const src of result.filePaths) {
      try {
        const name = basename(src)
        copyFileSync(src, join(hookDir, name))
        count++
      } catch { /* skip */ }
    }
    return { success: true, count }
  } catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('delete-hook-script', (_event, isGlobal: boolean, name: string, projectPath?: string) => {
  try {
    const hookDir = isGlobal
      ? join(homedir(), '.claude', 'hooks')
      : join(projectPath || '', '.claude', 'hooks')
    const fp = join(hookDir, name)
    if (existsSync(fp)) unlinkSync(fp)
    return { success: true }
  } catch (e: any) { return { success: false, error: e.message } }
})

// Skills
ipcMain.handle('list-skills', (_event, isGlobal: boolean, projectPath?: string) => {
  try {
    const skills = listSkills(isGlobal, projectPath)
    return { success: true, skills }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('create-skill', (_event, isGlobal: boolean, name: string, fm: any, body: string, projectPath?: string) => {
  try {
    createSkill(isGlobal, name, fm, body, projectPath)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('read-skill', (_event, isGlobal: boolean, name: string, projectPath?: string) => {
  try {
    const result = readSkill(isGlobal, name, projectPath)
    return { success: true, ...(result || { fm: {}, body: '', files: [] }) }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('update-skill', (_event, isGlobal: boolean, name: string, fm: any, body: string, projectPath?: string) => {
  try {
    updateSkill(isGlobal, name, fm, body, projectPath)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('delete-skill', (_event, isGlobal: boolean, name: string, projectPath?: string) => {
  try {
    deleteSkill(isGlobal, name, projectPath)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('open-skills-dir', (_event, isGlobal: boolean, projectPath?: string) => {
  try {
    const dir = openSkillsDir(isGlobal, projectPath)
    shell.openPath(dir)
    return { success: true, dir }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// Plugins
ipcMain.handle('list-plugins', () => {
  try {
    const plugins = listPlugins()
    return { success: true, plugins }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('install-plugin', async (_event, name: string, scope: string) => {
  return installPlugin(name, scope)
})

ipcMain.handle('uninstall-plugin', async (_event, name: string, scope: string) => {
  return uninstallPlugin(name, scope)
})

ipcMain.handle('toggle-plugin', async (_event, name: string, enable: boolean, scope: string) => {
  return togglePlugin(name, enable, scope)
})

ipcMain.handle('update-plugin', async (_event, name: string) => {
  return updatePlugin(name)
})

// 市场管理
ipcMain.handle('list-marketplaces', () => {
  try { return { success: true, marketplaces: listMarketplaces() } }
  catch (e: any) { return { success: false, message: e.message } }
})

ipcMain.handle('add-marketplace', async (_event, repo: string) => {
  return addMarketplace(repo)
})

ipcMain.handle('remove-marketplace', async (_event, name: string) => {
  return removeMarketplace(name)
})

ipcMain.handle('update-marketplace', async (_event, name: string) => {
  return updateMarketplace(name)
})

ipcMain.handle('create-plugin', async (_event, opts: { targetPath: string; name: string; description?: string; version?: string; author?: string }) => {
  try {
    const baseDir = join(opts.targetPath, opts.name)
    if (existsSync(baseDir)) return { success: false, message: '目录已存在' }
    mkdirSync(join(baseDir, '.claude-plugin'), { recursive: true })
    const manifest: any = {
      name: opts.name,
      description: opts.description || '',
      version: opts.version || '1.0.0'
    }
    if (opts.author) manifest.author = { name: opts.author }
    writeFileSync(join(baseDir, '.claude-plugin', 'plugin.json'), JSON.stringify(manifest, null, 2), 'utf-8')
    // 创建基础目录结构
    mkdirSync(join(baseDir, 'skills'), { recursive: true })
    mkdirSync(join(baseDir, 'hooks'), { recursive: true })
    writeFileSync(join(baseDir, 'hooks', '.gitkeep'), '', 'utf-8')
    return { success: true, path: baseDir }
  } catch (e: any) {
    return { success: false, message: e.message }
  }
})

// MCP 管理
ipcMain.handle('list-mcp', () => {
  try { return { success: true, servers: listMcpServers() } }
  catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('add-mcp', async (_event, opts: any) => {
  return addMcpServer(opts)
})

ipcMain.handle('remove-mcp', async (_event, name: string) => {
  return removeMcpServer(name)
})

// 一键在 Claude Code 中打开会话
ipcMain.handle('run-diagnostics', async () => {
  return runDiagnostics()
})

// 备份/还原
ipcMain.handle('get-claude-info', () => {
  return { contents: getClaudeContents(), backups: listBackups(), ...getClaudeDirSize() }
})

ipcMain.handle('create-backup', (_event, customName?: string) => {
  return createBackup(customName)
})

ipcMain.handle('restore-backup', (_event, filename: string) => {
  return restoreBackup(filename)
})

ipcMain.handle('delete-backup', (_event, filename: string) => {
  return deleteBackup(filename)
})

ipcMain.handle('export-backup', async (_event, filename: string) => {
  const result = await dialog.showSaveDialog(mainWindow!, {
    title: '导出备份',
    defaultPath: filename,
    filters: [{ name: 'ZIP 文件', extensions: ['zip'] }]
  })
  if (result.canceled || !result.filePath) return { success: false, message: '已取消' }
  const destDir = require('path').dirname(result.filePath)
  const destFilename = require('path').basename(result.filePath)
  return exportBackup(filename, destDir, destFilename)
})

// 软件设置
ipcMain.handle('get-app-settings', () => {
  return { closeToTray: getCloseToTray() }
})


/** 在桌面创建 Claude Code 快捷方式（搜索 claude.exe + 注册表桌面路径） */
async function createClaudeShortcutOnDesktop(): Promise<{ success: boolean; error?: string; path?: string; existed?: boolean }> {
  try {
    // 从注册表读取真实的桌面路径
    let desktop = join(homedir(), 'Desktop')
    try {
      const reg = execSync(
        `powershell -Command "(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders' -Name 'Desktop').Desktop"`,
        { encoding: 'utf-8', timeout: 5000 }
      ).trim()
      if (reg && existsSync(reg)) desktop = reg
    } catch {}
    const icoPath = join(getAppDir(), 'claude.ico')

    // 1. 先找项目中的 claude.exe
    let claudeExe = join(getAppDir(), 'claude.exe')
    if (!existsSync(claudeExe)) {
      // 2. 全局搜索 where claude
      try {
        const where = execSync('where claude', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim().split('\n')[0]
        if (existsSync(where)) claudeExe = where
      } catch {
        return { success: false, error: '找不到 claude.exe。请确认 Claude Code 已安装。' }
      }
    }

    const lnkPath = join(desktop, 'ClaudeCode.lnk')
    if (existsSync(lnkPath)) return { success: true, path: lnkPath, existed: true }

    // 异步创建快捷方式
    await new Promise<void>((resolve, reject) => {
      const ps = [
        `$ws = New-Object -ComObject WScript.Shell`,
        `$s = $ws.CreateShortcut('${lnkPath}')`,
        `$s.TargetPath = '${claudeExe}'`,
        `$s.IconLocation = '${icoPath}'`,
        `$s.WorkingDirectory = '${homedir()}'`,
        `$s.Save()`
      ].join('; ')
      exec(`powershell -Command "${ps}"`, { timeout: 10000 }, (err) => {
        if (err) reject(err)
        else resolve()
      })
    })
    return { success: true, path: lnkPath }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
}

ipcMain.handle('create-claude-shortcut', async () => {
  return createClaudeShortcutOnDesktop()
})

ipcMain.handle('set-close-to-tray', (_event, enable: boolean) => {
  closeToTray = enable
  setCfgCloseToTray(enable)
  if (!enable && tray) { tray.destroy(); tray = null }
  return { success: true }
})

// 终端偏好
ipcMain.handle('get-terminal-pref', () => {
  return getTerminalPref()
})

ipcMain.handle('set-terminal-pref', (_event, pref: string) => {
  setTerminalPref(pref)
  return { success: true }
})

ipcMain.handle('set-pending-terminal-dir', (_event, dir: string) => {
  pendingTerminalDir = dir
})

ipcMain.handle('get-pending-terminal-dir', () => {
  const d = pendingTerminalDir
  pendingTerminalDir = null
  return d
})

// 更新/卸载
ipcMain.handle('get-claude-versions', async () => {
  const current = getCurrentVersion()
  const { version: latest, networkError, errorDetail } = await getLatestVersion()
  return { current, latest, networkError, errorDetail: errorDetail || '' }
})

ipcMain.handle('check-network', async () => {
  return checkNetworkAccess()
})

ipcMain.handle('cancel-update', () => {
  cancelUpdate()
  return { success: true }
})

ipcMain.handle('update-claude', async () => {
  return downloadAndUpdate((downloaded, total) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-progress', { downloaded, total })
    }
  })
})

ipcMain.handle('uninstall-claude', () => {
  return uninstallClaude()
})

// 分步卸载 handlers
ipcMain.handle('cleanup-env-vars', () => cleanupEnvVars())
ipcMain.handle('cleanup-claude-dir', () => cleanupClaudeDir())
ipcMain.handle('cleanup-claude-exe', () => cleanupClaudeExe())
ipcMain.handle('cleanup-path', () => cleanupPath())

// 创建 CCDS Helper 快捷方式
ipcMain.handle('create-ccds-shortcut', async () => {
  try {
    let desktop = join(homedir(), 'Desktop')
    try {
      const reg = execSync(
        `powershell -Command "(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders' -Name 'Desktop').Desktop"`,
        { encoding: 'utf-8', timeout: 5000 }
      ).trim()
      if (reg && existsSync(reg)) desktop = reg
    } catch {}
    const helperExe = app.getPath('exe')
    const appDir = getAppDir()
    const helperIcon = join(appDir, 'CCDS helper.ico')
    const lnkPath = join(desktop, 'CCDSHelper.lnk')
    if (existsSync(lnkPath)) return { success: true, path: lnkPath, existed: true }

    await new Promise<void>((resolve, reject) => {
      const ps = [
        `$ws = New-Object -ComObject WScript.Shell`,
        `$s = $ws.CreateShortcut('${lnkPath}')`,
        `$s.TargetPath = '${helperExe}'`,
        `$s.IconLocation = '${helperIcon}'`,
        `$s.WorkingDirectory = '${homedir()}'`,
        `$s.Save()`
      ].join('; ')
      exec(`powershell -Command "${ps}"`, { timeout: 10000 }, (err) => {
        if (err) reject(err)
        else resolve()
      })
    })
    return { success: true, path: lnkPath }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// 获取备份目录
function getBackupDir(): string {
  const base = app.isPackaged ? join(process.resourcesPath!, '..') : join(__dirname, '..', '..')
  const dir = join(base, 'backups')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

ipcMain.handle('open-backup-folder', () => {
  const dir = getBackupDir()
  shell.openPath(dir)
})

ipcMain.handle('open-homedir', () => {
  shell.openPath(homedir())
})

ipcMain.handle('open-claude-exe-dir', () => {
  try {
    const whereResult = execSync('where claude', { encoding: 'utf-8', timeout: 5000, env: { ...process.env } }).trim().split('\n')[0].trim()
    if (whereResult && existsSync(whereResult)) {
      const dir = whereResult.substring(0, whereResult.lastIndexOf('\\'))
      shell.openPath(dir)
      return { success: true, dir }
    }
  } catch {}
  // fallback: 尝试打开 resources 目录
  const fallback = getAppDir()
  if (fallback) shell.openPath(fallback)
  return { success: false }
})

// 一键修复：下载 claude.exe
ipcMain.handle('download-claude-exe', async () => {
  return new Promise((resolve) => {
    const destDir = getAppDir()
    if (!existsSync(destDir)) mkdirSync(destDir, { recursive: true })
    const zipPath = join(destDir, 'claude-tmp.zip')
    exec(`powershell -Command "Invoke-WebRequest -Uri '${'https://github.com/anthropics/claude-code/releases/latest/download/claude-win32-x64.zip'}' -OutFile '${zipPath}' -UseBasicParsing"`, { timeout: 300000 }, (err) => {
      if (err) return resolve({ success: false, message: '下载失败: ' + err.message })
      exec(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${destDir}' -Force"`, { timeout: 60000 }, (err2) => {
        try { if (existsSync(zipPath)) require('fs').unlinkSync(zipPath) } catch {}
        if (err2) return resolve({ success: false, message: '解压失败' })
        // 找 exe 并移到正确位置
        const exe = findExeInDir(destDir)
        if (exe && exe !== join(destDir, 'claude.exe')) {
          try { require('fs').renameSync(exe, join(destDir, 'claude.exe')) } catch {}
        }
        resolve({ success: true, message: 'claude.exe 已下载' })
      })
    })
    function findExeInDir(dir: string): string | null {
      const { readdirSync, statSync } = require('fs')
      const { join } = require('path')
      try {
        for (const item of readdirSync(dir, { withFileTypes: true })) {
          const fp = join(dir, item.name)
          if (item.isDirectory()) {
            const found = findExeInDir(fp)
            if (found) return found
          } else if (item.name.toLowerCase() === 'claude.exe') return fp
        }
      } catch {}
      return null
    }
  })
})

// 一键修复：设置环境变量
// 终端
ipcMain.handle('start-terminal', () => {
  if (mainWindow) createTerminal(mainWindow)
  return getTerminalState()
})

ipcMain.handle('terminal-input', (_event, data: string) => {
  writeToTerminal(data)
})

ipcMain.handle('terminal-resize', (_event, cols: number, rows: number) => {
  resizeTerminal(cols, rows)
})

ipcMain.handle('terminal-restart', (_event, dir: string, cols?: number, rows?: number) => {
  restartInDir(dir)
  if (mainWindow) createTerminal(mainWindow, cols, rows)
})

ipcMain.handle('terminal-state', () => {
  return getTerminalState()
})

ipcMain.handle('terminal-set-resume', (_event, id: string) => {
  setPendingResume(id)
})

ipcMain.handle('select-dir', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, { properties: ['openDirectory'] })
  return result.canceled ? null : result.filePaths[0]
})

// Output Styles
function parseStyleFrontmatter(raw: string): { fm: Record<string, any>; body: string } {
  const m = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/)
  if (!m) return { fm: {}, body: raw }
  const fm: Record<string, any> = {}
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([a-zA-Z_-]+):\s*(.*)/)
    if (kv) {
      const v = kv[2].trim()
      fm[kv[1]] = v === 'true' ? true : v === 'false' ? false : v
    }
  }
  return { fm, body: raw.slice(m[0].length) }
}

function serializeStyleFrontmatter(fm: Record<string, any>, body: string): string {
  const keys = Object.keys(fm).filter(k => fm[k] != null && fm[k] !== '')
  if (keys.length === 0) return body
  const lines = keys.map(k => {
    const v = fm[k]
    return `${k}: ${typeof v === 'boolean' ? v : v}`
  })
  return '---\n' + lines.join('\n') + '\n---\n\n' + body
}

ipcMain.handle('list-styles', (_event, isGlobal: boolean, projectPath?: string) => {
  try {
    const dir = isGlobal ? join(homedir(), '.claude', 'output-styles') : join(projectPath || '', '.claude', 'output-styles')
    if (!existsSync(dir)) return { success: true, styles: [] }
    const styles = readdirSync(dir).filter(f => f.endsWith('.md')).map(f => {
      const fp = join(dir, f); const s = statSync(fp)
      const raw = readFileSync(fp, 'utf-8')
      const { fm } = parseStyleFrontmatter(raw)
      return { name: f.replace('.md', ''), path: fp, size: s.size, time: s.mtime.toLocaleString('zh-CN'), description: fm.description || '' }
    })
    return { success: true, styles }
  } catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('read-style', (_event, isGlobal: boolean, name: string, projectPath?: string) => {
  try {
    const dir = isGlobal ? join(homedir(), '.claude', 'output-styles') : join(projectPath || '', '.claude', 'output-styles')
    const p = join(dir, name + '.md')
    const raw = existsSync(p) ? readFileSync(p, 'utf-8') : ''
    const { fm, body } = parseStyleFrontmatter(raw)
    return { success: true, content: body, fm }
  } catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('write-style', (_event, isGlobal: boolean, name: string, content: string, projectPath?: string, fm?: Record<string, any>) => {
  try {
    const dir = isGlobal ? join(homedir(), '.claude', 'output-styles') : join(projectPath || '', '.claude', 'output-styles')
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    const final = fm ? serializeStyleFrontmatter(fm, content) : content
    writeFileSync(join(dir, name + '.md'), final, 'utf-8')
    return { success: true }
  } catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('delete-style', (_event, isGlobal: boolean, name: string, projectPath?: string) => {
  try {
    const dir = isGlobal ? join(homedir(), '.claude', 'output-styles') : join(projectPath || '', '.claude', 'output-styles')
    unlinkSync(join(dir, name + '.md'))
    return { success: true }
  } catch (e: any) { return { success: false, error: e.message } }
})

// Keybindings
ipcMain.handle('read-keybindings', () => {
  try {
    const p = join(homedir(), '.claude', 'keybindings.json')
    return { success: true, content: existsSync(p) ? readFileSync(p, 'utf-8') : '{\n  \n}' }
  } catch (e: any) { return { success: false, error: e.message } }
})

ipcMain.handle('write-keybindings', (_event, content: string) => {
  try {
    const dir = join(homedir(), '.claude')
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    JSON.parse(content)
    writeFileSync(join(dir, 'keybindings.json'), content, 'utf-8')
    return { success: true }
  } catch (e: any) { return { success: false, error: e.message || 'JSON 格式错误' } }
})

ipcMain.handle('setup-env-vars', (_event, apiKey: string, model: string) => {
  try {
    // 写注册表
    execSync(`setx ANTHROPIC_AUTH_TOKEN "${apiKey}"`, { encoding: 'utf-8' })
    execSync(`setx ANTHROPIC_MODEL "${model}"`, { encoding: 'utf-8' })
    execSync(`setx ANTHROPIC_BASE_URL "https://api.deepseek.com/anthropic"`, { encoding: 'utf-8' })
    execSync(`setx CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC "1"`, { encoding: 'utf-8' })
    return { success: true, message: '环境变量已设置' }
  } catch (e: any) {
    return { success: false, message: e.message }
  }
})

ipcMain.handle('open-in-claude', (_event, sessionId: string, cwd: string) => {
  const batPath = join(cwd, `.resume-${sessionId.slice(0, 8)}.bat`)
  const bat = `@echo off\r\ncd /d ${cwd}\r\nclaude --resume ${sessionId}\r\ndel "%~f0"\r\n`
  writeFileSync(batPath, bat, 'utf-8')
  exec(`start "" "${batPath}"`, { shell: 'cmd.exe' })
  return { success: true }
})

// 读取命令讲解 HTML
ipcMain.handle('read-command-list', () => {
  try {
    const htmlPath = app.isPackaged ? join(process.resourcesPath || '', 'CommandList.html') : join(__dirname, '../../resources/CommandList.html')
    if (!existsSync(htmlPath)) return { success: false, error: '文件不存在' }
    return { success: true, content: readFileSync(htmlPath, 'utf-8') }
  } catch (e: any) { return { success: false, error: e.message } }
})

// ════════════════════════════════════════════════
//  IPC Handlers — 模型/接口设置
// ════════════════════════════════════════════════

ipcMain.handle('get-current-model', () => {
  try {
    const model = getCurrentModel()
    const baseUrl = readUserEnv('ANTHROPIC_BASE_URL') || 'https://api.deepseek.com/anthropic'
    return { success: true, model, baseUrl }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('set-model', async (_event, model: string) => {
  try {
    await setModel(model)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('get-api-key', () => {
  try {
    const key = getApiKey()
    return { success: true, key }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('set-api-key', async (_event, key: string) => {
  try {
    await setApiKey(key)
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

// 获取项目目录列表（用于高级设置中选项目）
ipcMain.handle('get-claude-projects', () => {
  try {
    const projects = getProjects()
    return { success: true, projects: projects.map(p => ({ name: p.name, path: p.path })) }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
})

ipcMain.handle('open-external', (_event, url: string) => {
  shell.openExternal(url)
})

ipcMain.handle('get-app-icon', () => {
  try {
    const iconPath = app.isPackaged ? join(process.resourcesPath || '', 'CCDS helper.png') : join(__dirname, '../../resources/CCDS helper.png')
    const buf = readFileSync(iconPath)
    return `data:image/png;base64,${buf.toString('base64')}`
  } catch { return '' }
})

// ════════════════════════════════════════════════
//  App Lifecycle
// ════════════════════════════════════════════════

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  app.setAppUserModelId('com.ccds.helper')

  // 首次启动自动创建桌面快捷方式
  try {
    let desktop = join(homedir(), 'Desktop')
    try {
      const reg = execSync(
        `powershell -Command "(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders' -Name 'Desktop').Desktop"`,
        { encoding: 'utf-8', timeout: 5000 }
      ).trim()
      if (reg && existsSync(reg)) desktop = reg
    } catch {}
    const lnkPath = join(desktop, 'CCDSHelper.lnk')
    if (!existsSync(lnkPath)) {
      const helperExe = app.getPath('exe')
      const appDir = getAppDir()
      const iconPath = join(appDir, 'CCDS helper.ico')
      if (!existsSync(iconPath)) {
        // fallback to png
      }
      const ps = [
        `$ws = New-Object -ComObject WScript.Shell`,
        `$s = $ws.CreateShortcut('${lnkPath}')`,
        `$s.TargetPath = '${helperExe}'`,
        `$s.IconLocation = '${existsSync(iconPath) ? iconPath : join(appDir, 'CCDS helper.png')}'`,
        `$s.WorkingDirectory = '${homedir()}'`,
        `$s.Save()`
      ].join('; ')
      execSync(`powershell -Command "${ps}"`, { encoding: 'utf-8', timeout: 10000 })
    }
  } catch {}

  // 注册自定义协议，用于加载 resources 目录下的文件（如 CommandList.html）
  protocol.registerFileProtocol('app-resource', (request, cb) => {
    const filePath = request.url.replace('app-resource://', '')
    const base = app.isPackaged ? (process.resourcesPath || '') : join(__dirname, '../../resources')
    try { cb({ path: join(base, filePath) }) }
    catch { cb({ error: -2 }) }
  })
  createWindow()
})

app.on('window-all-closed', () => {
  killTerminal()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  killTerminal()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})
