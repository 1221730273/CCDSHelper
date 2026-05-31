import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppContext } from '../context/AppContext'
import { showToast } from '../components/Toast'

type Step = 'welcome' | 'api-key' | 'model' | 'deploying' | 'done'

export default function Setup() {
  const { dispatch } = useAppContext()
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('welcome')
  const [apiKey, setApiKey] = useState('')
  const [selectedModel, setSelectedModel] = useState('')
  const [customModel, setCustomModel] = useState('')
  const [contextSize, setContextSize] = useState<'200k' | '1m'>('200k')
  const [models, setModels] = useState<{ id: string }[]>([])
  const [fetching, setFetching] = useState(false)
  const [fetchError, setFetchError] = useState('')
  const [deployMsg, setDeployMsg] = useState('')
  const [deployError, setDeployError] = useState('')
  const [deploying, setDeploying] = useState(false)
  const [modelError, setModelError] = useState('')

  const finalModel = (customModel.trim() || selectedModel) + (contextSize === '1m' ? '[1m]' : '')
  const keyLooksBad = apiKey.trim() && !apiKey.trim().startsWith('sk-')

  async function handleFetchModels() {
    if (!apiKey.trim()) return
    setFetchError('')
    setFetching(true)
    try {
      const result = await window.electronAPI.getDeepSeekModels(apiKey.trim())
      if (result.success && result.models) {
        setModels(result.models)
        setStep('model')
      } else {
        setFetchError(result.error || '获取模型列表失败，请检查 API Key')
      }
    } catch (e: any) {
      setFetchError(e.message || '网络错误')
    } finally {
      setFetching(false)
    }
  }

  async function handleDeploy() {
    if (!selectedModel && !customModel.trim()) {
      setModelError('请先选择或输入模型名称')
      return
    }
    setModelError('')
    setDeploying(true)
    setStep('deploying')
    setDeployMsg('正在部署...')
    try {
      const result = await window.electronAPI.deployClaude({
        apiKey: apiKey.trim(),
        model: finalModel
      })
      if (result.success) {
        setDeployMsg(
          `部署成功！\n\n• 环境变量已配置\n• 模型: ${finalModel}\n• PATH 已添加\n• 桌面快捷方式已创建\n\n首次使用时请双击桌面上的 "Claude Code" 快捷方式`
        )
        dispatch({
          type: 'SET_CONFIG',
          payload: { claudeInstalled: true, apiKey: apiKey.trim(), model: finalModel }
        })
        setStep('done')
      } else {
        setDeployError(result.error || '部署失败')
      }
    } catch (e: any) {
      setDeployError(e.message || '部署失败')
    } finally {
      setDeploying(false)
    }
  }

  function handleDone() {
    navigate('/')
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#f8fafc' }}>
      <button
        onClick={() => dispatch({ type: 'SET_CONFIG', payload: { claudeInstalled: true } })}
        style={{ position: 'absolute', top: 20, right: 24, background: 'none', border: 'none', color: '#94a3b8', fontSize: 13, cursor: 'pointer', padding: '6px 12px' }}
      >跳过 →</button>
      <div style={{
        position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        background: '#fff', borderRadius: 16, padding: '48px 56px', width: 520, maxWidth: '95vw',
        boxShadow: '0 4px 24px rgba(0,0,0,0.08)', border: '1px solid #e2e8f0'
      }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#3b82f6' }}>CCDS Helper</div>
          <div style={{ fontSize: 14, color: '#64748b', marginTop: 4 }}>Claude Code + DeepSeek 一键部署助手</div>
        </div>

        {/* Welcome */}
        {step === 'welcome' && (
          <div>
            <h2 style={{ fontSize: 18, marginBottom: 12, textAlign: 'center' }}>欢迎使用</h2>
            <p style={{ color: '#64748b', marginBottom: 8, textAlign: 'center' }}>检测到你的电脑还未安装 Claude Code。</p>
            <p style={{ color: '#64748b', marginBottom: 24, textAlign: 'center' }}>本工具将帮你自动完成配置，只需提供 DeepSeek API Key 和选择模型即可。</p>
            <div style={{ background: '#f0f9ff', borderRadius: 8, padding: 16, marginBottom: 24, fontSize: 13, color: '#0369a1' }}>
              <div>部署过程将自动完成：</div>
              <div>• 配置环境变量</div>
              <div>• 添加 PATH 路径</div>
              <div>• 创建桌面快捷方式</div>
            </div>
            <button className="btn-primary" style={{ width: '100%', padding: '12px 0', fontSize: 15 }} onClick={() => setStep('api-key')}>
              开始部署
            </button>
          </div>
        )}

        {/* API Key */}
        {step === 'api-key' && (
          <div>
            <h2 style={{ fontSize: 18, marginBottom: 16 }}>输入 DeepSeek API Key</h2>
            <p style={{ color: '#64748b', marginBottom: 16, fontSize: 13 }}>
              请在 DeepSeek 官网获取 API Key（<span
                onClick={() => window.electronAPI.openExternal?.('https://platform.deepseek.com/api_keys')}
                style={{ color: '#3b82f6', cursor: 'pointer', textDecoration: 'underline' }}
              >platform.deepseek.com/api_keys</span>）
            </p>
            <input
              id="api-key-input"
              type="password"
              value={apiKey}
              onChange={e => { setApiKey(e.target.value); setFetchError('') }}
              placeholder="sk-xxxxxxxxxxxxxxxx"
              style={{ width: '100%', padding: '10px 14px', fontSize: 14, marginBottom: 8 }}
            />
            {!apiKey.trim() && (
              <div style={{ color: '#f59e0b', fontSize: 12, marginBottom: 4 }}>请先输入 API Key 再继续</div>
            )}
            {keyLooksBad && (
              <div style={{ color: '#f59e0b', fontSize: 12, marginBottom: 4 }}>API Key 通常以 sk- 开头，请确认格式是否正确</div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16 }}>
              <input type="checkbox" id="showKey" onChange={e => {
                const inp = document.querySelector('#api-key-input') as HTMLInputElement
                if (inp) inp.type = e.target.checked ? 'text' : 'password'
              }} />
              <label htmlFor="showKey" style={{ fontSize: 12, color: '#64748b' }}>显示密钥</label>
            </div>
            {fetchError && (
              <div style={{ background: '#fef2f2', color: '#dc2626', padding: 10, borderRadius: 6, marginBottom: 12, fontSize: 13 }}>{fetchError}</div>
            )}
            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn-secondary" style={{ flex: 1, padding: '12px 0' }} onClick={() => setStep('welcome')}>返回</button>
              <button className="btn-primary" style={{ flex: 1, padding: '12px 0' }} disabled={!apiKey.trim() || fetching} onClick={handleFetchModels}>
                {fetching ? '获取中...' : '下一步：选择模型'}
              </button>
            </div>
          </div>
        )}

        {/* Model Selection */}
        {step === 'model' && (
          <div>
            <h2 style={{ fontSize: 18, marginBottom: 16 }}>选择 DeepSeek 模型</h2>
            <div style={{ maxHeight: 260, overflowY: 'auto', marginBottom: 16 }}>
              {models.map(m => (
                <label key={m.id} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 8,
                  border: selectedModel === m.id ? '2px solid #3b82f6' : '1px solid #e2e8f0', marginBottom: 8,
                  cursor: 'pointer', background: selectedModel === m.id ? '#eff6ff' : '#fff'
                }}>
                  <input type="radio" name="model" value={m.id} checked={selectedModel === m.id} onChange={() => { setSelectedModel(m.id); setCustomModel(''); setModelError('') }} />
                  <span style={{ fontSize: 14 }}>{m.id}</span>
                </label>
              ))}
            </div>
            <p style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>或者手动输入模型名：</p>
            <input type="text" value={customModel} onChange={e => { setCustomModel(e.target.value); setModelError('') }} placeholder="例如：deepseek-ai/DeepSeek-V3.1" style={{ width: '100%', marginBottom: 16 }} />
            {modelError && <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 12, padding: '8px 12px', background: '#fef2f2', borderRadius: 6 }}>{modelError}</div>}
            <p style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>上下文大小：</p>
            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              {(['200k', '1m'] as const).map(size => (
                <label key={size} style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  padding: '10px 14px', borderRadius: 8, cursor: 'pointer',
                  border: contextSize === size ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                  background: contextSize === size ? '#eff6ff' : '#fff'
                }}>
                  <input type="radio" name="contextSize" value={size} checked={contextSize === size} onChange={() => setContextSize(size)} />
                  <span style={{ fontSize: 14 }}>{size === '200k' ? '200K（默认）' : '1M'}</span>
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn-secondary" style={{ flex: 1, padding: '12px 0' }} onClick={() => setStep('api-key')}>返回</button>
              <button className="btn-primary" style={{ flex: 1, padding: '12px 0' }} disabled={deploying} onClick={handleDeploy}>
                {deploying ? '部署中...' : '开始部署'}
              </button>
            </div>
          </div>
        )}

        {/* Deploying */}
        {step === 'deploying' && !deployError && (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>⏳</div>
            <h2 style={{ fontSize: 18, marginBottom: 8 }}>正在部署...</h2>
            <p style={{ color: '#64748b', whiteSpace: 'pre-line', fontSize: 13 }}>{deployMsg}</p>
          </div>
        )}

        {/* Deploy Error */}
        {deployError && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>❌</div>
            <h2 style={{ fontSize: 18, marginBottom: 8 }}>部署失败</h2>
            <p style={{ color: '#dc2626', marginBottom: 20, fontSize: 13 }}>{deployError}</p>
            <button className="btn-primary" style={{ width: '100%', padding: '12px 0' }} onClick={() => { setDeployError(''); setStep('model') }}>重试</button>
          </div>
        )}

        {/* Done */}
        {step === 'done' && (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>部署完成！</h2>
            <p style={{ color: '#64748b', whiteSpace: 'pre-line', marginBottom: 24, fontSize: 13 }}>{deployMsg}</p>
            <button className="btn-primary" style={{ width: '100%', padding: '12px 0', fontSize: 15 }} onClick={handleDone}>进入 CCDS Helper</button>
          </div>
        )}
      </div>
    </div>
  )
}
