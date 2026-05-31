import { useState, useEffect } from 'react'
import { useAppContext } from '../context/AppContext'
import { showToast } from '../components/Toast'

export default function AppSettings() {
  const { dispatch } = useAppContext()
  const [closeToTray, setCloseToTray] = useState(false)
  const [terminalPref, setTerminalPref] = useState('')

  useEffect(() => {
    Promise.all([
      window.electronAPI.getAppSettings(),
      window.electronAPI.getTerminalPref?.()
    ]).then(([s, p]) => {
      setCloseToTray(s.closeToTray)
      setTerminalPref(p || '')
    })
  }, [])

  async function toggleCloseToTray() {
    const next = !closeToTray
    await window.electronAPI.setCloseToTray(next)
    setCloseToTray(next)
    showToast(next ? '关闭窗口将最小化到托盘' : '关闭窗口将退出程序', 'success')
  }

  return (
    <div>
      <h1 className="page-title" style={{ marginBottom: 4 }}>软件设置</h1>
      <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>CCDS Helper 运行行为设置</div>

<div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>打开对话方式</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>点击"继续对话"时使用的终端</div>
        </div>
        <select value={terminalPref} onChange={async (e) => {
          const v = e.target.value
          setTerminalPref(v)
          await window.electronAPI.setTerminalPref?.(v)
          showToast(v === 'builtin' ? '已设为内置终端' : v === 'system' ? '已设为系统终端' : '已清除记住', 'success')
        }} style={{ width: 140 }}>
          <option value="">每次询问</option>
          <option value="builtin">内置终端</option>
          <option value="system">系统终端</option>
        </select>
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>关闭时最小化到托盘</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>点击关闭按钮时隐藏到系统托盘而非退出</div>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <div style={{
            width: 40, height: 22, borderRadius: 11, position: 'relative', transition: 'background 0.2s',
            background: closeToTray ? '#3b82f6' : '#cbd5e1'
          }} onClick={toggleCloseToTray}>
            <div style={{
              width: 18, height: 18, borderRadius: '50%', background: '#fff',
              position: 'absolute', top: 2, transition: 'left 0.2s',
              left: closeToTray ? 20 : 2, boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
            }} />
          </div>
        </label>
      </div>

      {/* ── 桌面快捷方式 ── */}
      <div style={{ marginTop: 32, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#64748b' }}>桌面快捷方式</div>
        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>Claude Code 快捷方式</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>在桌面创建 Claude Code 快捷方式，双击即可在用户目录打开 Claude</div>
          </div>
          <button className="btn-secondary btn-sm" onClick={async () => {
            const res = await window.electronAPI.createClaudeShortcut()
            if (res.success) showToast(res.existed ? 'Claude Code 桌面快捷方式已存在' : 'Claude Code 桌面快捷方式已创建', 'success')
            else showToast('创建失败: ' + (res.error || ''), 'error')
          }}>创建</button>
        </div>
        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>CCDS Helper 快捷方式</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>在桌面创建 CCDS Helper 快捷方式</div>
          </div>
          <button className="btn-secondary btn-sm" onClick={async () => {
            const res = await window.electronAPI.createCcdsShortcut()
            if (res.success) showToast(res.existed ? 'CCDS Helper 桌面快捷方式已存在' : 'CCDS Helper 桌面快捷方式已创建', 'success')
            else showToast('创建失败: ' + (res.error || ''), 'error')
          }}>创建</button>
        </div>
      </div>

      {/* ── 一键配置弹窗 Hooks ── */}
      <div style={{ marginTop: 32, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#64748b' }}>弹窗 Hooks</div>
        <div className="card" style={{ background: '#fefce8', border: '1px solid #fde68a' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#92400e' }}>
                一键配置权限弹窗
              </div>
              <div style={{ fontSize: 12, color: '#a16207', marginTop: 4 }}>
                自动配置 PreToolUse 权限弹窗和空闲通知，追加到现有 hooks 配置
              </div>
              <div style={{ fontSize: 11, color: '#dc2626', marginTop: 4, fontWeight: 500 }}>
                要求：电脑需安装 Python（python 命令可用），否则弹窗不会显示但操作自动放行
              </div>
            </div>
            <button
              className="btn-primary"
              style={{ background: '#f59e0b', border: 'none', whiteSpace: 'nowrap' }}
              onClick={async () => {
                const res = await window.electronAPI.setupPermissionHooks()
                if (res.success) showToast('弹窗 Hooks 已配置! 脚本已复制到 ' + res.hooksDir, 'success')
                else showToast('配置失败: ' + (res.error || ''), 'error')
              }}
            >
              一键配置
            </button>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 32, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#64748b' }}>重装 / 修复</div>
        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>重新安装 Claude Code</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>重新执行首次部署流程：配置 API Key、模型、环境变量及快捷方式</div>
          </div>
          <button className="btn-primary btn-sm" onClick={() => {
            dispatch({ type: 'SET_CONFIG', payload: { claudeInstalled: false } })
          }}>打开安装向导</button>
        </div>
      </div>
    </div>
  )
}
