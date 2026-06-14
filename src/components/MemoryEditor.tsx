import { useState, useEffect, useCallback } from 'react'
import ScopeToggle from './ScopeToggle'
import { useConfirm } from './ConfirmModal'
import { showToast } from './Toast'
import { MEMORY_TYPES } from '../utils/constants'

export default function MemoryEditor() {
  const { confirm } = useConfirm()
  const [isGlobal, setIsGlobal] = useState(true)
  const [projectPath, setProjectPath] = useState('')
  const [projects, setProjects] = useState<{ name: string; path: string }[]>([])
  const [memories, setMemories] = useState<any[]>([])
  const [selectedMemory, setSelectedMemory] = useState<any>(null)
  const [filterType, setFilterType] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', type: 'user', body: '' })
  const [editing, setEditing] = useState(false)
  const [oldName, setOldName] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  async function loadProjects() {
    const res = await window.electronAPI.getClaudeProjects()
    if (res.success && res.projects) setProjects(res.projects)
  }

  // 组件挂载时预加载项目列表
  useEffect(() => { loadProjects() }, [])

  const loadMemories = useCallback(async () => {
    setRefreshing(true)
    if (!isGlobal && !projectPath) {
      setMemories([])
      setTimeout(() => setRefreshing(false), 400)
      return
    }
    const res = await window.electronAPI.listMemories(isGlobal, isGlobal ? undefined : projectPath)
    if (res.success) setMemories(res.memories || [])
    setTimeout(() => setRefreshing(false), 400)
  }, [isGlobal, projectPath])

  useEffect(() => { loadMemories() }, [loadMemories])

  function handleCreate() {
    setForm({ name: '', description: '', type: 'user', body: '' })
    setEditing(false)
    setShowForm(true)
  }

  function handleEdit(m: any) {
    setForm({ name: m.name, description: m.description, type: m.type, body: m.content })
    setOldName(m.name)
    setEditing(true)
    setShowForm(true)
  }

  async function handleSave() {
    if (!form.name.trim() || !form.description.trim()) {
      showToast('名称和描述不能为空', 'info')
      return
    }
    let res: any
    if (editing) {
      res = await window.electronAPI.updateMemory(
        isGlobal, oldName, form.name, form.description, form.type, form.body,
        isGlobal ? undefined : projectPath
      )
    } else {
      res = await window.electronAPI.createMemory(
        isGlobal, form.name, form.description, form.type, form.body,
        isGlobal ? undefined : projectPath
      )
    }
    if (res.success) {
      showToast(editing ? '记忆已更新' : '记忆已创建', 'success')
      setShowForm(false)
      loadMemories()
    } else {
      showToast('保存失败: ' + (res.error || '未知错误'), 'error')
    }
  }

  async function handleDelete(name: string) {
    if (!await confirm({ title: '删除记忆', message: `确定要删除记忆 "${name}" 吗？` })) return
    await window.electronAPI.deleteMemory(isGlobal, name, isGlobal ? undefined : projectPath)
    loadMemories()
  }

  const filteredMemories = filterType
    ? memories.filter(m => m.type === filterType)
    : memories

  return (
    <div>
      <ScopeToggle
        isGlobal={isGlobal}
        onToggle={setIsGlobal}
        projects={projects}
        projectPath={projectPath}
        onProjectChange={setProjectPath}
        onFocus={loadProjects}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
            style={{ minWidth: 120 }}
          >
            <option value="">全部类型</option>
            {MEMORY_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <button className="btn-secondary btn-sm" onClick={loadMemories} disabled={refreshing}>
            <span style={{ display: 'inline-block', animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }}>⟳</span> 刷新
          </button>
        </div>
        <button className="btn-primary btn-sm" onClick={handleCreate}>新建记忆</button>
      </div>

      {/* 新建/编辑表单 */}
      {showForm && (
        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>{editing ? '编辑记忆' : '新建记忆'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: '#64748b', display: 'block', marginBottom: 4 }}>名称 (slug)</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="英文小写+短横线"
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: '#64748b', display: 'block', marginBottom: 4 }}>类型</label>
              <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} style={{ width: '100%' }}>
                {MEMORY_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: '#64748b', display: 'block', marginBottom: 4 }}>描述</label>
            <input
              type="text"
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="一句话描述"
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: '#64748b', display: 'block', marginBottom: 4 }}>正文</label>
            <textarea
              value={form.body}
              onChange={e => setForm({ ...form, body: e.target.value })}
              placeholder="记忆内容..."
              style={{ width: '100%', height: 120, resize: 'vertical' }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button className="btn-primary" onClick={handleSave}>保存</button>
            <button className="btn-secondary" onClick={() => setShowForm(false)}>取消</button>
          </div>
        </div>
      )}

      {/* 记忆列表 */}
      {filteredMemories.map(m => (
        <div key={m.name} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{m.name}</span>
              <span style={{
                fontSize: 11,
                padding: '1px 8px',
                borderRadius: 10,
                background: typeColor(m.type),
                color: '#fff'
              }}>
                {MEMORY_TYPES.find(t => t.value === m.type)?.label || m.type}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn-secondary btn-sm" onClick={() => handleEdit(m)}>编辑</button>
              <button className="btn-danger btn-sm" onClick={() => handleDelete(m.name)}>删除</button>
            </div>
          </div>
          <div style={{ fontSize: 13, color: '#64748b', marginBottom: 4 }}>{m.description}</div>
          <div style={{ fontSize: 13, whiteSpace: 'pre-wrap', maxHeight: 80, overflow: 'hidden' }}>
            {m.content?.slice(0, 200)}
          </div>
        </div>
      ))}

      {filteredMemories.length === 0 && !showForm && (
        <div style={{ textAlign: 'center', color: '#64748b', padding: 40 }}>暂无记忆</div>
      )}
    </div>
  )
}

function typeColor(type: string): string {
  const colors: Record<string, string> = {
    user: '#3b82f6',
    feedback: '#f59e0b',
    project: '#22c55e',
    reference: '#8b5cf6'
  }
  return colors[type] || '#94a3b8'
}
