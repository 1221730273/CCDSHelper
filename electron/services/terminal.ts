import { IPty, spawn } from 'node-pty'
import { BrowserWindow } from 'electron'
import { homedir } from 'os'
import { existsSync } from 'fs'

let ptyProcess: IPty | null = null
let currentDir: string = homedir()
let isAlive = false
let pendingResumeId: string | null = null

export function createTerminal(win: BrowserWindow, cols?: number, rows?: number): void {
  // 如果没传 session ID 且 PTY 活着，复用
  if (!pendingResumeId && isAlive && ptyProcess) {
    win.webContents.send('terminal-state', { dir: currentDir, alive: true })
    return
  }

  killPTYOnly()

  const shell = process.platform === 'win32' ? 'cmd.exe' : 'bash'
  ptyProcess = spawn(shell, [], {
    name: 'xterm-256color', cols: cols ?? 120, rows: rows ?? 30,
    cwd: currentDir,
    env: { ...process.env, TERM: 'xterm-256color' }
  })

  isAlive = true

  ptyProcess.onData((data: string) => {
    if (win && !win.isDestroyed()) win.webContents.send('terminal-data', data)
  })

  const cmd = pendingResumeId ? `claude --resume ${pendingResumeId}\r` : 'claude\r'
  pendingResumeId = null
  // 等终端 fit 完成再启动 Claude
  setTimeout(() => { if (ptyProcess && isAlive) ptyProcess.write(cmd) }, 1000)

  win.webContents.send('terminal-state', { dir: currentDir, alive: true })
}

export function writeToTerminal(data: string): void {
  if (ptyProcess && isAlive) ptyProcess.write(data)
}

export function resizeTerminal(cols: number, rows: number): void {
  try {
    if (ptyProcess && isAlive) ptyProcess.resize(cols, rows)
  } catch {}
}

export function killTerminal(): void {
  killPTYOnly()
  isAlive = false
}

function killPTYOnly(): void {
  if (ptyProcess) {
    try { ptyProcess.kill() } catch {}
    ptyProcess = null
  }
}

export function getTerminalState(): { dir: string; alive: boolean } {
  return { dir: currentDir, alive: isAlive }
}


export function setPendingResume(id: string): void {
  pendingResumeId = id
}

export function restartInDir(dir: string): void {
  if (!existsSync(dir)) return
  killPTYOnly()
  isAlive = false
  currentDir = dir
}
