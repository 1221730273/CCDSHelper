export const PAGES = {
  DASHBOARD: '/',
  SESSIONS: '/sessions',
  ADVANCED: '/advanced',
  MODEL: '/model',
  SETUP: '/setup'
} as const

export const MEMORY_TYPES = [
  { value: 'user', label: '用户信息' },
  { value: 'feedback', label: '反馈记录' },
  { value: 'project', label: '项目信息' },
  { value: 'reference', label: '参考' }
] as const

export const HOOK_EVENTS = [
  { group: '会话级', events: ['SessionStart', 'SessionEnd', 'Setup'] },
  { group: '轮次级', events: ['UserPromptSubmit', 'UserPromptExpansion', 'Stop', 'StopFailure', 'SubagentStart', 'SubagentStop'] },
  { group: '工具级', events: ['PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PostToolBatch'] },
  { group: '权限', events: ['PermissionRequest', 'PermissionDenied', 'Notification', 'Elicitation', 'ElicitationResult'] },
  { group: '压缩', events: ['PreCompact', 'PostCompact'] },
  { group: '环境', events: ['InstructionsLoaded', 'ConfigChange', 'CwdChanged', 'FileChanged', 'WorktreeCreate', 'WorktreeRemove'] },
  { group: '实验性', events: ['TaskCreated', 'TaskCompleted', 'TeammateIdle'] }
]

export const HOOK_TYPES = [
  { value: 'command', label: '命令处理器', desc: '执行 Shell 命令' },
  { value: 'http', label: 'HTTP 处理器', desc: 'POST 到远程 URL' },
  { value: 'mcp_tool', label: 'MCP 工具处理器', desc: '调用 MCP 服务器工具' },
  { value: 'prompt', label: 'LLM 处理器', desc: '交由 AI 模型判断' },
  { value: 'agent', label: '子代理处理器', desc: '派生子 Agent（实验性）' }
] as const
