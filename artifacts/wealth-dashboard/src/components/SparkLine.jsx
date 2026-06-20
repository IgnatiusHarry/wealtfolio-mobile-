// components/SparkLine.js — Bloomberg-style sparkline (mini chart)
import { ResponsiveContainer, LineChart, Line } from 'recharts';

export default function SparkLine({ data, color = 'hsl(38, 95%, 55%)', height = 24, width = '100%' }) {
  if (!data?.length) return <div style={{ height, width }} />;
  const chartData = data.map((v, i) => ({ v, i }));

  return (
    <div style={{ height, width, display: 'flex', alignItems: 'flex-end' }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
