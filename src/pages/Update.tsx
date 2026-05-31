import { useState, useEffect } from 'react'
import { showToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmModal'

export default function Update() {
  const [current, setCurrent] = useState('...')
  const [latest, setLatest] = useState('...')
  const [cleaning, setCleaning] = useState<Record<string, boolean>>({})
  const { confirm } = useConfirm()

  useEffect(() => {
    window.electronAPI.getClaudeVersions().then(v => {
      setCurrent(v.current)
      setLatest(v.latest)
    })
  }, [])

  const handleUpdate = () => {
    window.electronAPI.openExternal('https://github.com/anthropics/claude-code/releases/latest/download/claude-win32-x64.zip')
  }

  return (
    <div>
      <h1 className="page-title" style={{ marginBottom: 4 }}>更新 / 卸载</h1>
      <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>Claude Code 版本管理</div>

      {/* 版本信息 */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>版本信息</h3>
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
            <div style={{ fontSize: 18, fontWeight: 600, fontFamily: 'monospace', color: latest !== '...' && latest !== '未知' && latest !== current ? '#3b82f6' : undefined, display: 'flex', alignItems: 'center', gap: 8 }}>
              {latest}
              {latest !== '...' && latest !== '未知' && latest !== current && (
                <span style={{ fontSize: 11, color: '#22c55e', marginLeft: 8 }}>有新版本</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 更新 */}
      <div className="card" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>更新 Claude Code</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>点击"更新"在浏览器中下载最新版压缩包</div>
        </div>
        <button className="btn-primary" onClick={handleUpdate} style={{ padding: '10px 24px' }}>
          更新
        </button>
      </div>

      {/* 更新向导 */}
      <div className="card" style={{ marginBottom: 16, background: '#f0f9ff', border: '1px solid #bae6fd', padding: '16px 20px' }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#0369a1', marginBottom: 8 }}>更新向导</div>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 2, color: '#075985' }}>
          <li>点击上方"更新"按钮，浏览器将下载 claude-win32-x64.zip</li>
          <li>将压缩包解压到任意目录，找到里面的 claude.exe</li>
          <li>用新的 claude.exe 替换旧的文件</li>
        </ol>
        <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
          <button className="btn-secondary btn-sm" onClick={() => window.electronAPI.openClaudeExeDir()}>
            打开 claude.exe 所在目录
          </button>
        </div>
        <div style={{ fontSize: 12, color: '#0369a1', marginTop: 10, borderTop: '1px solid #bae6fd', paddingTop: 10 }}>
          <strong>更新源：</strong>github.com/anthropics/claude-code/releases/latest · 建议使用网络代理更新（如 Clash / V2Ray），否则可能因网络限制下载失败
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
