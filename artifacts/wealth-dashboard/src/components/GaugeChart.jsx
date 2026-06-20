// components/GaugeChart.js — Bloomberg-style gauge/donut for scores
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export default function GaugeChart({ value = 0, max = 100, label = 'Score', color, height = 120, size = 160 }) {
  const pct = Math.min(value / max * 100, 100);
  const remaining = 100 - pct;

  // Color based on score
  const getColor = (v) => {
    if (v >= 75) return 'hsl(142, 71%, 45%)'; // green
    if (v >= 50) return 'hsl(38, 95%, 55%)';  // amber
    if (v >= 25) return 'hsl(38, 95%, 55%)';  // amber
    return 'hsl(0, 80%, 50%)';                 // red
  };
  const c = color || getColor(pct);

  const data = [
    { value: pct },
    { value: remaining },
  ];

  return (
    <div style={{ width: '100%', height, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <ResponsiveContainer width={size} height={size * 0.6}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="85%"
            startAngle={180}
            endAngle={0}
            innerRadius="60%"
            outerRadius="90%"
            dataKey="value"
            animationDuration={800}
          >
            <Cell fill={c} />
            <Cell fill="var(--track-color)" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div style={{
        position: 'relative', marginTop: -45, textAlign: 'center',
      }}>
        <div style={{
          fontSize: 28, fontWeight: 900, fontFamily: 'Inter, sans-serif',
          color: c, letterSpacing: -1, fontVariantNumeric: 'tabular-nums',
        }}>
          {Math.round(value)}
        </div>
        <div style={{
          fontSize: 8, fontWeight: 600, color: 'var(--text-muted)',
          fontFamily: 'Inter, sans-serif', textTransform: 'uppercase',
          letterSpacing: 0.5,
        }}>
          {label}
        </div>
      </div>
    </div>
  );
}
