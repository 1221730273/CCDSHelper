import { contextBridge, ipcRenderer } from 'electron'

// 终端数据监听
function onTerminalData(callback: (data: string) => void) {
  ipcRenderer.on('terminal-data', (_event, data: string) => callback(data))
}
function removeTerminalListener() {
  ipcRenderer.removeAllListeners('terminal-data')
}

const electronAPI = {
  // 部署
  detectClaude: () => ipcRenderer.invoke('detect-claude'),
  deployClaude: (config: { apiKey: string; model: string }) =>
    ipcRenderer.invoke('deploy-claude', config),
  getDeepSeekModels: (apiKey?: string) => ipcRenderer.invoke('get-deepseek-models', apiKey),
  getDeepSeekBalance: (apiKey?: string) => ipcRenderer.invoke('get-deepseek-balance', apiKey),

  // 仪表盘
  getOverview: () => ipcRenderer.invoke('get-overview'),
  getTokenTrends: (days: number) => ipcRenderer.invoke('get-token-trends', days),
  getRecentSessions: (count: number) => ipcRenderer.invoke('get-recent-sessions', count),

  // 项目会话管理
  getProjectList: () => ipcRenderer.invoke('get-project-list'),
  getSessionList: (projectPath: string) => ipcRenderer.invoke('get-session-list', projectPath),
  getSessionDetail: (jsonlPath: string) => ipcRenderer.invoke('get-session-detail', jsonlPath),
  renameSession: (projectPath: string, uuid: string, newTitle: string) => ipcRenderer.invoke('rename-session', projectPath, uuid, newTitle),
  getProjectTokenStats: (projectPath: string) => ipcRenderer.invoke('get-project-token-stats', projectPath),
  archiveSessions: (projectPath: string, uuids: string[]) =>
    ipcRenderer.invoke('archive-sessions', projectPath, uuids),
  restoreSessions: (projectPath: string, uuids: string[]) =>
    ipcRenderer.invoke('restore-sessions', projectPath, uuids),
  deleteSessions: (projectPath: string, uuids: string[]) =>
    ipcRenderer.invoke('delete-sessions', projectPath, uuids),
  exportSessions: (projectPath: string, uuids: string[]) =>
    ipcRenderer.invoke('export-sessions', projectPath, uuids),
  importSessions: (projectPath: string) =>
    ipcRenderer.invoke('import-sessions', projectPath),
  getArchivedSessions: (projectPath: string) =>
    ipcRenderer.invoke('get-archived-sessions', projectPath),
  deleteProject: (projectPath: string) =>
    ipcRenderer.invoke('delete-project', projectPath),

  // Prompt (CLAUDE.md)
  readClaudeMd: (isGlobal: boolean, projectPath?: string) =>
    ipcRenderer.invoke('read-claude-md', isGlobal, projectPath),
  writeClaudeMd: (isGlobal: boolean, content: string, projectPath?: string) =>
    ipcRenderer.invoke('write-claude-md', isGlobal, content, projectPath),
  deleteClaudeMd: (isGlobal: boolean, projectPath?: string) =>
    ipcRenderer.invoke('delete-claude-md', isGlobal, projectPath),

  // Memory
  listMemories: (isGlobal: boolean, projectPath?: string) =>
    ipcRenderer.invoke('list-memories', isGlobal, projectPath),
  createMemory: (isGlobal: boolean, name: string, description: string, type: string, body: string, projectPath?: string) =>
    ipcRenderer.invoke('create-memory', isGlobal, name, description, type, body, projectPath),
  updateMemory: (isGlobal: boolean, oldName: string, name: string, description: string, type: string, body: string, projectPath?: string) =>
    ipcRenderer.invoke('update-memory', isGlobal, oldName, name, description, type, body, projectPath),
  deleteMemory: (isGlobal: boolean, name: string, projectPath?: string) =>
    ipcRenderer.invoke('delete-memory', isGlobal, name, projectPath),

  // Hooks
  listHooks: (isGlobal: boolean, projectPath?: string, local?: boolean) =>
    ipcRenderer.invoke('list-hooks', isGlobal, projectPath, local),
  setupPermissionHooks: () => ipcRenderer.invoke('setup-permission-hooks'),
  createHook: (isGlobal: boolean, entry: any, projectPath?: string, local?: boolean) =>
    ipcRenderer.invoke('create-hook', isGlobal, entry, projectPath, local),
  updateHook: (isGlobal: boolean, eventName: string, matcher: string, hookIndex: number, entry: any, projectPath?: string, local?: boolean) =>
    ipcRenderer.invoke('update-hook', isGlobal, eventName, matcher, hookIndex, entry, projectPath, local),
  deleteHook: (isGlobal: boolean, eventName: string, matcher: string, hookIndex: number, projectPath?: string, local?: boolean) =>
    ipcRenderer.invoke('delete-hook', isGlobal, eventName, matcher, hookIndex, projectPath, local),

  // Hook Scripts
  listHookScripts: (isGlobal: boolean, projectPath?: string) =>
    ipcRenderer.invoke('list-hook-scripts', isGlobal, projectPath),
  readHookScript: (isGlobal: boolean, name: string, projectPath?: string) =>
    ipcRenderer.invoke('read-hook-script', isGlobal, name, projectPath),
  writeHookScript: (isGlobal: boolean, name: string, content: string, projectPath?: string) =>
    ipcRenderer.invoke('write-hook-script', isGlobal, name, content, projectPath),
  deleteHookScript: (isGlobal: boolean, name: string, projectPath?: string) =>
    ipcRenderer.invoke('delete-hook-script', isGlobal, name, projectPath),
  importHookScript: (isGlobal: boolean, projectPath?: string) =>
    ipcRenderer.invoke('import-hook-script', isGlobal, projectPath),

  // Skills
  listSkills: (isGlobal: boolean, projectPath?: string) =>
    ipcRenderer.invoke('list-skills', isGlobal, projectPath),
  createSkill: (isGlobal: boolean, name: string, fm: any, body: string, projectPath?: string) =>
    ipcRenderer.invoke('create-skill', isGlobal, name, fm, body, projectPath),
  readSkill: (isGlobal: boolean, name: string, projectPath?: string) =>
    ipcRenderer.invoke('read-skill', isGlobal, name, projectPath),
  updateSkill: (isGlobal: boolean, name: string, fm: any, body: string, projectPath?: string) =>
    ipcRenderer.invoke('update-skill', isGlobal, name, fm, body, projectPath),
  deleteSkill: (isGlobal: boolean, name: string, projectPath?: string) =>
    ipcRenderer.invoke('delete-skill', isGlobal, name, projectPath),
  openSkillsDir: (isGlobal: boolean, projectPath?: string) =>
    ipcRenderer.invoke('open-skills-dir', isGlobal, projectPath),

  // Plugins
  listPlugins: () => ipcRenderer.invoke('list-plugins'),
  installPlugin: (name: string, scope: string) =>
    ipcRenderer.invoke('install-plugin', name, scope),
  uninstallPlugin: (name: string, scope?: string) =>
    ipcRenderer.invoke('uninstall-plugin', name, scope),
  togglePlugin: (name: string, enable: boolean, scope?: string) =>
    ipcRenderer.invoke('toggle-plugin', name, enable, scope),
  updatePlugin: (name: string) =>
    ipcRenderer.invoke('update-plugin', name),
  createPlugin: (opts: { targetPath: string; name: string; description?: string; version?: string; author?: string }) =>
    ipcRenderer.invoke('create-plugin', opts),
  listMarketplaces: () => ipcRenderer.invoke('list-marketplaces'),
  addMarketplace: (repo: string) => ipcRenderer.invoke('add-marketplace', repo),
  removeMarketplace: (name: string) => ipcRenderer.invoke('remove-marketplace', name),
  updateMarketplace: (name: string) => ipcRenderer.invoke('update-marketplace', name),

  // MCP
  listMcp: () => ipcRenderer.invoke('list-mcp'),
  addMcp: (opts: any) => ipcRenderer.invoke('add-mcp', opts),
  removeMcp: (name: string) => ipcRenderer.invoke('remove-mcp', name),
  openInClaude: (sessionId: string, cwd: string) => ipcRenderer.invoke('open-in-claude', sessionId, cwd),
  runDiagnostics: () => ipcRenderer.invoke('run-diagnostics'),
  getClaudeInfo: () => ipcRenderer.invoke('get-claude-info'),
  createBackup: (customName?: string) => ipcRenderer.invoke('create-backup', customName),
  restoreBackup: (filename: string) => ipcRenderer.invoke('restore-backup', filename),
  deleteBackup: (filename: string) => ipcRenderer.invoke('delete-backup', filename),
  exportBackup: (filename: string) => ipcRenderer.invoke('export-backup', filename),
  openBackupFolder: () => ipcRenderer.invoke('open-backup-folder'),
  openHomedir: () => ipcRenderer.invoke('open-homedir'),
  getAppSettings: () => ipcRenderer.invoke('get-app-settings'),
  setCloseToTray: (enable: boolean) => ipcRenderer.invoke('set-close-to-tray', enable),
  createClaudeShortcut: () => ipcRenderer.invoke('create-claude-shortcut'),
  getClaudeVersions: () => ipcRenderer.invoke('get-claude-versions'),
  updateClaude: () => ipcRenderer.invoke('update-claude'),
  checkNetwork: () => ipcRenderer.invoke('check-network'),
  cancelUpdate: () => ipcRenderer.invoke('cancel-update'),
  uninstallClaude: () => ipcRenderer.invoke('uninstall-claude'),
  cleanupEnvVars: () => ipcRenderer.invoke('cleanup-env-vars'),
  cleanupClaudeDir: () => ipcRenderer.invoke('cleanup-claude-dir'),
  cleanupClaudeExe: () => ipcRenderer.invoke('cleanup-claude-exe'),
  cleanupPath: () => ipcRenderer.invoke('cleanup-path'),
  createCcdsShortcut: () => ipcRenderer.invoke('create-ccds-shortcut'),
  downloadClaudeExe: () => ipcRenderer.invoke('download-claude-exe'),
  onUpdateProgress: (cb: (data: { downloaded: number; total: number }) => void) => {
    ipcRenderer.on('update-progress', (_e, d) => cb(d))
  },
  removeUpdateProgressListener: () => {
    ipcRenderer.removeAllListeners('update-progress')
  },
  setupEnvVars: (apiKey: string, model: string) => ipcRenderer.invoke('setup-env-vars', apiKey, model),
  // 终端
  startTerminal: () => ipcRenderer.invoke('start-terminal'),
  terminalInput: (data: string) => ipcRenderer.invoke('terminal-input', data),
  terminalResize: (cols: number, rows: number) => ipcRenderer.invoke('terminal-resize', cols, rows),
  terminalRestart: (dir: string, cols?: number, rows?: number) => ipcRenderer.invoke('terminal-restart', dir, cols, rows),
  getTerminalState: () => ipcRenderer.invoke('terminal-state'),
  onTerminalData: (cb: (data: string) => void) => onTerminalData(cb),
  removeTerminalListener: () => removeTerminalListener(),
  selectDir: () => ipcRenderer.invoke('select-dir'),
  getTerminalPref: () => ipcRenderer.invoke('get-terminal-pref'),
  setTerminalPref: (pref: string) => ipcRenderer.invoke('set-terminal-pref', pref),
  setPendingTerminalDir: (dir: string) => ipcRenderer.invoke('set-pending-terminal-dir', dir),
  getPendingTerminalDir: () => ipcRenderer.invoke('get-pending-terminal-dir'),
  terminalSetResume: (id: string) => ipcRenderer.invoke('terminal-set-resume', id),
  listStyles: (isGlobal: boolean, projectPath?: string) => ipcRenderer.invoke('list-styles', isGlobal, projectPath),
  readStyle: (isGlobal: boolean, name: string, projectPath?: string) => ipcRenderer.invoke('read-style', isGlobal, name, projectPath),
  writeStyle: (isGlobal: boolean, name: string, content: string, projectPath?: string, fm?: Record<string, any>) => ipcRenderer.invoke('write-style', isGlobal, name, content, projectPath, fm),
  deleteStyle: (isGlobal: boolean, name: string, projectPath?: string) => ipcRenderer.invoke('delete-style', isGlobal, name, projectPath),
  readKeybindings: () => ipcRenderer.invoke('read-keybindings'),
  writeKeybindings: (content: string) => ipcRenderer.invoke('write-keybindings', content),

  // 模型/接口
  getCurrentModel: () => ipcRenderer.invoke('get-current-model'),
  setModel: (model: string) => ipcRenderer.invoke('set-model', model),
  getApiKey: () => ipcRenderer.invoke('get-api-key'),
  setApiKey: (key: string) => ipcRenderer.invoke('set-api-key', key),

  // 通用
  getClaudeProjects: () => ipcRenderer.invoke('get-claude-projects'),
  getAppIcon: () => ipcRenderer.invoke('get-app-icon'),
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url),
  readCommandList: () => ipcRenderer.invoke('read-command-list'),
  openClaudeExeDir: () => ipcRenderer.invoke('open-claude-exe-dir'),
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)

export type ElectronAPI = typeof electronAPI
