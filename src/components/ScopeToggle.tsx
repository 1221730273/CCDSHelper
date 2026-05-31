interface Props {
  isGlobal: boolean
  onToggle: (isGlobal: boolean) => void
  projects: { name: string; path: string }[]
  projectPath: string
  onProjectChange: (path: string) => void
  onFocus: () => void
}

export default function ScopeToggle({ isGlobal, onToggle, projects, projectPath, onProjectChange, onFocus }: Props) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
      <button
        className={!isGlobal ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
        onClick={() => onToggle(false)}
      >
        项目级
      </button>
      <button
        className={isGlobal ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
        onClick={() => onToggle(true)}
      >
        全局
      </button>
      {!isGlobal && (
        <select
          value={projectPath}
          onChange={e => onProjectChange(e.target.value)}
          onFocus={onFocus}
          style={{ minWidth: 200 }}
        >
          <option value="">选择项目...</option>
          {projects.map(p => (
            <option key={p.path} value={p.path}>{p.name}</option>
          ))}
        </select>
      )}
    </div>
  )
}
