import { useState, useEffect, useCallback } from 'react'
import MemoryEditor from '../components/MemoryEditor'
import ScopeToggle from '../components/ScopeToggle'
import { showToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmModal'
import HelpModal from '../components/HelpModal'

type Tab = 'prompt' | 'memory' | 'hooks' | 'skills' | 'plugins' | 'mcp' | 'styles' | 'keys'

export default function AdvancedSettings() {
  const [activeTab, setActiveTab] = useState<Tab>('prompt')
  const [helpTab, setHelpTab] = useState('')

  const tabs: { key: Tab; label: string }[] = [
    { key: 'prompt', label: 'Prompt' },
    { key: 'memory', label: 'Memory' },
    { key: 'hooks', label: 'Hooks' },
    { key: 'skills', label: 'Skills' },
    { key: 'plugins', label: 'Plugins' },
    { key: 'mcp', label: 'MCP' },
    { key: 'styles', label: 'Output Styles' },
    { key: 'keys', label: 'Keybindings' }
  ]

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>高级设置</h1>
        <button className="btn-secondary btn-sm" onClick={() => setHelpTab(activeTab)} style={{ fontSize: 16, padding: '2px 8px', borderRadius: '50%' }} title="功能帮助">?</button>
      </div>

      {/* Tab 导航 */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '2px solid var(--border)' }}>
        {tabs.map(t => (
          <button
            key={t.key}
            className={activeTab === t.key ? 'btn-primary' : 'btn-secondary'}
            style={{
              borderBottomLeftRadius: 0,
              borderBottomRightRadius: 0,
              borderBottom: activeTab === t.key ? '2px solid var(--accent)' : 'none',
              marginBottom: -2
            }}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'prompt' && <PromptTab />}
      {activeTab === 'memory' && <MemoryEditor />}
      {activeTab === 'hooks' && <HooksTab />}
      {activeTab === 'skills' && <SkillsTab />}
      {activeTab === 'plugins' && <PluginsTab />}
      {activeTab === 'mcp' && <McpTab />}
      {activeTab === 'styles' && <StylesTab />}
      {activeTab === 'keys' && <KeysTab />}
      {helpTab && <HelpModal tab={helpTab} onClose={() => setHelpTab('')} />}
    </div>
  )
}

// ════════════════════════════════════════════
//  Prompt Tab
// ════════════════════════════════════════════

function PromptTab() {
  const [isGlobal, setIsGlobal] = useState(false)
  const [projectPath, setProjectPath] = useState('')
  const [projects, setProjects] = useState<{ name: string; path: string }[]>([])
  const [content, setContent] = useState('')
  const [filePath, setFilePath] = useState('')
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  const [hasContent, setHasContent] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const { confirm } = useConfirm()

  function loadProjects() {
    window.electronAPI.getClaudeProjects().then(res => {
      if (res.success && res.projects) setProjects(res.projects)
    })
  }

  // 组件挂载时预加载项目列表，避免下拉首次不全
  useEffect(() => { loadProjects() }, [])

  // 每次 isGlobal 或 projectPath 变化时自动加载 Prompt
  useEffect(() => { loadPrompt() }, [isGlobal, projectPath])

  async function loadPrompt() {
    setRefreshing(true)
    if (!isGlobal && !projectPath) {
      setContent(''); setHasContent(false); setFilePath('')
      setTimeout(() => setRefreshing(false), 400)
      return
    }
    const res = await window.electronAPI.readClaudeMd(isGlobal, isGlobal ? undefined : projectPath)
    if (res.success) {
      const c = res.content || ''
      setContent(c); setHasContent(!!c); setFilePath(res.filePath || '')
    }
    setTimeout(() => setRefreshing(false), 400)
  }

  async function savePrompt() {
    setLoading(true)
    const res = await window.electronAPI.writeClaudeMd(isGlobal, content, isGlobal ? undefined : projectPath)
    if (res.success) {
      setSaved(true)
      setFilePath(res.filePath || '')
      setHasContent(!!content.trim())
      setTimeout(() => setSaved(false), 2000)
    }
    setLoading(false)
  }

  async function deletePrompt() {
    if (!await confirm({ title: '删除 Prompt', message: '确定要删除该 Prompt 文件吗？' })) return
    const res = await window.electronAPI.deleteClaudeMd(isGlobal, isGlobal ? undefined : projectPath)
    if (res.success) {
      setContent('')
      setHasContent(false)
      showToast('已删除', 'success')
    } else {
      showToast('删除失败', 'error')
    }
  }

  function clearContent() {
    setContent('')
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <ScopeToggle
          isGlobal={isGlobal}
          onToggle={setIsGlobal}
          projects={projects}
          projectPath={projectPath}
          onProjectChange={setProjectPath}
          onFocus={loadProjects}
        />
        <button className="btn-secondary btn-sm" onClick={loadPrompt} disabled={refreshing} title="刷新">
          <span style={{ display: 'inline-block', animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }}>⟳</span> 刷新
        </button>
      </div>
      <div className="card">
        {!hasContent ? (
          <div style={{ textAlign: 'center', color: '#94a3b8', padding: '40px 0' }}>暂无 Prompt</div>
        ) : null}
        <textarea
          value={content}
          onChange={e => { setContent(e.target.value); setHasContent(true) }}
          placeholder="在此编写 CLAUDE.md 内容..."
          style={{ width: '100%', height: 280, resize: 'vertical', fontFamily: 'monospace', fontSize: 13 }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-primary" onClick={savePrompt} disabled={loading}>
              {saved ? '已保存' : '保存'}
            </button>
            <button className="btn-secondary btn-sm" onClick={clearContent}>清空</button>
            <button className="btn-danger btn-sm" onClick={deletePrompt}>删除</button>
          </div>
          <span style={{ fontSize: 11, color: '#94a3b8' }}>{filePath || '尚未保存'}</span>
        </div>
      </div>
    </div>
  )
}

// ════════════════════════════════════════════
//  Hooks Tab
// ════════════════════════════════════════════

function HooksTab() {
  const { confirm } = useConfirm()
  const [hooks, setHooks] = useState<any[]>([])
  const [isGlobal, setIsGlobal] = useState(false)
  const [projectPath, setProjectPath] = useState('')
  const [isLocal, setIsLocal] = useState(false)
  const [projects, setProjects] = useState<{ name: string; path: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingHook, setEditingHook] = useState<any>(null)
  const [form, setForm] = useState<any>(defaultForm())
  const [refreshing, setRefreshing] = useState(false)

  // 脚本管理
  const [scripts, setScripts] = useState<any[]>([])
  const [scriptEditor, setScriptEditor] = useState<{ name: string; content: string } | null>(null)
  const [showScriptForm, setShowScriptForm] = useState(false)
  const [newScriptName, setNewScriptName] = useState('')

  async function loadScripts() {
    if (!isGlobal && !projectPath) { setScripts([]); return }
    const res = await window.electronAPI.listHookScripts(isGlobal, isGlobal ? undefined : projectPath)
    if (res.success) setScripts(res.scripts || [])
  }

  useEffect(() => { loadScripts() }, [isGlobal, projectPath])

  async function openScript(name: string) {
    const res = await window.electronAPI.readHookScript(isGlobal, name, isGlobal ? undefined : projectPath)
    if (res.success) setScriptEditor({ name, content: res.content || '' })
  }

  async function saveScript() {
    if (!scriptEditor) return
    await window.electronAPI.writeHookScript(isGlobal, scriptEditor.name, scriptEditor.content, isGlobal ? undefined : projectPath)
    setScriptEditor(null)
    loadScripts()
  }

  async function deleteScript(name: string) {
    if (!await confirm({ title: '删除脚本', message: `确定要删除脚本 "${name}" 吗？` })) return
    await window.electronAPI.deleteHookScript(isGlobal, name, isGlobal ? undefined : projectPath)
    if (scriptEditor?.name === name) setScriptEditor(null)
    loadScripts()
  }

  async function importScript() {
    const res = await window.electronAPI.importHookScript(isGlobal, isGlobal ? undefined : projectPath)
    if (res.success && res.count) showToast(`已导入 ${res.count} 个脚本`, 'success')
    else if (res.error && res.error !== '已取消') showToast('导入失败', 'error')
    loadScripts()
  }

  async function createScript() {
    if (!newScriptName.trim()) return
    await window.electronAPI.writeHookScript(isGlobal, newScriptName.trim(), '', isGlobal ? undefined : projectPath)
    setNewScriptName('')
    setShowScriptForm(false)
    loadScripts()
  }

  function defaultForm() {
    return { eventName: 'PreToolUse', matcher: '', type: 'command', command: '', args: '', shell: '',
      isAsync: false, asyncRewake: false, url: '', headers: '', allowedEnvVars: '',
      server: '', toolName: '', input: '', prompt: '', model: '', continueOnBlock: false,
      timeout: 30, ifCondition: '', statusMessage: '', once: false }
  }

  function loadProjects() {
    window.electronAPI.getClaudeProjects().then(res => {
      if (res.success && res.projects) setProjects(res.projects)
    })
  }

  useEffect(() => { loadProjects() }, [])

  const loadHooks = useCallback(async () => {
    setRefreshing(true)
    if (!isGlobal && !projectPath) { setHooks([]); setTimeout(() => setRefreshing(false), 400); return }
    const res = await window.electronAPI.listHooks(isGlobal, isGlobal ? undefined : projectPath, isLocal)
    if (res.success) setHooks(res.hooks || [])
    setTimeout(() => setRefreshing(false), 400)
  }, [isGlobal, projectPath, isLocal])

  useEffect(() => { loadHooks() }, [loadHooks])

  function resetForm() { setForm(defaultForm()); setEditingHook(null); setShowForm(false) }

  function openEdit(h: any) {
    setEditingHook(h)
    setForm({
      eventName: h.eventName, matcher: h.matcher || '', type: h.type,
      command: h.command || '', args: h.args || '', shell: h.shell || '',
      isAsync: h.async || false, asyncRewake: h.asyncRewake || false,
      url: h.url || '', headers: h.headers || '', allowedEnvVars: h.allowedEnvVars || '',
      server: h.server || '', toolName: h.toolName || '', input: h.input || '',
      prompt: h.prompt || '', model: h.model || '', continueOnBlock: h.continueOnBlock || false,
      timeout: h.timeout || 30, ifCondition: h.ifCondition || '',
      statusMessage: h.statusMessage || '', once: h.once || false
    })
    setShowForm(true)
  }

  async function handleCreate() {
    const res = await window.electronAPI.createHook(isGlobal, form, isGlobal ? undefined : projectPath, isLocal)
    if (res.success) showToast('Hook 已创建', 'success')
    else showToast('创建失败: ' + (res.error || ''), 'error')
    resetForm(); loadHooks()
  }

  async function handleUpdate() {
    if (!editingHook) return
    const res = await window.electronAPI.updateHook(isGlobal, editingHook.eventName, editingHook.matcher || '', editingHook.hookIndex, form, isGlobal ? undefined : projectPath, isLocal)
    if (res.success) showToast('Hook 已更新', 'success')
    else showToast('保存失败: ' + (res.error || ''), 'error')
    resetForm(); loadHooks()
  }

  async function handleDelete(h: any) {
    if (!await confirm({ title: '删除 Hook', message: '确定要删除这个 Hook 吗？' })) return
    const res = await window.electronAPI.deleteHook(isGlobal, h.eventName, h.matcher || '', h.hookIndex, isGlobal ? undefined : projectPath, isLocal)
    if (res.success) showToast('已删除', 'success')
    else showToast('删除失败: ' + (res.error || ''), 'error')
    loadHooks()
  }

  // 事件分组的决定控制
  const decisionGroup = (() => {
    const e = form.eventName
    if (e === 'PreToolUse') return 'PreToolUse'
    if (e === 'PermissionRequest') return 'PermissionRequest'
    if (e === 'PermissionDenied') return 'PermissionDenied'
    if (['Elicitation', 'ElicitationResult'].includes(e)) return 'Elicitation'
    if (e === 'WorktreeCreate') return 'WorktreeCreate'
    if (['Stop', 'SubagentStop', 'PostToolUse', 'PostToolBatch', 'UserPromptSubmit', 'UserPromptExpansion', 'PostToolUseFailure', 'ConfigChange', 'PreCompact'].includes(e)) return 'Block'
    if (['TaskCreated', 'TaskCompleted', 'TeammateIdle'].includes(e)) return 'Continue'
    if (['SessionStart', 'Setup', 'SubagentStart'].includes(e)) return 'ContextOnly'
    return 'SideEffect'
  })()

  const allEvents = [
    'SessionStart', 'Setup', 'UserPromptSubmit', 'UserPromptExpansion',
    'PreToolUse', 'PermissionRequest', 'PermissionDenied',
    'PostToolUse', 'PostToolUseFailure', 'PostToolBatch',
    'Stop', 'StopFailure', 'SubagentStart', 'SubagentStop',
    'TaskCreated', 'TaskCompleted', 'TeammateIdle',
    'Notification', 'MessageDisplay', 'Elicitation', 'ElicitationResult',
    'PreCompact', 'PostCompact', 'ConfigChange',
    'CwdChanged', 'FileChanged', 'InstructionsLoaded',
    'WorktreeCreate', 'WorktreeRemove', 'SessionEnd'
  ]

  const f = form // shorthand

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className={!isGlobal ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setIsGlobal(false)}>项目级</button>
          <button className={isGlobal ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setIsGlobal(true)}>全局</button>
          {!isGlobal && (<>
            <select value={projectPath} onChange={e => setProjectPath(e.target.value)} onFocus={loadProjects} style={{ minWidth: 180 }}>
              <option value="">选择项目...</option>
              {projects.map(p => <option key={p.path} value={p.path}>{p.name}</option>)}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={isLocal} onChange={e => setIsLocal(e.target.checked)} /> .local
            </label>
          </>)}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-secondary btn-sm" onClick={loadHooks} disabled={refreshing}>
            <span style={{ display: 'inline-block', animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }}>⟳</span> 刷新
          </button>
          <button className="btn-primary btn-sm" onClick={() => { resetForm(); setShowForm(!showForm) }}>
            {showForm ? '取消' : '新建 Hook'}
          </button>
        </div>
      </div>


      {showForm && (
        <div className="card" style={{ maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' }}>
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>{editingHook ? '编辑 Hook' : '新建 Hook'}</h3>

          {/* Row 1: 事件 + 类型 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label className="field-label">事件 *</label>
              <select value={f.eventName} onChange={e => setForm({ ...f, eventName: e.target.value })} style={{ width: '100%' }}>
                {allEvents.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label">处理器类型 *</label>
              <select value={f.type} onChange={e => setForm({ ...f, type: e.target.value })} style={{ width: '100%' }}>
                <option value="command">命令 (command)</option>
                <option value="http">HTTP (http)</option>
                <option value="mcp_tool">MCP 工具 (mcp_tool)</option>
                <option value="prompt">LLM (prompt)</option>
                <option value="agent">子代理 (agent)</option>
              </select>
            </div>
          </div>
          {/* Row 1b: Matcher 全宽 + 超时 */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label className="field-label">Matcher</label>
              <input type="text" value={f.matcher} onChange={e => setForm({ ...f, matcher: e.target.value })} placeholder='留空=匹配所有 | Bash|Edit=精确匹配多个 | mcp__memory__.*=正则' style={{ width: '100%' }} />
            </div>
            <div>
              <label className="field-label">超时 (秒)</label>
              <input type="number" value={f.timeout} onChange={e => setForm({ ...f, timeout: Number(e.target.value) })} style={{ width: '100%' }} />
            </div>
          </div>

          {/* ── 处理器特定字段 ── */}
          <div style={{ background: '#f8fafc', borderRadius: 8, padding: 12, marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#64748b' }}>处理器配置</div>

            {(f.type === 'command') && (<>
              <label className="field-label">命令 (command) *</label>
              <textarea value={f.command} onChange={e => setForm({ ...f, command: e.target.value })} placeholder='Shell 命令，支持管道和 &&' style={{ width: '100%', height: 60, marginBottom: 8, resize: 'vertical' }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <div>
                  <label className="field-label">参数 (args) — 可选，一行一个</label>
                  <textarea value={f.args} onChange={e => setForm({ ...f, args: e.target.value })} placeholder={'填入后自动启用 exec 形式\n每个参数一行\n无需引号'} style={{ width: '100%', height: 52, resize: 'vertical' }} />
                </div>
                <div>
                  <label className="field-label">Shell</label>
                  <select value={f.shell} onChange={e => setForm({ ...f, shell: e.target.value })} style={{ width: '100%' }}>
                    <option value="">默认 (bash)</option>
                    <option value="powershell">PowerShell</option>
                  </select>
                </div>
                <div>
                  <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" checked={f.isAsync} onChange={e => setForm({ ...f, isAsync: e.target.checked })} />
                    异步 (async)
                  </label>
                  {f.isAsync && (
                    <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, cursor: 'pointer' }}>
                      <input type="checkbox" checked={f.asyncRewake} onChange={e => setForm({ ...f, asyncRewake: e.target.checked })} />
                      失败时唤醒 (asyncRewake)
                    </label>
                  )}
                </div>
              </div>
            </>)}

            {f.type === 'http' && (<>
              <label className="field-label">URL *</label>
              <input type="text" value={f.url} onChange={e => setForm({ ...f, url: e.target.value })} placeholder='https://example.com/hook' style={{ width: '100%', marginBottom: 8 }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label className="field-label">Headers (JSON)</label>
                  <textarea value={f.headers} onChange={e => setForm({ ...f, headers: e.target.value })} placeholder={'{"Authorization": "Bearer $TOKEN"}'} style={{ width: '100%', height: 48, resize: 'vertical' }} />
                </div>
                <div>
                  <label className="field-label">环境变量白名单 (逗号分隔)</label>
                  <input type="text" value={f.allowedEnvVars} onChange={e => setForm({ ...f, allowedEnvVars: e.target.value })} placeholder='TOKEN, API_KEY' style={{ width: '100%' }} />
                </div>
              </div>
            </>)}

            {f.type === 'mcp_tool' && (<>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label className="field-label">MCP 服务器名 (server) *</label>
                  <input type="text" value={f.server} onChange={e => setForm({ ...f, server: e.target.value })} placeholder='my_server' style={{ width: '100%' }} />
                </div>
                <div>
                  <label className="field-label">工具名 (tool) *</label>
                  <input type="text" value={f.toolName} onChange={e => setForm({ ...f, toolName: e.target.value })} placeholder='security_scan' style={{ width: '100%' }} />
                </div>
              </div>
              <label className="field-label" style={{ marginTop: 8 }}>输入参数 (JSON)</label>
              <textarea value={f.input} onChange={e => setForm({ ...f, input: e.target.value })} placeholder='{"file_path": "${tool_input.file_path}"}' style={{ width: '100%', height: 44, resize: 'vertical' }} />
            </>)}

            {(f.type === 'prompt' || f.type === 'agent') && (<>
              <label className="field-label">提示词 (prompt) *</label>
              <textarea value={f.prompt} onChange={e => setForm({ ...f, prompt: e.target.value })} placeholder='用 $ARGUMENTS 作为 hook 输入 JSON 的占位符' style={{ width: '100%', height: 72, marginBottom: 8, resize: 'vertical' }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label className="field-label">模型 (默认快速模型)</label>
                  <input type="text" value={f.model} onChange={e => setForm({ ...f, model: e.target.value })} placeholder='留空=默认快速模型' style={{ width: '100%' }} />
                </div>
                {f.type === 'prompt' && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                    <input type="checkbox" checked={f.continueOnBlock} onChange={e => setForm({ ...f, continueOnBlock: e.target.checked })} />
                    阻止后继续 (continueOnBlock)
                  </label>
                )}
              </div>
            </>)}
          </div>

          {/* Row 2: 决定控制（事件感知） */}
          {decisionGroup !== 'SideEffect' && (
            <div style={{ background: '#fefce8', borderRadius: 8, padding: 12, marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#92400e' }}>决定控制 — {f.eventName}</div>

              {decisionGroup === 'PreToolUse' && (<>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label className="field-label">决定 (permissionDecision)</label>
                    <select value={f.permissionDecision || ''} onChange={e => setForm({ ...f, permissionDecision: e.target.value })} style={{ width: '100%' }}>
                      <option value="">不干预</option>
                      <option value="allow">allow — 跳过权限提示</option>
                      <option value="deny">deny — 阻止工具调用</option>
                      <option value="ask">ask — 照常弹出权限确认</option>
                      <option value="defer">defer — 延迟（非交互模式）</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">原因 (permissionDecisionReason)</label>
                    <input type="text" value={f.permissionDecisionReason || ''} onChange={e => setForm({ ...f, permissionDecisionReason: e.target.value })} style={{ width: '100%' }} />
                  </div>
                </div>
                <label className="field-label" style={{ marginTop: 8 }}>替换输入 (updatedInput) — JSON</label>
                <textarea value={f.updatedInput || ''} onChange={e => setForm({ ...f, updatedInput: e.target.value })} placeholder='{"command": "npm run lint"}' style={{ width: '100%', height: 40, resize: 'vertical' }} />
                <label className="field-label" style={{ marginTop: 8 }}>附加上下文 (additionalContext)</label>
                <input type="text" value={f.additionalContext || ''} onChange={e => setForm({ ...f, additionalContext: e.target.value })} style={{ width: '100%' }} />
              </>)}

              {decisionGroup === 'Block' && (<>
                <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <input type="checkbox" checked={f.decision === 'block'} onChange={e => setForm({ ...f, decision: e.target.checked ? 'block' : '' })} />
                  阻止操作 (decision: "block")
                </label>
                <label className="field-label">原因 (reason)</label>
                <input type="text" value={f.reason || ''} onChange={e => setForm({ ...f, reason: e.target.value })} placeholder='解释为什么阻止' style={{ width: '100%', marginBottom: 8 }} />
                <label className="field-label">附加上下文 (additionalContext)</label>
                <input type="text" value={f.additionalContext || ''} onChange={e => setForm({ ...f, additionalContext: e.target.value })} style={{ width: '100%' }} />
              </>)}

              {decisionGroup === 'Continue' && (<>
                <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input type="checkbox" checked={f.continue === false} onChange={e => setForm({ ...f, continue: e.target.checked ? false : undefined })} />
                  阻止并停止 (continue: false)
                </label>
                <label className="field-label" style={{ marginTop: 6 }}>消息 (stopReason)</label>
                <input type="text" value={f.stopReason || ''} onChange={e => setForm({ ...f, stopReason: e.target.value })} style={{ width: '100%' }} />
              </>)}

              {decisionGroup === 'ContextOnly' && (<>
                <label className="field-label">附加上下文 (additionalContext)</label>
                <input type="text" value={f.additionalContext || ''} onChange={e => setForm({ ...f, additionalContext: e.target.value })} placeholder='注入 Claude 会话的上下文信息' style={{ width: '100%' }} />
                {f.eventName === 'SessionStart' && (
                  <div style={{ marginTop: 6, fontSize: 11, color: '#92400e' }}>提示：SessionStart 也可以直接 stdout 纯文本作为上下文，不需要 JSON 包装</div>
                )}
              </>)}

              {decisionGroup === 'PermissionDenied' && (<>
                <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input type="checkbox" checked={f.retry === true} onChange={e => setForm({ ...f, retry: e.target.checked ? true : undefined })} />
                  告诉模型可以重试 (retry: true)
                </label>
              </>)}

              {decisionGroup === 'Elicitation' && (<>
                <label className="field-label">动作 (action)</label>
                <select value={f.action || ''} onChange={e => setForm({ ...f, action: e.target.value })} style={{ width: '100%', marginBottom: 6 }}>
                  <option value="">不干预</option>
                  <option value="accept">accept — 接受</option>
                  <option value="decline">decline — 拒绝</option>
                  <option value="cancel">cancel — 取消</option>
                </select>
                <label className="field-label">内容 (content) — JSON</label>
                <textarea value={f.content || ''} onChange={e => setForm({ ...f, content: e.target.value })} placeholder='{"username": "alice"}' style={{ width: '100%', height: 40, resize: 'vertical' }} />
              </>)}

              {decisionGroup === 'WorktreeCreate' && (
                <div style={{ fontSize: 11, color: '#92400e' }}>WorktreeCreate hook 通过 stdout 返回 worktree 路径，无需额外决定字段。</div>
              )}
            </div>
          )}

          {/* Row 3: 通用字段 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label className="field-label">if 条件</label>
              <input type="text" value={f.ifCondition} onChange={e => setForm({ ...f, ifCondition: e.target.value })} placeholder='Bash(git *) 仅 git 命令触发' style={{ width: '100%' }} />
            </div>
            <div>
              <label className="field-label">加载提示 (statusMessage)</label>
              <input type="text" value={f.statusMessage} onChange={e => setForm({ ...f, statusMessage: e.target.value })} placeholder='hook 运行时显示的消息' style={{ width: '100%' }} />
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, marginBottom: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={f.once} onChange={e => setForm({ ...f, once: e.target.checked })} />
            仅运行一次 (once) — 仅在 skill frontmatter 中有效
          </label>

          <div style={{ display: 'flex', gap: 8 }}>
            {editingHook ? (
              <button className="btn-primary" onClick={handleUpdate}>保存修改</button>
            ) : (
              <button className="btn-primary" onClick={handleCreate}>创建 Hook</button>
            )}
            <button className="btn-secondary btn-sm" onClick={resetForm}>取消</button>
          </div>
        </div>
      )}

      {hooks.map((h, i) => (
        <div key={i} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => openEdit(h)}>
            <div style={{ fontSize: 14, fontWeight: 500 }}>
              {h.eventName}
              {h.async ? ' [async]' : ''}
              {h.once ? ' [once]' : ''}
            </div>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              type: {h.type}{h.matcher ? ` | matcher: ${h.matcher}` : ''} | timeout: {h.timeout}s
              {h.ifCondition ? ` | if: ${h.ifCondition}` : ''}
              {h.command ? ` | ${h.command.slice(0, 40)}` : ''}
              {h.url ? ` | ${h.url.slice(0, 40)}` : ''}
              {h.server ? ` | ${h.server}/${h.toolName}` : ''}
              {h.prompt ? ` | ${(h.prompt || '').slice(0, 40)}` : ''}
            </div>
          </div>
          <button className="btn-danger btn-sm" onClick={(e) => { e.stopPropagation(); handleDelete(h) }}>删除</button>
        </div>
      ))}

      {hooks.length === 0 && !showForm && (
        <div style={{ textAlign: 'center', color: '#64748b', padding: 40 }}>暂无 Hooks 配置</div>
      )}

      {/* ── Hook 脚本管理 ── */}
      <div style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600 }}>Hook 脚本</h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn-secondary btn-sm" onClick={importScript}>导入脚本</button>
            <button className="btn-primary btn-sm" onClick={() => setShowScriptForm(!showScriptForm)}>
              {showScriptForm ? '取消' : '新建脚本'}
            </button>
          </div>
        </div>

        {showScriptForm && (
          <div className="card" style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <label className="field-label">脚本文件名</label>
              <input type="text" value={newScriptName} onChange={e => setNewScriptName(e.target.value)}
                placeholder='my_hook.py' style={{ width: '100%' }} />
            </div>
            <button className="btn-primary btn-sm" onClick={createScript} disabled={!newScriptName.trim()}>创建</button>
          </div>
        )}

        {scriptEditor && (
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{scriptEditor.name}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn-primary btn-sm" onClick={saveScript}>保存</button>
                <button className="btn-secondary btn-sm" onClick={() => setScriptEditor(null)}>关闭</button>
                <button className="btn-danger btn-sm" onClick={() => deleteScript(scriptEditor.name)}>删除</button>
              </div>
            </div>
            <textarea
              value={scriptEditor.content}
              onChange={e => setScriptEditor({ ...scriptEditor, content: e.target.value })}
              style={{ width: '100%', height: 260, fontFamily: 'monospace', fontSize: 13, resize: 'vertical' }}
              placeholder='# Hook 脚本内容...'
            />
          </div>
        )}

        <div className="card" style={{ padding: scripts.length === 0 ? '20px' : 0 }}>
          {scripts.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              {isGlobal ? '~/.claude/hooks/' : '{项目}/.claude/hooks/'} 目录下暂无脚本
            </div>
          ) : (
            scripts.map(s => (
              <div key={s.name} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 16px', borderBottom: '1px solid #f1f5f9'
              }}>
                <div style={{ cursor: 'pointer' }} onClick={() => openScript(s.name)}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{s.name}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{s.size} 字节 · {new Date(s.modifiedTime).toLocaleString('zh-CN')}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn-secondary btn-sm" onClick={() => openScript(s.name)}>编辑</button>
                  <button className="btn-danger btn-sm" onClick={() => deleteScript(s.name)}>删除</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

// ════════════════════════════════════════════
//  Skills Tab
// ════════════════════════════════════════════

function SkillsTab() {
  const { confirm } = useConfirm()
  const [skills, setSkills] = useState<any[]>([])
  const [refreshingSkills, setRefreshingSkills] = useState(false)
  const [isGlobal, setIsGlobal] = useState(false)
  const [projectPath, setProjectPath] = useState('')
  const [projects, setProjects] = useState<{ name: string; path: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingSkill, setEditingSkill] = useState<string | null>(null)
  const [fm, setFm] = useState<any>({})
  const [body, setBody] = useState('')
  const [skillName, setSkillName] = useState('')
  const [skillFiles, setSkillFiles] = useState<string[]>([])

  function loadProjects() {
    window.electronAPI.getClaudeProjects().then(res => { if (res.success && res.projects) setProjects(res.projects) })
  }
  useEffect(() => { loadProjects() }, [])

  async function loadSkills() {
    setRefreshingSkills(true)
    if (!isGlobal && !projectPath) { setSkills([]); setTimeout(() => setRefreshingSkills(false), 400); return }
    const res = await window.electronAPI.listSkills(isGlobal, isGlobal ? undefined : projectPath)
    if (res.success) setSkills(res.skills || [])
    setTimeout(() => setRefreshingSkills(false), 400)
  }
  useEffect(() => { loadSkills() }, [isGlobal, projectPath])

  async function openEdit(name: string) {
    setEditingSkill(name); setSkillName(name)
    const res = await window.electronAPI.readSkill(isGlobal, name, isGlobal ? undefined : projectPath)
    if (res.success) { setFm(res.fm || {}); setBody(res.body || ''); setSkillFiles(res.files || []) }
    setShowForm(true)
  }

  function resetForm() {
    setFm({}); setBody(''); setSkillName(''); setEditingSkill(null); setShowForm(false); setSkillFiles([])
  }

  async function handleCreate() {
    if (!skillName.trim()) return
    await window.electronAPI.createSkill(isGlobal, skillName.trim(), fm, body, isGlobal ? undefined : projectPath)
    resetForm(); loadSkills()
  }

  async function handleUpdate() {
    if (!editingSkill) return
    await window.electronAPI.updateSkill(isGlobal, editingSkill, fm, body, isGlobal ? undefined : projectPath)
    resetForm(); loadSkills()
  }

  async function handleDelete(name: string) {
    if (!await confirm({ title: '删除 Skill', message: `确定要删除 Skill "${name}" 吗？` })) return
    await window.electronAPI.deleteSkill(isGlobal, name, isGlobal ? undefined : projectPath)
    loadSkills()
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className={!isGlobal ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setIsGlobal(false)}>项目级</button>
          <button className={isGlobal ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setIsGlobal(true)}>全局</button>
          {!isGlobal && (
            <select value={projectPath} onChange={e => setProjectPath(e.target.value)} onFocus={loadProjects} style={{ minWidth: 180 }}>
              <option value="">选择项目...</option>
              {projects.map(p => <option key={p.path} value={p.path}>{p.name}</option>)}
            </select>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-secondary btn-sm" onClick={loadSkills} disabled={refreshingSkills}>
            <span style={{ display: 'inline-block', animation: refreshingSkills ? 'spin 0.8s linear infinite' : 'none' }}>⟳</span> 刷新
          </button>
          <button className="btn-secondary btn-sm" onClick={() => window.electronAPI.openSkillsDir(isGlobal, isGlobal ? undefined : projectPath)}>打开目录</button>
          <button className="btn-primary btn-sm" onClick={() => { resetForm(); setShowForm(!showForm) }}>
            {showForm ? '取消' : '新建 Skill'}
          </button>
        </div>
      </div>

      {showForm && (
        <div className="card" style={{ maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' }}>
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>{editingSkill ? `编辑: ${editingSkill}` : '新建 Skill'}</h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label className="field-label">目录名 (命令: /{skillName || 'my-skill'})</label>
              <input type="text" value={skillName} onChange={e => setSkillName(e.target.value)}
                disabled={!!editingSkill} placeholder='my-skill'
                style={{ width: '100%', background: editingSkill ? '#f8f9fa' : undefined }} />
            </div>
            <div>
              <label className="field-label">展示名 (name)</label>
              <input type="text" value={fm.name || ''} onChange={e => setFm({ ...fm, name: e.target.value })}
                placeholder='留空 = 目录名' style={{ width: '100%' }} />
            </div>
          </div>

          <div style={{ marginBottom: 10 }}>
            <label className="field-label">描述 (description)</label>
            <input type="text" value={fm.description || ''} onChange={e => setFm({ ...fm, description: e.target.value })}
              placeholder='Skill 的功能以及何时使用它' style={{ width: '100%' }} />
          </div>
          <div style={{ marginBottom: 10 }}>
            <label className="field-label">何时使用 (when_to_use)</label>
            <input type="text" value={fm['when_to_use'] || ''} onChange={e => setFm({ ...fm, when_to_use: e.target.value })}
              placeholder='触发短语或示例请求' style={{ width: '100%' }} />
          </div>

          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 10 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={fm['disable-model-invocation'] || false}
                onChange={e => setFm({ ...fm, 'disable-model-invocation': e.target.checked || undefined })} />
              仅手动调用
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={fm['user-invocable'] === false}
                onChange={e => setFm({ ...fm, 'user-invocable': e.target.checked ? false : undefined })} />
              隐藏菜单
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label className="field-label">允许工具 (allowed-tools)</label>
              <input type="text" value={Array.isArray(fm['allowed-tools']) ? fm['allowed-tools'].join(' ') : (fm['allowed-tools'] || '')}
                onChange={e => setFm({ ...fm, 'allowed-tools': e.target.value ? e.target.value.split(/\s+/) : undefined })}
                placeholder='Bash(git *) Read Grep' style={{ width: '100%' }} />
            </div>
            <div>
              <label className="field-label">禁止工具 (disallowed-tools)</label>
              <input type="text" value={Array.isArray(fm['disallowed-tools']) ? fm['disallowed-tools'].join(' ') : (fm['disallowed-tools'] || '')}
                onChange={e => setFm({ ...fm, 'disallowed-tools': e.target.value ? e.target.value.split(/\s+/) : undefined })}
                placeholder='AskUserQuestion' style={{ width: '100%' }} />
            </div>
          </div>

          <div style={{ marginBottom: 10 }}>
            <label className="field-label">SKILL.md 正文</label>
            <textarea value={body} onChange={e => setBody(e.target.value)}
              placeholder='Skill 的 markdown 说明内容...'
              style={{ width: '100%', height: 180, fontFamily: 'monospace', fontSize: 13, resize: 'vertical' }} />
          </div>

          {skillFiles.length > 0 && (
            <div style={{ marginBottom: 12, background: '#f8fafc', borderRadius: 6, padding: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>目录内文件:</div>
              {skillFiles.map(f => <span key={f} style={{ fontSize: 11, color: '#64748b', marginRight: 12, fontFamily: 'monospace' }}>{f}</span>)}
              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 4 }}>可在"打开目录"中添加支持文件</div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            {editingSkill ? (
              <button className="btn-primary" onClick={handleUpdate}>保存修改</button>
            ) : (
              <button className="btn-primary" onClick={handleCreate}>创建 Skill</button>
            )}
            <button className="btn-secondary btn-sm" onClick={resetForm}>取消</button>
          </div>
        </div>
      )}

      {skills.map(s => (
        <div key={s.dirName} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => openEdit(s.dirName)}>
            <div style={{ fontSize: 14, fontWeight: 500 }}>
              /{s.dirName}
              {s.frontmatter.name ? <span style={{ color: '#64748b', fontWeight: 400 }}> — {s.frontmatter.name}</span> : null}
              {s.frontmatter['disable-model-invocation'] ? <span style={{ fontSize: 10, color: '#f59e0b', marginLeft: 4 }}>[手动]</span> : null}
              {s.frontmatter.context === 'fork' ? <span style={{ fontSize: 10, color: '#3b82f6', marginLeft: 4 }}>[subagent]</span> : null}
            </div>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              {s.frontmatter.description || '(无描述)'}
              {s.files?.length ? ` | ${s.files.length} 个文件` : ''}
            </div>
          </div>
          <button className="btn-danger btn-sm" onClick={(e) => { e.stopPropagation(); handleDelete(s.dirName) }}>删除</button>
        </div>
      ))}

      {skills.length === 0 && !showForm && (
        <div style={{ textAlign: 'center', color: '#64748b', padding: 40 }}>暂无 Skills</div>
      )}
    </div>
  )
}

// ════════════════════════════════════════════
//  Plugins Tab
// ════════════════════════════════════════════

function PluginsTab() {
  const { confirm } = useConfirm()
  const [plugins, setPlugins] = useState<any[]>([])
  const [refreshingPlugins, setRefreshingPlugins] = useState(false)
  const [marketplaces, setMarketplaces] = useState<any[]>([])
  const [showInstall, setShowInstall] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [showMarkets, setShowMarkets] = useState(false)
  const [installName, setInstallName] = useState('')
  const [installScope, setInstallScope] = useState('user')
  const [projectPath, setProjectPath] = useState('')
  const [projects, setProjects] = useState<{ name: string; path: string }[]>([])
  const [addMarketRepo, setAddMarketRepo] = useState('')
  const [createOpts, setCreateOpts] = useState({ name: '', description: '', version: '1.0.0', author: '', targetPath: '' })

  function loadProjects() { window.electronAPI.getClaudeProjects().then((r: any) => { if (r?.projects) setProjects(r.projects) }) }

  useEffect(() => { loadPlugins(); loadMarkets(); loadProjects() }, [])

  async function loadMarkets() {
    const res: any = await window.electronAPI.listMarketplaces()
    setMarketplaces(res?.marketplaces || [])
  }

  async function loadPlugins() {
    setRefreshingPlugins(true)
    const res: any = await window.electronAPI.listPlugins()
    setPlugins((res?.plugins || res || []))
    setTimeout(() => setRefreshingPlugins(false), 400)
  }

  async function handleInstall() {
    const pkg = installName.trim()
    if (!pkg) { showToast('请输入插件名称或路径', 'info'); return }
    const res = await window.electronAPI.installPlugin(pkg, installScope === 'project' && projectPath ? `project:${projectPath}` : installScope)
    if (res.success) { showToast(`安装成功`, 'success'); setShowInstall(false); setInstallName(''); loadPlugins() }
    else showToast('安装失败: ' + res.message, 'error')
  }

  async function handleCreatePlugin() {
    if (!createOpts.name.trim()) { showToast('插件名称必填', 'info'); return }
    if (!createOpts.targetPath.trim()) { showToast('请选择保存目录', 'info'); return }
    const res = await window.electronAPI.createPlugin(createOpts)
    if (res.success) {
      showToast(`插件已创建: ${res.path}`, 'success')
      setShowCreate(false); setInstallName(res.path || '')
    } else showToast('创建失败: ' + res.message, 'error')
  }

  async function handleToggle(name: string, enable: boolean, scope: string) {
    await window.electronAPI.togglePlugin(name, enable, scope)
    showToast(name + (enable ? ' 已启用' : ' 已禁用'), 'success'); loadPlugins()
  }

  async function handleUninstall(name: string, scope: string) {
    if (!await confirm({ title: '卸载插件', message: `确定要卸载 ${name} 吗？` })) return
    const res = await window.electronAPI.uninstallPlugin(name, scope)
    if (res.success) { showToast(name + ' 已卸载', 'success'); loadPlugins() }
    else showToast('卸载失败: ' + res.message, 'error')
  }

  async function handleUpdate(name: string) {
    const res = await window.electronAPI.updatePlugin(name)
    if (res.success) { showToast(name + ' 已更新', 'success'); loadPlugins() }
    else showToast('更新失败: ' + res.message, 'error')
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ fontSize: 15, margin: 0 }}>已安装插件 ({plugins.length})</h3>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn-secondary btn-sm" onClick={loadPlugins} disabled={refreshingPlugins}>
            <span style={{ display: 'inline-block', animation: refreshingPlugins ? 'spin 0.8s linear infinite' : 'none' }}>⟳</span> 刷新
          </button>
          <button className="btn-secondary btn-sm" onClick={() => { setShowCreate(!showCreate); setShowInstall(false) }}>
            {showCreate ? '取消' : '创建插件'}
          </button>
          <button className="btn-primary btn-sm" onClick={() => { setShowInstall(!showInstall); setShowCreate(false) }}>
            {showInstall ? '取消' : '安装插件'}
          </button>
        </div>
      </div>

      {/* 安装插件 */}
      {showInstall && (
        <div className="card">
          <h4 style={{ fontSize: 14, marginBottom: 10 }}>安装插件</h4>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="field-label">名称 或 本地路径 或 市场来源</label>
              <input type="text" value={installName} onChange={e => setInstallName(e.target.value)}
                placeholder='formatter 或 ./my-plugin 或 formatter@my-market' style={{ width: '100%' }} />
            </div>
            <div>
              <label className="field-label">范围</label>
              <select value={installScope} onChange={e => setInstallScope(e.target.value)}>
                <option value="user">全局 (user)</option>
                <option value="project">项目 (project)</option>
                <option value="local">本地 (local)</option>
              </select>
            </div>
            {installScope === 'project' && (
              <div>
                <label className="field-label">选择项目</label>
                <select value={projectPath} onChange={e => setProjectPath(e.target.value)} onFocus={loadProjects}>
                  <option value="">选择项目...</option>
                  {projects.map((p: any) => <option key={p.path} value={p.path}>{p.name}</option>)}
                </select>
              </div>
            )}
            <button className="btn-primary" onClick={handleInstall}>安装</button>
          </div>
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>市场 ({marketplaces.length})</span>
              <button className="btn-secondary btn-sm" onClick={() => { setShowMarkets(!showMarkets); loadMarkets() }}>
                {showMarkets ? '收起' : '管理'}
              </button>
            </div>
            {showMarkets && (
              <>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <input type="text" value={addMarketRepo} onChange={e => setAddMarketRepo(e.target.value)}
                    placeholder='anthropics/claude-plugins-community' style={{ flex: 1 }} />
                  <button className="btn-primary btn-sm" onClick={async () => {
                    if (!addMarketRepo.trim()) return
                    const r = await window.electronAPI.addMarketplace(addMarketRepo.trim())
                    if (r.success) { showToast('市场已添加', 'success'); setAddMarketRepo(''); loadMarkets() }
                    else showToast('添加失败: ' + r.message, 'error')
                  }}>添加</button>
                </div>
                {marketplaces.map((m: any) => (
                  <div key={m.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 0', borderBottom: '1px solid #f1f5f9' }}>
                    <div style={{ fontSize: 12 }}>
                      <span style={{ fontWeight: 500 }}>{m.name}</span>
                      <span style={{ color: '#64748b', marginLeft: 8, fontSize: 11 }}>{m.url || ''}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn-secondary btn-sm" onClick={async () => {
                        const r = await window.electronAPI.updateMarketplace(m.name)
                        if (r.success) showToast('市场已更新', 'success')
                        else showToast('更新失败', 'error')
                      }}>更新</button>
                      <button className="btn-danger btn-sm" onClick={async () => {
                        if (!await confirm({ title: '移除市场', message: `确定要移除市场 "${m.name}" 吗？` })) return
                        await window.electronAPI.removeMarketplace(m.name)
                        loadMarkets()
                      }}>移除</button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
          <div className="small-note">提示：本地插件使用路径（如 ./my-plugin）；市场插件格式为 名称@市场（如 github@claude-plugins-official）</div>
        </div>
      )}

      {/* 创建插件 */}
      {showCreate && (
        <div className="card">
          <h4 style={{ fontSize: 14, marginBottom: 10 }}>创建新插件</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label className="field-label">插件名 * (kebab-case)</label>
              <input type="text" value={createOpts.name} onChange={e => setCreateOpts({ ...createOpts, name: e.target.value })}
                placeholder='my-first-plugin' style={{ width: '100%' }} />
            </div>
            <div>
              <label className="field-label">版本</label>
              <input type="text" value={createOpts.version} onChange={e => setCreateOpts({ ...createOpts, version: e.target.value })}
                placeholder='1.0.0' style={{ width: '100%' }} />
            </div>
            <div>
              <label className="field-label">描述</label>
              <input type="text" value={createOpts.description} onChange={e => setCreateOpts({ ...createOpts, description: e.target.value })}
                placeholder='插件功能描述' style={{ width: '100%' }} />
            </div>
            <div>
              <label className="field-label">作者</label>
              <input type="text" value={createOpts.author} onChange={e => setCreateOpts({ ...createOpts, author: e.target.value })}
                placeholder='Your Name' style={{ width: '100%' }} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="field-label">保存到 * (目录路径)</label>
              <input type="text" value={createOpts.targetPath} onChange={e => setCreateOpts({ ...createOpts, targetPath: e.target.value })}
                placeholder='D:\plugins' style={{ width: '100%' }} />
            </div>
          </div>
          <div className="small-note" style={{ marginBottom: 8 }}>
            将创建 {createOpts.name || 'my-plugin'}/.claude-plugin/plugin.json + skills/ + hooks/ 目录结构
          </div>
          <button className="btn-primary" onClick={handleCreatePlugin}>创建插件</button>
        </div>
      )}

      {/* 已安装列表 */}
      {plugins.map((p, i) => (
        <div key={i} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 500 }}>
                {p.name}
                <span style={{ fontSize: 11, color: '#64748b', marginLeft: 6 }}>v{p.version}</span>
                <span style={{ fontSize: 10, marginLeft: 6, padding: '1px 6px', borderRadius: 3,
                  background: p.scope === 'user' ? '#dbeafe' : p.scope === 'project' ? '#d1fae5' : '#fef3c7',
                  color: p.scope === 'user' ? '#2563eb' : '#059669' }}>{p.scope}</span>
                <span style={{ fontSize: 10, marginLeft: 4, padding: '1px 6px', borderRadius: 3,
                  background: p.enabled ? '#d1fae5' : '#fee2e2', color: p.enabled ? '#059669' : '#dc2626' }}>
                  {p.enabled ? '启用' : '禁用'}
                </span>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                {p.description}{p.author ? ` · ${p.author}` : ''}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0, marginLeft: 12 }}>
              <button className="btn-secondary btn-sm" onClick={() => handleUpdate(p.name)}>更新</button>
              <button className={p.enabled ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                onClick={() => handleToggle(p.name, !p.enabled, p.scope)}>
                {p.enabled ? '禁用' : '启用'}
              </button>
              <button className="btn-danger btn-sm" onClick={() => handleUninstall(p.name, p.scope)}>卸载</button>
            </div>
          </div>
        </div>
      ))}

      {plugins.length === 0 && !showInstall && !showCreate && (
        <div style={{ textAlign: 'center', color: '#64748b', padding: 40 }}>
          暂无已安装插件
          <div style={{ marginTop: 8, fontSize: 12 }}>使用"创建插件"生成插件目录，或"安装插件"从本地/市场安装</div>
        </div>
      )}
    </div>
  )
}

// ════════════════════════════════════════════
//  MCP Tab
// ════════════════════════════════════════════

function McpTab() {
  const { confirm } = useConfirm()
  const [servers, setServers] = useState<any[]>([])
  const [refreshingMcp, setRefreshingMcp] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ name: '', type: 'http', url: '', command: '', args: '', scope: 'user', env: '' })

  useEffect(() => { loadServers() }, [])

  async function loadServers() {
    setRefreshingMcp(true)
    const res: any = await window.electronAPI.listMcp()
    if (res?.servers) setServers(res.servers)
    setTimeout(() => setRefreshingMcp(false), 400)
  }

  async function handleAdd() {
    if (!form.name.trim()) { showToast('服务器名称必填', 'info'); return }
    const res = await window.electronAPI.addMcp(form)
    if (res.success) { showToast('MCP 服务器已添加', 'success'); setShowAdd(false); loadServers() }
    else showToast('添加失败: ' + res.message, 'error')
  }

  async function handleRemove(name: string) {
    if (!await confirm({ title: '移除 MCP', message: `确定要移除 MCP 服务器 "${name}" 吗？` })) return
    const res = await window.electronAPI.removeMcp(name)
    if (res.success) { showToast('已移除', 'success'); loadServers() }
    else showToast('移除失败: ' + res.message, 'error')
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ fontSize: 15, margin: 0 }}>MCP 服务器 ({servers.length})</h3>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn-secondary btn-sm" onClick={loadServers} disabled={refreshingMcp}>
            <span style={{ display: 'inline-block', animation: refreshingMcp ? 'spin 0.8s linear infinite' : 'none' }}>⟳</span> 刷新
          </button>
          <button className="btn-primary btn-sm" onClick={() => setShowAdd(!showAdd)}>
            {showAdd ? '取消' : '添加服务器'}
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="card">
          <h4 style={{ fontSize: 14, marginBottom: 10 }}>添加 MCP 服务器</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div><label className="field-label">名称 *</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder='github / postgres' style={{ width: '100%' }} /></div>
            <div><label className="field-label">类型</label>
              <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} style={{ width: '100%' }}>
                <option value="http">HTTP</option><option value="stdio">Stdio (本地)</option></select></div>
            <div><label className="field-label">范围</label>
              <select value={form.scope} onChange={e => setForm({ ...form, scope: e.target.value })} style={{ width: '100%' }}>
                <option value="user">全局 (user)</option><option value="project">项目 (project)</option><option value="local">本地 (local)</option></select></div>
            {form.type === 'http' ? (
              <div><label className="field-label">URL *</label>
                <input type="text" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder='https://mcp.example.com/mcp' style={{ width: '100%' }} /></div>
            ) : (<>
              <div><label className="field-label">命令 *</label>
                <input type="text" value={form.command} onChange={e => setForm({ ...form, command: e.target.value })} placeholder='npx / python / node' style={{ width: '100%' }} /></div>
              <div><label className="field-label">参数</label>
                <input type="text" value={form.args} onChange={e => setForm({ ...form, args: e.target.value })} placeholder='-y my-mcp-server' style={{ width: '100%' }} /></div>
            </>)}
          </div>
          <div style={{ marginBottom: 10 }}>
            <label className="field-label">环境变量 (可选, KEY=value)</label>
            <input type="text" value={form.env} onChange={e => setForm({ ...form, env: e.target.value })} placeholder='API_KEY=sk-xxx' style={{ width: '100%' }} /></div>
          <button className="btn-primary" onClick={handleAdd}>添加</button>
          <div className="small-note" style={{ marginTop: 6 }}>添加后在 Claude Code 中运行 /mcp 查看服务器状态和工具列表</div>
        </div>
      )}

      {servers.map((s: any) => (
        <div key={s.name} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500 }}>
              {s.name}
              <span style={{ fontSize: 10, marginLeft: 6, padding: '1px 6px', borderRadius: 3, background: s.status === 'connected' ? '#d1fae5' : '#fee2e2', color: s.status === 'connected' ? '#059669' : '#dc2626' }}>{s.status || 'unknown'}</span>
              <span style={{ fontSize: 10, marginLeft: 4, padding: '1px 6px', borderRadius: 3, background: '#dbeafe', color: '#2563eb' }}>{s.type}</span>
              <span style={{ fontSize: 10, marginLeft: 4, color: '#64748b' }}>{s.scope}</span>
              {s.toolCount > 0 && <span style={{ fontSize: 10, marginLeft: 4, color: '#6366f1' }}>{s.toolCount} 工具</span>}
            </div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2, fontFamily: 'monospace' }}>{s.url || s.command || ''}</div>
          </div>
          <button className="btn-danger btn-sm" onClick={() => handleRemove(s.name)}>移除</button>
        </div>
      ))}

      {servers.length === 0 && !showAdd && (
        <div style={{ textAlign: 'center', color: '#64748b', padding: 40 }}>
          暂无 MCP 服务器<div style={{ marginTop: 8, fontSize: 12 }}>添加 MCP 服务器来扩展 Claude Code 的工具能力</div>
        </div>
      )}
    </div>
  )
}

// ══ Styles & Keys ══

function StylesTab() {
  const [styles, setStyles] = useState<any[]>([])
  const [refreshingStyles, setRefreshingStyles] = useState(false)
  const [isGlobal, setIsGlobal] = useState(false)
  const [projectPath, setProjectPath] = useState('')
  const [projects, setProjects] = useState<{ name: string; path: string }[]>([])
  const [editName, setEditName] = useState('')
  const [editContent, setEditContent] = useState('')
  const [editFm, setEditFm] = useState<Record<string, any>>({})
  const [showEdit, setShowEdit] = useState(false)

  function loadProjects() { window.electronAPI.getClaudeProjects().then((r: any) => { if (r?.projects) setProjects(r.projects) }) }
  useEffect(() => { loadProjects() }, [])

  const load = () => {
    setRefreshingStyles(true)
    if (!isGlobal && !projectPath) { setStyles([]); setTimeout(() => setRefreshingStyles(false), 400); return }
    window.electronAPI.listStyles?.(isGlobal, isGlobal ? undefined : projectPath).then((r: any) => {
      if (r?.styles) setStyles(r.styles)
      setTimeout(() => setRefreshingStyles(false), 400)
    })
  }
  useEffect(() => { load() }, [isGlobal, projectPath])

  async function open(name: string) {
    const r: any = await window.electronAPI.readStyle?.(isGlobal, name, isGlobal ? undefined : projectPath)
    setEditName(name); setEditContent(r?.content || ''); setEditFm(r?.fm || {}); setShowEdit(true)
  }

  async function save() {
    if (!editName.trim()) return
    await window.electronAPI.writeStyle?.(isGlobal, editName.trim(), editContent, isGlobal ? undefined : projectPath, editFm)
    setShowEdit(false); load()
  }

  async function del(name: string) {
    if (!confirm(`删除样式 "${name}"？`)) return
    await window.electronAPI.deleteStyle?.(isGlobal, name, isGlobal ? undefined : projectPath); load()
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className={!isGlobal ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setIsGlobal(false)}>项目级</button>
          <button className={isGlobal ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setIsGlobal(true)}>全局</button>
          {!isGlobal && (
            <select value={projectPath} onChange={e => setProjectPath(e.target.value)} onFocus={loadProjects} style={{ minWidth: 180 }}>
              <option value="">选择项目...</option>
              {projects.map((p: any) => <option key={p.path} value={p.path}>{p.name}</option>)}
            </select>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn-secondary btn-sm" onClick={load} disabled={refreshingStyles}>
            <span style={{ display: 'inline-block', animation: refreshingStyles ? 'spin 0.8s linear infinite' : 'none' }}>⟳</span> 刷新
          </button>
          <button className="btn-primary btn-sm" onClick={() => { setEditName(''); setEditContent(''); setEditFm({}); setShowEdit(true) }}>新建样式</button>
        </div>
      </div>

      {showEdit && (
        <div className="card">
          <label className="field-label">样式名（不含 .md）</label>
          <input type="text" value={editName} onChange={e => setEditName(e.target.value)} placeholder='explanatory' style={{ width: '100%', marginBottom: 8 }} disabled={!!editName && styles.some((s: any) => s.name === editName)} />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 8 }}>
            <div>
              <label className="field-label">展示名 (name)</label>
              <input type="text" value={editFm.name || ''} onChange={e => setEditFm({ ...editFm, name: e.target.value })} placeholder='留空 = 同文件名' style={{ width: '100%' }} />
            </div>
            <div>
              <label className="field-label">描述 (description)</label>
              <input type="text" value={editFm.description || ''} onChange={e => setEditFm({ ...editFm, description: e.target.value })} placeholder='在 /config 选择器中显示的描述' style={{ width: '100%' }} />
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, marginBottom: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={editFm['keep-coding-instructions'] === true} onChange={e => setEditFm({ ...editFm, 'keep-coding-instructions': e.target.checked || undefined })} />
            保留编码指令 (keep-coding-instructions) — 勾选后 Claude 保持编码行为，仅改变沟通风格
          </label>

          <label className="field-label">正文 (markdown)</label>
          <textarea value={editContent} onChange={e => setEditContent(e.target.value)} placeholder='在这里写回复风格的指令，如：回答问题时请详细解释原理...' style={{ width: '100%', height: 200, fontFamily: 'monospace', fontSize: 13, resize: 'vertical', marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 6 }}><button className="btn-primary btn-sm" onClick={save}>保存</button><button className="btn-secondary btn-sm" onClick={() => setShowEdit(false)}>取消</button></div>
        </div>
      )}

      {styles.map((s: any) => (
        <div key={s.name} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <div style={{ cursor: 'pointer' }} onClick={() => open(s.name)}>
            <div style={{ fontSize: 14, fontWeight: 500, fontFamily: 'monospace' }}>{s.name}</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>{s.description ? `${s.description} · ` : ''}{s.size} 字节 · {s.time}</div>
          </div>
          <button className="btn-danger btn-sm" onClick={() => del(s.name)}>删除</button>
        </div>
      ))}
      {styles.length === 0 && !showEdit && <div style={{ textAlign: 'center', color: '#94a3b8', padding: 40 }}>暂无输出样式</div>}
      <div className="small-note" style={{ marginTop: 12 }}>
        保存后在 Claude Code 中使用 /config 或 /style {'{样式名}'} 切换<br />
        提示：新建样式默认会去除 Claude 编码指令——如需保留编码行为，请勾选「保留编码指令」
      </div>
    </div>
  )
}

function KeysTab() {
  const [content, setContent] = useState('')
  const [saved, setSaved] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  async function loadKeys() {
    setRefreshing(true)
    const r: any = await window.electronAPI.readKeybindings?.()
    if (r?.content) setContent(r.content)
    setTimeout(() => setRefreshing(false), 400)
  }

  useEffect(() => { loadKeys() }, [])
  async function save() {
    const r: any = await window.electronAPI.writeKeybindings?.(content)
    if (r?.success) { setSaved(true); setTimeout(() => setSaved(false), 2000) } else showToast('保存失败: ' + (r?.error || 'JSON 错误'), 'error')
  }
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ fontSize: 15, margin: 0 }}>键盘快捷键 (keybindings.json)</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-secondary btn-sm" onClick={loadKeys} disabled={refreshing} title="刷新">
            <span style={{ display: 'inline-block', animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }}>⟳</span> 刷新
          </button>
          <button className="btn-primary btn-sm" onClick={save}>{saved ? '已保存 ✓' : '保存'}</button>
        </div>
      </div>
      <div className="card">
        <textarea value={content} onChange={e => setContent(e.target.value)} style={{ width: '100%', height: 400, fontFamily: 'monospace', fontSize: 13, resize: 'vertical' }} placeholder={'[\n  {"key": "ctrl+s", "command": "search"}\n]'} />
        <div className="small-note" style={{ marginTop: 8 }}>JSON 数组格式，保存后重启 Claude Code 生效。路径: ~\.claude\keybindings.json</div>
      </div>
    </div>
  )
}
