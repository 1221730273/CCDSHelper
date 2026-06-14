/// <reference types="vite/client" />

interface ElectronAPI {
  detectClaude: () => Promise<{ installed: boolean; claudeDir: string; projectsDir: string; userName: string }>
  deployClaude: (config: { apiKey: string; model: string }) => Promise<{ success: boolean; error?: string; batPath?: string; desktopShortcut?: boolean }>
  getDeepSeekModels: (apiKey?: string) => Promise<{ success: boolean; models?: { id: string }[]; error?: string }>
  getDeepSeekBalance: (apiKey?: string) => Promise<{ success: boolean; balance?: any; error?: string }>
  getOverview: () => Promise<{ success: boolean; projectCount?: number; sessionCount?: number; tokenOverview?: any; error?: string }>
  getTokenTrends: (days: number) => Promise<{ success: boolean; days?: any[]; totalInput?: number; totalOutput?: number; totalCacheRead?: number; avgCacheHitRate?: number; error?: string }>
  getRecentSessions: (count: number) => Promise<{ success: boolean; sessions?: any[]; error?: string }>
  getProjectList: () => Promise<{ success: boolean; projects?: any[]; error?: string }>
  getSessionList: (projectPath: string) => Promise<{ success: boolean; sessions?: any[]; error?: string }>
  getSessionDetail: (jsonlPath: string) => Promise<{ success: boolean; detail?: any; error?: string }>
  renameSession: (projectPath: string, uuid: string, newTitle: string) => Promise<{ success: boolean; error?: string }>
  getProjectTokenStats: (projectPath: string) => Promise<{ success: boolean; stats?: any; error?: string }>
  archiveSessions: (projectPath: string, uuids: string[]) => Promise<{ success: boolean; successCount?: number; failCount?: number; error?: string }>
  restoreSessions: (projectPath: string, uuids: string[]) => Promise<{ success: boolean; successCount?: number; failCount?: number; error?: string }>
  deleteSessions: (projectPath: string, uuids: string[]) => Promise<{ success: boolean; successCount?: number; failCount?: number; error?: string }>
  exportSessions: (projectPath: string, uuids: string[]) => Promise<{ success: boolean; count?: number; destDir?: string; error?: string }>
  importSessions: (projectPath: string) => Promise<{ success: boolean; count?: number; error?: string }>
  getArchivedSessions: (projectPath: string) => Promise<{ success: boolean; sessions?: any[]; error?: string }>
  deleteProject: (projectPath: string) => Promise<{ success: boolean; error?: string }>
  readClaudeMd: (isGlobal: boolean, projectPath?: string) => Promise<{ success: boolean; content?: string; filePath?: string; error?: string }>
  writeClaudeMd: (isGlobal: boolean, content: string, projectPath?: string) => Promise<{ success: boolean; filePath?: string; error?: string }>
  deleteClaudeMd: (isGlobal: boolean, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  listMemories: (isGlobal: boolean, projectPath?: string) => Promise<{ success: boolean; memories?: any[]; error?: string }>
  createMemory: (isGlobal: boolean, name: string, description: string, type: string, body: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  updateMemory: (isGlobal: boolean, oldName: string, name: string, description: string, type: string, body: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  deleteMemory: (isGlobal: boolean, name: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  listHooks: (isGlobal: boolean, projectPath?: string, local?: boolean) => Promise<{ success: boolean; hooks?: any[]; error?: string }>
  setupPermissionHooks: () => Promise<{ success: boolean; hooksDir?: string; error?: string }>
  createHook: (isGlobal: boolean, entry: any, projectPath?: string, local?: boolean) => Promise<{ success: boolean; error?: string }>
  updateHook: (isGlobal: boolean, eventName: string, matcher: string, hookIndex: number, entry: any, projectPath?: string, local?: boolean) => Promise<{ success: boolean; error?: string }>
  deleteHook: (isGlobal: boolean, eventName: string, matcher: string, hookIndex: number, projectPath?: string, local?: boolean) => Promise<{ success: boolean; error?: string }>
  listHookScripts: (isGlobal: boolean, projectPath?: string) => Promise<{ success: boolean; scripts?: { name: string; path: string; size: number; modifiedTime: number }[]; error?: string }>
  readHookScript: (isGlobal: boolean, name: string, projectPath?: string) => Promise<{ success: boolean; content?: string; error?: string }>
  writeHookScript: (isGlobal: boolean, name: string, content: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  deleteHookScript: (isGlobal: boolean, name: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  importHookScript: (isGlobal: boolean, projectPath?: string) => Promise<{ success: boolean; count?: number; error?: string }>
  listSkills: (isGlobal: boolean, projectPath?: string) => Promise<{ success: boolean; skills?: any[]; error?: string }>
  createSkill: (isGlobal: boolean, name: string, fm: any, body: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  readSkill: (isGlobal: boolean, name: string, projectPath?: string) => Promise<{ success: boolean; fm?: any; body?: string; files?: string[]; error?: string }>
  updateSkill: (isGlobal: boolean, name: string, fm: any, body: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  deleteSkill: (isGlobal: boolean, name: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  openSkillsDir: (isGlobal: boolean, projectPath?: string) => Promise<{ success: boolean; dir?: string; error?: string }>
  listPlugins: () => Promise<{ success: boolean; plugins?: any[]; error?: string }>
  installPlugin: (name: string, scope: string) => Promise<{ success: boolean; message: string }>
  uninstallPlugin: (name: string, scope?: string) => Promise<{ success: boolean; message: string }>
  togglePlugin: (name: string, enable: boolean, scope?: string) => Promise<{ success: boolean; message: string }>
  updatePlugin: (name: string) => Promise<{ success: boolean; message: string }>
  createPlugin: (opts: { targetPath: string; name: string; description?: string; version?: string; author?: string }) => Promise<{ success: boolean; path?: string; message?: string }>
  listMarketplaces: () => Promise<{ success: boolean; marketplaces?: any[]; message?: string }>
  addMarketplace: (repo: string) => Promise<{ success: boolean; message: string }>
  removeMarketplace: (name: string) => Promise<{ success: boolean; message: string }>
  updateMarketplace: (name: string) => Promise<{ success: boolean; message: string }>
  listMcp: () => Promise<{ success: boolean; servers?: any[]; error?: string }>
  addMcp: (opts: any) => Promise<{ success: boolean; message: string }>
  removeMcp: (name: string) => Promise<{ success: boolean; message: string }>
  openInClaude: (sessionId: string, cwd: string) => Promise<{ success: boolean; error?: string }>
  runDiagnostics: () => Promise<{ label: string; status: 'pass' | 'fail' | 'warn'; detail: string }[]>
  getClaudeInfo: () => Promise<{ contents: { name: string; isDir: boolean; desc: string }[]; backups: { name: string; size: number; time: string }[]; sizeMB: number; exists: boolean }>
  createBackup: (customName?: string) => Promise<{ success: boolean; path?: string; size?: number; message?: string }>
  restoreBackup: (filename: string) => Promise<{ success: boolean; message: string }>
  deleteBackup: (filename: string) => Promise<{ success: boolean; message: string }>
  exportBackup: (filename: string) => Promise<{ success: boolean; message: string }>
  openBackupFolder: () => Promise<void>
  openHomedir: () => Promise<void>
  getAppSettings: () => Promise<{ closeToTray: boolean }>
  setCloseToTray: (enable: boolean) => Promise<{ success: boolean }>
  createClaudeShortcut: () => Promise<{ success: boolean; path?: string; existed?: boolean; error?: string }>
  getClaudeVersions: () => Promise<{ current: string; latest: string; networkError: boolean; errorDetail?: string }>
  updateClaude: () => Promise<{ success: boolean; message: string; version?: string }>
  checkNetwork: () => Promise<boolean>
  cancelUpdate: () => Promise<{ success: boolean }>
  uninstallClaude: () => Promise<{ success: boolean; message: string }>
  cleanupEnvVars: () => Promise<{ success: boolean; message: string }>
  cleanupClaudeDir: () => Promise<{ success: boolean; message: string }>
  cleanupClaudeExe: () => Promise<{ success: boolean; message: string }>
  cleanupPath: () => Promise<{ success: boolean; message: string }>
  createCcdsShortcut: () => Promise<{ success: boolean; path?: string; existed?: boolean; error?: string }>
  downloadClaudeExe: () => Promise<{ success: boolean; message: string }>
  onUpdateProgress: (cb: (data: { downloaded: number; total: number }) => void) => void
  removeUpdateProgressListener: () => void
  setupEnvVars: (apiKey: string, model: string) => Promise<{ success: boolean; message: string }>
  startTerminal: () => Promise<{ dir: string; alive: boolean } | void>
  terminalInput: (data: string) => Promise<void>
  terminalResize: (cols: number, rows: number) => Promise<void>
  terminalRestart: (dir: string, cols?: number, rows?: number) => Promise<void>
  getTerminalState: () => Promise<{ dir: string; alive: boolean }>
  onTerminalData: (cb: (data: string) => void) => void
  removeTerminalListener: () => void
  selectDir: () => Promise<string | null>
  getTerminalPref: () => Promise<string>
  setTerminalPref: (pref: string) => Promise<void>
  setPendingTerminalDir: (dir: string) => Promise<void>
  getPendingTerminalDir: () => Promise<string | null>
  terminalSetResume: (id: string) => Promise<void>
  listStyles: (isGlobal: boolean, projectPath?: string) => Promise<{ success: boolean; styles?: any[]; error?: string }>
  readStyle: (isGlobal: boolean, name: string, projectPath?: string) => Promise<{ success: boolean; content?: string; fm?: Record<string, any>; error?: string }>
  writeStyle: (isGlobal: boolean, name: string, content: string, projectPath?: string, fm?: Record<string, any>) => Promise<{ success: boolean; error?: string }>
  deleteStyle: (isGlobal: boolean, name: string, projectPath?: string) => Promise<{ success: boolean; error?: string }>
  readKeybindings: () => Promise<{ success: boolean; content?: string; error?: string }>
  writeKeybindings: (content: string) => Promise<{ success: boolean; error?: string }>
  getCurrentModel: () => Promise<{ success: boolean; model?: string; baseUrl?: string; error?: string }>
  setModel: (model: string) => Promise<{ success: boolean; error?: string }>
  getApiKey: () => Promise<{ success: boolean; key?: string; error?: string }>
  setApiKey: (key: string) => Promise<{ success: boolean; error?: string }>
  getClaudeProjects: () => Promise<{ success: boolean; projects?: { name: string; path: string }[]; error?: string }>
  getAppIcon: () => Promise<string>
  openExternal: (url: string) => Promise<void>
  readCommandList: () => Promise<{ success: boolean; content?: string; error?: string }>
  openClaudeExeDir: () => Promise<void>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}

export {}
