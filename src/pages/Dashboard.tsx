import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { formatNumber } from '../utils/format'
import { getStore, setStore } from '../utils/store'
import styles from '../styles/Dashboard.module.css'

const STORE_KEY = 'dashboard'

export default function Dashboard() {
  const navigate = useNavigate()
  const cached = getStore<any>(STORE_KEY)
  const [overview, setOverview] = useState<any>(cached?.overview || null)
  const [trends, setTrends] = useState<any>(cached?.trends || null)
  const [recentSessions, setRecentSessions] = useState<any[]>(cached?.recentSessions || [])
  const [balance, setBalance] = useState<any>(cached?.balance || null)
  const [trendDays, setTrendDays] = useState(7)
  const [refreshing, setRefreshing] = useState(false)

  const fetchAll = useCallback(async (showSpin = false) => {
    if (showSpin) setRefreshing(true)
    try {
      const [overviewRes, sessionsRes, balanceRes, trendsRes] = await Promise.all([
        window.electronAPI.getOverview(),
        window.electronAPI.getRecentSessions(4),
        window.electronAPI.getDeepSeekBalance(),
        window.electronAPI.getTokenTrends(trendDays)
      ])
      const data: any = {}
      if (overviewRes.success) { setOverview(overviewRes); data.overview = overviewRes }
      if (sessionsRes.success) { setRecentSessions(sessionsRes.sessions || []); data.recentSessions = sessionsRes.sessions }
      if (balanceRes.success) { setBalance(balanceRes.balance); data.balance = balanceRes.balance }
      if (trendsRes.success) { setTrends(trendsRes); data.trends = trendsRes }
      setStore(STORE_KEY, data)
    } catch { /* ignore */ }
    if (showSpin) setTimeout(() => setRefreshing(false), 600)
  }, [trendDays])

  // 趋势数据首次加载（App 层已预加载 overview/sessions/balance）
  useEffect(() => { fetchAll() }, [trendDays])

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>仪表盘</h1>
        <button className="btn-secondary btn-sm" onClick={() => fetchAll(true)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{
            display: 'inline-block',
            animation: refreshing ? 'spin 0.8s linear infinite' : 'none',
            color: !refreshing ? '#22c55e' : undefined
          }}>
            {refreshing ? '⟳' : '✓'}
          </span>
          刷新
        </button>
      </div>

      {/* 最近会话 */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>最近会话</h3>
        {recentSessions.length === 0 ? (
          <span style={{ color: '#64748b', fontSize: 13 }}>暂无会话记录</span>
        ) : (
          <div className={styles.sessionList}>
            {recentSessions.map((s: any) => (
              <div key={s.uuid} className={styles.sessionItem}
                onClick={() => navigate(`/session/${encodeURIComponent(s.projectName)}/${s.uuid}`)}>
                <div className={styles.sessionTitle}>{s.title}</div>
                <div className={styles.sessionMeta}>
                  <span>{s.projectName}</span>
                  <span>{new Date(s.modifiedTime).toLocaleString('zh-CN')}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 统计卡片 */}
      <div className={styles.cardRow}>
        <div className={styles.smallCard}><div className={styles.smallCardLabel}>项目</div><div className={styles.smallCardValue}>{overview?.projectCount || 0}</div></div>
        <div className={styles.smallCard}><div className={styles.smallCardLabel}>会话</div><div className={styles.smallCardValue}>{overview?.sessionCount || 0}</div></div>
        <div className={styles.smallCard}><div className={styles.smallCardLabel}>总输入 Token</div><div className={styles.smallCardValue}>{formatNumber(overview?.tokenOverview?.totalInput || 0)}</div></div>
        <div className={styles.smallCard}><div className={styles.smallCardLabel}>总输出 Token</div><div className={styles.smallCardValue}>{formatNumber(overview?.tokenOverview?.totalOutput || 0)}</div></div>
        <div className={styles.smallCard}><div className={styles.smallCardLabel}>缓存读取 Token</div><div className={styles.smallCardValue}>{formatNumber(overview?.tokenOverview?.totalCacheRead || 0)}</div></div>
        <div className={styles.smallCard}><div className={styles.smallCardLabel}>命中率</div><div className={styles.smallCardValue}>{overview?.tokenOverview?.totalCacheHitRate || 0}%</div></div>
        {balance && (
          <div className={styles.smallCard} style={{ borderLeft: '2px solid #3b82f6' }}>
            <div className={styles.smallCardLabel}>DeepSeek 余额
              <button className="btn-primary btn-sm" style={{ marginLeft: 8, fontSize: 10, padding: '2px 8px' }}
                onClick={(e) => { e.stopPropagation(); window.electronAPI.openExternal('https://platform.deepseek.com/top_up') }}>
                充值
              </button>
            </div>
            <div className={styles.smallCardValue}>
              {balance.balance_infos?.[0]?.total_balance || '0'}
              <span style={{ fontSize: 11, color: '#64748b', marginLeft: 2 }}>{balance.balance_infos?.[0]?.currency || 'CNY'}</span>
            </div>
          </div>
        )}
      </div>

      {/* 趋势图 — 双Y轴 */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600 }}>Token 使用趋势</h3>
          <div className={styles.dayTabs}>
            {[7, 15, 30].map(d => (
              <button key={d} className={`btn-sm ${trendDays === d ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTrendDays(d)}>{d} 天</button>
            ))}
          </div>
        </div>

        {trends?.days && (
          <>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trends.days}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} tickFormatter={v => v >= 1000 ? (v/1000).toFixed(0)+'k' : v} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} tickFormatter={v => v >= 1000 ? (v/1000).toFixed(0)+'k' : v} />
                <Tooltip />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="inputTokens" name="输入" stroke="#3b82f6" strokeWidth={2} dot={false} />
                <Line yAxisId="left" type="monotone" dataKey="outputTokens" name="输出" stroke="#22c55e" strokeWidth={2} dot={false} />
                <Line yAxisId="right" type="monotone" dataKey="cacheRead" name="缓存读取" stroke="#f59e0b" strokeWidth={2} dot={false} strokeDasharray="5 5" />
              </LineChart>
            </ResponsiveContainer>

            <div className={styles.trendTotals}>
              <span>总输入: {formatNumber(trends.totalInput)}</span>
              <span>总输出: {formatNumber(trends.totalOutput)}</span>
              <span>总缓存: {formatNumber(trends.totalCacheRead)}</span>
              <span>命中率: {trends.avgCacheHitRate}%</span>
            </div>
          </>
        )}

        <div className="small-note">基于本地会话文件统计，可能与实际 API 账单略有差异</div>
      </div>
    </div>
  )
}
