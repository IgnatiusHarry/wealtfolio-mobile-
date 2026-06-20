import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Inbox } from 'lucide-react';

const DEMO_HOLDINGS = [
  { asset_id: 'AAPL', symbol: 'AAPL', quantity: 45, current_price: 195.2, current_value_idr: 512500000, asset_name: 'Apple Inc.' },
  { asset_id: 'BBCA', symbol: 'BBCA', quantity: 120, current_price: 9000, current_value_idr: 324000000, asset_name: 'Bank Central Asia' },
  { asset_id: 'UNVR', symbol: 'UNVR', quantity: 65, current_price: 17500, current_value_idr: 113750000, asset_name: 'Unilever Indonesia' },
  { asset_id: 'TLKM', symbol: 'TLKM', quantity: 200, current_price: 3600, current_value_idr: 72000000, asset_name: 'Telkom Indonesia' },
  { asset_id: 'MSFT', symbol: 'MSFT', quantity: 18, current_price: 429.5, current_value_idr: 129510000, asset_name: 'Microsoft Corp.' },
];

const DEMO_ASSETS = {
  AAPL: { id: 'AAPL', symbol: 'AAPL', asset_name: 'Apple Inc.' },
  BBCA: { id: 'BBCA', symbol: 'BBCA', asset_name: 'Bank Central Asia' },
  UNVR: { id: 'UNVR', symbol: 'UNVR', asset_name: 'Unilever Indonesia' },
  TLKM: { id: 'TLKM', symbol: 'TLKM', asset_name: 'Telkom Indonesia' },
  MSFT: { id: 'MSFT', symbol: 'MSFT', asset_name: 'Microsoft Corp.' },
};

const fmtShort = (v) => {
  const a = Math.abs(v || 0);
  const s = v < 0 ? '-' : '';
  if (a >= 1e9) return s + 'Rp' + (a / 1e9).toFixed(1) + 'B';
  if (a >= 1e6) return s + 'Rp' + (a / 1e6).toFixed(0) + 'M';
  if (a >= 1e3) return s + 'Rp' + (a / 1e3).toFixed(0) + 'K';
  return s + 'Rp' + Math.round(a).toLocaleString('id-ID');
};

export default function PortfolioBreakdownWidget() {
  const [holdings, setHoldings] = useState([]);
  const [assets, setAssets] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [pRes, aRes] = await Promise.all([
          fetch('/api/data?table=portfolio&limit=200'),
          fetch('/api/data?table=investment_assets&limit=200'),
        ]);
        const pJson = pRes.ok ? await pRes.json() : { data: [] };
        const aJson = aRes.ok ? await aRes.json() : { data: [] };
        const assetMap = {};
        (aJson.data || []).forEach((item) => {
          assetMap[item.id] = item;
        });

        const hasData = Array.isArray(pJson.data) && pJson.data.length > 0;
        setAssets(hasData ? assetMap : DEMO_ASSETS);
        setHoldings(hasData ? pJson.data : DEMO_HOLDINGS);
      } catch (error) {
        console.error('PortfolioBreakdownWidget load error:', error);
        setAssets(DEMO_ASSETS);
        setHoldings(DEMO_HOLDINGS);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const enriched = holdings.map((p) => {
    const asset = assets[p.asset_id] || {};
    const symbol = asset.symbol || p.symbol || p.asset_id || 'Unknown';
    const label = symbol;
    const value = Number(p.current_value_idr || 0);
    const currentPrice = Number(p.current_price || 0) || (p.quantity > 0 ? value / Number(p.quantity || 1) : 0);
    return {
      ...p,
      label,
      value,
      currentPrice,
      assetName: asset.asset_name || 'Unknown asset',
    };
  });

  const sorted = enriched.sort((a, b) => b.value - a.value).slice(0, 8);
  const totalValue = enriched.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="card" style={{ minHeight: 380, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Portfolio Breakdown</div>
          <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>Top holdings & allocation</div>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
          <Inbox size={32} fill="currentColor" strokeWidth={0} style={{ marginBottom: 12 }} />
          <div>Loading portfolio overview...</div>
        </div>
      ) : sorted.length === 0 ? (
        <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
          <Inbox size={32} fill="currentColor" strokeWidth={0} style={{ marginBottom: 12 }} />
          <div>No portfolio holdings available.</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.45fr 1fr', gap: 16, alignItems: 'stretch' }}>
          <div style={{ minHeight: 220, padding: 12, background: 'var(--bg-elevated)', borderRadius: 16, border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 12 }}>Top 6 holdings value</div>
            <div style={{ width: '100%', height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sorted.slice(0, 6)} margin={{ top: 0, right: 0, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} interval={0} height={32} />
                  <YAxis tickFormatter={fmtShort} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={52} />
                  <Tooltip contentStyle={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)', borderRadius: 10 }} formatter={(value) => fmtShort(value)} />
                  <Bar dataKey="value" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>Total portfolio value</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{fmtShort(totalValue)}</div>
            <div style={{ display: 'grid', gap: 10 }}>
              {sorted.map((item) => {
                const pct = totalValue > 0 ? (item.value / totalValue * 100) : 0;
                return (
                  <div key={item.asset_id || item.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 12px', borderRadius: 14, background: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{item.assetName}</div>
                    </div>
                    <div style={{ textAlign: 'right', minWidth: 90 }}>
                      <div style={{ fontSize: 12, fontWeight: 700 }}>{fmtShort(item.value)}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{pct.toFixed(1)}%</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
