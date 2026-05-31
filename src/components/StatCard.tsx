import React from 'react'

interface Props {
  title: string
  value: string | number
  unit?: string
}

export default function StatCard({ title, value, unit }: Props) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '16px 12px' }}>
      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 24, fontWeight: 700, color: '#1e293b' }}>
        {value}
        {unit && <span style={{ fontSize: 14, fontWeight: 400, color: '#64748b', marginLeft: 2 }}>{unit}</span>}
      </div>
    </div>
  )
}
