/**
 * components/Skeleton.js
 * Reusable Skeleton screen components for perceived performance.
 * Makes pages feel ~30% faster by providing immediate visual feedback.
 */

const shimmer = {
  background: 'linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.09) 50%, rgba(255,255,255,0.04) 75%)',
  backgroundSize: '200% 100%',
  animation: 'skeletonShimmer 1.5s infinite linear',
  borderRadius: 8,
};

// Single skeleton bar
export function SkeletonBar({ width = '100%', height = 14, borderRadius = 8, style = {} }) {
  return (
    <div style={{
      ...shimmer,
      width,
      height,
      borderRadius,
      ...style,
    }} />
  );
}

// Skeleton for a KPI card (label + big number + sub)
export function SkeletonKPICard({ style = {} }) {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', margin: 0, gap: 8, ...style }}>
      <SkeletonBar width="55%" height={10} />
      <SkeletonBar width="75%" height={22} />
      <SkeletonBar width="45%" height={10} />
    </div>
  );
}

// Skeleton for a row in a table
export function SkeletonTableRow({ cols = 5 }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} style={{ padding: '10px 8px' }}>
          <SkeletonBar width={i === 0 ? '80%' : '60%'} height={12} />
        </td>
      ))}
    </tr>
  );
}

// Skeleton for chart area
export function SkeletonChart({ height = 200 }) {
  return (
    <div style={{ height, display: 'flex', alignItems: 'flex-end', gap: 6, padding: '0 4px' }}>
      {[0.4, 0.7, 0.55, 0.9, 0.65, 0.8, 0.5, 0.75, 0.6, 0.85, 0.7, 0.45].map((h, i) => (
        <div key={i} style={{
          ...shimmer,
          flex: 1,
          height: `${h * 100}%`,
          borderRadius: '4px 4px 0 0',
        }} />
      ))}
    </div>
  );
}

// Skeleton for insight/notification card
export function SkeletonInsightCard() {
  return (
    <div style={{ padding: '10px 12px', borderRadius: '0.875rem', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <SkeletonBar width="70%" height={14} style={{ marginBottom: 8 }} />
      <SkeletonBar width="90%" height={10} style={{ marginBottom: 4 }} />
      <SkeletonBar width="60%" height={10} />
    </div>
  );
}

// Inject global shimmer keyframes — call once in _app.js or inline
export function SkeletonStyles() {
  return (
    <style>{`
      @keyframes skeletonShimmer {
        0%   { background-position: -200% 0; }
        100% { background-position:  200% 0; }
      }
    `}</style>
  );
}
