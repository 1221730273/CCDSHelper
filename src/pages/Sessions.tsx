import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatNumber, formatDate, decodeProjectName } from '../utils/format'
import { showToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmModal'
import { getStore, setStore } from '../utils/store'
import styles from '../styles/Sessions.module.css'

const STORE_KEY = 'sessions'

export default function Sessions() {
  const navigate = useNavigate()
  const { confirm, choose } = useConfirm()
  const cached = getStore<any>(STORE_KEY)
  const [projects, setProjects] = useState<any[]>(cached?.projects || [])
  const [selectedProject, setSelectedProject] = useState<any>(cached?.selectedProject || null)
  const [sessions, setSessions] = useState<any[]>(cached?.sessions || [])
  const [archivedSessions, setArchivedSessions] = useState<any[]>([])
  const [projectStats, setProjectStats] = useState<any>(cached?.projectStats || null)
  const [firstLoad, setFirstLoad] = useState(!cached)
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set())
  const [showArchived, setShowArchived] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [resumingId, setResumingId] = useState<string | null>(null)
  const [renameTarget, setRenameTarget] = useState<{ uuid: string; title: string } | null>(null)
  const [renameInput, setRenameInput] = useState('')

  const displayedSessions = showArchived ? archivedSessions : sessions

  const loadProjects = useCallback(async (autoSelect = false) => {
    const result = await window.electronAPI.getProjectList()
    if (result.success && result.projects) {
      setProjects(result.projects)
      if (autoSelect || (result.projects.length > 0 && !selectedProject)) {
        setSelectedProject(result.projects[0])
      }
    }
  }, [selectedProject])

  const loadSessions = useCallback(async (projectPath: string, showSpin = false) => {
    if (!projectPath) return
    if (showSpin) setRefreshing(true)
    const [sessionRes, statsRes] = await Promise.all([
      window.electronAPI.getSessionList(projectPath),
      window.electronAPI.getProjectTokenStats(projectPath)
    ])
    const data: any = { projects, selectedProject, sessions: [], projectStats: null }
    if (sessionRes.success) { setSessions(sessionRes.sessions || []); data.sessions = sessionRes.sessions }
    if (statsRes.success) { setProjectStats(statsRes.stats); data.projectStats = statsRes.stats }
    data.projects = projects; data.selectedProject = selectedProject
    setStore(STORE_KEY, data)
    setCheckedItems(new Set())
    if (showSpin) setTimeout(() => setRefreshing(false), 600)
  }, [projects, selectedProject])

  useEffect(() => { loadProjects() }, [])
  useEffect(() => {
    if (selectedProject && firstLoad) { loadSessions(selectedProject.path); setFirstLoad(false) }
  }, [selectedProject, firstLoad])

  function toggleCheck(uuid: string) {
    const next = new Set(checkedItems)
    next.has(uuid) ? next.delete(uuid) : next.add(uuid)
    setCheckedItems(next)
  }

  function toggleAll() {
    setCheckedItems(checkedItems.size === displayedSessions.length ? new Set() : new Set(displayedSessions.map((s: any) => s.uuid)))
  }

  async function handleArchive() {
    if (checkedItems.size === 0) { showToast('请先选择要归档的会话', 'info'); return }
    if (!await confirm({ title: '归档会话', message: `确定要归档选中的 ${checkedItems.size} 个会话吗？` })) return
    const res = await window.electronAPI.archiveSessions(selectedProject.path, Array.from(checkedItems))
    if (res.success) showToast(`归档完成: ${res.successCount} 个`, 'success')
    else showToast('归档失败: ' + (res.error || ''), 'error')
    loadSessions(selectedProject.path)
  }

  async function handleDelete() {
    if (checkedItems.size === 0) { showToast('请先选择要删除的会话', 'info'); return }
    if (!await confirm({ title: '删除对话', message: `确定要永久删除选中的 ${checkedItems.size} 个对话吗？\n\n此操作不可恢复！`, danger: true })) return
    const res = await window.electronAPI.deleteSessions(selectedProject.path, Array.from(checkedItems))
    if (res.success) showToast(`已删除 ${res.successCount} 个`, 'success')
    else showToast('删除失败: ' + (res.error || ''), 'error')
    loadSessions(selectedProject.path)
  }

  async function handleRestore() {
    if (checkedItems.size === 0) { showToast('请先选择要还原的会话', 'info'); return }
    if (!await confirm({ title: '还原会话', message: `确定要还原选中的 ${checkedItems.size} 个归档会话吗？` })) return
    const res = await window.electronAPI.restoreSessions(selectedProject.path, Array.from(checkedItems))
    if (res.success) {
      showToast(`还原完成: ${res.successCount} 个`, 'success')
      loadSessions(selectedProject.path)
      setArchivedSessions(prev => prev.filter(s => !checkedItems.has(s.uuid)))
      setCheckedItems(new Set())
    } else showToast('还原失败: ' + (res.error || ''), 'error')
  }

  async function handleRenameConfirm() {
    if (!renameTarget || !renameInput.trim()) { setRenameTarget(null); return }
    const res = await window.electronAPI.renameSession(selectedProject.path, renameTarget.uuid, renameInput.trim())
    if (res.success) {
      showToast('已重命名', 'success')
      loadSessions(selectedProject.path)
    } else {
      showToast('重命名失败: ' + (res.error || ''), 'error')
    }
    setRenameTarget(null)
  }

  async function handleExport() {
    if (checkedItems.size === 0) { showToast('请先选择要导出的会话', 'info'); return }
    const res = await window.electronAPI.exportSessions(selectedProject.path, Array.from(checkedItems))
    if (res.success) showToast(`已导出 ${res.count} 个`, 'success')
    else showToast('导出失败: ' + (res.error || ''), 'error')
  }

  async function handleImport() {
    const res = await window.electronAPI.importSessions(selectedProject.path)
    if (res.success) { showToast(`导入完成: ${res.count} 个`, 'success'); loadSessions(selectedProject.path) }
    else if (res.error) showToast(res.error, 'error')
  }

  async function handleDeleteProject() {
    if (!selectedProject) return
    if (!await confirm({ title: '删除项目', message: `确定要删除项目 "${selectedProject.name}" 吗？\n\n路径: ${selectedProject.path}\n\n该项目下所有对话（含归档）将被永久删除！`, danger: true })) return
    const res = await window.electronAPI.deleteProject(selectedProject.path)
    if (res.success) {
      showToast(`项目 \"${selectedProject.name}\" 已删除`, 'success')
      setSessions([])
      setProjectStats(null)
      setSelectedProject(null)
      setFirstLoad(true)
      loadProjects(true)
    } else {
      showToast('删除失败: ' + (res.error || ''), 'error')
    }
  }

  async function loadArchived() {
    if (!showArchived) {
      const res = await window.electronAPI.getArchivedSessions(selectedProject.path)
      if (res.success) setArchivedSessions(res.sessions || [])
      setCheckedItems(new Set())
    }
    setShowArchived(!showArchived)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>项目会话管理</h1>
        <button className="btn-secondary btn-sm" onClick={() => selectedProject && loadSessions(selectedProject.path, true)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{
            display: 'inline-block',
            animation: refreshing ? 'spin 0.8s linear infinite' : 'none',
            color: !refreshing ? '#22c55e' : undefined
          }}>{refreshing ? '⟳' : '✓'}</span>
          刷新
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        {projects.map(p => (
          <button key={p.name} className={selectedProject?.name === p.name ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
            onClick={() => { setSelectedProject(p); setShowArchived(false); setFirstLoad(true) }}>
            {p.name} <span style={{ marginLeft: 6, opacity: 0.7, fontSize: 11 }}>({p.sessionCount})</span>
          </button>
        ))}
        {selectedProject && (
          <button className="btn-danger btn-sm" onClick={handleDeleteProject} style={{ marginLeft: 'auto' }}>删除项目</button>
        )}
      </div>

      {projectStats && (
        <div className={styles.statsBar}>
          <div className={styles.statItem}><span className={styles.statLabel}>总输入</span><span className={styles.statValue}>{formatNumber(projectStats.totalInput)}</span></div>
          <div className={styles.statItem}><span className={styles.statLabel}>总输出</span><span className={styles.statValue}>{formatNumber(projectStats.totalOutput)}</span></div>
          <div className={styles.statItem}><span className={styles.statLabel}>缓存读取 Token</span><span className={styles.statValue}>{formatNumber(projectStats.totalCacheRead)}</span></div>
          <div className={styles.statItem}><span className={styles.statLabel}>命中率</span><span className={styles.statValue}>{projectStats.totalCacheHitRate}%</span></div>
          <div className={styles.statItem}><span className={styles.statLabel}>会话数</span><span className={styles.statValue}>{projectStats.totalSessions}</span></div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn-secondary btn-sm" onClick={toggleAll}>
          {checkedItems.size === displayedSessions.length && displayedSessions.length > 0 ? '取消全选' : '全选'}
        </button>
        {!showArchived ? (
          <>
            <button className="btn-secondary btn-sm" onClick={handleArchive}>归档所选</button>
            <button className="btn-danger btn-sm" onClick={handleDelete}>删除对话</button>
            <button className="btn-secondary btn-sm" onClick={handleExport}>导出所选</button>
            <button className="btn-secondary btn-sm" onClick={handleImport}>导入对话</button>
            <button className="btn-secondary btn-sm" onClick={loadArchived}>查看归档</button>
          </>
        ) : (
          <>
            <button className="btn-primary btn-sm" onClick={handleRestore}>还原所选</button>
            <button className="btn-danger btn-sm" onClick={handleDelete}>删除对话</button>
            <button className="btn-secondary btn-sm" onClick={() => setShowArchived(false)}>返回活跃对话</button>
          </>
        )}
      </div>

      <div className="card" style={{ padding: 0 }}>
        {displayedSessions.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>{showArchived ? '暂无归档会话' : '暂无会话'}</div>
        ) : (
          <>
            <div style={{ padding: '8px 16px', fontSize: 11, color: '#94a3b8', borderBottom: '1px solid #f1f5f9', display: 'flex', gap: 14 }}>
              <span>📋 查看</span><span>✏️ 重命名</span><span>▶️ 继续</span>
            </div>
            <table className={styles.table}>
            <thead><tr><th style={{ width: 40 }}></th><th>标题</th><th>UUID</th><th>创建时间</th><th>最后修改</th><th>操作</th></tr></thead>
            <tbody>
              {displayedSessions.map((s: any) => (
                <tr key={s.uuid}>
                  <td style={{ textAlign: 'center' }}><input type="checkbox" checked={checkedItems.has(s.uuid)} onChange={() => toggleCheck(s.uuid)} /></td>
                  <td className={styles.titleCell}>{s.title}</td>
                  <td className={styles.uuidCell}>{s.uuid.slice(0, 12)}</td>
                  <td>{formatDate(s.createdTime)}</td>
                  <td>{formatDate(s.modifiedTime)}</td>
                  <td>
                <button className="btn-icon" title="查看详情" onClick={() => navigate(`/session/${encodeURIComponent(selectedProject?.name || '')}/${s.uuid}`)}>📋</button>
                <button className="btn-icon" title="重命名" onClick={() => { setRenameTarget({ uuid: s.uuid, title: s.title }); setRenameInput(s.title) }}>✏️</button>
                <button className="btn-icon" title="继续对话" onClick={async () => {
                  const cwd = decodeProjectName(selectedProject?.name || '')
                  setResumingId(s.uuid)
                  const pref = await window.electronAPI.getTerminalPref?.() || ''
                  if (pref === 'builtin') {
                    await window.electronAPI.terminalSetResume?.(s.uuid)
                    await window.electronAPI.terminalRestart?.(cwd)
                    navigate('/terminal')
                    return
                  }
                  if (pref === 'system') {
                    const res = await window.electronAPI.openInClaude(s.uuid, cwd)
                    setResumingId(null)
                    if (!res.success) showToast('打开失败: ' + (res.error || cwd), 'error')
                    return
                  }
                  // 没记住——弹选择框
                  setResumingId(null)
                  const raw = await choose({
                    title: '打开对话方式',
                    message: '选择在哪里继续对话？',
                    options: [
                      { label: '内置终端', value: 'builtin' },
                      { label: '系统终端', value: 'system', primary: true }
                    ],
                    showRemember: true,
                    rememberLabel: '记住此选择（可在软件设置修改）'
                  })
                  if (!raw) return
                  const [choice, rmb] = raw.split('|')
                  if (rmb) await window.electronAPI.setTerminalPref?.(choice)
                  if (choice === 'builtin') {
                    setResumingId(s.uuid)
                    await window.electronAPI.terminalSetResume?.(s.uuid)
                    await window.electronAPI.terminalRestart?.(cwd)
                    navigate('/terminal')
                  } else if (choice === 'system') {
                    const res = await window.electronAPI.openInClaude(s.uuid, cwd)
                    if (!res.success) showToast('打开失败: ' + (res.error || cwd), 'error')
                  }
                }}>▶️</button>
              </td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        )}
      </div>
      {resumingId && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10000,
          background: 'rgba(0,0,0,0.3)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          animation: 'sessFadeIn 0.15s ease-out'
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: '36px 48px',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18,
            boxShadow: '0 12px 40px rgba(0,0,0,0.2)',
            animation: 'sessScaleIn 0.2s ease-out'
          }}>
            <div style={{
              width: 40, height: 40, borderRadius: '50%',
              border: '3.5px solid #e2e8f0', borderTopColor: '#6366f1',
              animation: 'sessSpin 0.7s linear infinite'
            }} />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 600, fontSize: 15, color: '#1e293b' }}>正在准备对话</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>终端初始化中，马上就好…</div>
            </div>
          </div>
        </div>
      )}
      {renameTarget && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10001,
          background: 'rgba(0,0,0,0.3)', display: 'flex',
          alignItems: 'center', justifyContent: 'center'
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: '28px 36px',
            width: 400, boxShadow: '0 12px 40px rgba(0,0,0,0.2)'
          }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>重命名对话</div>
            <input
              autoFocus
              value={renameInput}
              onChange={e => setRenameInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleRenameConfirm(); if (e.key === 'Escape') setRenameTarget(null) }}
              style={{ width: '100%', padding: '8px 12px', fontSize: 14, marginBottom: 20, borderRadius: 8, border: '1px solid #e2e8f0', outline: 'none' }}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setRenameTarget(null)}>取消</button>
              <button className="btn-primary" onClick={handleRenameConfirm}>确定</button>
            </div>
          </div>
        </div>
      )}
      <style>{`@keyframes sessFadeIn{from{opacity:0}to{opacity:1}} @keyframes sessScaleIn{from{transform:scale(0.92);opacity:0}to{transform:scale(1);opacity:1}} @keyframes sessSpin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
