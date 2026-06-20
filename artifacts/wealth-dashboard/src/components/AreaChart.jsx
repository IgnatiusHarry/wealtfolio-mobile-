// components/AreaChart.js — Bloomberg-style area chart for trends
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export default function Chart({ data = [], dataKey = 'value', xKey = 'date', color = 'hsl(38, 95%, 55%)', height = 200, showGrid = true, formatter, valuePrefix = '' }) {
  if (!data?.length) {
    return (
      <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 11, fontFamily: 'Inter, sans-serif' }}>
        No chart data available
      </div>
    );
  }

  const colorSoft = color.replace(')', ', 0.15)').replace('hsl', 'hsla');

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`grad-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {showGrid && (
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
          )}
          <XAxis dataKey={xKey} hide tick={{ fontSize: 9, fill: 'var(--text-muted)', fontFamily: 'Inter, sans-serif' }} axisLine={false} tickLine={false} />
          <YAxis hide tick={{ fontSize: 9, fill: 'var(--text-muted)', fontFamily: 'Inter, sans-serif' }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
          <Tooltip
            contentStyle={{
              background: 'var(--bg-tooltip)',
              border: '1px solid var(--border-color)',
              borderRadius: 4,
              fontSize: 11,
              fontFamily: 'Inter, sans-serif',
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              color: 'var(--text-primary)',
            }}
            itemStyle={{ color: 'var(--text-secondary)' }}
            labelStyle={{ color: 'var(--text-muted)', fontSize: 9 }}
            formatter={formatter || ((value) => [`${valuePrefix}${typeof value === 'number' ? value.toLocaleString() : value}`, ''])}
          />
          <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={1.5} fill={`url(#grad-${dataKey})`} animationDuration={500} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
