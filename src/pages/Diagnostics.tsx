import { useState, useCallback } from 'react'

export default function Diagnostics() {
  const [results, setResults] = useState<any[]>([])
  const [running, setRunning] = useState(false)
  const [ran, setRan] = useState(false)

  const run = useCallback(async () => {
    setRunning(true)
    setResults([])
    const data = await window.electronAPI.runDiagnostics()
    setResults(data)
    setRunning(false)
    setRan(true)
  }, [])

  const pass = results.filter(r => r.status === 'pass').length
  const warn = results.filter(r => r.status === 'warn').length
  const fail = results.filter(r => r.status === 'fail').length

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Claude Code 运行环境检测</h1>
          <div style={{ fontSize: 13, color: '#64748b' }}>检测电脑上 Claude Code 及相关依赖的部署状态</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-primary" onClick={run} disabled={running}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 24px', fontSize: 14 }}>
            {running ? <span style={{ display: 'inline-block', width: 16, height: 16, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 0.8s linear infinite' }} /> : null}
            {running ? '检测中...' : ran ? '重新检测' : '开始检测'}
          </button>
        </div>
      </div>

      {/* 统计 */}
      {results.length > 0 && (
        <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13 }}>共 {results.length} 项：</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} /> 通过 {pass}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} /> 警告 {warn}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} /> 失败 {fail}
          </span>
        </div>
      )}

      {/* 结果列表 */}
      {results.map((r, i) => (
        <div key={i} className="card" style={{
          display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 20px', marginBottom: 8,
          borderLeft: `4px solid ${r.status === 'pass' ? '#22c55e' : r.status === 'warn' ? '#f59e0b' : '#ef4444'}`
        }}>
          <span style={{ fontSize: 16, minWidth: 24, textAlign: 'center', color: r.status === 'pass' ? '#22c55e' : r.status === 'warn' ? '#f59e0b' : '#ef4444' }}>
            {r.status === 'pass' ? '✓' : r.status === 'warn' ? '!' : '✗'}
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500 }}>{r.label}</div>
            <div style={{ fontSize: 12, color: '#64748b', fontFamily: 'monospace', marginTop: 2, wordBreak: 'break-all' }}>{r.detail || '-'}</div>
          </div>
          <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 4,
            background: r.status === 'pass' ? '#d1fae5' : r.status === 'warn' ? '#fef3c7' : '#fee2e2',
            color: r.status === 'pass' ? '#059669' : r.status === 'warn' ? '#d97706' : '#dc2626'
          }}>
            {r.status === 'pass' ? '通过' : r.status === 'warn' ? '警告' : '失败'}
          </span>
        </div>
      ))}

      {running ? (
        <div className="card" style={{ textAlign: 'center', color: '#94a3b8', padding: 60 }}>
          <div style={{ display: 'inline-block', width: 40, height: 40, borderRadius: '50%', border: '3px solid #e2e8f0', borderTopColor: '#3b82f6', animation: 'spin 0.8s linear infinite' }} />
        </div>
      ) : !ran ? (
        <div className="card" style={{ textAlign: 'center', color: '#94a3b8', padding: 60 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>&#128269;</div>
          <div style={{ fontSize: 15 }}>点击"开始检测"扫描 Claude Code 运行环境</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>包括 CLI、配置目录、环境变量、API 连通性等</div>
        </div>
      ) : !results.length ? (
        <div className="card" style={{ textAlign: 'center', color: '#94a3b8', padding: 60 }}>
          <div style={{ fontSize: 15 }}>未获取到检测结果</div>
        </div>
      ) : null}
    </div>
  )
}
