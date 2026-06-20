import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = ['#ef4444', '#f59e0b', '#0ea5e9', '#ec4899', '#10b981', '#8b5cf6', '#64748b', '#06b6d4'];

const RADIAN = Math.PI / 180;

const renderCustomizedLabel = (props) => {
  const { cx, cy, midAngle, innerRadius, outerRadius, value, name, percent, index } = props;
  if (percent < 0.03) return null; // Hide labels for tiny slices
  
  // Base radius where the line starts
  const r = outerRadius; 
  // Radius where the text will be placed
  const labelRadius = r + 40; 
  
  const x = cx + labelRadius * Math.cos(-midAngle * RADIAN);
  const y = cy + labelRadius * Math.sin(-midAngle * RADIAN);
  
  // Point on the arc boundary
  const x0 = cx + r * Math.cos(-midAngle * RADIAN);
  const y0 = cy + r * Math.sin(-midAngle * RADIAN);
  
  // Point halfway to text
  const x1 = cx + (r + 15) * Math.cos(-midAngle * RADIAN);
  const y1 = cy + (r + 15) * Math.sin(-midAngle * RADIAN);
  
  // End point for the bent line
  const x2 = x + (x > cx ? -15 : 15);
  const y2 = y;
  
  const textAnchor = x > cx ? 'start' : 'end';

  return (
    <g>
      <path d={`M${x0},${y0} L${x1},${y1} L${x2},${y2}`} stroke="var(--border-color)" fill="none" strokeWidth={1} />
      <circle cx={x0} cy={y0} r={2} fill="var(--text-muted)" />
      
      <text x={x + (x > cx ? -10 : 10)} y={y - 8} fill="var(--text-primary)" fontSize={11} fontWeight={600} textAnchor={textAnchor} fontFamily="Inter, sans-serif">
        {name}
      </text>
      <text x={x + (x > cx ? -10 : 10)} y={y + 6} fill="var(--text-muted)" fontSize={10} textAnchor={textAnchor} fontFamily="Inter, sans-serif">
        {(percent * 100).toFixed(1)}%
      </text>
    </g>
  );
};

export default function AdvancedAllocationChart({ data, height = 300 }) {
  if (!data || data.length === 0) return null;
  
  // Pre-process data to give them staggered radius if desired
  const processedData = data.map((entry, index) => {
    return {
      ...entry,
      r: 100 + (index % 3) * 15, // Staggered outer radius to give depth
    };
  });

  return (
    <div style={{ width: '100%', height, position: 'relative' }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart margin={{ top: 40, right: 80, bottom: 0, left: 80 }}>
          <Pie
            data={processedData}
            cx="50%"
            cy="85%" // Shift down because it's a half donut
            startAngle={180}
            endAngle={0}
            innerRadius="50%"
            outerRadius={(entry) => entry.r + '%'} 
            dataKey="value"
            paddingAngle={2}
            isAnimationActive={true}
            label={renderCustomizedLabel}
            labelLine={false}
          >
            {processedData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip 
            contentStyle={{ background: 'var(--bg-tooltip)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 12, fontFamily: 'Inter, sans-serif', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
            itemStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
            formatter={(val, name, props) => `${((props.payload.percent || 0) * 100).toFixed(1)}%`}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
