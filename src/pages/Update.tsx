import { useState, useEffect, useRef } from 'react'
import { showToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmModal'

/** 去掉 v 前缀和多余空格，统一比较 */
function normalizeVer(v: string): string {
  return v.replace(/^v/, '').trim()
}

function formatBytes(bytes: number): string {
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB'
  if (bytes >= 1024) return (bytes / 1024).toFixed(0) + ' KB'
  return bytes + ' B'
}

export default function Update() {
  const [current, setCurrent] = useState('...')
  const [latest, setLatest] = useState('...')
  const [networkError, setNetworkError] = useState(false)
  const [errorDetail, setErrorDetail] = useState('')
  const [updating, setUpdating] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [progress, setProgress] = useState<{ downloaded: number; total: number } | null>(null)
  const [cleaning, setCleaning] = useState<Record<string, boolean>>({})
  const updatingRef = useRef(false)
  const { confirm } = useConfirm()

  // 同步 ref 供卸载时用
  useEffect(() => { updatingRef.current = updating }, [updating])

  useEffect(() => {
    loadVersions()
    // 卸载时如果正在更新，自动取消
    return () => {
      if (updatingRef.current) {
        window.electronAPI.cancelUpdate()
      }
    }
  }, [])

  async function loadVersions() {
    setCurrent('...')
    setLatest('...')
    setNetworkError(false)
    const v = await window.electronAPI.getClaudeVersions()
    setCurrent(v.current)
    setLatest(v.latest)
    setNetworkError(v.networkError)
    setErrorDetail(v.errorDetail || '')
  }

  const isLatest = normalizeVer(latest) === normalizeVer(current)
  const isUnknown = latest === '未知' || latest === '...'

  async function handleUpdate() {
    if (isLatest) {
      showToast('已是最新版本', 'info')
      return
    }
    if (isUnknown) {
      showToast('无法获取最新版本，请检查网络后点击刷新重试', 'info')
      loadVersions()
      return
    }
    if (networkError) {
      showToast('网络异常，请稍后重试或使用代理', 'error')
      return
    }

    setUpdating(true)
    setProgress(null)
    window.electronAPI.onUpdateProgress((data) => setProgress(data))
    try {
      const res = await window.electronAPI.updateClaude()
      if (res.success) {
        showToast(res.message, 'success')
        loadVersions()
      } else {
        showToast(res.message, res.message === '更新已取消' ? 'info' : 'error')
      }
    } catch (e: any) {
      showToast('更新失败: ' + (e.message || ''), 'error')
    }
    window.electronAPI.removeUpdateProgressListener()
    setProgress(null)
    setUpdating(false)
    setCancelling(false)
  }

  function handleCancel() {
    setCancelling(true)
    window.electronAPI.cancelUpdate()
    showToast('正在取消更新...', 'info')
  }

  function updateButtonLabel(): string {
    if (updating) return '更新中...'
    if (isLatest) return '已是最新版本'
    if (isUnknown) return '版本未知'
    if (networkError) return '网络异常，点击重试'
    return `更新到 ${latest}`
  }

  function updateButtonDisabled(): boolean {
    if (updating) return true
    if (isUnknown) return true
    if (isLatest) return true
    return false
  }

  return (
    <div>
      <h1 className="page-title" style={{ marginBottom: 4 }}>更新 / 卸载</h1>
      <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>Claude Code 版本管理</div>

      {/* 版本信息 */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ fontSize: 15, margin: 0 }}>版本信息</h3>
          <button className="btn-secondary btn-sm" onClick={loadVersions} disabled={updating}>
            <span style={{ display: 'inline-block', marginRight: 2 }}>⟳</span> 刷新
          </button>
        </div>
        <div style={{ display: 'flex', gap: 32 }}>
          <div>
            <div style={{ fontSize: 12, color: '#64748b' }}>当前 Claude Code 版本</div>
            <div style={{ fontSize: 18, fontWeight: 600, fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: 8 }}>
              {current === '...' ? (
                <span style={{ display: 'inline-block', width: 16, height: 16, borderRadius: '50%', border: '2px solid #e2e8f0', borderTopColor: '#3b82f6', animation: 'spin 0.8s linear infinite' }} />
              ) : null}
              {current}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b' }}>最新版本</div>
            <div style={{
              fontSize: 18, fontWeight: 600, fontFamily: 'monospace',
              color: networkError ? '#dc2626'
                : (!isUnknown && !isLatest) ? '#3b82f6'
                : undefined,
              display: 'flex', alignItems: 'center', gap: 8
            }}>
              {latest}
              {!isUnknown && !isLatest && (
                <span style={{ fontSize: 11, color: '#22c55e', marginLeft: 8 }}>有新版本</span>
              )}
              {networkError && latest === '未知' && (
                <span style={{ fontSize: 11, color: '#dc2626', marginLeft: 8 }}>网络异常</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 自动更新 */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>自动更新 Claude Code</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              从 GitHub Releases 下载最新版并自动替换电脑上的 claude.exe
            </div>
            {(networkError || (latest === '未知' && !networkError)) && (
              <div style={{ fontSize: 11, color: '#dc2626', marginTop: 4 }}>
                {networkError
                  ? `无法连接 GitHub · ${errorDetail || '未知错误（可能是代理或 DNS 问题）'}`
                  : `GitHub 可连通但未能获取版本号${errorDetail ? ' · ' + errorDetail : ''}`
                }
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {updating && (
              <button className="btn-danger" onClick={handleCancel} disabled={cancelling} style={{ padding: '10px 20px', opacity: cancelling ? 0.6 : 1 }}>
                {cancelling ? '取消中...' : '取消更新'}
              </button>
            )}
            <button
              className="btn-primary"
              onClick={handleUpdate}
              disabled={updateButtonDisabled()}
              style={{ padding: '10px 24px', minWidth: 130 }}
            >
              {updating ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 0.8s linear infinite' }} />
                  更新中...
                </span>
              ) : updateButtonLabel()}
            </button>
          </div>
        </div>

        {updating && (
          <div style={{ marginTop: 12 }}>
            {progress && progress.total > 0 ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12, color: '#475569' }}>
                  <span>下载中...</span>
                  <span>{formatBytes(progress.downloaded)} / {formatBytes(progress.total)}</span>
                </div>
                <div style={{ width: '100%', height: 8, background: '#e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{
                    width: `${Math.min(100, (progress.downloaded / progress.total) * 100)}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #6366f1, #3b82f6)',
                    borderRadius: 4,
                    transition: 'width 0.2s ease-out'
                  }} />
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>下载完成后将自动关闭 Claude Code 进程并替换</div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>正在下载 Claude Code 最新版本...</div>
                <div style={{ width: '100%', height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
                  <div style={{
                    width: '40%', height: '100%',
                    background: 'linear-gradient(90deg, transparent, #6366f1, #3b82f6, transparent)',
                    borderRadius: 3,
                    animation: 'slide 1.5s ease-in-out infinite',
                    position: 'absolute'
                  }} />
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>文件较大，请耐心等待...</div>
              </div>
            )}
            {/* 警告提示 */}
            <div style={{
              marginTop: 10, padding: '8px 14px', borderRadius: 8,
              background: '#fffbeb', border: '1px solid #fde68a',
              fontSize: 12, color: '#92400e', display: 'flex', alignItems: 'center', gap: 6
            }}>
              <span style={{ fontSize: 16 }}>⚠</span>
              更新进行中，请勿切换界面。如需切换请先点击「取消更新」。
            </div>
          </div>
        )}

        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: updating ? 8 : 10, borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
          下载源: github.com/anthropics/claude-code/releases/latest · 更新过程会自动关闭正在运行的 Claude Code 进程
        </div>
      </div>

      {/* ══════════════════════════════════════════ */}
      {/* 卸载 CCDS Helper 指南 */}
      {/* ══════════════════════════════════════════ */}
      <div style={{ marginBottom: 32 }}>
        <h3 style={{ fontSize: 15, marginBottom: 4, color: '#dc2626' }}>卸载 CCDS Helper</h3>
        <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>以下指引帮助你完全移除 CCDS Helper</div>
        <div className="card" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '16px 20px' }}>
          <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 2, color: '#7f1d1d' }}>
            <li>关闭当前 CCDS Helper 窗口和系统托盘图标</li>
            <li>删除 CCDS Helper 安装目录</li>
            <li>
              如果要保留电脑上的 Claude Code，请先复制 CCDS Helper 安装目录下
              <code style={{ background: '#fee2e2', padding: '2px 6px', borderRadius: 3, fontSize: 12 }}>resources\claude.exe</code>
              到其他位置。如果你的 claude.exe 不在这个路径下则无需操作。
            </li>
            <li>清空回收站</li>
          </ol>
        </div>
      </div>

      {/* ══════════════════════════════════════════ */}
      {/* Claude Code 卸载指南 */}
      {/* ══════════════════════════════════════════ */}
      <div>
        <h3 style={{ fontSize: 15, marginBottom: 4, color: '#dc2626' }}>卸载 Claude Code</h3>
        <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>按需逐步清理 Claude Code 相关配置和数据</div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>清除环境变量</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              删除 ANTHROPIC_* 四个环境变量，并从 PATH 中移除 claude.exe 路径
            </div>
          </div>
          <button className="btn-danger btn-sm" onClick={async () => {
            const ok = await confirm({ title: '清除环境变量', message: '确定要删除所有 Claude Code 相关的环境变量并从 PATH 中移除吗？', danger: false })
            if (!ok) return
            setCleaning(c => ({ ...c, env: true }))
            const r1 = await window.electronAPI.cleanupEnvVars()
            const r2 = await window.electronAPI.cleanupPath()
            showToast(r1.message + '\n' + r2.message, r1.success && r2.success ? 'success' : 'error')
            setCleaning(c => ({ ...c, env: false }))
          }} disabled={cleaning['env']}>
            {cleaning['env'] ? '清理中...' : '清除'}
          </button>
        </div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>清除 .claude 配置信息</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              删除 C:\Users\用户名\.claude 目录（所有会话、配置、记忆将被永久删除）
            </div>
          </div>
          <button className="btn-danger btn-sm" onClick={async () => {
            const ok = await confirm({
              title: '清除 .claude 目录',
              message: '确定要删除 C:\\Users\\用户名\\.claude 整个目录吗？所有会话、配置、记忆数据将永久丢失！',
              danger: true
            })
            if (!ok) return
            setCleaning(c => ({ ...c, dir: true }))
            const res = await window.electronAPI.cleanupClaudeDir()
            showToast(res.message, res.success ? 'success' : 'error')
            setCleaning(c => ({ ...c, dir: false }))
          }} disabled={cleaning['dir']}>
            {cleaning['dir'] ? '清理中...' : '清除'}
          </button>
        </div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>清除 claude.exe</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              扫描并删除电脑上的 claude.exe（包括 CCDS Helper 内置的和用户目录下的）
            </div>
          </div>
          <button className="btn-danger btn-sm" onClick={async () => {
            const ok = await confirm({
              title: '清除 claude.exe',
              message: '确定要删除电脑上的 claude.exe 吗？删除后 Claude Code 将无法运行。',
              danger: true
            })
            if (!ok) return
            setCleaning(c => ({ ...c, exe: true }))
            const res = await window.electronAPI.cleanupClaudeExe()
            showToast(res.message, res.success ? 'success' : 'error')
            setCleaning(c => ({ ...c, exe: false }))
          }} disabled={cleaning['exe']}>
            {cleaning['exe'] ? '清理中...' : '清除'}
          </button>
        </div>
      </div>

    </div>
  )
}
