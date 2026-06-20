// components/TreemapChart.js — Bloomberg-style treemap for portfolio allocation
import { ResponsiveContainer, Treemap, Tooltip } from 'recharts';

const COLORS = [
  'hsl(38, 95%, 55%)',   // amber
  'hsl(186, 80%, 50%)',   // cyan
  'hsl(142, 71%, 45%)',   // green
  'hsl(265, 70%, 60%)',   // purple
  'hsl(0, 80%, 55%)',     // red
  'hsl(38, 95%, 65%)',    // light amber
  'hsl(186, 80%, 60%)',   // light cyan
  'hsl(142, 71%, 55%)',   // light green
  'hsl(265, 70%, 70%)',   // light purple
  'hsl(0, 80%, 65%)',     // light red
];

const CustomContent = ({ x, y, width, height, name, value, index }) => {
  if (width < 30 || height < 20) return null;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height}
        fill={COLORS[index % COLORS.length]}
        fillOpacity={0.75}
        stroke="var(--border-color)"
        strokeWidth={1}
        rx={2}
      />
      {width > 60 && height > 30 && (
        <>
          <text x={x + 6} y={y + 14} fill="#fff" fontSize={10} fontWeight={700} fontFamily="Inter, sans-serif">
            {name}
          </text>
          <text x={x + 6} y={y + 28} fill="rgba(255,255,255,0.7)" fontSize={9} fontFamily="Inter, sans-serif">
            {value != null ? `${value.toFixed(1)}%` : ''}
          </text>
        </>
      )}
    </g>
  );
};

export default function TreemapChart({ data = [], height = 200 }) {
  // data: [{ name: 'BBCA', value: 35.2 }, ...]
  const treeData = data.map((d, i) => ({
    name: d.name,
    size: d.value || 0,
    value: d.value,
    index: i,
  }));

  return (
    <div style={{ height, width: '100%' }}>
      <ResponsiveContainer width="100%" height="100%">
        <Treemap
          data={treeData}
          dataKey="size"
          nameKey="name"
          content={<CustomContent />}
          animationDuration={300}
        >
          <Tooltip
            contentStyle={{ background: 'var(--bg-tooltip)', border: '1px solid var(--border-color)', borderRadius: 4, fontSize: 11, fontFamily: 'Inter, sans-serif', color: 'var(--text-primary)' }}
            itemStyle={{ color: 'var(--text-secondary)' }}
            formatter={(value) => [`${value.toFixed(1)}%`, 'Allocation']}
          />
        </Treemap>
      </ResponsiveContainer>
    </div>
  );
}
