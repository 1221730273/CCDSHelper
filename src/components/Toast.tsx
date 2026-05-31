import { useEffect, useState } from 'react'
import styles from '../styles/Toast.module.css'

interface ToastMsg {
  id: number
  text: string
  type: 'success' | 'error' | 'info'
}

let toastId = 0
let globalAdd: ((text: string, type: ToastMsg['type']) => void) | null = null

export function showToast(text: string, type: ToastMsg['type'] = 'info') {
  globalAdd?.(text, type)
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMsg[]>([])

  useEffect(() => {
    globalAdd = (text, type) => {
      const id = ++toastId
      setToasts(prev => [...prev, { id, text, type }])
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000)
    }
    return () => { globalAdd = null }
  }, [])

  if (toasts.length === 0) return null

  return (
    <div className={styles.container}>
      {toasts.map(t => (
        <div key={t.id} className={`${styles.toast} ${styles[t.type]}`}>
          {t.text}
        </div>
      ))}
    </div>
  )
}
