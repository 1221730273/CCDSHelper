import { ReactNode, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import styles from '../styles/Layout.module.css'

export default function Layout({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [animKey, setAnimKey] = useState(0)

  useEffect(() => {
    setAnimKey(k => k + 1)
  }, [location.pathname])

  return (
    <div className={styles.wrapper}>
      <Sidebar />
      <main className={styles.content} key={animKey}>
        {children}
      </main>
    </div>
  )
}
