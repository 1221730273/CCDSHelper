import { useState, useEffect } from 'react'
import { showToast } from '../components/Toast'

export default function Backup() {
  const [info, setInfo] = useState<any>(null)
  const [backing, setBacking] = useState(false)
  const [backupName, setBackupName] = useState('')

  const load = () => window.electronAPI.getClaudeInfo().then(setInfo)
  useEffect(() => { load() }, [])

  const handleBackup = async () => {
    setBacking(true)
    const name = backupName.trim() || undefined
    const res = await window.electronAPI.createBackup(name)
    if (res.success) { showToast(`备份完成 (${res.size} MB)`, 'success'); setBackupName(''); load() }
    else showToast('备份失败: ' + res.message, 'error')
    setBacking(false)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>备份 / 还原</h1>
          <div style={{ fontSize: 13, color: '#64748b' }}>备份和还原 Claude Code 用户数据</div>
        </div>
        <button className="btn-secondary btn-sm" onClick={load}>刷新</button>
      </div>

      {/* 当前 .claude 内容 */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ fontSize: 15, margin: 0 }}>当前数据 ({info?.contents?.length || 0} 项)</h3>
          {info && <span style={{ fontSize: 13, color: '#64748b' }}>{info.sizeMB} MB</span>}
        </div>
        {info?.contents ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 200, overflowY: 'auto' }}>
            {info.contents.map((c: any) => (
              <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', borderBottom: '1px solid #f8fafc', fontSize: 13 }}>
                <span>{c.isDir ? '📁' : '📄'}</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 500, minWidth: 160 }}>{c.name}{c.isDir ? '/' : ''}</span>
                <span style={{ color: '#94a3b8', fontSize: 12 }}>{c.desc}</span>
              </div>
            ))}
          </div>
        ) : <div style={{ color: '#94a3b8', fontSize: 13 }}>正在扫描...</div>}
      </div>

      {/* 创建备份 */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 8 }}>创建备份</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="text" value={backupName} onChange={e => setBackupName(e.target.value)}
            placeholder="备份名称（可选，留空自动命名）"
            style={{ flex: 1, fontSize: 13 }}
          />
          <button className="btn-primary" onClick={handleBackup} disabled={backing}
            style={{ fontSize: 13, padding: '8px 20px', minWidth: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            {backing ? (
              <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 0.8s linear infinite' }} />
            ) : null}
            {backing ? '备份中...' : '创建备份'}
          </button>
        </div>
      </div>

      {/* 备份列表 */}
      <h3 style={{ fontSize: 15, marginBottom: 12 }}>备份列表 ({info?.backups?.length || 0})</h3>

      {info?.backups?.length > 0 ? (
        info.backups.map((b: any) => (
          <div key={b.name} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, padding: '12px 16px' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontFamily: 'monospace', fontWeight: 500 }}>{b.name}</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>{b.time} · {b.size} MB</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn-secondary btn-sm" onClick={async () => {
                const res = await window.electronAPI.exportBackup(b.name)
                if (res.success) showToast(res.message, 'success')
                else if (res.message !== '已取消') showToast('导出失败: ' + res.message, 'error')
              }}>导出</button>
              <button className="btn-danger btn-sm" onClick={async () => {
                const ok = await confirm('确定要删除此备份吗？')
                if (!ok) return
                await window.electronAPI.deleteBackup(b.name)
                showToast('备份已删除', 'success')
                load()
              }}>删除</button>
            </div>
          </div>
        ))
      ) : (
        <div className="card" style={{ textAlign: 'center', color: '#94a3b8', padding: 40 }}>
          暂无备份，输入名称点击"创建备份"生成 ZIP 文件
        </div>
      )}

      {/* 手动还原指南 */}
      <div style={{ marginTop: 24 }}>
        <h3 style={{ fontSize: 15, marginBottom: 4 }}>手动还原数据</h3>
        <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>从备份 ZIP 文件手动还原 .claude 数据</div>
        <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '16px 20px' }}>
          <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 2, color: '#334155' }}>
            <li>点击下方"打开备份文件夹"找到需要还原的 ZIP 文件</li>
            <li>解压 ZIP 文件，确认里面包含 .claude 目录</li>
            <li>关闭正在运行的 Claude Code（如有）</li>
            <li>点击"打开 C:\Users\用户名"打开用户目录</li>
            <li>将解压出的 .claude 文件夹<span style={{ color: '#dc2626', fontWeight: 600 }}> 复制替换 </span>到用户目录下</li>
          </ol>
          <div style={{ marginTop: 12, display: 'flex', gap: 10 }}>
            <button className="btn-secondary" onClick={() => window.electronAPI.openBackupFolder()}>打开备份文件夹</button>
            <button className="btn-secondary" onClick={() => window.electronAPI.openHomedir()}>打开 C:\Users\用户名</button>
          </div>
        </div>
      </div>

      <div className="small-note" style={{ marginTop: 16 }}>
        备份保存在 CCDS Helper 目录的 backups\ 子文件夹
      </div>
    </div>
  )
}
