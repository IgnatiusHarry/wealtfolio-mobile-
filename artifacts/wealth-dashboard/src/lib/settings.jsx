// lib/settings.js — Global settings context (localStorage + optional Supabase sync)
import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const CURRENCY_SYMBOLS = {
  IDR: 'Rp', USD: '$', NTD: 'NT$', SGD: 'S$', HKD: 'HK$',
  EUR: '€', JPY: '¥', GBP: '£',
};

export const FALLBACK_RATES_IDR = {
  IDR: 1,
};

export function convertFromIDR(valueIDR, targetCurrency, fxRates = FALLBACK_RATES_IDR) {
  const rates = { ...FALLBACK_RATES_IDR, ...fxRates };
  const rateToIDR = rates[targetCurrency] || 1;
  return valueIDR / rateToIDR;
}

export function formatMoney(valueIDR, currency = 'IDR', fxRates = FALLBACK_RATES_IDR) {
  const amount = convertFromIDR(valueIDR, currency, fxRates);
  const sym = CURRENCY_SYMBOLS[currency] || currency;
  const isIntCurrency = ['IDR', 'JPY'].includes(currency);
  const formatted = isIntCurrency
    ? Math.round(amount).toLocaleString()
    : amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sym} ${formatted}`;
}

export function isTransferOrExchange(t) {
  if (!t) return false;
  const category = (t.category || '').toUpperCase();
  const type = (t.type || '').toLowerCase();
  return (
    t.transfer_id ||
    ['TRANSFER', 'CURRENCY EXCHANGE', 'MUTASI', 'INVESTMENT'].includes(category) ||
    type === 'transfer'
  );
}

const DEFAULT_SETTINGS = {
  currency: 'IDR',
  privacyMode: false,
  aiModels: [],
  theme: 'dark',
  notifEmail: false,
  notifPush: false,
  autoUpdate: true,
  compactMode: true,
  aiModel: 'gpt-5-mini',
  aiBaseUrl: '',
  aiProvider: 'copilot',
  dashboardLayout: null,
  activeWidgets: null,
};

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  updateSetting: () => {},
  saveSettings: () => {},
  patchSetting: async () => {},
  currency: 'IDR',
});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('hwt_settings');
      if (saved) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) });
    } catch {}
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch('/api/settings', { credentials: 'include' });
        if (!r.ok || cancelled) return;
        const j = await r.json();
        if (!j.settings || cancelled) return;
        setSettings(prev => {
          const merged = { ...prev, ...j.settings };
          try {
            localStorage.setItem('hwt_settings', JSON.stringify(merged));
          } catch {}
          return merged;
        });
      } catch {
        /* offline or not logged in */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const updateSetting = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const saveSettings = (newSettings) => {
    setSettings(prev => {
      const merged = { ...prev, ...newSettings };
      try {
        localStorage.setItem('hwt_settings', JSON.stringify(merged));
      } catch {}
      fetch('/api/settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(merged),
      }).catch(() => {});
      return merged;
    });
  };

  const patchSetting = useCallback(async (key, value) => {
    // 1. Optimistic update (Immediate UI response)
    setSettings(prev => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem('hwt_settings', JSON.stringify(next));
      } catch {}
      return next;
    });

    // 2. Background sync with retry/delay handling
    try {
      const r = await fetch('/api/settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      });
      if (!r.ok && r.status !== 401) throw new Error('sync failed');
    } catch (e) {
      console.warn('[Settings] Patch failed, keeping local state but server might be out of sync:', e.message);
      // We don't roll back immediately to avoid "flicker" for the user.
      // The next mount/fetch will rectify if it's a persistent server issue.
    }
  }, []);

  return (
    <SettingsContext.Provider value={{
      settings,
      updateSetting,
      saveSettings,
      patchSetting,
      currency: settings.currency || 'IDR',
    }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}

export { CURRENCY_SYMBOLS };
