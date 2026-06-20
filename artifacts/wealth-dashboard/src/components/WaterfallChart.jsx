import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { useSettings } from '../lib/settings';

const fmtShort = (v) => {
  const a = Math.abs(v || 0);
  const s = v < 0 ? '-' : '';
  if (a >= 1e9) return s + 'Rp' + (a / 1e9).toFixed(1) + 'B';
  if (a >= 1e6) return s + 'Rp' + (a / 1e6).toFixed(0) + 'M';
  if (a >= 1e3) return s + 'Rp' + (a / 1e3).toFixed(0) + 'K';
  return s + 'Rp' + a;
};

const WaterfallChart = ({ data, height = 300 }) => {
  const { settings } = useSettings();
  const hidden = settings.privacyMode;

  // Transfer data to waterfall format
  // data: [{ label: 'Income', value: 100, type: 'income' }, { label: 'Rent', value: -20, type: 'expense' }, ...]
  
  let running = 0;
  const chartData = data.map((item, index) => {
    const isTotal = item.type === 'net';
    const val = item.value;
    
    let start, end;
    if (isTotal) {
      start = 0;
      end = running;
    } else {
      start = running;
      end = running + val;
      running = end;
    }

    return {
      name: item.label,
      displayValue: val,
      // Bar logic: [lower, upper]
      pv: [Math.min(start, end), Math.max(start, end)],
      type: item.type,
      isPositive: val > 0,
      isTotal: isTotal,
      absolute: Math.abs(val)
    };
  });

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div style={{ 
          backgroundColor: 'var(--bg-card)', 
          padding: '12px 14px', 
          border: '1px solid var(--border-color)', 
          borderRadius: '10px', 
          boxShadow: 'var(--shadow-elevated)',
          minWidth: '160px'
        }}>
          <p style={{ margin: 0, fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 4 }}>
            {data.name}
          </p>
          <p style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: data.isTotal ? 'var(--accent-indigo)' : (data.isPositive ? 'var(--accent-green)' : 'var(--accent-red)'), fontFamily: 'monospace' }}>
            {hidden ? '●●●' : `${data.displayValue >= 0 ? '+' : ''}${fmtShort(data.displayValue)}`}
          </p>
        </div>
      );
    }
    return null;
  };

  // Find max value for reference lines
  const maxVal = Math.max(...chartData.map(d => d.pv[1]), 0);
  const minVal = Math.min(...chartData.map(d => d.pv[0]), 0);

  return (
    <div style={{ width: '100%', height: height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 20, right: 10, left: 10, bottom: 50 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" opacity={0.3} />
          <XAxis 
            dataKey="name" 
            axisLine={false} 
            tickLine={false} 
            tick={{ fontSize: 11, fill: 'var(--text-muted)', fontWeight: 500 }}
            angle={-15}
            textAnchor="end"
            height={60}
          />
          <YAxis 
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
            tickFormatter={(value) => hidden ? '●●●' : fmtShort(value)}
            width={60}
          />
          <ReferenceLine y={0} stroke="var(--border-color)" strokeWidth={1.5} />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.05)' }} />
          <Bar dataKey="pv" isAnimationActive={true} radius={[6, 6, 0, 0]}>
            {chartData.map((entry, index) => {
              let color = 'var(--accent-red)';
              if (entry.isTotal) color = 'var(--accent-indigo)';
              else if (entry.isPositive) color = 'var(--accent-green)';
              
              return <Cell key={`cell-${index}`} fill={color} opacity={entry.isTotal ? 0.9 : 0.85} />;
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default WaterfallChart;
