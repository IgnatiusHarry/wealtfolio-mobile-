import { useState, useEffect } from 'react';
import { Responsive, WidthProvider } from 'react-grid-layout/legacy';
import NetWorthSummary from './NetWorthSummary';
import NetWorthSnapshotWidget from './NetWorthSnapshotWidget';
import PortfolioSnapshotWidget from './PortfolioSnapshotWidget';
import CashTreemapWidget from './CashTreemapWidget';
import CashFlowWidget from './CashFlowWidget';
import AINotificationWidget from './AINotificationWidget';
import TradingViewWidget from './TradingViewWidget';
import LivePricesWidget from './LivePricesWidget';
import DailyActivityWidget from './DailyActivityWidget';
import { useSettings } from '../lib/settings';


const ResponsiveGridLayout = WidthProvider(Responsive);

const AVAILABLE_WIDGETS = [
  { id: 'aiNotification', component: <AINotificationWidget />, title: 'AI Notifications', defaultLayout: { w: 12, h: 6.5, minW: 2, minH: 3 } },
  { id: 'netWorthSummary', component: <NetWorthSummary />, title: 'Net Worth Summary', defaultLayout: { w: 12, h: 3, minW: 2, minH: 3 } },
  { id: 'dailyActivity', component: <DailyActivityWidget />, title: 'Daily Activity', defaultLayout: { w: 12, h: 10, minW: 2, minH: 4 } },
  { id: 'tradingView', component: <TradingViewWidget />, title: 'Market Watch', defaultLayout: { w: 12, h: 10, minW: 2, minH: 4 } },
  { id: 'livePrices', component: <LivePricesWidget />, title: 'Harga Live (Portofolio & Watchlist)', defaultLayout: { w: 12, h: 9, minW: 2, minH: 4 } },
  { id: 'netWorthSnapshot', component: <NetWorthSnapshotWidget />, title: 'Net Worth Trend', defaultLayout: { w: 12, h: 9, minW: 2, minH: 4 } },
  { id: 'portfolioSnapshot', component: <PortfolioSnapshotWidget />, title: 'Portfolio Allocation', defaultLayout: { w: 12, h: 9, minW: 2, minH: 4 } },
  { id: 'cashTreemap', component: <CashTreemapWidget />, title: 'Cash Flow Heatmap', defaultLayout: { w: 12, h: 9, minW: 2, minH: 4 } },
  { id: 'cashFlow', component: <CashFlowWidget />, title: 'Income vs Expense', defaultLayout: { w: 12, h: 9, minW: 2, minH: 4 } },
];

const DEFAULT_LAYOUTS = {
  lg: [
    { i: 'aiNotification', x: 0, y: 0, w: 12, h: 6.5, minH: 5 },
    { i: 'netWorthSummary', x: 0, y: 6.5, w: 12, h: 3, minW: 6, minH: 3 },
    { i: 'netWorthSnapshot', x: 0, y: 9.5, w: 6, h: 9, minW: 4, minH: 7 },
    { i: 'portfolioSnapshot', x: 6, y: 9.5, w: 6, h: 9, minW: 4, minH: 7 },
    { i: 'livePrices', x: 0, y: 18.5, w: 6, h: 9, minW: 4, minH: 7 },
    { i: 'cashTreemap', x: 6, y: 18.5, w: 6, h: 9, minW: 4, minH: 7 },
    { i: 'cashFlow', x: 0, y: 27.5, w: 6, h: 9, minW: 4, minH: 7 },
    { i: 'dailyActivity', x: 6, y: 27.5, w: 6, h: 10, minW: 4, minH: 7 },
    { i: 'tradingView', x: 0, y: 37.5, w: 12, h: 10, minW: 4, minH: 7 },
  ]
};


export default function DashboardGrid() {
  const { settings, patchSetting } = useSettings();
  const [mounted, setMounted] = useState(false);
  const [layouts, setLayouts] = useState(DEFAULT_LAYOUTS);
  const [activeWidgets, setActiveWidgets] = useState(['aiNotification', 'netWorthSummary', 'netWorthSnapshot', 'portfolioSnapshot', 'livePrices', 'cashTreemap', 'cashFlow', 'dailyActivity', 'tradingView']);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync from settings (Supabase) when available
  useEffect(() => {
    if (!mounted || isEditing) return;

    const migrateLayout = (l) => {
      if (!l || !l.lg) return l;
      return {
        ...l,
        lg: l.lg.map(item => {
          const config = AVAILABLE_WIDGETS.find(w => w.id === item.i);
          const minH = config?.defaultLayout?.minH || 3;
          if (item.h < minH) return { ...item, h: minH, minH };
          return item;
        })
      };
    };

    // Prioritize Cloud Settings over LocalStorage
    if (settings.dashboardLayout && settings.dashboardLayout.lg) {
      setLayouts(migrateLayout(settings.dashboardLayout));
    } else {
      const savedLayout = localStorage.getItem('wealthfolio_dashboard_layout');
      if (savedLayout) {
        try {
          const s = JSON.parse(savedLayout);
          setLayouts(migrateLayout(s));
        } catch { }
      }
    }

    if (settings.activeWidgets && Array.isArray(settings.activeWidgets)) {
      // Non-destructively ensure newly-introduced default widgets are present.
      const merged = [...settings.activeWidgets];
      if (!merged.includes('livePrices')) merged.push('livePrices');
      setActiveWidgets(merged);

      // Safety: Ensure every active widget has a layout entry
      setLayouts(prev => {
        const next = { ...prev };
        if (!next.lg) next.lg = [];
        let modified = false;
        merged.forEach(id => {
          if (!next.lg.find(l => l.i === id)) {
            const config = AVAILABLE_WIDGETS.find(w => w.id === id);
            if (config) {
              next.lg.push({ i: id, x: 0, y: Infinity, w: config.defaultLayout.w, h: config.defaultLayout.h });
              modified = true;
            }
          }
        });
        return modified ? migrateLayout(next) : prev;
      });
    } else {
      const savedWidgets = localStorage.getItem('wealthfolio_dashboard_widgets');
      if (savedWidgets) {
        try {
          const parsed = JSON.parse(savedWidgets);
          if (!parsed.includes('dailyActivity')) parsed.push('dailyActivity');
          if (!parsed.includes('tradingView')) parsed.push('tradingView');
          if (!parsed.includes('livePrices')) parsed.push('livePrices');
          setActiveWidgets(parsed);

          // Safety: Ensure every active widget has a layout entry
          setLayouts(prev => {
            const next = { ...prev };
            if (!next.lg) next.lg = [];
            let modified = false;
            parsed.forEach(id => {
              if (!next.lg.find(l => l.i === id)) {
                const config = AVAILABLE_WIDGETS.find(w => w.id === id);
                if (config) {
                  next.lg.push({ i: id, x: 0, y: Infinity, w: config.defaultLayout.w, h: config.defaultLayout.h });
                  modified = true;
                }
              }
            });
            return modified ? migrateLayout(next) : prev;
          });
        } catch { }
      }
    }
  }, [mounted, isEditing, settings.dashboardLayout, settings.activeWidgets]);

  const handleLayoutChange = (layout, allLayouts) => {
    setLayouts(allLayouts);
    localStorage.setItem('wealthfolio_dashboard_layout', JSON.stringify(allLayouts));
    
    // Only sync to cloud if isEditing is true (to avoid unwanted syncs on mount/resize)
    if (isEditing) {
      patchSetting('dashboardLayout', allLayouts);
    }
  };

  const toggleWidget = (widgetId) => {
    let newWidgets;
    if (activeWidgets.includes(widgetId)) {
      newWidgets = activeWidgets.filter(id => id !== widgetId);
    } else {
      newWidgets = [...activeWidgets, widgetId];
      // Add to layout if not present
      // Add to layout if not present
      if (!layouts?.lg?.find(l => l.i === widgetId)) {
        const widgetConfig = AVAILABLE_WIDGETS.find(w => w.id === widgetId);
        const newLayouts = { ...layouts };
        newLayouts.lg = [
          ...(newLayouts.lg || []),
          { i: widgetId, x: 0, y: Infinity, w: widgetConfig.defaultLayout.w, h: widgetConfig.defaultLayout.h }
        ];
        setLayouts(newLayouts);
      }
    }
    setActiveWidgets(newWidgets);
    localStorage.setItem('wealthfolio_dashboard_widgets', JSON.stringify(newWidgets));
    patchSetting('activeWidgets', newWidgets);
  };

  if (!mounted) return null;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px', marginTop: '-44px', position: 'relative', zIndex: 10 }}>
        <button
          onClick={() => {
            if (isEditing) {
              patchSetting('dashboardLayout', layouts);
            }
            setIsEditing(!isEditing);
          }}
          style={{
            padding: '6px 12px', borderRadius: '8px',
            background: isEditing ? 'var(--accent-red)' : 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            color: isEditing ? 'white' : 'var(--text-secondary)',
            fontSize: '12px', fontWeight: 600, cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          {isEditing ? 'Done Editing' : 'Customize Layout'}
        </button>
      </div>

      {isEditing && (
        <div style={{
          padding: '16px', background: 'var(--bg-card)',
          borderRadius: '12px', marginBottom: '24px',
          border: '1px dashed var(--border-color)'
        }}>
          <h3 style={{ fontSize: '14px', marginBottom: '12px', color: 'var(--text-primary)' }}>Active Widgets</h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {AVAILABLE_WIDGETS.map(widget => (
              <label
                key={widget.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  padding: '6px 12px', background: 'var(--bg-main)',
                  borderRadius: '16px', fontSize: '12px', cursor: 'pointer',
                  border: `1px solid ${activeWidgets.includes(widget.id) ? 'var(--accent)' : 'var(--border-color)'}`
                }}
              >
                <input
                  type="checkbox"
                  checked={activeWidgets.includes(widget.id)}
                  onChange={() => toggleWidget(widget.id)}
                  style={{ display: 'none' }}
                />
                <span style={{
                  width: '8px', height: '8px', borderRadius: '50%',
                  background: activeWidgets.includes(widget.id) ? 'var(--accent)' : 'var(--border-color)'
                }} />
                {widget.title}
              </label>
            ))}
          </div>
          <div style={{ marginTop: '12px', fontSize: '11px', color: 'var(--text-muted)' }}>
            Drag and drop widgets to reorder them. Click the bottom right corner of a widget to resize it.
          </div>
        </div>
      )}

      <ResponsiveGridLayout
        className="layout"
        layouts={layouts}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
        cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
        onLayoutChange={handleLayoutChange}
        isDraggable={isEditing}
        isResizable={isEditing}
        margin={[12, 12]}
        rowHeight={30}
      >

        {activeWidgets.map(widgetId => {
          const widget = AVAILABLE_WIDGETS.find(w => w.id === widgetId);
          if (!widget) return null;
          return (
            <div
              key={widgetId}
              style={{
                outline: isEditing ? '2px dashed var(--accent)' : 'none',
                borderRadius: '16px',
                padding: '0',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                cursor: isEditing ? 'grab' : 'default',
                display: 'flex', flexDirection: 'column',
                height: '100%',
                overflow: 'hidden', // IMPORTANT: Child components handle internal scroll
                boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
              }}
            >
              <div style={{ flex: 1, width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                {widget.component}
              </div>
            </div>
          );
        })}


      </ResponsiveGridLayout>

      {/* Global override for react-grid-layout specifically for our theme */}
      <style jsx global>{`
        .react-grid-item.react-grid-placeholder {
          background: var(--accent) !important;
          opacity: 0.2 !important;
          border-radius: 12px;
        }
        .react-resizable-handle {
          z-index: 100;
          bottom: 0px !important;
          right: 0px !important;
          width: 24px !important;
          height: 24px !important;
          background-image: none !important;
        }
        .react-resizable-handle::after {
          content: "";
          position: absolute;
          right: 8px;
          bottom: 8px;
          width: 8px;
          height: 8px;
          border-right: 2px solid var(--accent);
          border-bottom: 2px solid var(--accent);
          cursor: se-resize;
        }
        .react-grid-item > div > div > div.card { 
           height: 100%;
           margin-bottom: 0 !important;
        }
        .kpi-row {
          margin-bottom: 0 !important;
        }
      `}</style>
    </div>
  );
}
