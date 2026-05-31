import { useState, createContext, useContext, useCallback, type ReactNode } from 'react'

interface ConfirmOptions {
  title: string
  message: string
  danger?: boolean
}

interface ChooseOptions {
  title: string
  message: string
  options: { label: string; value: string; primary?: boolean }[]
  showRemember?: boolean
  rememberLabel?: string
}

interface ConfirmContextType {
  confirm: (opts: ConfirmOptions) => Promise<boolean>
  choose: (opts: ChooseOptions) => Promise<string>
}

const ConfirmContext = createContext<ConfirmContextType>({ confirm: async () => false, choose: async () => '' })

export function useConfirm() {
  return useContext(ConfirmContext)
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [opts, setOpts] = useState<ConfirmOptions>({ title: '', message: '' })
  const [resolveRef, setResolveRef] = useState<((v: boolean) => void) | null>(null)
  const [chooseOpts, setChooseOpts] = useState<ChooseOptions | null>(null)
  const [chooseResolve, setChooseResolve] = useState<((v: string) => void) | null>(null)
  const [remember, setRemember] = useState(false)

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setChooseOpts(null)
      setOpts(options)
      setResolveRef(() => resolve)
      setOpen(true)
    })
  }, [])

  const choose = useCallback((options: ChooseOptions): Promise<string> => {
    return new Promise((resolve) => {
      setOpts({ title: '', message: '' })
      setChooseOpts(options)
      setChooseResolve(() => resolve)
      setRemember(false)
      setOpen(true)
    })
  }, [])

  function handle(ok: boolean) {
    setOpen(false)
    resolveRef?.(ok)
  }

  function handleChoose(val: string) {
    setOpen(false)
    // 把 remember 状态附在结果后面：val + '|remember' 或 val
    chooseResolve?.(remember ? val + '|remember' : val)
  }

  return (
    <ConfirmContext.Provider value={{ confirm, choose }}>
      {children}
      {/* 选择对话框 */}
      {open && chooseOpts && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10000, display: 'flex',
          alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)',
          animation: 'fadeIn 0.15s ease-out'
        }}>
          <div style={{
            background: '#fff', borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
            width: 380, padding: '28px 32px 20px', animation: 'scaleIn 0.15s ease-out'
          }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{chooseOpts.title}</div>
            <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{chooseOpts.message}</div>
            {chooseOpts.showRemember && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 12, fontSize: 12, color: '#64748b', cursor: 'pointer' }}>
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
                {chooseOpts.rememberLabel || '记住我的选择'}
              </label>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <button className="btn-secondary" onClick={() => handleChoose('')} style={{ padding: '8px 16px' }}>取消</button>
              {chooseOpts.options.map(o => (
                <button key={o.value} onClick={() => handleChoose(o.value)}
                  style={{
                    padding: '8px 20px', borderRadius: 6, border: 'none', cursor: 'pointer',
                    background: o.primary ? '#3b82f6' : '#f1f5f9',
                    color: o.primary ? '#fff' : '#334155', fontSize: 13
                  }}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* 确认对话框 */}
      {open && !chooseOpts && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10000, display: 'flex',
          alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)',
          animation: 'fadeIn 0.15s ease-out'
        }}>
          <div style={{
            background: '#fff', borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
            width: 380, padding: '28px 32px 20px', animation: 'scaleIn 0.15s ease-out'
          }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{opts.title}</div>
            <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{opts.message}</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <button className="btn-secondary" onClick={() => handle(false)} style={{ padding: '8px 20px' }}>取消</button>
              <button
                onClick={() => handle(true)}
                style={{
                  padding: '8px 24px', borderRadius: 6, border: 'none', cursor: 'pointer',
                  background: opts.danger ? '#ef4444' : '#3b82f6', color: '#fff', fontSize: 13
                }}>
                确认
              </button>
            </div>
          </div>
        </div>
      )}
      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes scaleIn { from { transform: scale(0.92); opacity: 0 } to { transform: scale(1); opacity: 1 } }
      `}</style>
    </ConfirmContext.Provider>
  )
}
