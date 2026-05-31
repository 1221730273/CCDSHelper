import { NavLink } from 'react-router-dom'
import styles from '../styles/Sidebar.module.css'

const NAV_ITEMS = [
  { path: '/', label: '仪表盘', icon: '📊' },
  { path: '/terminal', label: '会话终端', icon: '💻' },
  { path: '/sessions', label: '项目会话', icon: '💬' },
  { path: '/advanced', label: '高级设置', icon: '⚙️' },
  { path: '/model', label: '模型设置', icon: '🔧' },
  { path: '/diag', label: '环境检测', icon: '🩺' },
  { path: '/update', label: '更新/卸载', icon: '🔄' },
  { path: '/backup', label: '备份/还原', icon: '💾' },
  { path: '/settings', label: '软件设置', icon: '⭐' },
  { path: '/commands', label: 'Claude命令讲解', icon: '📖' }
]

export default function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <span className={styles.logo}>CCDS</span>
        <span className={styles.name}>Helper</span>
      </div>
      <nav className={styles.nav}>
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `${styles.link} ${isActive ? styles.active : ''}`
            }
          >
            <span className={styles.icon}>{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className={styles.footer}>
        <div className={styles.version}>v1.1.6</div>
      </div>
    </aside>
  )
}
