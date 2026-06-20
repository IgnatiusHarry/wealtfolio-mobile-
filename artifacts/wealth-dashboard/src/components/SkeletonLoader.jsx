export function SkeletonKPI() {
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '18px 20px' }}>
      <div className="sk" style={{ height: 10, width: 80, marginBottom: 12 }} />
      <div className="sk" style={{ height: 28, width: '70%', marginBottom: 10 }} />
      <div className="sk" style={{ height: 10, width: '50%' }} />
    </div>
  );
}
export function SkeletonTable({ rows = 5 }) {
  return (
    <div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} style={{ display: 'flex', gap: 12, padding: '11px 12px', borderBottom: '1px solid var(--border-color)' }}>
          <div className="sk" style={{ height: 12, flex: 2, borderRadius: 4 }} />
          <div className="sk" style={{ height: 12, flex: 1, borderRadius: 4 }} />
          <div className="sk" style={{ height: 12, flex: 1, borderRadius: 4 }} />
          <div className="sk" style={{ height: 12, flex: 1, borderRadius: 4 }} />
        </div>
      ))}
    </div>
  );
}
export function SkeletonChart({ height = 200 }) {
  return (
    <div style={{ height, display: 'flex', alignItems: 'flex-end', gap: 6, padding: '0 4px' }}>
      {[55,80,40,90,65,75,50,85,60,70,45,95].map((h, i) => (
        <div key={i} className="sk" style={{ flex: 1, height: h + '%', borderRadius: '4px 4px 0 0' }} />
      ))}
    </div>
  );
}
