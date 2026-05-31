import { useState, useEffect, useCallback } from 'react'
import { useAppContext } from '../context/AppContext'
import { showToast } from '../components/Toast'

export default function ModelSettings() {
  const { state, dispatch } = useAppContext()
  const [model, setModel] = useState(state.model)
  const [baseUrl, setBaseUrl] = useState(state.baseUrl)
  const [apiKey, setApiKey] = useState('')
  const [fullKey, setFullKey] = useState('')
  const [models, setModels] = useState<{ id: string }[]>([])
  const [customModel, setCustomModel] = useState('')
  const [loading, setLoading] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [fetchingModels, setFetchingModels] = useState(false)
  const [contextSize, setContextSize] = useState('200k')
  const [keyLoading, setKeyLoading] = useState(true)

  const loadData = useCallback(async () => {
    const [modelRes, keyRes] = await Promise.all([
      window.electronAPI.getCurrentModel(),
      window.electronAPI.getApiKey()
    ])
    if (modelRes.success) {
      const m = modelRes.model || ''
      setModel(m)
      setBaseUrl(modelRes.baseUrl || 'https://api.deepseek.com/anthropic')
      if (m.endsWith('[1m]')) {
        setContextSize('1M')
        setCustomModel(m.replace('[1m]', ''))
      } else {
        setContextSize('200k')
        setCustomModel(m)
      }
    }
    if (keyRes.success && keyRes.key) setFullKey(keyRes.key)
    setKeyLoading(false)
  }, [])

  useEffect(() => { loadData() }, [loadData])

  async function handleFetchModels() {
    setFetchingModels(true)
    try {
      const result = await window.electronAPI.getDeepSeekModels()
      if (result.success && result.models) {
        setModels(result.models)
      } else {
        showToast('获取模型列表失败: ' + (result.error || ''), 'error')
      }
    } catch (e: any) { showToast(e.message, 'error') }
    finally { setFetchingModels(false) }
  }

  async function handleSetModel(m: string) {
    setLoading(true)
    // 只有 1M 才追加后缀 [1m]，默认(200k)不追加
    let finalModel = m.trim()
    if (contextSize === '1M') finalModel += '[1m]'

    const res = await window.electronAPI.setModel(finalModel)
    if (res.success) {
      setModel(finalModel)
      dispatch({ type: 'SET_CONFIG', payload: { model: finalModel } })
      showToast('模型已切换为 ' + finalModel + '。请重新打开 Claude Code 以使模型变更生效。', 'success')
    } else {
      showToast('切换失败: ' + (res.error || ''), 'error')
    }
    setLoading(false)
  }

  async function handleSetApiKey() {
    if (!apiKey.trim()) return
    setLoading(true)
    const res = await window.electronAPI.setApiKey(apiKey.trim())
    if (res.success) {
      dispatch({ type: 'SET_CONFIG', payload: { apiKey: apiKey.trim() } })
      setFullKey(apiKey.trim())
      setApiKey('')
      showToast('API Key 已更新', 'success')
    } else {
      showToast('更新失败: ' + (res.error || ''), 'error')
    }
    setLoading(false)
  }

  function handleCopyKey() {
    if (fullKey) {
      navigator.clipboard.writeText(fullKey)
      showToast('已复制到剪贴板', 'info')
    }
  }

  const maskedKey = fullKey ? `${fullKey.slice(0, 8)}${'*'.repeat(Math.max(0, fullKey.length - 12))}${fullKey.slice(-4)}` : ''

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>模型 / 接口设置</h1>
        <button className="btn-secondary btn-sm" onClick={loadData}>刷新</button>
      </div>

      {/* 当前接口信息 */}
      <div className="card">
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>当前接口信息</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>接口地址</div>
            <div style={{ fontSize: 14, fontFamily: 'monospace' }}>{baseUrl}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>启动默认模型</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{model || '未设置'}</div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
              临时切换：在 Claude Code 中输入 <code style={{ background: '#f1f5f9', padding: '1px 4px', borderRadius: 3 }}>/model 模型名</code>
            </div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>API Key</div>
            <div style={{ fontSize: 14, fontFamily: 'monospace', wordBreak: 'break-all', display: 'flex', alignItems: 'center', gap: 8 }}>
              {keyLoading ? (
                <div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid #e2e8f0', borderTopColor: '#3b82f6', animation: 'spin 0.8s linear infinite' }} />
              ) : (
                showKey ? fullKey : (maskedKey || '未设置')
              )}
            </div>
            {!keyLoading && (
              <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                <span style={{ fontSize: 12, color: '#3b82f6', cursor: 'pointer' }} onClick={() => setShowKey(!showKey)}>
                  {showKey ? '隐藏' : '显示完整 Key'}
                </span>
                {fullKey && (
                  <span style={{ fontSize: 12, color: '#3b82f6', cursor: 'pointer' }} onClick={handleCopyKey}>复制</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 切换模型 */}
      <div className="card">
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>切换模型</h3>
        <button className="btn-secondary btn-sm" onClick={handleFetchModels} disabled={fetchingModels} style={{ marginBottom: 12 }}>
          {fetchingModels ? '获取中...' : '从 API 获取模型列表'}
        </button>
        {models.length > 0 && (
          <div style={{ maxHeight: 200, overflowY: 'auto', marginBottom: 16 }}>
            {models.map(m => (
              <label
                key={m.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                  borderRadius: 6, border: model === m.id ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                  marginBottom: 6, cursor: 'pointer', background: model === m.id ? '#eff6ff' : '#fff'
                }}
                onClick={() => { setModel(m.id); setCustomModel(m.id) }}
              >
                <input type="radio" name="modelSelect" checked={model === m.id} readOnly />
                <span style={{ fontSize: 14, flex: 1 }}>{m.id}</span>
              </label>
            ))}
          </div>
        )}

        {/* 上下文大小选择 */}
        <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: '#64748b' }}>上下文大小：</span>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: 13 }}>
            <input type="radio" name="ctx" checked={contextSize === '200k'} onChange={() => setContextSize('200k')} /> 默认(200K)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: 13 }}>
            <input type="radio" name="ctx" checked={contextSize === '1M'} onChange={() => setContextSize('1M')} /> 1M
          </label>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 12, color: '#64748b', display: 'block', marginBottom: 4 }}>手动输入模型名</label>
            <input
              type="text"
              value={customModel}
              onChange={e => setCustomModel(e.target.value)}
              placeholder="例如：deepseek-v4-pro"
              style={{ width: '100%' }}
            />
          </div>
          <button className="btn-primary" onClick={() => handleSetModel(customModel)} disabled={!customModel.trim() || loading}>
            切换模型
          </button>
        </div>
        <div className="small-note" style={{ marginTop: 8 }}>切换后需重新打开 Claude Code 才能生效</div>
      </div>

      {/* 修改 API Key */}
      <div className="card">
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>修改 API Key</h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <input
              type="password"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="输入新的 API Key"
              style={{ width: '100%' }}
            />
          </div>
          <button className="btn-primary" onClick={handleSetApiKey} disabled={!apiKey.trim() || loading}>
            更新
          </button>
        </div>
      </div>
    </div>
  )
}
