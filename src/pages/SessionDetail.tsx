import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import ChatBubble from '../components/ChatBubble'
import { showToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmModal'
import { formatNumber, decodeProjectName } from '../utils/format'

export default function SessionDetail() {
  const { projectName, uuid } = useParams()
  const navigate = useNavigate()
  const { choose } = useConfirm()
  const [detail, setDetail] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [resumingId, setResumingId] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const [showTopBtn, setShowTopBtn] = useState(false)

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const projectsRes = await window.electronAPI.getProjectList()
        if (!projectsRes.success || !projectsRes.projects) { setError('无法获取项目列表'); return }
        const project = projectsRes.projects.find((p: any) => p.name === decodeURIComponent(projectName || ''))
        if (!project) { setError('未找到项目'); return }
        const jsonlPath = `${project.path}\\${uuid}.jsonl`
        const result = await window.electronAPI.getSessionDetail(jsonlPath)
        if (result.success) {
          setDetail(result.detail)
          // 滚到底部
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
        } else {
          setError(result.error || '加载失败')
        }
      } catch (e: any) { setError(e.message) }
      finally { setLoading(false) }
    }
    load()
  }, [projectName, uuid])

  // 监听滚动，显示/隐藏"回到顶部"按钮
  function handleScroll(e: React.UIEvent<HTMLDivElement>) {
    setShowTopBtn(e.currentTarget.scrollTop > 300)
  }

  function scrollToTop() {
    topRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  function scrollToBottom() {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  if (loading) return <div className="page-title" style={{ animation: 'fadeSlideIn 0.2s ease-out' }}>加载中...</div>
  if (error) return (
    <div style={{ animation: 'fadeSlideIn 0.2s ease-out' }}>
      <button className="btn-secondary btn-sm" onClick={() => navigate(-1)} style={{ marginBottom: 16 }}>← 返回</button>
      <div style={{ color: '#dc2626' }}>{error}</div>
    </div>
  )
  if (!detail) return null

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <button className="btn-secondary btn-sm" onClick={() => navigate(-1)} style={{ marginBottom: 6 }}>← 返回列表</button>
          <h1 className="page-title" style={{ marginBottom: 0 }}>{detail.title}</h1>
        </div>
        <button className="btn-primary" onClick={async () => {
          const cwd = decodeProjectName(decodeURIComponent(projectName || ''))
          setResumingId(uuid!)
          const pref = await window.electronAPI.getTerminalPref?.() || ''
          if (pref === 'builtin') {
            await window.electronAPI.terminalSetResume?.(uuid!)
            await window.electronAPI.terminalRestart?.(cwd)
            navigate('/terminal')
            return
          }
          if (pref === 'system') {
            const res = await window.electronAPI.openInClaude(uuid!, cwd)
            setResumingId(null)
            if (!res.success) showToast('打开失败: ' + (res.error || cwd), 'error')
            return
          }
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
            setResumingId(uuid!)
            await window.electronAPI.terminalSetResume?.(uuid!)
            await window.electronAPI.terminalRestart?.(cwd)
            navigate('/terminal')
          } else if (choice === 'system') {
            const res = await window.electronAPI.openInClaude(uuid!, cwd)
            if (!res.success) showToast('打开失败: ' + (res.error || cwd), 'error')
          }
        }} disabled={resumingId !== null} style={{ fontSize: 14, padding: '10px 24px', whiteSpace: 'nowrap' }}>继续对话 →</button>
      </div>

      {detail.stats && (
        <div className="card" style={{ display: 'flex', gap: 24, marginBottom: 16 }}>
          <div><span style={{ fontSize: 12, color: '#64748b' }}>总输入</span><div style={{ fontSize: 18, fontWeight: 600 }}>{formatNumber(detail.stats.inputTokens)}</div></div>
          <div><span style={{ fontSize: 12, color: '#64748b' }}>总输出</span><div style={{ fontSize: 18, fontWeight: 600 }}>{formatNumber(detail.stats.outputTokens)}</div></div>
          <div><span style={{ fontSize: 12, color: '#64748b' }}>缓存读取 Token</span><div style={{ fontSize: 18, fontWeight: 600 }}>{formatNumber(detail.stats.cacheRead)}</div></div>
          <div><span style={{ fontSize: 12, color: '#64748b' }}>命中率</span><div style={{ fontSize: 18, fontWeight: 600 }}>{detail.stats.cacheHitRate}%</div></div>
        </div>
      )}

      <div className="card" style={{ padding: '16px 20px', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto', position: 'relative' }} onScroll={handleScroll}>
        <div ref={topRef} />
        {detail.messages.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#64748b', padding: 40 }}>暂无对话内容</div>
        ) : (
          detail.messages.map((msg: any, i: number) => (
            <ChatBubble key={i} role={msg.role} content={msg.content} />
          ))
        )}
        <div ref={bottomRef} />

        {/* 浮动按钮 */}
        <div style={{ position: 'sticky', bottom: 8, display: 'flex', justifyContent: 'center', gap: 8 }}>
          <button className="btn-secondary btn-sm" onClick={scrollToBottom} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}>
            ↓ 最新消息
          </button>
          {showTopBtn && (
            <button className="btn-secondary btn-sm" onClick={scrollToTop} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}>
              ↑ 回到顶部
            </button>
          )}
        </div>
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
      <style>{`@keyframes sessFadeIn{from{opacity:0}to{opacity:1}} @keyframes sessScaleIn{from{transform:scale(0.92);opacity:0}to{transform:scale(1);opacity:1}} @keyframes sessSpin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
