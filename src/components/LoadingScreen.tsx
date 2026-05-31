import { useEffect, useState, useRef } from 'react'

interface Props {
  state: 'checking' | 'loading-data' | 'ready'
}

export default function LoadingScreen({ state }: Props) {
  const [progress, setProgress] = useState(0)
  const [iconUrl, setIconUrl] = useState('')

  useEffect(() => {
    window.electronAPI?.getAppIcon().then(url => {
      if (url) setIconUrl(url)
    }).catch(() => {})

    const t = setInterval(() => setProgress(p => p < 85 ? p + Math.random() * 15 : p), 300)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (state === 'ready') {
      setProgress(100)
    }
  }, [state])

  return (
    <div style={{
      position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f8f9fa', zIndex: 9999
    }}>
      <div style={{ textAlign: 'center', animation: 'loadIn 0.3s ease-out', width: 260 }}>
        {iconUrl ? (
          <img src={iconUrl} alt="" style={{ width: 56, height: 56, margin: '0 auto 16px', display: 'block' }} />
        ) : (
          <div style={{
            width: 56, height: 56, borderRadius: 14, margin: '0 auto 16px',
            background: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 24, color: '#fff', fontWeight: 700
          }}>C</div>
        )}
        <div style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', marginBottom: 2 }}>CCDS Helper</div>
        <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 24 }}>
          {state === 'checking' ? '正在检测环境…' : '正在加载数据…'}
        </div>
        <div style={{ width: '100%', height: 4, background: '#e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{
            height: '100%', background: '#3b82f6', borderRadius: 2,
            transition: 'width 0.3s ease', width: `${Math.min(progress, 100)}%`
          }} />
        </div>
      </div>
      <style>{`@keyframes loadIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  )
}
