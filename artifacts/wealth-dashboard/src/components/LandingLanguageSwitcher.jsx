import { Globe } from 'lucide-react';

export default function LandingLanguageSwitcher({ language, onChange }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: 6, borderRadius: 999, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(18px)' }}>
      <Globe size={14} color="#f8fafc" />
      {['id', 'en'].map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => onChange(value)}
          style={{
            border: 'none',
            cursor: 'pointer',
            padding: '8px 12px',
            borderRadius: 999,
            background: language === value ? 'linear-gradient(135deg, #f59e0b, #f97316)' : 'transparent',
            color: language === value ? '#111827' : '#cbd5e1',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
