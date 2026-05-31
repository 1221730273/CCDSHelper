export default function CommandList() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 60px)' }}>
      <h1 className="page-title" style={{ marginBottom: 12, flexShrink: 0 }}>Claude 命令讲解</h1>
      <iframe
        src="app-resource://CommandList.html"
        style={{ flex: 1, width: '100%', border: 'none', borderRadius: 8 }}
      />
    </div>
  )
}
