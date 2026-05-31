import { useEffect, useRef, useState } from 'react'
import 'xterm/css/xterm.css'

let XTermClass: any = null
let FitAddonClass: any = null

export default function Terminal() {
  const termRef = useRef<HTMLDivElement>(null)
  const termInstance = useRef<any>(null)
  const fitInstance = useRef<any>(null)
  const [dir, setDir] = useState('')
  const [started, setStarted] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [fade, setFade] = useState(false)

  useEffect(() => {
    let disposed = false
    let onResize: (() => void) | null = null

    async function init() {
      if (!XTermClass) {
        const [{ Terminal: T }, { FitAddon: F }] = await Promise.all([
          import('@xterm/xterm'), import('@xterm/addon-fit')
        ])
        XTermClass = T; FitAddonClass = F
      }

      const term = new XTermClass({
        cursorBlink: false, cursorStyle: 'underline', fontSize: 14,
        fontFamily: 'Consolas, "Courier New", monospace',
        letterSpacing: 0.5, lineHeight: 1.3,
        theme: {
          background: '#0d0d1a',
          foreground: '#e0e0e0',
          cursor: '#6366f1',
          cursorAccent: '#0d0d1a',
          selectionBackground: '#3b3b5c',
          selectionForeground: '#e0e0e0',
          black: '#1a1a2e', brightBlack: '#3d3d5c',
          red: '#ff6b6b', green: '#69db7c', yellow: '#ffd43b',
          blue: '#748ffc', magenta: '#da77f2', cyan: '#3bc9db',
          white: '#e0e0e0', brightWhite: '#f8f9fa'
        },
        scrollback: 5000, smoothScrollDuration: 0,
        allowProposedApi: true,
        rendererType: 'dom'
      })
      const fitAddon = new FitAddonClass()
      term.loadAddon(fitAddon)
      termInstance.current = term
      fitInstance.current = fitAddon

      term.onData((data: string) => window.electronAPI.terminalInput?.(data))
      const cb = (data: string) => { if (!disposed) term.write(data) }
      window.electronAPI.onTerminalData?.(cb)

      // 复制粘贴支持
      term.attachCustomKeyEventHandler((e: KeyboardEvent) => {
        if (e.type !== 'keydown') return true
        if (e.ctrlKey && e.key === 'c' && term.hasSelection()) {
          document.execCommand('copy')
          e.preventDefault()
          return false
        }
        if (e.ctrlKey && e.key === 'v') {
          navigator.clipboard.readText().then(text => term.paste(text)).catch(() => {})
          e.preventDefault()
          return false
        }
        return true
      })

      if (termRef.current && !disposed) {
        term.open(termRef.current)
        // IME 修复：固定 textarea 在(0,0)，避免右下角拼音挤窗口
        const ta = termRef.current.querySelector('.xterm-helper-textarea') as HTMLTextAreaElement
        if (ta) {
          ta.style.position = 'fixed'
          ta.style.left = '0'
          ta.style.top = '0'
          ta.style.width = '1px'
          ta.style.height = '1px'
          ta.style.opacity = '0'
        }
        requestAnimationFrame(() => requestAnimationFrame(() => fitAddon.fit()))

        const state = await window.electronAPI.startTerminal?.()
        if (!disposed && state) { setDir(state.dir); setStarted(state.alive) }
        // 初始加载淡入
        requestAnimationFrame(() => setFade(true))

        setTimeout(() => { term.blur(); setTimeout(() => term.focus(), 50) }, 200)
      }

      const doFit = () => {
        try { fitAddon.fit() } catch {}
        const t = termInstance.current
        if (t?.cols > 0 && t?.rows > 0) {
          window.electronAPI.terminalResize?.(t.cols, t.rows)
          t.refresh?.(0, t.rows - 1)
        }
      }
      let rt: any
      onResize = () => { clearTimeout(rt); rt = setTimeout(doFit, 150) }
      window.addEventListener('resize', onResize)
      setTimeout(doFit, 500)
      setTimeout(doFit, 1200)
    }

    init()

    return () => {
      disposed = true
      if (onResize) window.removeEventListener('resize', onResize)
      window.electronAPI.removeTerminalListener?.()
      try { termInstance.current?.dispose() } catch {}
      termInstance.current = null
      fitInstance.current = null
    }
  }, [])

  async function selectDir() {
    const path = await window.electronAPI.selectDir?.()
    if (!path) return
    setDir(path)
    setStarted(false)
    setSwitching(true)
    const t = termInstance.current
    // 先重启 PTY（内部 kill 旧 PTY + 用正确尺寸创建新 PTY），再清屏
    await window.electronAPI.terminalRestart?.(path, t?.cols, t?.rows)
    t?.clear()
    setStarted(true)
    setSwitching(false)
    // 同步尺寸并刷新，确保 PTY 与 xterm 行列一致
    setTimeout(() => {
      try { fitInstance.current?.fit() } catch {}
      if (t?.cols > 0 && t?.rows > 0) {
        window.electronAPI.terminalResize?.(t.cols, t.rows)
        t.refresh?.(0, t.rows - 1)
      }
      t?.focus()
    }, 300)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 60px)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexShrink: 0 }}>
        <div>
          <h1 className="page-title" style={{ marginBottom: 2 }}>会话终端</h1>
          <div style={{ fontSize: 12, color: '#64748b', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ transition: 'color 0.3s', color: started ? '#22c55e' : '#64748b' }}>
              {started ? 'Claude Code Ready' : '启动中...'}
            </span>
            <span className={`terminal-dot ${started ? 'ready' : 'loading'}`} />
            {dir ? <span style={{ fontFamily: 'monospace', color: '#94a3b8', transition: 'color 0.3s' }}>{dir}</span> : null}
          </div>
        </div>
        <button className="btn-secondary btn-sm" onClick={selectDir} disabled={switching}>
          {switching ? '切换中...' : '选择项目目录'}
        </button>
      </div>
      <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
        {/* 终端加载遮罩 */}
        {(!started || switching) && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 10,
            background: '#0d0d1a', borderRadius: 6,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16,
            transition: 'opacity 0.25s'
          }}>
            <div className="terminal-spinner" />
            <span style={{ color: '#6366f1', fontSize: 13, letterSpacing: 0.5 }}>
              {switching ? '正在切换到 ' + dir.split('\\').pop() : '正在初始化终端...'}
            </span>
          </div>
        )}
        <div ref={termRef} style={{
          height: '100%', borderRadius: 6, overflow: 'hidden',
          background: '#0d0d1a',
          opacity: fade ? (switching ? 0.35 : 1) : 0,
          transition: 'opacity 0.3s ease'
        }} />
      </div>
      <style>{`
        .xterm { padding: 10px 0 0 14px; height: 100%; }
        .xterm-viewport::-webkit-scrollbar { width: 6px; }
        .xterm-viewport::-webkit-scrollbar-track { background: #0d0d1a; }
        .xterm-viewport::-webkit-scrollbar-thumb { background: #2d2d44; border-radius: 3px; }
        .xterm-viewport::-webkit-scrollbar-thumb:hover { background: #3d3d5c; }
        .xterm-cursor-layer { display: none !important; }
        .terminal-dot { width: 6px; height: 6px; border-radius: 50%; transition: background 0.3s; }
        .terminal-dot.loading { background: #f59e0b; animation: dotPulse 1s ease-in-out infinite; }
        .terminal-dot.ready { background: #22c55e; }
        .terminal-spinner {
          width: 32px; height: 32px; border-radius: 50%;
          border: 3px solid #1e1e3a; border-top-color: #6366f1;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes dotPulse { 0%,100%{opacity:1} 50%{opacity:0.25} }
      `}</style>
    </div>
  )
}
