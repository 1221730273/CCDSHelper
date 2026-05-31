import { useState, useEffect, useRef } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { useAppContext } from './context/AppContext'
import Layout from './components/Layout'
import ToastContainer from './components/Toast'
import { ConfirmProvider } from './components/ConfirmModal'
import LoadingScreen from './components/LoadingScreen'
import { setStore } from './utils/store'
import Setup from './pages/Setup'
import Dashboard from './pages/Dashboard'
import Sessions from './pages/Sessions'
import SessionDetail from './pages/SessionDetail'
import AdvancedSettings from './pages/AdvancedSettings'
import ModelSettings from './pages/ModelSettings'
import Diagnostics from './pages/Diagnostics'
import Backup from './pages/Backup'
import AppSettings from './pages/AppSettings'
import Update from './pages/Update'
import Terminal from './pages/Terminal'
import CommandList from './pages/CommandList'

type Phase = 'checking' | 'loading-data' | 'ready'

export default function App() {
  const { state } = useAppContext()
  const [phase, setPhase] = useState<Phase>('checking')
  const didLoad = useRef(false)

  useEffect(() => {
    if (state.loading) return
    if (!state.claudeInstalled) { setPhase('ready'); return }
    if (didLoad.current) return
    didLoad.current = true

    setPhase('loading-data')
    Promise.all([
      window.electronAPI.getOverview(),
      window.electronAPI.getRecentSessions(4),
      window.electronAPI.getDeepSeekBalance(),
      window.electronAPI.getTokenTrends(7)
    ]).then(([overviewRes, sessionsRes, balanceRes, trendsRes]) => {
      const data: any = {}
      if (overviewRes.success) data.overview = overviewRes
      if (sessionsRes.success) data.recentSessions = sessionsRes.sessions
      if (balanceRes.success) data.balance = balanceRes.balance
      if (trendsRes.success) data.trends = trendsRes
      setStore('dashboard', data)
      // 先让 Dashboard 挂载渲染一帧，再关 loading
      setTimeout(() => setPhase('ready'), 50)
    }).catch(() => setPhase('ready'))
  }, [state.loading, state.claudeInstalled])

  // setup 就直接显示，不套 loading
  if (!state.claudeInstalled && !state.loading) {
    return <Setup />
  }

  return (
    <ConfirmProvider>
      <ToastContainer />
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/session/:projectName/:uuid" element={<SessionDetail />} />
          <Route path="/advanced" element={<AdvancedSettings />} />
          <Route path="/model" element={<ModelSettings />} />
          <Route path="/diag" element={<Diagnostics />} />
          <Route path="/backup" element={<Backup />} />
          <Route path="/settings" element={<AppSettings />} />
          <Route path="/update" element={<Update />} />
          <Route path="/terminal" element={<Terminal />} />
          <Route path="/commands" element={<CommandList />} />
        </Routes>
      </Layout>
        {/* loading 覆盖在最上面，仪表盘在下面已经渲染好了 */}
        {phase !== 'ready' && <LoadingScreen state={phase} />}
      </ConfirmProvider>
  )
}
